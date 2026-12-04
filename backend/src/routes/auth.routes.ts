import bcrypt from 'bcryptjs';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env';
import { getDefaultHorarios, ProfissionalModel } from '../models/Profissional';
import { normalizeWhatsappBR, slugify } from '../utils/slug';

export const authRouter = Router();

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
  bairro: z.string().trim().min(2, 'Informe o seu bairro').max(80)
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

    const slug = await generateUniqueSlug(parsed.data.nomeFantasia);
    const senhaHash = await bcrypt.hash(parsed.data.senha, 10);
    const trialTerminaEm = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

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
    const profissional = await ProfissionalModel.findOne({ whatsapp }).select('+senhaHash');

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

    const token = signToken(profissional.id);
    const profileObj = profissional.toObject();
    delete (profileObj as { senhaHash?: string }).senhaHash;

    res.json({
      token,
      profissional: profileObj
    });
  } catch (err) {
    next(err);
  }
});
