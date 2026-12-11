import bcrypt from 'bcryptjs';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env';
import { ClientAuthenticatedRequest, requireClientAuth } from '../middlewares/auth';
import { AgendamentoModel } from '../models/Agendamento';
import { ClienteModel } from '../models/Cliente';
import { ContaClienteModel } from '../models/ContaCliente';
import { requestOtpReset, verifyAndConsumeOtp } from '../services/otp.service';
import { savePushSubscription, sendPushToEndpoint } from '../services/push.service';
import { normalizeWhatsappBR } from '../utils/slug';

export const clientRouter = Router();

const clientAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'TOO_MANY_ATTEMPTS',
    message: 'Muitas tentativas. Aguarde 15 minutos ou chame o Suporte para redefinir sua senha.'
  }
});

const pinRegex = /^\d{4}$/;

const registerClientSchema = z.object({
  nome: z.string().trim().min(2, 'Informe seu nome').max(100),
  whatsapp: z.string().trim().min(10, 'Informe seu telefone com DDD'),
  pin: z.string().regex(pinRegex, 'A senha deve ter exatamente 4 números.')
});

const loginClientSchema = z.object({
  whatsapp: z.string().trim().min(10, 'Informe seu telefone com DDD'),
  pin: z.string().regex(pinRegex, 'Digite sua senha numérica de 4 dígitos.')
});

function signClientToken(contaClienteId: string, whatsapp: string): string {
  return jwt.sign({ contaClienteId, whatsapp, role: 'client' }, env.JWT_SECRET, {
    expiresIn: '30d'
  });
}

clientRouter.post('/auth/register', clientAuthLimiter, async (req, res, next) => {
  try {
    const parsed = registerClientSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message || 'Verifique os dados informados.'
      });
      return;
    }

    const whatsapp = normalizeWhatsappBR(parsed.data.whatsapp);
    if (whatsapp.length < 12) {
      res.status(400).json({
        error: 'INVALID_WHATSAPP',
        message: 'Informe um telefone válido com DDD (ex: 91 99999-9999).'
      });
      return;
    }

    const exists = await ContaClienteModel.exists({ whatsapp });
    if (exists) {
      res.status(409).json({
        error: 'CLIENT_ALREADY_EXISTS',
        message: 'Esse telefone já tem acesso cadastrado. Clique em "Entrar" ou fale com o Suporte se esqueceu a senha.'
      });
      return;
    }

    const pinHash = await bcrypt.hash(parsed.data.pin, 10);
    const conta = await ContaClienteModel.create({
      nome: parsed.data.nome,
      whatsapp,
      pinHash
    });

    const token = signClientToken(conta.id, conta.whatsapp);

    res.status(201).json({
      token,
      cliente: {
        id: conta.id,
        nome: conta.nome,
        whatsapp: conta.whatsapp
      }
    });
  } catch (err) {
    next(err);
  }
});

clientRouter.post('/auth/login', clientAuthLimiter, async (req, res, next) => {
  try {
    const parsed = loginClientSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message || 'Informe telefone e senha de 4 números.'
      });
      return;
    }

    const whatsapp = normalizeWhatsappBR(parsed.data.whatsapp);
    const conta = await ContaClienteModel.findOne({ whatsapp }).select('+pinHash');

    if (!conta) {
      res.status(401).json({
        error: 'INVALID_CREDENTIALS',
        message: 'Telefone ou senha de 4 dígitos incorretos.'
      });
      return;
    }

    const now = new Date();
    if (conta.bloqueadoAte && conta.bloqueadoAte > now) {
      res.status(429).json({
        error: 'ACCOUNT_LOCKED',
        message: 'Acesso temporariamente bloqueado por excesso de tentativas. Aguarde 15 min ou fale com o Suporte.'
      });
      return;
    }

    const pinOk = await bcrypt.compare(parsed.data.pin, conta.pinHash);
    if (!pinOk) {
      conta.tentativasFalhas += 1;
      if (conta.tentativasFalhas >= 5) {
        conta.bloqueadoAte = new Date(now.getTime() + 15 * 60 * 1000);
        conta.tentativasFalhas = 0;
      }
      await conta.save();

      res.status(401).json({
        error: 'INVALID_CREDENTIALS',
        message: 'Telefone ou senha de 4 dígitos incorretos.'
      });
      return;
    }

    if (conta.tentativasFalhas > 0 || conta.bloqueadoAte) {
      conta.tentativasFalhas = 0;
      conta.bloqueadoAte = undefined;
      await conta.save();
    }

    const token = signClientToken(conta.id, conta.whatsapp);
    res.json({
      token,
      cliente: {
        id: conta.id,
        nome: conta.nome,
        whatsapp: conta.whatsapp
      }
    });
  } catch (err) {
    next(err);
  }
});

clientRouter.get('/me', requireClientAuth, async (req: ClientAuthenticatedRequest, res, next) => {
  try {
    const conta = await ContaClienteModel.findById(req.contaClienteId).select('nome whatsapp').lean();
    if (!conta) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Conta não encontrada.' });
      return;
    }
    res.json({ cliente: { id: conta._id, nome: conta.nome, whatsapp: conta.whatsapp } });
  } catch (err) {
    next(err);
  }
});

clientRouter.get(
  '/agendamentos',
  requireClientAuth,
  async (req: ClientAuthenticatedRequest, res, next) => {
    try {
      const fichas = await ClienteModel.find({ whatsapp: req.clientWhatsapp })
        .select('_id')
        .lean();

      if (fichas.length === 0) {
        res.json({ proximos: [], historico: [] });
        return;
      }

      const clienteIds = fichas.map((f) => f._id);
      const todos = await AgendamentoModel.find({ clienteId: { $in: clienteIds } })
        .populate('profissionalId', 'nomeFantasia slug categoria bairro rua fotoUrl whatsapp')
        .sort({ dataHora: -1 })
        .limit(100)
        .lean();

      const now = new Date();
      const proximos: unknown[] = [];
      const historico: unknown[] = [];

      for (const item of todos) {
        const pro = item.profissionalId as unknown as {
          nomeFantasia?: string;
          slug?: string;
          categoria?: string;
          bairro?: string;
          rua?: string;
          fotoUrl?: string;
          whatsapp?: string;
        } | null;

        const formatted = {
          id: String(item._id),
          status: item.status,
          dataHora: item.dataHora,
          dataFim: item.dataFim,
          membroEquipeNome: item.membroEquipeNome || null,
          tokenConfirmacao: item.tokenConfirmacao,
          modalidade: item.modalidade || 'espaco_proprio',
          enderecoDomicilio: item.enderecoDomicilio,
          sinalPix: item.sinalPix || null,
          servico: {
            nome: item.servicoSnapshot?.nome || 'Atendimento',
            duracaoMin: item.servicoSnapshot?.duracaoMin || 60,
            preco: item.servicoSnapshot?.preco || 0
          },
          profissional: {
            nomeFantasia: pro?.nomeFantasia || 'Espaço Dondocca',
            slug: pro?.slug || '',
            categoria: pro?.categoria || 'manicure',
            bairro: pro?.bairro || '',
            fotoUrl: pro?.fotoUrl,
            whatsapp: pro?.whatsapp
          }
        };

        if (['pendente', 'confirmado'].includes(item.status) && new Date(item.dataHora) >= now) {
          proximos.push(formatted);
        } else {
          historico.push(formatted);
        }
      }

      (proximos as { dataHora: Date }[]).sort(
        (a, b) => new Date(a.dataHora).getTime() - new Date(b.dataHora).getTime()
      );

      res.json({ proximos, historico });
    } catch (err) {
      next(err);
    }
  }
);

clientRouter.get(
  '/lojas',
  requireClientAuth,
  async (req: ClientAuthenticatedRequest, res, next) => {
    try {
      const fichas = await ClienteModel.find({ whatsapp: req.clientWhatsapp })
        .populate('profissionalId', 'nomeFantasia slug categoria bairro rua fotoUrl temaCor statusAssinatura')
        .sort({ ultimaVisita: -1, updatedAt: -1 })
        .lean();

      const lojas = fichas
        .map((f) => {
          const pro = f.profissionalId as unknown as {
            _id: string;
            nomeFantasia: string;
            slug: string;
            categoria?: string;
            bairro: string;
            rua?: string;
            fotoUrl?: string;
            temaCor?: string;
            statusAssinatura?: string;
          } | null;

          if (!pro || pro.statusAssinatura === 'suspenso') return null;

          return {
            id: pro._id,
            nomeFantasia: pro.nomeFantasia,
            slug: pro.slug,
            categoria: pro.categoria || 'manicure',
            bairro: pro.bairro,
            rua: pro.rua,
            fotoUrl: pro.fotoUrl,
            temaCor: pro.temaCor || 'rose',
            ultimaVisita: f.ultimaVisita || f.updatedAt,
            totalGasto: f.totalGasto || 0
          };
        })
        .filter(Boolean);

      res.json({ lojas });
    } catch (err) {
      next(err);
    }
  }
);

const clientPushSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1)
  })
});

clientRouter.post(
  '/push/subscribe',
  requireClientAuth,
  async (req: ClientAuthenticatedRequest, res, next) => {
    try {
      const rawSub = req.body?.subscription ?? req.body;
      const parsed = clientPushSchema.safeParse(rawSub);
      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Inscrição push inválida.' });
        return;
      }

      const { isNew } = await savePushSubscription({
        ownerType: 'client',
        clientWhatsapp: req.clientWhatsapp,
        endpoint: parsed.data.endpoint,
        keys: parsed.data.keys,
        userAgent: req.headers['user-agent']
      });

      const isStandalone = Boolean(req.body?.standalone);
      if (isNew && !isStandalone) {
        void sendPushToEndpoint(parsed.data.endpoint, parsed.data.keys, {
          title: 'Instale o App Dondocca no seu celular!',
          body: 'Toque aqui para adicionar o atalho na tela inicial e ver seus horários em 1 toque.',
          url: '/cliente?instalar=1',
          tag: 'dondocca-pwa-install-client'
        });
      }

      res.status(201).json({ subscribed: true });
    } catch (err) {
      next(err);
    }
  }
);

// Reset de PIN da cliente em 2 etapas (OTP 6 dígitos via WhatsApp)
clientRouter.post('/auth/forgot-pin/request', clientAuthLimiter, async (req, res, next) => {
  try {
    const rawWa = typeof req.body?.whatsapp === 'string' ? req.body.whatsapp : '';
    const whatsapp = normalizeWhatsappBR(rawWa);
    if (whatsapp.length < 12) {
      res.status(400).json({ error: 'INVALID_WHATSAPP', message: 'Informe seu WhatsApp com DDD.' });
      return;
    }

    const conta = await ContaClienteModel.findOne({ whatsapp }).select('nome').lean();
    if (!conta) {
      res.status(404).json({
        error: 'NOT_FOUND',
        message: 'Nenhuma conta encontrada com este WhatsApp. Clique em "Criar acesso rápido".'
      });
      return;
    }

    const result = await requestOtpReset({
      targetType: 'client',
      whatsapp,
      nome: conta.nome
    });

    if (!result.sent) {
      if (result.cooldownSeconds) {
        res.status(429).json({
          error: 'COOLDOWN',
          message: `Aguarde ${result.cooldownSeconds}s antes de pedir outro código.`
        });
        return;
      }
      res.status(503).json({ error: 'WHATSAPP_UNAVAILABLE', message: result.error });
      return;
    }

    res.json({
      sent: true,
      message: 'Enviamos um código de 6 dígitos no seu WhatsApp! Ele vale por 10 minutos.'
    });
  } catch (err) {
    next(err);
  }
});

clientRouter.post('/auth/forgot-pin/confirm', clientAuthLimiter, async (req, res, next) => {
  try {
    const schema = z.object({
      whatsapp: z.string().trim().min(10),
      codigo: z.string().trim().regex(/^\d{6}$/, 'Informe o código de 6 dígitos.'),
      novoPin: z.string().trim().regex(pinRegex, 'O novo PIN deve ter exatamente 4 números.')
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Verifique o código de 6 dígitos e o novo PIN de 4 números.'
      });
      return;
    }

    const whatsapp = normalizeWhatsappBR(parsed.data.whatsapp);
    const conta = await ContaClienteModel.findOne({ whatsapp });
    if (!conta) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Conta não encontrada.' });
      return;
    }

    const otpCheck = await verifyAndConsumeOtp({
      targetType: 'client',
      whatsapp,
      codigo: parsed.data.codigo
    });
    if (!otpCheck.ok) {
      res.status(400).json({ error: 'INVALID_OTP', message: otpCheck.error });
      return;
    }

    conta.pinHash = await bcrypt.hash(parsed.data.novoPin, 10);
    await conta.save();

    res.json({
      reset: true,
      message: 'PIN atualizado com sucesso! Agora você já pode entrar com os novos 4 números.'
    });
  } catch (err) {
    next(err);
  }
});
