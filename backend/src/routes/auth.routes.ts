import bcrypt from 'bcryptjs';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env';
import { ContaClienteModel } from '../models/ContaCliente';
import { getDefaultHorarios, ProfissionalModel } from '../models/Profissional';
import { getSystemConfig } from '../models/SystemConfig';
import { requestOtpReset, verifyAndConsumeOtp } from '../services/otp.service';
import { normalizeWhatsappBR, slugify } from '../utils/slug';

export const authRouter = Router();

const identifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'TOO_MANY_REQUESTS',
    message: 'Muitas consultas em sequência. Aguarde alguns minutos.'
  }
});

// Identifica automaticamente se o WhatsApp pertence a Empreendedora, Cliente ou ambos
authRouter.post('/identify', identifyLimiter, async (req, res, next) => {
  try {
    const rawWa = typeof req.body?.whatsapp === 'string' ? req.body.whatsapp : '';
    const whatsapp = normalizeWhatsappBR(rawWa);
    if (whatsapp.length < 12) {
      res.status(400).json({
        error: 'INVALID_WHATSAPP',
        message: 'Informe um WhatsApp válido com DDD (ex: 91 99999-9999).'
      });
      return;
    }

    const [isPro, isClient] = await Promise.all([
      ProfissionalModel.exists({ whatsapp }),
      ContaClienteModel.exists({ whatsapp })
    ]);

    res.json({
      isPro: Boolean(isPro),
      isClient: Boolean(isClient)
    });
  } catch (err) {
    next(err);
  }
});

const categoriaEnum = z.enum([
  'manicure',
  'cabelo',
  'trancista',
  'estetica',
  'massoterapia',
  'sobrancelha_cilios',
  'maquiagem',
  'depilacao',
  'outros'
]);

const registerSchema = z.object({
  nome: z.string().trim().min(2, 'Informe seu nome completo').max(100),
  nomeFantasia: z.string().trim().min(2, 'Informe o nome do seu espaço ou marca').max(100),
  categoria: categoriaEnum.optional().default('manicure'),
  whatsapp: z.string().trim().min(10, 'Informe um WhatsApp válido com DDD'),
  senha: z.string().min(6, 'A senha deve ter pelo menos 6 caracteres').max(72),
  bairro: z.string().trim().min(2, 'Informe o seu bairro').max(80),
  ref: z.string().trim().max(60).optional()
});

const loginSchema = z.object({
  whatsapp: z.string().trim().min(10, 'Informe o WhatsApp cadastrado'),
  senha: z.string().min(1, 'Informe sua senha')
});

async function generateUniqueSlug(baseName: string): Promise<string> {
  const base = slugify(baseName);
  let candidate = base;
  let counter = 1;

  while (
    await ProfissionalModel.exists({
      $or: [{ slug: candidate }, { slugsAnteriores: candidate }]
    })
  ) {
    counter += 1;
    candidate = `${base}-${counter}`;
  }

  return candidate;
}

function signToken(profissionalId: string): string {
  return jwt.sign({ profissionalId, role: 'pro' }, env.JWT_SECRET, { expiresIn: '30d' });
}

authRouter.post('/register', async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Verifique os dados informados.',
        details: parsed.error.flatten().fieldErrors
      });
      return;
    }

    const whatsapp = normalizeWhatsappBR(parsed.data.whatsapp);
    if (whatsapp.length < 12) {
      res.status(400).json({
        error: 'INVALID_WHATSAPP',
        message: 'Informe um WhatsApp válido com DDD (ex: 91 99999-9999).'
      });
      return;
    }

    const exists = await ProfissionalModel.exists({ whatsapp });
    if (exists) {
      res.status(409).json({
        error: 'WHATSAPP_ALREADY_EXISTS',
        message: 'Já existe uma conta cadastrada com este WhatsApp.'
      });
      return;
    }

    const [slug, senhaHash, sysCfg] = await Promise.all([
      generateUniqueSlug(parsed.data.nomeFantasia),
      bcrypt.hash(parsed.data.senha, 10),
      getSystemConfig()
    ]);

    let indicadoPorId: typeof ProfissionalModel.prototype._id | undefined;
    if (parsed.data.ref) {
      const refSlug = slugify(parsed.data.ref);
      const referrer = await ProfissionalModel.findOne({
        $or: [{ slug: refSlug }, { slugsAnteriores: refSlug }]
      })
        .select('_id whatsapp')
        .lean();
      if (referrer && referrer.whatsapp !== whatsapp) {
        indicadoPorId = referrer._id;
      }
    }

    const trialTerminaEm = new Date(Date.now() + sysCfg.diasTrial * 24 * 60 * 60 * 1000);

    const profissional = await ProfissionalModel.create({
      nome: parsed.data.nome,
      nomeFantasia: parsed.data.nomeFantasia,
      categoria: parsed.data.categoria,
      slug,
      whatsapp,
      senhaHash,
      bairro: parsed.data.bairro,
      horariosFuncionamento: getDefaultHorarios(),
      statusAssinatura: 'trial',
      trialTerminaEm,
      ...(indicadoPorId ? { indicadoPor: indicadoPorId, indicacaoRecompensada: false } : {}),
      onboardingConcluido: false
    });

    const token = signToken(profissional.id);
    const profileObj = profissional.toObject();
    delete (profileObj as { senhaHash?: string }).senhaHash;

    res.status(201).json({
      token,
      profissional: profileObj
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Informe WhatsApp e senha.'
      });
      return;
    }

    const whatsapp = normalizeWhatsappBR(parsed.data.whatsapp);
    const profissional = await ProfissionalModel.findOne({ whatsapp })
      .select('+senhaHash -portfolio -capaUrl -fotoUrl')
      .lean();

    if (!profissional) {
      res.status(401).json({
        error: 'INVALID_CREDENTIALS',
        message: 'WhatsApp ou senha incorretos.'
      });
      return;
    }

    const passwordOk = await bcrypt.compare(parsed.data.senha, profissional.senhaHash);
    if (!passwordOk) {
      res.status(401).json({
        error: 'INVALID_CREDENTIALS',
        message: 'WhatsApp ou senha incorretos.'
      });
      return;
    }

    const token = signToken(String(profissional._id));
    const profileObj = { ...profissional } as Record<string, unknown>;
    delete profileObj.senhaHash;

    res.json({
      token,
      profissional: profileObj
    });
  } catch (err) {
    next(err);
  }
});

// Reset de senha da empreendedora em 2 etapas (OTP 6 dígitos via WhatsApp)
authRouter.post('/forgot-password/request', async (req, res, next) => {
  try {
    const rawWa = typeof req.body?.whatsapp === 'string' ? req.body.whatsapp : '';
    const whatsapp = normalizeWhatsappBR(rawWa);
    if (whatsapp.length < 12) {
      res.status(400).json({ error: 'INVALID_WHATSAPP', message: 'Informe seu WhatsApp com DDD.' });
      return;
    }

    const pro = await ProfissionalModel.findOne({ whatsapp }).select('_id nome nomeFantasia').lean();
    if (!pro) {
      res.status(404).json({
        error: 'NOT_FOUND',
        message: 'Nenhuma conta encontrada com este WhatsApp.'
      });
      return;
    }

    const result = await requestOtpReset({
      targetType: 'pro',
      whatsapp,
      nome: pro.nome || pro.nomeFantasia,
      preferredProId: String(pro._id)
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

authRouter.post('/forgot-password/confirm', async (req, res, next) => {
  try {
    const schema = z.object({
      whatsapp: z.string().trim().min(10),
      codigo: z.string().trim().regex(/^\d{6}$/, 'Informe o código de 6 dígitos.'),
      novaSenha: z.string().min(6, 'A nova senha deve ter pelo menos 6 caracteres.').max(72)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Verifique o código de 6 dígitos e a nova senha (mínimo 6 caracteres).'
      });
      return;
    }

    const whatsapp = normalizeWhatsappBR(parsed.data.whatsapp);
    const pro = await ProfissionalModel.findOne({ whatsapp });
    if (!pro) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Conta não encontrada.' });
      return;
    }

    const otpCheck = await verifyAndConsumeOtp({
      targetType: 'pro',
      whatsapp,
      codigo: parsed.data.codigo
    });
    if (!otpCheck.ok) {
      res.status(400).json({ error: 'INVALID_OTP', message: otpCheck.error });
      return;
    }

    pro.senhaHash = await bcrypt.hash(parsed.data.novaSenha, 10);
    await pro.save();

    res.json({
      reset: true,
      message: 'Senha alterada com sucesso! Agora você já pode entrar.'
    });
  } catch (err) {
    next(err);
  }
});
