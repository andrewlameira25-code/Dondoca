import 'dotenv/config';
import { Boom } from '@hapi/boom';
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  useMultiFileAuthState
} from '@whiskeysockets/baileys';
import express from 'express';
import fs from 'fs';
import path from 'path';
import pino from 'pino';
import QRCode from 'qrcode';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Silencia ruído interno do libsignal ao receber mensagens antigas/grupos (worker é somente envio)
const originalConsoleError = console.error.bind(console);
console.error = (...args) => {
  const first = typeof args[0] === 'string' ? args[0] : '';
  if (
    first.includes('Bad MAC') ||
    first.includes('Failed to decrypt message with any known session') ||
    first.includes('Session error:Error: Bad MAC')
  ) {
    return;
  }
  originalConsoleError(...args);
};

const PORT = Number(process.env.PORT || 8080);
const API_KEY = (process.env.EVOLUTION_API_KEY || '').trim();
const SESSIONS_DIR = path.join(__dirname, '..', 'sessions');
const SEND_DELAY_MS = 1500;

fs.mkdirSync(SESSIONS_DIR, { recursive: true });

const logger = pino({ level: 'silent' });
const instances = new Map();

function sanitizeInstanceName(raw) {
  return String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '');
}

function getSessionDir(instanceName) {
  return path.join(SESSIONS_DIR, sanitizeInstanceName(instanceName));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function startInstance(rawName, options = {}) {
  const instanceName = sanitizeInstanceName(rawName);
  if (!instanceName) {
    throw new Error('instanceName inválido.');
  }

  const existing = instances.get(instanceName);
  if (existing && existing.state === 'open' && existing.sock) {
    return existing;
  }

  // Se já existe tentativa em andamento sem novo pairingPhone, reaproveita
  if (existing && existing.startingPromise && !options.pairingPhone) {
    await existing.startingPromise;
    return instances.get(instanceName);
  }

  const sessionDir = getSessionDir(instanceName);
  fs.mkdirSync(sessionDir, { recursive: true });

  const { state: authState, saveCreds } = await useMultiFileAuthState(sessionDir);
  const latestVersion = await fetchLatestBaileysVersion().catch(() => null);
  const version = latestVersion?.version;

  const entry = {
    instanceName,
    sock: null,
    state: 'connecting',
    qrBase64: undefined,
    pairingCode: undefined,
    owner: undefined,
    queue: Promise.resolve(),
    startingPromise: null,
    reconnectTimer: null
  };

  instances.set(instanceName, entry);

  let resolveReady;
  const readyPromise = new Promise((resolve) => {
    resolveReady = resolve;
  });
  entry.startingPromise = readyPromise;

  const sock = makeWASocket({
    ...(version ? { version } : {}),
    auth: {
      creds: authState.creds,
      keys: makeCacheableSignalKeyStore(authState.keys, logger)
    },
    logger,
    browser: Browsers.ubuntu('Dondocca'),
    printQRInTerminal: false,
    syncFullHistory: false,
    markOnlineOnConnect: false,
    shouldIgnoreJid: (jid) =>
      !jid ||
      jid.endsWith('@g.us') ||
      jid === 'status@broadcast' ||
      jid.endsWith('@newsletter')
  });

  entry.sock = sock;

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      entry.state = 'connecting';
      try {
        entry.qrBase64 = await QRCode.toDataURL(qr, { width: 320, margin: 2 });
      } catch {
        entry.qrBase64 = undefined;
      }
      resolveReady();
    }

    if (connection === 'open') {
      entry.state = 'open';
      entry.qrBase64 = undefined;
      entry.pairingCode = undefined;
      const rawId = sock.user?.id || '';
      entry.owner = rawId.split(':')[0].split('@')[0] || undefined;
      console.log(`[Worker] Instância conectada: ${instanceName} (${entry.owner || 'ok'})`);
      resolveReady();
    }

    if (connection === 'close') {
      const statusCode = new Boom(lastDisconnect?.error)?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
      entry.state = 'close';
      entry.qrBase64 = undefined;
      entry.pairingCode = undefined;
      resolveReady();

      console.log(
        `[Worker] Instância fechada: ${instanceName} (code=${statusCode ?? 'unknown'} reconnect=${shouldReconnect})`
      );

      if (shouldReconnect) {
        if (entry.reconnectTimer) clearTimeout(entry.reconnectTimer);
        entry.reconnectTimer = setTimeout(() => {
          const current = instances.get(instanceName);
          if (current === entry) {
            startInstance(instanceName).catch((err) => {
              console.error(`[Worker] Falha ao reconectar ${instanceName}:`, err.message);
            });
          }
        }, 4000);
      } else {
        fs.rmSync(sessionDir, { recursive: true, force: true });
        instances.delete(instanceName);
      }
    }
  });

  // Se a empreendedora pediu conexão via código de 8 dígitos (1 celular)
  if (options.pairingPhone && !authState.creds.registered) {
    const cleanDigits = String(options.pairingPhone).replace(/\D/g, '');
    if (cleanDigits.length >= 10) {
      await sleep(1800);
      try {
        const code = await sock.requestPairingCode(cleanDigits);
        entry.pairingCode = code;
        entry.state = 'connecting';
        resolveReady();
      } catch (err) {
        console.error(`[Worker] Erro ao gerar pairingCode para ${instanceName}:`, err.message);
      }
    }
  }

  // Aguarda até 12s pelo primeiro QR, pairingCode ou conexão aberta
  await Promise.race([readyPromise, sleep(12000)]);
  entry.startingPromise = null;

  return entry;
}

function enqueueSend(entry, taskFn) {
  const run = entry.queue.then(async () => {
    const result = await taskFn();
    await sleep(SEND_DELAY_MS);
    return result;
  });
  entry.queue = run.catch(() => undefined);
  return run;
}

const app = express();
app.use(express.json({ limit: '1mb' }));

// Health check público (sem chave)
app.get(['/', '/health'], (_req, res) => {
  const list = Array.from(instances.values()).map((i) => ({
    instanceName: i.instanceName,
    state: i.state,
    owner: i.owner
  }));

  res.json({
    status: 'ok',
    service: 'dondocca-whatsapp-worker',
    engine: 'baileys-node-native',
    instancesCount: list.length,
    instances: list
  });
});

// Middleware de autenticação compatível com Evolution API
app.use((req, res, next) => {
  if (!API_KEY) {
    res.status(500).json({ error: 'EVOLUTION_API_KEY não configurada no worker.' });
    return;
  }

  const provided = String(req.headers.apikey || '').trim();
  if (provided !== API_KEY) {
    res.status(401).json({ error: 'Unauthorized: apikey inválida.' });
    return;
  }

  next();
});

// POST /instance/create (compatível com Evolution API v2)
app.post('/instance/create', async (req, res) => {
  try {
    const instanceName = sanitizeInstanceName(req.body?.instanceName);
    const pairingPhone = req.body?.number;

    if (!instanceName) {
      res.status(400).json({ message: 'instanceName obrigatório.' });
      return;
    }

    const entry = await startInstance(instanceName, { pairingPhone });
    res.json({
      instance: {
        instanceName: entry.instanceName,
        state: entry.state,
        owner: entry.owner
      },
      qrcode: {
        base64: entry.qrBase64,
        pairingCode: entry.pairingCode
      },
      base64: entry.qrBase64,
      pairingCode: entry.pairingCode
    });
  } catch (err) {
    res.status(500).json({ message: err instanceof Error ? err.message : 'Erro ao criar instância.' });
  }
});

// GET /instance/connect/:instanceName
app.get('/instance/connect/:instanceName', async (req, res) => {
  try {
    const instanceName = sanitizeInstanceName(req.params.instanceName);
    const pairingPhone = typeof req.query.number === 'string' ? req.query.number : undefined;

    const entry = await startInstance(instanceName, { pairingPhone });
    res.json({
      instance: {
        instanceName: entry.instanceName,
        state: entry.state,
        owner: entry.owner
      },
      base64: entry.qrBase64,
      pairingCode: entry.pairingCode
    });
  } catch (err) {
    res.status(500).json({ message: err instanceof Error ? err.message : 'Erro ao conectar instância.' });
  }
});

// GET /instance/connectionState/:instanceName
app.get('/instance/connectionState/:instanceName', (req, res) => {
  const instanceName = sanitizeInstanceName(req.params.instanceName);
  const entry = instances.get(instanceName);

  if (!entry) {
    res.json({
      instance: {
        instanceName,
        state: 'close'
      }
    });
    return;
  }

  res.json({
    instance: {
      instanceName: entry.instanceName,
      state: entry.state,
      owner: entry.owner
    }
  });
});

function buildBrazilPhoneCandidates(digits) {
  const clean = String(digits || '').replace(/\D/g, '');
  if (!clean) return [];

  const candidates = new Set([clean]);

  // Brasil com 13 dígitos (55 + DDD + 9 + 8 dígitos) → testa também sem o 9º dígito
  if (clean.startsWith('55') && clean.length === 13 && clean[4] === '9') {
    const withoutNine = `${clean.slice(0, 4)}${clean.slice(5)}`;
    candidates.add(withoutNine);
  }

  // Brasil com 12 dígitos (55 + DDD + 8 dígitos) → testa também com o 9º dígito
  if (clean.startsWith('55') && clean.length === 12) {
    const withNine = `${clean.slice(0, 4)}9${clean.slice(4)}`;
    candidates.add(withNine);
  }

  return Array.from(candidates);
}

async function resolveWhatsAppJid(sock, rawDigits) {
  const candidates = buildBrazilPhoneCandidates(rawDigits);
  if (!candidates.length) return null;

  try {
    const results = await sock.onWhatsApp(...candidates);
    const match = Array.isArray(results) ? results.find((r) => r?.exists && r?.jid) : null;
    if (match?.jid) {
      return match.jid;
    }
    return null;
  } catch (err) {
    console.warn(`[Worker:WARN] Falha em onWhatsApp(${rawDigits}):`, err?.message || err);
    return `${candidates[0]}@s.whatsapp.net`;
  }
}

// POST /message/sendText/:instanceName
app.post('/message/sendText/:instanceName', async (req, res) => {
  try {
    const instanceName = sanitizeInstanceName(req.params.instanceName);
    const numberDigits = String(req.body?.number || '').replace(/\D/g, '');
    const text = String(req.body?.text || '').trim();

    if (!numberDigits || !text) {
      res.status(400).json({ message: 'Informe number e text.' });
      return;
    }

    const entry = instances.get(instanceName);
    if (!entry || entry.state !== 'open' || !entry.sock) {
      console.warn(`[Worker:FAIL] instance=${instanceName} to=${numberDigits} motivo=nao_conectado`);
      res.status(409).json({ message: 'WhatsApp desta profissional não está conectado.' });
      return;
    }

    const resolvedJid = await resolveWhatsAppJid(entry.sock, numberDigits);
    if (!resolvedJid) {
      console.warn(`[Worker:FAIL] instance=${instanceName} to=${numberDigits} motivo=numero_sem_whatsapp`);
      res.status(404).json({
        message: `O número ${numberDigits} não foi encontrado no WhatsApp.`
      });
      return;
    }

    console.log(
      `[Worker:SEND] instance=${instanceName} input=${numberDigits} resolvedJid=${resolvedJid} chars=${text.length}`
    );

    const sent = await enqueueSend(entry, async () => {
      return entry.sock.sendMessage(resolvedJid, { text });
    });

    const msgId = sent?.key?.id || `baileys_${Date.now()}`;
    console.log(`[Worker:SENT] instance=${instanceName} jid=${resolvedJid} msgId=${msgId}`);

    res.json({
      key: {
        id: msgId
      },
      resolvedJid
    });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'Falha ao enviar mensagem.';
    const statusCode = err?.output?.statusCode;
    console.error(`[Worker:ERROR] sendText falhou (code=${statusCode ?? 'n/a'}):`, rawMsg);
    const friendlyMsg =
      rawMsg === 'bad-request' || statusCode === 400
        ? 'O WhatsApp recusou o envio (sessão desatualizada). Clique em Desconectar e leia o QR Code novamente para renovar a conexão.'
        : rawMsg;
    res.status(500).json({ message: friendlyMsg });
  }
});

// DELETE /instance/logout/:instanceName
app.delete('/instance/logout/:instanceName', async (req, res) => {
  const instanceName = sanitizeInstanceName(req.params.instanceName);
  const entry = instances.get(instanceName);

  try {
    if (entry?.reconnectTimer) clearTimeout(entry.reconnectTimer);
    if (entry?.sock) {
      await entry.sock.logout().catch(() => undefined);
      entry.sock.end(undefined);
    }
  } finally {
    instances.delete(instanceName);
    fs.rmSync(getSessionDir(instanceName), { recursive: true, force: true });
  }

  res.json({ status: 'logged_out', instanceName });
});

async function restoreSavedSessions() {
  const dirs = fs
    .readdirSync(SESSIONS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

  for (const name of dirs) {
    const credsPath = path.join(SESSIONS_DIR, name, 'creds.json');
    if (fs.existsSync(credsPath)) {
      console.log(`[Worker] Restaurando sessão salva: ${name}`);
      startInstance(name).catch((err) => {
        console.error(`[Worker] Erro ao restaurar ${name}:`, err.message);
      });
    }
  }
}

const RENDER_KEEPALIVE_URL = (
  process.env.RENDER_KEEPALIVE_URL || 'https://dondoca.onrender.com/api/health'
).trim();

function startRenderKeepAlive() {
  if (!RENDER_KEEPALIVE_URL) return;
  const ping = async () => {
    try {
      const res = await fetch(RENDER_KEEPALIVE_URL, { method: 'GET' });
      console.log(`[KeepAlive] Render ping (${res.status}) em ${new Date().toLocaleTimeString('pt-BR')}`);
    } catch (err) {
      console.warn('[KeepAlive] Falha no ping do Render:', err?.message || err);
    }
  };
  setTimeout(ping, 10 * 1000);
  setInterval(ping, 10 * 60 * 1000);
}

app.listen(PORT, () => {
  console.log(`[Dondocca WhatsApp Worker] Rodando na porta ${PORT} (Baileys nativo, sem Docker)`);
  if (!API_KEY) {
    console.warn('[AVISO] Defina EVOLUTION_API_KEY no arquivo .env antes de receber chamadas!');
  }
  restoreSavedSessions();
  startRenderKeepAlive();
});
