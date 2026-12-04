import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env';
import { requireAdminAuth } from '../middlewares/auth';
import { AgendamentoModel } from '../models/Agendamento';
import { ClienteModel } from '../models/Cliente';
import { ContaClienteModel } from '../models/ContaCliente';
import { ProfissionalModel } from '../models/Profissional';

export const adminRouter = Router();

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'TOO_MANY_ATTEMPTS',
    message: 'Muitas tentativas no painel admin. Aguarde 15 minutos.'
  }
});

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

adminRouter.post('/login', adminLoginLimiter, (req, res) => {
  const expected = env.ADMIN_PASSWORD.trim();
  if (!expected) {
    res.status(503).json({
      error: 'ADMIN_NOT_CONFIGURED',
      message: 'Defina a variável ADMIN_PASSWORD no painel do Render para ativar o acesso admin.'
    });
    return;
  }

  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!password || !safeCompare(password, expected)) {
    res.status(401).json({
      error: 'INVALID_CREDENTIALS',
      message: 'Senha administrativa incorreta.'
    });
    return;
  }

  const token = jwt.sign({ role: 'admin' }, env.JWT_SECRET, { expiresIn: '12h' });
  res.json({ token });
});

adminRouter.use(requireAdminAuth);

adminRouter.get('/overview', async (_req, res, next) => {
  try {
    const [pros, contasCliente, totalFichasClientes, totalAgendamentos, contagemPorPro] =
      await Promise.all([
        ProfissionalModel.find()
          .select(
            'nome nomeFantasia categoria slug whatsapp bairro statusAssinatura seloVerificado onboardingConcluido trialTerminaEm createdAt'
          )
          .sort({ createdAt: -1 })
          .lean(),
        ContaClienteModel.find()
          .select('nome whatsapp tentativasFalhas bloqueadoAte createdAt')
          .sort({ createdAt: -1 })
          .lean(),
        ClienteModel.countDocuments(),
        AgendamentoModel.countDocuments(),
        AgendamentoModel.aggregate<{ _id: string; total: number }>([
          { $match: { status: { $ne: 'cancelado' } } },
          { $group: { _id: { $toString: '$profissionalId' }, total: { $sum: 1 } } }
        ])
      ]);

    const agendamentosMap = new Map(contagemPorPro.map((row) => [row._id, row.total]));

    const porPlano = { trial: 0, free: 0, pro: 0, pro_plus: 0, suspenso: 0 };
    let trialSemAtivacao = 0;

    const profissionais = pros.map((p) => {
      const status = p.statusAssinatura as keyof typeof porPlano;
      if (porPlano[status] !== undefined) porPlano[status] += 1;
      const totalAg = agendamentosMap.get(String(p._id)) ?? 0;
      if (p.statusAssinatura === 'trial' && totalAg === 0) trialSemAtivacao += 1;

      return {
        ...p,
        totalAgendamentos: totalAg
      };
    });

    const mrrEstimado = Number((porPlano.pro * 10 + porPlano.pro_plus * 19.9).toFixed(2));

    res.json({
      kpis: {
        totalProfissionais: pros.length,
        porPlano,
        mrrEstimado,
        trialSemAtivacao,
        totalContasCliente: contasCliente.length,
        totalFichasClientes,
        totalAgendamentos
      },
      profissionais,
      contasCliente
    });
  } catch (err) {
    next(err);
  }
});

const planoSchema = z.object({
  statusAssinatura: z.enum(['trial', 'free', 'pro', 'pro_plus', 'suspenso'])
});

adminRouter.patch('/profissionais/:id/plano', async (req, res, next) => {
  try {
    const parsed = planoSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Plano inválido.' });
      return;
    }

    const updated = await ProfissionalModel.findByIdAndUpdate(
      req.params.id,
      { $set: { statusAssinatura: parsed.data.statusAssinatura } },
      { new: true }
    ).select('nomeFantasia statusAssinatura');

    if (!updated) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Empreendedora não encontrada.' });
      return;
    }

    res.json({ profissional: updated });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/profissionais/:id/selo', async (req, res, next) => {
  try {
    const pro = await ProfissionalModel.findById(req.params.id);
    if (!pro) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Empreendedora não encontrada.' });
      return;
    }
    pro.seloVerificado = !pro.seloVerificado;
    await pro.save();
    res.json({ seloVerificado: pro.seloVerificado });
  } catch (err) {
    next(err);
  }
});

const resetSenhaSchema = z.object({
  novaSenha: z.string().min(6, 'A nova senha deve ter pelo menos 6 caracteres').max(72)
});

adminRouter.post('/profissionais/:id/reset-senha', async (req, res, next) => {
  try {
    const parsed = resetSenhaSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message || 'Senha inválida.'
      });
      return;
    }

    const senhaHash = await bcrypt.hash(parsed.data.novaSenha, 10);
    const updated = await ProfissionalModel.findByIdAndUpdate(
      req.params.id,
      { $set: { senhaHash } },
      { new: true }
    ).select('nomeFantasia whatsapp');

    if (!updated) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Empreendedora não encontrada.' });
      return;
    }

    res.json({ ok: true, profissional: updated });
  } catch (err) {
    next(err);
  }
});

const resetPinSchema = z.object({
  novoPin: z.string().regex(/^\d{4}$/, 'O novo PIN deve ter exatamente 4 números.')
});

adminRouter.post('/clientes/:id/reset-pin', async (req, res, next) => {
  try {
    const parsed = resetPinSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message || 'PIN inválido.'
      });
      return;
    }

    const pinHash = await bcrypt.hash(parsed.data.novoPin, 10);
    const updated = await ContaClienteModel.findByIdAndUpdate(
      req.params.id,
      {
        $set: { pinHash, tentativasFalhas: 0 },
        $unset: { bloqueadoAte: 1 }
      },
      { new: true }
    ).select('nome whatsapp');

    if (!updated) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Conta de cliente não encontrada.' });
      return;
    }

    res.json({ ok: true, cliente: updated });
  } catch (err) {
    next(err);
  }
});
