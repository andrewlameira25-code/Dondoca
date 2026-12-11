import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import sharp from 'sharp';
import { z } from 'zod';
import { env } from '../config/env';
import { AgendamentoModel } from '../models/Agendamento';
import { AvaliacaoModel } from '../models/Avaliacao';
import { BloqueioAgendaModel } from '../models/BloqueioAgenda';
import { ClienteModel } from '../models/Cliente';
import { ContaClienteModel } from '../models/ContaCliente';
import { getDefaultPaginaConfig, ProfissionalModel } from '../models/Profissional';
import { getSystemConfig } from '../models/SystemConfig';
import { confirmSubscriptionPayment } from '../services/infinitepay.service';
import { isPushConfigured, sendPushToPro } from '../services/push.service';
import {
  calculateAvailableSlots,
  formatBelemDateTimePtBR,
  getBelemDayBounds,
  getBelemDayOfWeek,
  parseBelemDateTime
} from '../services/slots.service';
import {
  calculateTeamAvailableSlots,
  getActiveEquipe,
  getOwnerMember,
  selectAvailableMemberForBooking
} from '../services/team.service';
import { sendAndLogWhatsApp } from '../services/whatsapp.service';
import { normalizeWhatsappBR, slugify } from '../utils/slug';

export const publicRouter = Router();

publicRouter.get('/push/vapid-key', (_req, res) => {
  res.json({
    enabled: isPushConfigured(),
    publicKey: env.VAPID_PUBLIC_KEY.trim() || null
  });
});

publicRouter.get('/config', async (_req, res, next) => {
  try {
    const cfg = await getSystemConfig();
    res.json({
      precoAssinaturaCentavos: cfg.precoAssinaturaCentavos,
      diasTrial: cfg.diasTrial,
      suporteWhatsapp: cfg.suporteWhatsapp
    });
  } catch (err) {
    next(err);
  }
});

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^\d{2}:\d{2}$/;

const createBookingSchema = z
  .object({
    servicoId: z.string().min(1).optional(),
    servicoIds: z.array(z.string().min(1)).min(1).max(6).optional(),
    membroEquipeId: z.string().trim().max(40).optional(),
    data: z.string().regex(dateRegex, 'Data inválida (use YYYY-MM-DD)'),
  hora: z.string().regex(timeRegex, 'Horário inválido (use HH:mm)'),
  nome: z.string().trim().min(2, 'Informe seu nome').max(100),
  whatsapp: z.string().trim().min(10, 'Informe um WhatsApp válido com DDD'),
  pin: z.string().regex(/^\d{4}$/, 'A senha deve ter exatamente 4 números.').optional(),
  modalidade: z.enum(['espaco_proprio', 'domicilio']).optional().default('espaco_proprio'),
  enderecoDomicilio: z.string().trim().max(220).optional().default(''),
  respostasPreTriagem: z
    .array(
      z.object({
        pergunta: z.string().trim().min(1).max(120),
        resposta: z.string().trim().min(1).max(300)
      })
    )
    .max(3)
    .optional()
    .default([]),
  consentimentoLGPD: z.literal(true, {
    errorMap: () => ({ message: 'É necessário aceitar o uso dos dados para agendar.' })
  }),
  origem: z.enum(['link_proprio', 'hub', 'qr']).optional().default('link_proprio')
})
  .refine((d) => Boolean(d.servicoId || (d.servicoIds && d.servicoIds.length > 0)), {
    message: 'Selecione ao menos um serviço.'
  });

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanOgText(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function getProfileImageSource(prof: {
  fotoUrl?: string;
  capaUrl?: string;
  portfolio?: { imagemUrl?: string }[];
}): string | null {
  const candidates = [
    prof.fotoUrl,
    prof.capaUrl,
    prof.portfolio?.[0]?.imagemUrl
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }
  return null;
}

function parseDataImageUrl(dataUrl: string): { mimeType: string; buffer: Buffer } | null {
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return null;
  const rawMime = match[1].toLowerCase();
  const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (buffer.length === 0) return null;
  return { mimeType, buffer };
}

publicRouter.get('/m/:slug/og-image', async (req, res, next) => {
  try {
    const slug = slugify(req.params.slug);
    const appPublicUrl = env.APP_PUBLIC_URL.replace(/\/+$/, '');
    const fallbackUrl = `${appPublicUrl}/og-dondocca.jpg`;

    const profissional =
      (await ProfissionalModel.findOne({ slug })
        .select('slug fotoUrl capaUrl portfolio statusAssinatura')
        .lean()) ||
      (await ProfissionalModel.findOne({ slugsAnteriores: slug })
        .select('slug fotoUrl capaUrl portfolio statusAssinatura')
        .lean());

    if (!profissional || profissional.statusAssinatura === 'suspenso') {
      res.redirect(302, fallbackUrl);
      return;
    }

    const imageSource = getProfileImageSource(profissional);
    if (!imageSource) {
      res.redirect(302, fallbackUrl);
      return;
    }

    if (/^https?:\/\//i.test(imageSource)) {
      res.redirect(302, imageSource);
      return;
    }

    const parsed = parseDataImageUrl(imageSource);
    if (!parsed) {
      res.redirect(302, fallbackUrl);
      return;
    }

    // WhatsApp ignora image/webp em og:image — converte sempre para JPEG 600x600 otimizado
    let finalBuffer = parsed.buffer;
    let finalMime = parsed.mimeType;
    try {
      finalBuffer = await sharp(parsed.buffer)
        .rotate()
        .resize(600, 600, { fit: 'cover', position: 'centre' })
        .jpeg({ quality: 84, mozjpeg: true })
        .toBuffer();
      finalMime = 'image/jpeg';
    } catch {
      // Fallback para o buffer original caso sharp falhe
    }

    res.setHeader('Content-Type', finalMime);
    res.setHeader('Content-Length', String(finalBuffer.length));
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.send(finalBuffer);
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/m/:slug/og', async (req, res, next) => {
  try {
    const slug = slugify(req.params.slug);
    const appPublicUrl = env.APP_PUBLIC_URL.replace(/\/+$/, '');

    const profissional =
      (await ProfissionalModel.findOne({ slug })
        .select('slug nome nomeFantasia bio bairro fotoUrl capaUrl portfolio servicos statusAssinatura')
        .lean()) ||
      (await ProfissionalModel.findOne({ slugsAnteriores: slug })
        .select('slug nome nomeFantasia bio bairro fotoUrl capaUrl portfolio servicos statusAssinatura')
        .lean());

    if (!profissional || profissional.statusAssinatura === 'suspenso') {
      const defaultUrl = `${appPublicUrl}/m/${encodeURIComponent(slug)}`;
      const defaultImage = `${appPublicUrl}/og-dondocca.jpg?v=2`;
      const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Dondocca — Agendamento Online</title>
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Dondocca" />
  <meta property="og:title" content="Dondocca — Agendamento Online" />
  <meta property="og:description" content="Agende seu horário online de forma rápida e prática." />
  <meta property="og:url" content="${escapeHtml(defaultUrl)}" />
  <meta property="og:image" content="${escapeHtml(defaultImage)}" />
  <meta property="og:image:secure_url" content="${escapeHtml(defaultImage)}" />
  <meta property="og:image:type" content="image/jpeg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:image" content="${escapeHtml(defaultImage)}" />
</head>
<body></body>
</html>`;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=120');
      res.send(html);
      return;
    }

    const canonicalSlug = profissional.slug;
    const pageUrl = `${appPublicUrl}/m/${encodeURIComponent(canonicalSlug)}`;
    const nomeEspaco = cleanOgText(profissional.nomeFantasia || profissional.nome || 'Agenda Online');
    const title = cleanOgText(`${nomeEspaco} — Agende seu horário online`);

    const servicosAtivos = (profissional.servicos || [])
      .filter((s) => s.ativo)
      .sort((a, b) => a.ordem - b.ordem)
      .slice(0, 3)
      .map((s) => cleanOgText(s.nome))
      .filter(Boolean);

    const bairro = cleanOgText(profissional.bairro || '');
    let description = cleanOgText(profissional.bio || '');
    if (!description) {
      if (servicosAtivos.length > 0) {
        description = `Serviços: ${servicosAtivos.join(', ')}.`;
      } else {
        description = 'Veja os horários disponíveis e agende online em poucos segundos.';
      }
    }
    if (bairro && !description.toLowerCase().includes(bairro.toLowerCase())) {
      description = `${description} • ${bairro}`;
    }
    if (description.length > 180) {
      description = `${description.slice(0, 177).trim()}...`;
    }

    const imageSource = getProfileImageSource(profissional);
    const hasCustomImage = Boolean(imageSource);
    const imageVersion = imageSource
      ? crypto.createHash('sha1').update(imageSource).digest('hex').slice(0, 8)
      : 'default';
    const imageUrl = hasCustomImage
      ? `${appPublicUrl}/m/${encodeURIComponent(canonicalSlug)}/og-image?v=${imageVersion}-jpg`
      : `${appPublicUrl}/og-dondocca.jpg?v=2`;
    const imageWidth = hasCustomImage ? '600' : '1200';
    const imageHeight = hasCustomImage ? '600' : '630';

    const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="pt_BR" />
  <meta property="og:site_name" content="${escapeHtml(nomeEspaco)}" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:url" content="${escapeHtml(pageUrl)}" />
  <meta property="og:image" content="${escapeHtml(imageUrl)}" />
  <meta property="og:image:secure_url" content="${escapeHtml(imageUrl)}" />
  <meta property="og:image:type" content="image/jpeg" />
  <meta property="og:image:width" content="${imageWidth}" />
  <meta property="og:image:height" content="${imageHeight}" />
  <meta property="og:image:alt" content="${escapeHtml(nomeEspaco)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <meta name="twitter:image" content="${escapeHtml(imageUrl)}" />
</head>
<body>
  <p>Redirecionando para <a href="${escapeHtml(pageUrl)}">${escapeHtml(nomeEspaco)}</a>...</p>
</body>
</html>`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(html);
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/m/:slug', async (req, res, next) => {
  try {
    const slug = slugify(req.params.slug);
    const profissional = await ProfissionalModel.findOne({ slug }).lean();

    if (!profissional) {
      const redirected = await ProfissionalModel.findOne({ slugsAnteriores: slug })
        .select('slug')
        .lean();

      if (redirected) {
        res.status(301).json({
          redirectSlug: redirected.slug,
          message: 'Esta página mudou de endereço.'
        });
        return;
      }

      res.status(404).json({
        error: 'PROFILE_NOT_FOUND',
        message: 'Página da manicure não encontrada.'
      });
      return;
    }

    if (profissional.statusAssinatura === 'suspenso') {
      res.status(403).json({
        error: 'PROFILE_UNAVAILABLE',
        message: 'Esta agenda está temporariamente indisponível.'
      });
      return;
    }

    const servicosAtivos = (profissional.servicos || [])
      .filter((s) => s.ativo)
      .sort((a, b) => a.ordem - b.ordem);

    const paginaConfig = {
      ...getDefaultPaginaConfig(),
      ...(profissional.paginaConfig || {})
    };

    const maxPhotos = profissional.statusAssinatura === 'free' ? 5 : 12;

    const avaliacoesRecentes = await AvaliacaoModel.find({ profissionalId: profissional._id })
      .sort({ createdAt: -1 })
      .limit(6)
      .select('clienteNome servicoNome nota comentario createdAt')
      .lean();

    res.json({
      profissional: {
        nomeFantasia: profissional.nomeFantasia,
        categoria: profissional.categoria || 'manicure',
        slug: profissional.slug,
        fotoUrl: profissional.fotoUrl,
        capaUrl: profissional.capaUrl,
        bio: profissional.bio,
        especialidades: profissional.especialidades,
        bairro: profissional.bairro,
        rua: profissional.rua,
        temaCor: profissional.temaCor,
        seloVerificado: profissional.seloVerificado,
        notaMedia: profissional.notaMedia,
        totalAvaliacoes: profissional.totalAvaliacoes,
        avaliacoesRecentes,
        categoriasServicos: profissional.categoriasServicos || [],
        equipe: getActiveEquipe(profissional),
        servicos: servicosAtivos,
        portfolio: (profissional.portfolio || []).slice(0, maxPhotos),
        paginaConfig,
        whatsappPublico: paginaConfig.mostrarBotaoWhatsapp ? profissional.whatsapp : null,
        modalidadeAtendimento: profissional.configAgenda?.modalidadeAtendimento || 'espaco_proprio',
        taxaDeslocamento: profissional.configAgenda?.taxaDeslocamento || 0,
        perguntasPreTriagem: profissional.configAgenda?.perguntasPreTriagem || [],
        temChavePix: Boolean(profissional.configAgenda?.chavePix?.trim()),
        horariosFuncionamento: profissional.horariosFuncionamento,
        modoAusenteAte: profissional.configAgenda?.modoAusenteAte ?? null
      }
    });
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/m/:slug/slots', async (req, res, next) => {
  try {
    const slug = slugify(req.params.slug);
    const data = String(req.query.data || '');
    const rawIds = String(req.query.servicoIds || req.query.servicoId || '');
    const requestedIds = rawIds
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);

    if (!dateRegex.test(data) || requestedIds.length === 0) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Informe data (YYYY-MM-DD) e servicoId.'
      });
      return;
    }

    const profissional = await ProfissionalModel.findOne({ slug }).lean();
    if (!profissional || profissional.statusAssinatura === 'suspenso') {
      res.status(404).json({ error: 'PROFILE_NOT_FOUND', message: 'Agenda indisponível.' });
      return;
    }

    if (profissional.configAgenda?.modoAusenteAte) {
      const dayStart = getBelemDayBounds(data).inicio;
      if (dayStart <= new Date(profissional.configAgenda.modoAusenteAte)) {
        res.json({ slots: [], pausadaAte: profissional.configAgenda.modoAusenteAte });
        return;
      }
    }

    const servicosEscolhidos = requestedIds
      .map((id) => (profissional.servicos || []).find((s) => s.ativo && String(s._id) === id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));

    if (servicosEscolhidos.length === 0) {
      res.status(404).json({ error: 'SERVICE_NOT_FOUND', message: 'Serviço não encontrado.' });
      return;
    }

    const duracaoTotalMin = Math.min(
      480,
      servicosEscolhidos.reduce((acc, s) => acc + s.duracaoMin, 0)
    );

    const now = new Date();
    const dayBounds = getBelemDayBounds(data);
    const dayOfWeek = getBelemDayOfWeek(data);
    const horarioDia = profissional.horariosFuncionamento?.[dayOfWeek];

    const [agendamentos, bloqueios] = await Promise.all([
      AgendamentoModel.find({
        profissionalId: profissional._id,
        dataHora: { $lt: dayBounds.fim },
        dataFim: { $gt: dayBounds.inicio },
        $or: [
          { status: 'confirmado' },
          {
            status: 'pendente',
            $or: [{ expiraConfirmacaoEm: { $gt: now } }, { expiraConfirmacaoEm: null }]
          }
        ]
      })
        .select('dataHora dataFim membroEquipeId')
        .lean(),
      BloqueioAgendaModel.find({
        profissionalId: profissional._id,
        inicio: { $lt: dayBounds.fim },
        fim: { $gt: dayBounds.inicio }
      })
        .select('inicio fim membroEquipeId')
        .lean()
    ]);

    const bufferMin = profissional.configAgenda?.intervaloEntreAtendimentosMin ?? 0;
    const activeMembers = getActiveEquipe(profissional);
    const ownerMember = getOwnerMember(profissional);
    const requestedMemberId =
      typeof req.query.membroId === 'string' && req.query.membroId.trim()
        ? req.query.membroId.trim()
        : undefined;

    const slots = calculateTeamAvailableSlots({
      dateYMD: data,
      horarioDia,
      duracaoMin: duracaoTotalMin,
      bufferMin,
      now,
      activeMembers,
      ownerId: ownerMember._id,
      requestedMemberId,
      bookings: agendamentos,
      bloqueios
    });

    res.json({ slots });
  } catch (err) {
    next(err);
  }
});

publicRouter.post('/m/:slug/agendamentos', async (req, res, next) => {
  try {
    const slug = slugify(req.params.slug);
    const parsed = createBookingSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Verifique os dados informados para o agendamento.',
        details: parsed.error.flatten().fieldErrors
      });
      return;
    }

    const profissional = await ProfissionalModel.findOne({ slug });
    if (!profissional || profissional.statusAssinatura === 'suspenso') {
      res.status(404).json({ error: 'PROFILE_NOT_FOUND', message: 'Agenda indisponível.' });
      return;
    }

    const now = new Date();
    const {
      servicoId,
      servicoIds,
      membroEquipeId,
      data,
      hora,
      nome,
      pin,
      origem,
      modalidade,
      enderecoDomicilio,
      respostasPreTriagem
    } = parsed.data;

    if (modalidade === 'domicilio' && enderecoDomicilio.trim().length < 5) {
      res.status(400).json({
        error: 'ADDRESS_REQUIRED',
        message: 'Informe seu endereço completo para atendimento em domicílio.'
      });
      return;
    }
    const whatsapp = normalizeWhatsappBR(parsed.data.whatsapp);
    if (whatsapp.length < 12) {
      res.status(400).json({
        error: 'INVALID_WHATSAPP',
        message: 'Informe um WhatsApp válido com DDD.'
      });
      return;
    }

    const idsList =
      servicoIds && servicoIds.length > 0
        ? Array.from(new Set(servicoIds))
        : servicoId
          ? servicoId.split(',').map((id) => id.trim()).filter(Boolean)
          : [];

    const servicosEscolhidos = idsList
      .map((id) => profissional.servicos.find((s) => s.ativo && String(s._id) === id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));

    if (servicosEscolhidos.length === 0) {
      res.status(404).json({ error: 'SERVICE_NOT_FOUND', message: 'Serviço não encontrado.' });
      return;
    }

    const servico = {
      _id: servicosEscolhidos.map((s) => String(s._id)).join(','),
      nome: servicosEscolhidos.map((s) => s.nome).join(' + '),
      duracaoMin: Math.min(480, servicosEscolhidos.reduce((acc, s) => acc + s.duracaoMin, 0)),
      preco: servicosEscolhidos.reduce((acc, s) => acc + s.preco, 0),
      sinalPixValor: servicosEscolhidos.reduce((acc, s) => acc + (s.sinalPixValor || 0), 0)
    };

    // Limite do plano Free (RF36: 15 agendamentos/mês)
    if (profissional.statusAssinatura === 'free') {
      const inicioMes = new Date(now.getFullYear(), now.getMonth(), 1);
      const totalMes = await AgendamentoModel.countDocuments({
        profissionalId: profissional._id,
        createdAt: { $gte: inicioMes },
        status: { $ne: 'cancelado' }
      });
      if (totalMes >= 15) {
        res.status(403).json({
          error: 'PLAN_LIMIT_REACHED',
          message: 'Esta agenda atingiu o limite mensal do plano gratuito.'
        });
        return;
      }
    }

    const bufferMin = profissional.configAgenda?.intervaloEntreAtendimentosMin ?? 0;
    const dataHora = parseBelemDateTime(data, hora);
    const dataFim = new Date(dataHora.getTime() + servico.duracaoMin * 60 * 1000);
    const dataFimComBuffer = new Date(dataFim.getTime() + bufferMin * 60 * 1000);
    const dataHoraMenosBuffer = new Date(dataHora.getTime() - bufferMin * 60 * 1000);

    if (Number.isNaN(dataHora.getTime()) || dataHora <= now) {
      res.status(400).json({
        error: 'INVALID_DATETIME',
        message: 'Escolha uma data e horário futuros.'
      });
      return;
    }

    // Valida contra horário de funcionamento + almoço + bloqueios + conflitos por profissional da equipe
    const dayOfWeek = getBelemDayOfWeek(data);
    const horarioDia = profissional.horariosFuncionamento?.[dayOfWeek];
    const dayBounds = getBelemDayBounds(data);
    const activeMembers = getActiveEquipe(profissional);
    const ownerMember = getOwnerMember(profissional);

    const [dayBookings, dayBloqueios] = await Promise.all([
      AgendamentoModel.find({
        profissionalId: profissional._id,
        dataHora: { $lt: dayBounds.fim },
        dataFim: { $gt: dayBounds.inicio },
        $or: [
          { status: 'confirmado' },
          {
            status: 'pendente',
            $or: [{ expiraConfirmacaoEm: { $gt: now } }, { expiraConfirmacaoEm: null }]
          }
        ]
      })
        .select('dataHora dataFim membroEquipeId')
        .lean(),
      BloqueioAgendaModel.find({
        profissionalId: profissional._id,
        inicio: { $lt: dayBounds.fim },
        fim: { $gt: dayBounds.inicio }
      })
        .select('inicio fim membroEquipeId')
        .lean()
    ]);

    const slotsDoDia = calculateAvailableSlots({
      dateYMD: data,
      horarioDia,
      duracaoMin: servico.duracaoMin,
      occupiedIntervals: [],
      now
    });

    const slotDentroDoExpediente = slotsDoDia.some((s) => s.hora === hora);

    const assignedMember = selectAvailableMemberForBooking({
      activeMembers,
      ownerId: ownerMember._id,
      requestedMemberId: membroEquipeId,
      start: dataHoraMenosBuffer,
      end: dataFimComBuffer,
      dayBookings,
      dayBloqueios
    });

    if (!slotDentroDoExpediente || !assignedMember) {
      res.status(409).json({
        error: 'SLOT_CONFLICT',
        message: 'Esse horário acabou de ser preenchido ou não está mais disponível. Escolha outro.'
      });
      return;
    }

    // Upsert da cliente isolada por profissionalId (LGPD)
    let cliente = await ClienteModel.findOne({ profissionalId: profissional._id, whatsapp });
    if (!cliente) {
      cliente = await ClienteModel.create({
        profissionalId: profissional._id,
        nome,
        whatsapp,
        consentimentoLGPD: {
          aceito: true,
          em: now,
          ip: req.ip
        }
      });
    } else if (cliente.nome !== nome) {
      cliente.nome = nome;
      await cliente.save();
    }

    // Regra de faltas (RF23): 2+ faltas => confirmação em 1h; normal => 2h
    const limiteFaltas = profissional.configAgenda?.faltasParaConfirmacao1h ?? 2;
    const horasParaConfirmar = cliente.faltas >= limiteFaltas ? 1 : 2;
    const expiraConfirmacaoEm = new Date(now.getTime() + horasParaConfirmar * 60 * 60 * 1000);
    const tokenConfirmacao = crypto.randomBytes(24).toString('hex');

    const sinalValor =
      servico.sinalPixValor && servico.sinalPixValor > 0 && profissional.configAgenda?.chavePix?.trim()
        ? servico.sinalPixValor
        : 0;

    const agendamento = await AgendamentoModel.create({
      profissionalId: profissional._id,
      membroEquipeId: assignedMember._id,
      membroEquipeNome: assignedMember.nome,
      clienteId: cliente._id,
      servicoSnapshot: {
        servicoId: String(servico._id),
        nome: servico.nome,
        duracaoMin: servico.duracaoMin,
        preco: servico.preco,
        sinalPixValor: sinalValor
      },
      dataHora,
      dataFim,
      status: 'pendente',
      origem,
      modalidade,
      enderecoDomicilio: modalidade === 'domicilio' ? enderecoDomicilio.trim() : undefined,
      respostasPreTriagem,
      ...(sinalValor > 0 ? { sinalPix: { valor: sinalValor, status: 'aguardando' } } : {}),
      tokenConfirmacao,
      expiraConfirmacaoEm
    });

    // Se a cliente escolheu um PIN de 4 dígitos e ainda não tem ContaCliente, cria e já gera sessão /cliente
    let clientToken: string | undefined;
    let clientAccountCreated = false;
    let clientProfile: { id: string; nome: string; whatsapp: string } | undefined;

    if (pin) {
      const existingAccount = await ContaClienteModel.findOne({ whatsapp }).select('_id nome whatsapp');
      if (!existingAccount) {
        const pinHash = await bcrypt.hash(pin, 10);
        const novaConta = await ContaClienteModel.create({
          nome,
          whatsapp,
          pinHash
        });
        clientToken = jwt.sign(
          { contaClienteId: novaConta.id, whatsapp: novaConta.whatsapp, role: 'client' },
          env.JWT_SECRET,
          { expiresIn: '30d' }
        );
        clientAccountCreated = true;
        clientProfile = { id: novaConta.id, nome: novaConta.nome, whatsapp: novaConta.whatsapp };
      }
    }

    const frontendBase = env.CORS_ORIGIN.split(',')[0].trim();
    const confirmUrl = `${frontendBase}/agendamento/${tokenConfirmacao}`;
    const clientAreaUrl = `${frontendBase}/cliente`;
    const dataFormatada = formatBelemDateTimePtBR(dataHora);

    const hasMultiEquipe = activeMembers.length > 1;
    const proInfoText = hasMultiEquipe ? ` com ${assignedMember.nome}` : '';

    await sendAndLogWhatsApp({
      profissionalId: profissional._id,
      agendamentoId: agendamento._id,
      to: whatsapp,
      tipo: 'confirmacao',
      templateName: 'confirmacao_agendamento',
      templateParams: [nome, profissional.nomeFantasia, servico.nome, dataFormatada, confirmUrl],
      text: `Oi ${nome}! Aqui é da agenda da ${profissional.nomeFantasia}. Recebemos seu pedido de ${servico.nome}${proInfoText} para ${dataFormatada}. Confirme em até ${horasParaConfirmar}h: ${confirmUrl}\n\nAcompanhe todos os seus horários em: ${clientAreaUrl}`
    });

    await sendPushToPro(profissional._id, {
      title: `Novo agendamento — ${profissional.nomeFantasia}`,
      body: `${nome} pediu ${servico.nome}${proInfoText} para ${dataFormatada}.`,
      url: '/painel',
      tag: `booking-${agendamento.id}`
    });

    agendamento.lembretesEnviados.confirmacao = new Date();
    await agendamento.save();

    res.status(201).json({
      clientToken,
      clientAccountCreated,
      clientePerfil: clientProfile,
      agendamento: {
        id: agendamento.id,
        status: agendamento.status,
        dataHora: agendamento.dataHora,
        dataFim: agendamento.dataFim,
        expiraConfirmacaoEm: agendamento.expiraConfirmacaoEm,
        horasParaConfirmar,
        servico: agendamento.servicoSnapshot,
        membroEquipeId: agendamento.membroEquipeId,
        membroEquipeNome: agendamento.membroEquipeNome,
        tokenConfirmacao,
        profissional: {
          nomeFantasia: profissional.nomeFantasia,
          slug: profissional.slug,
          bairro: profissional.bairro
        }
      }
    });
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/agendamentos/:token', async (req, res, next) => {
  try {
    const agendamento = await AgendamentoModel.findOne({ tokenConfirmacao: req.params.token })
      .populate('profissionalId', 'nome nomeFantasia slug bairro rua temaCor whatsapp configAgenda equipe')
      .populate('clienteId', 'nome')
      .lean();

    if (!agendamento) {
      res.status(404).json({ error: 'BOOKING_NOT_FOUND', message: 'Agendamento não encontrado.' });
      return;
    }

    const pro = agendamento.profissionalId as unknown as {
      nome?: string;
      nomeFantasia: string;
      slug: string;
      bairro: string;
      rua?: string;
      temaCor: string;
      whatsapp: string;
      equipe?: { _id?: unknown; nome: string; ativo: boolean; isProprietaria: boolean }[];
      configAgenda?: { limiteCancelamentoHoras?: number; chavePix?: string };
    };
    const cli = agendamento.clienteId as unknown as { nome: string };
    const activeEquipeCount = getActiveEquipe(pro as never).length;

    res.json({
      agendamento: {
        id: agendamento._id,
        status: agendamento.status,
        dataHora: agendamento.dataHora,
        dataFim: agendamento.dataFim,
        expiraConfirmacaoEm: agendamento.expiraConfirmacaoEm,
        servico: agendamento.servicoSnapshot,
        membroEquipeId: agendamento.membroEquipeId || null,
        membroEquipeNome: activeEquipeCount > 1 ? agendamento.membroEquipeNome || null : null,
        modalidade: agendamento.modalidade || 'espaco_proprio',
        enderecoDomicilio: agendamento.enderecoDomicilio,
        respostasPreTriagem: agendamento.respostasPreTriagem || [],
        sinalPix: agendamento.sinalPix || null,
        avaliacaoEnviada: Boolean(agendamento.avaliacaoEnviada),
        clienteNome: cli?.nome || 'Cliente',
        profissional: {
          nomeFantasia: pro.nomeFantasia,
          slug: pro.slug,
          bairro: pro.bairro,
          rua: pro.rua,
          temaCor: pro.temaCor,
          whatsapp: pro.whatsapp,
          chavePix: agendamento.sinalPix ? pro.configAgenda?.chavePix || '' : '',
          limiteCancelamentoHoras: pro.configAgenda?.limiteCancelamentoHoras ?? 6
        }
      }
    });
  } catch (err) {
    next(err);
  }
});

publicRouter.post('/agendamentos/:token/confirmar', async (req, res, next) => {
  try {
    const agendamento = await AgendamentoModel.findOne({ tokenConfirmacao: req.params.token });
    if (!agendamento) {
      res.status(404).json({ error: 'BOOKING_NOT_FOUND', message: 'Agendamento não encontrado.' });
      return;
    }

    if (agendamento.status === 'confirmado') {
      res.json({ status: 'confirmado', message: 'Seu horário já está confirmado!' });
      return;
    }

    if (agendamento.status !== 'pendente') {
      res.status(400).json({
        error: 'INVALID_STATUS',
        message: 'Este agendamento não pode mais ser confirmado.'
      });
      return;
    }

    const now = new Date();
    if (agendamento.expiraConfirmacaoEm && agendamento.expiraConfirmacaoEm < now) {
      agendamento.status = 'cancelado';
      agendamento.motivoCancelamento = 'expirado_sem_confirmacao';
      await agendamento.save();
      res.status(409).json({
        error: 'CONFIRMATION_EXPIRED',
        message: 'O prazo de confirmação venceu e o horário foi liberado. Faça um novo agendamento.'
      });
      return;
    }

    // Revalida anti-conflito no ato da confirmação (RF11: primeiro que confirma leva)
    const jaConfirmadoPorOutro = await AgendamentoModel.exists({
      _id: { $ne: agendamento._id },
      profissionalId: agendamento.profissionalId,
      status: 'confirmado',
      dataHora: { $lt: agendamento.dataFim },
      dataFim: { $gt: agendamento.dataHora }
    });

    if (jaConfirmadoPorOutro) {
      agendamento.status = 'cancelado';
      agendamento.motivoCancelamento = 'conflito_confirmacao';
      await agendamento.save();
      res.status(409).json({
        error: 'SLOT_CONFLICT',
        message: 'Esse horário acabou de ser preenchido por outra cliente. Escolha outro horário.'
      });
      return;
    }

    agendamento.status = 'confirmado';
    await agendamento.save();

    await sendPushToPro(agendamento.profissionalId, {
      title: 'Horário confirmado!',
      body: `${agendamento.servicoSnapshot.nome} (${formatBelemDateTimePtBR(agendamento.dataHora)}) foi confirmado pela cliente.`,
      url: '/painel',
      tag: `confirm-${agendamento.id}`
    });

    res.json({
      status: agendamento.status,
      message: 'Horário confirmado com sucesso! Enviaremos um lembrete 2h antes.'
    });
  } catch (err) {
    next(err);
  }
});

publicRouter.post('/agendamentos/:token/cancelar', async (req, res, next) => {
  try {
    const agendamento = await AgendamentoModel.findOne({ tokenConfirmacao: req.params.token });
    if (!agendamento) {
      res.status(404).json({ error: 'BOOKING_NOT_FOUND', message: 'Agendamento não encontrado.' });
      return;
    }

    if (agendamento.status === 'cancelado') {
      res.json({ status: 'cancelado', message: 'Este horário já foi cancelado.' });
      return;
    }

    if (!['pendente', 'confirmado'].includes(agendamento.status)) {
      res.status(400).json({
        error: 'INVALID_STATUS',
        message: 'Este agendamento não pode mais ser cancelado.'
      });
      return;
    }

    const profissional = await ProfissionalModel.findById(agendamento.profissionalId)
      .select('configAgenda')
      .lean();
    const limiteHoras = profissional?.configAgenda?.limiteCancelamentoHoras ?? 6;
    const msRestantes = agendamento.dataHora.getTime() - Date.now();

    if (agendamento.status === 'confirmado' && msRestantes < limiteHoras * 60 * 60 * 1000) {
      res.status(400).json({
        error: 'CANCEL_WINDOW_EXCEEDED',
        message: `Cancelamentos pelo link só são permitidos até ${limiteHoras}h antes do horário. Avise a profissional no WhatsApp.`
      });
      return;
    }

    agendamento.status = 'cancelado';
    agendamento.motivoCancelamento = 'cancelado_pelo_cliente';
    await agendamento.save();

    const hojeYMD = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Belem' }).format(new Date());
    const agendamentoYMD = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Belem' }).format(
      agendamento.dataHora
    );
    const isSameDay = hojeYMD === agendamentoYMD;
    const horaCancelada = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Belem',
      hour: '2-digit',
      minute: '2-digit'
    }).format(agendamento.dataHora);

    await sendPushToPro(agendamento.profissionalId, {
      title: isSameDay
        ? `⚡ Vaga relâmpago hoje às ${horaCancelada}!`
        : 'Horário cancelado pela cliente',
      body: isSameDay
        ? `${agendamento.servicoSnapshot.nome} das ${horaCancelada} ficou livre hoje. Toque para divulgar nos Status do WhatsApp!`
        : `${agendamento.servicoSnapshot.nome} de ${formatBelemDateTimePtBR(agendamento.dataHora)} voltou a ficar livre na agenda.`,
      url: isSameDay ? '/painel/divulgar' : '/painel',
      tag: `cancel-${agendamento.id}`
    });

    res.json({
      status: agendamento.status,
      message: 'Agendamento cancelado e horário liberado na agenda.'
    });
  } catch (err) {
    next(err);
  }
});

// Webhook oficial InfinitePay Checkout (usa /payment_check server-to-server para validar)
publicRouter.post('/webhooks/infinitepay', async (req, res, next) => {
  try {
    const body = (req.body || {}) as {
      order_nsu?: string;
      transaction_nsu?: string;
      invoice_slug?: string;
      slug?: string;
      receipt_url?: string;
      capture_method?: string;
    };

    const orderNsu = typeof body.order_nsu === 'string' ? body.order_nsu.trim() : '';
    if (!orderNsu) {
      res.status(400).json({ error: 'MISSING_ORDER_NSU' });
      return;
    }

    const result = await confirmSubscriptionPayment({
      orderNsu,
      transactionNsu: typeof body.transaction_nsu === 'string' ? body.transaction_nsu : undefined,
      slug:
        typeof body.invoice_slug === 'string'
          ? body.invoice_slug
          : typeof body.slug === 'string'
            ? body.slug
            : undefined,
      receiptUrl: typeof body.receipt_url === 'string' ? body.receipt_url : undefined,
      captureMethod: typeof body.capture_method === 'string' ? body.capture_method : undefined
    });

    res.status(200).json({ received: true, confirmed: result.confirmed });
  } catch (err) {
    next(err);
  }
});

// Avaliação pós-atendimento (1 a 5 estrelas)
publicRouter.post('/agendamentos/:token/avaliar', async (req, res, next) => {
  try {
    const schema = z.object({
      nota: z.coerce.number().int().min(1).max(5),
      comentario: z.string().trim().max(300).optional().default('')
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Escolha uma nota de 1 a 5 estrelas.' });
      return;
    }

    const agendamento = await AgendamentoModel.findOne({ tokenConfirmacao: req.params.token });
    if (!agendamento) {
      res.status(404).json({ error: 'BOOKING_NOT_FOUND', message: 'Agendamento não encontrado.' });
      return;
    }

    if (agendamento.status !== 'concluido') {
      res.status(400).json({
        error: 'INVALID_STATUS',
        message: 'A avaliação só pode ser enviada após a conclusão do atendimento.'
      });
      return;
    }

    const already = await AvaliacaoModel.exists({ agendamentoId: agendamento._id });
    if (already || agendamento.avaliacaoEnviada) {
      res.status(409).json({
        error: 'ALREADY_RATED',
        message: 'Você já avaliou este atendimento. Obrigada!'
      });
      return;
    }

    const cli = await ClienteModel.findById(agendamento.clienteId).select('nome').lean();

    const avaliacao = await AvaliacaoModel.create({
      agendamentoId: agendamento._id,
      profissionalId: agendamento.profissionalId,
      clienteNome: cli?.nome || 'Cliente',
      servicoNome: agendamento.servicoSnapshot.nome,
      nota: parsed.data.nota,
      comentario: parsed.data.comentario
    });

    agendamento.avaliacaoEnviada = true;
    await agendamento.save();

    const stats = await AvaliacaoModel.aggregate<{ avgNota: number; total: number }>([
      { $match: { profissionalId: agendamento.profissionalId } },
      { $group: { _id: null, avgNota: { $avg: '$nota' }, total: { $sum: 1 } } }
    ]);

    if (stats[0]) {
      await ProfissionalModel.updateOne(
        { _id: agendamento.profissionalId },
        {
          $set: {
            notaMedia: Math.round(stats[0].avgNota * 10) / 10,
            totalAvaliacoes: stats[0].total
          }
        }
      );
    }

    const trechoComentario = parsed.data.comentario
      ? ` — "${parsed.data.comentario.slice(0, 80)}"`
      : '';
    await sendPushToPro(agendamento.profissionalId, {
      title: `⭐ Nova avaliação: ${parsed.data.nota} estrela${parsed.data.nota > 1 ? 's' : ''}!`,
      body: `${cli?.nome || 'Uma cliente'} avaliou ${agendamento.servicoSnapshot.nome}${trechoComentario}`,
      url: '/painel',
      tag: `review-${agendamento.id}`
    });

    res.status(201).json({
      avaliacao,
      message: 'Obrigada pela sua avaliação!'
    });
  } catch (err) {
    next(err);
  }
});

// Reagendamento em 1 clique pela cliente (pelo link /agendamento/:token)
publicRouter.patch('/agendamentos/:token/reagendar', async (req, res, next) => {
  try {
    const schema = z.object({
      data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida.'),
      hora: z.string().regex(/^\d{2}:\d{2}$/, 'Horário inválido.')
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Escolha uma data e horário válidos.' });
      return;
    }

    const agendamento = await AgendamentoModel.findOne({ tokenConfirmacao: req.params.token });
    if (!agendamento) {
      res.status(404).json({ error: 'BOOKING_NOT_FOUND', message: 'Agendamento não encontrado.' });
      return;
    }

    if (!['pendente', 'confirmado'].includes(agendamento.status)) {
      res.status(400).json({
        error: 'INVALID_STATUS',
        message: 'Este agendamento não pode mais ser reagendado.'
      });
      return;
    }

    const profissional = await ProfissionalModel.findById(agendamento.profissionalId).lean();
    if (!profissional) {
      res.status(404).json({ error: 'PROFILE_NOT_FOUND', message: 'Profissional não encontrada.' });
      return;
    }

    const limiteHoras = profissional.configAgenda?.limiteCancelamentoHoras ?? 6;
    const msRestantes = agendamento.dataHora.getTime() - Date.now();
    if (agendamento.status === 'confirmado' && msRestantes < limiteHoras * 60 * 60 * 1000) {
      res.status(400).json({
        error: 'RESCHEDULE_WINDOW_EXCEEDED',
        message: `Reagendamentos pelo link só são permitidos até ${limiteHoras}h antes do horário. Avise a profissional no WhatsApp.`
      });
      return;
    }

    const dataHora = parseBelemDateTime(parsed.data.data, parsed.data.hora);
    const dataFim = new Date(dataHora.getTime() + agendamento.servicoSnapshot.duracaoMin * 60 * 1000);
    const now = new Date();
    if (dataHora <= now) {
      res.status(400).json({ error: 'PAST_SLOT', message: 'Escolha um horário futuro.' });
      return;
    }

    const { inicio, fim } = getBelemDayBounds(parsed.data.data);
    const dayOfWeek = getBelemDayOfWeek(parsed.data.data);
    const activeMembers = getActiveEquipe(profissional);
    const ownerMember = getOwnerMember(profissional);
    const targetMemberId = agendamento.membroEquipeId || ownerMember._id;

    const [outrosDia, bloqueiosDia] = await Promise.all([
      AgendamentoModel.find({
        _id: { $ne: agendamento._id },
        profissionalId: profissional._id,
        status: { $in: ['pendente', 'confirmado'] },
        dataHora: { $lt: fim },
        dataFim: { $gt: inicio }
      })
        .select('dataHora dataFim membroEquipeId')
        .lean(),
      BloqueioAgendaModel.find({
        profissionalId: profissional._id,
        inicio: { $lt: fim },
        fim: { $gt: inicio }
      })
        .select('inicio fim membroEquipeId')
        .lean()
    ]);

    const slotsLivres = calculateTeamAvailableSlots({
      dateYMD: parsed.data.data,
      horarioDia: profissional.horariosFuncionamento?.[dayOfWeek],
      duracaoMin: agendamento.servicoSnapshot.duracaoMin,
      bufferMin: profissional.configAgenda?.intervaloEntreAtendimentosMin ?? 0,
      now,
      activeMembers,
      ownerId: ownerMember._id,
      requestedMemberId: targetMemberId,
      bookings: outrosDia,
      bloqueios: bloqueiosDia
    });

    const selectedForReschedule = selectAvailableMemberForBooking({
      activeMembers,
      ownerId: ownerMember._id,
      requestedMemberId: targetMemberId,
      start: dataHora,
      end: dataFim,
      dayBookings: outrosDia,
      dayBloqueios: bloqueiosDia
    });

    if (!slotsLivres.some((s) => s.hora === parsed.data.hora) || !selectedForReschedule) {
      res.status(409).json({
        error: 'SLOT_CONFLICT',
        message: 'Esse novo horário não está disponível. Escolha outro horário livre.'
      });
      return;
    }

    agendamento.dataHora = dataHora;
    agendamento.dataFim = dataFim;
    agendamento.lembretesEnviados.lembrete2h = undefined;
    agendamento.lembretesEnviados.lembrete24h = undefined;
    await agendamento.save();

    const dataFormatada = formatBelemDateTimePtBR(dataHora);
    await sendPushToPro(profissional._id, {
      title: 'Horário reagendado pela cliente',
      body: `${agendamento.servicoSnapshot.nome} foi movido para ${dataFormatada}.`,
      url: '/painel',
      tag: `reschedule-${agendamento.id}`
    });

    res.json({
      dataHora: agendamento.dataHora,
      dataFim: agendamento.dataFim,
      message: `Horário reagendado com sucesso para ${dataFormatada}!`
    });
  } catch (err) {
    next(err);
  }
});
