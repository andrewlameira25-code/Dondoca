import { Router } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest, requireAuth } from '../middlewares/auth';
import { MensagemLogModel } from '../models/MensagemLog';
import { ProfissionalModel } from '../models/Profissional';
import { slugify } from '../utils/slug';
import { proPanelRouter } from './pro-panel.routes';

export const proRouter = Router();

proRouter.use(requireAuth);
proRouter.use(proPanelRouter);

const servicoSchema = z.object({
  _id: z.string().optional(),
  nome: z.string().trim().min(2).max(80),
  duracaoMin: z.coerce.number().int().min(15).max(360),
  preco: z.coerce.number().min(0),
  ativo: z.boolean().default(true),
  ordem: z.coerce.number().int().default(0)
});

const horarioDiaSchema = z.object({
  ativo: z.boolean(),
  inicio: z.string().regex(/^\d{2}:\d{2}$/),
  fim: z.string().regex(/^\d{2}:\d{2}$/),
  almocoInicio: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal('')),
  almocoFim: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal(''))
});

const updateProfileSchema = z.object({
  nome: z.string().trim().min(2).max(100).optional(),
  nomeFantasia: z.string().trim().min(2).max(100).optional(),
  slug: z.string().trim().min(3).max(48).optional(),
  travarSlug: z.boolean().optional(),
  fotoUrl: z.string().trim().url().optional().or(z.literal('')),
  bio: z.string().trim().max(240).optional(),
  especialidades: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
  bairro: z.string().trim().min(2).max(80).optional(),
  rua: z.string().trim().max(120).optional(),
  temaCor: z.enum(['rose', 'lavender', 'emerald', 'amber', 'slate', 'coral']).optional(),
  servicos: z.array(servicoSchema).max(40).optional(),
  horariosFuncionamento: z.record(z.enum(['0', '1', '2', '3', '4', '5', '6']), horarioDiaSchema).optional(),
  onboardingConcluido: z.boolean().optional(),
  configAgenda: z
    .object({
      limiteCancelamentoHoras: z.union([z.literal(2), z.literal(6), z.literal(12), z.literal(24)]).optional(),
      lembrete24hAtivo: z.boolean().optional(),
      faltasParaConfirmacao1h: z.number().int().min(1).max(5).optional()
    })
    .optional()
});

proRouter.get('/me', async (req: AuthenticatedRequest, res, next) => {
  try {
    const profissional = await ProfissionalModel.findById(req.tenantId);
    if (!profissional) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Profissional não encontrada.' });
      return;
    }

    res.json({ profissional });
  } catch (err) {
    next(err);
  }
});

proRouter.put('/me', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Dados inválidos para atualização.',
        details: parsed.error.flatten().fieldErrors
      });
      return;
    }

    const profissional = await ProfissionalModel.findById(req.tenantId);
    if (!profissional) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Profissional não encontrada.' });
      return;
    }

    const data = parsed.data;

    if (data.slug && slugify(data.slug) !== profissional.slug) {
      if (profissional.slugTravado) {
        res.status(400).json({
          error: 'SLUG_LOCKED',
          message: 'Seu link já foi travado para proteger materiais impressos.'
        });
        return;
      }

      const newSlug = slugify(data.slug);
      const slugInUse = await ProfissionalModel.exists({
        _id: { $ne: profissional._id },
        $or: [{ slug: newSlug }, { slugsAnteriores: newSlug }]
      });

      if (slugInUse) {
        res.status(409).json({
          error: 'SLUG_TAKEN',
          message: 'Esse link já está em uso por outra manicure. Escolha outro.'
        });
        return;
      }

      profissional.slugsAnteriores.push(profissional.slug);
      profissional.slug = newSlug;
      profissional.slugTravado = true;
    } else if (data.travarSlug) {
      profissional.slugTravado = true;
    }

    if (data.nome !== undefined) profissional.nome = data.nome;
    if (data.nomeFantasia !== undefined) profissional.nomeFantasia = data.nomeFantasia;
    if (data.fotoUrl !== undefined) profissional.fotoUrl = data.fotoUrl || undefined;
    if (data.bio !== undefined) profissional.bio = data.bio;
    if (data.especialidades !== undefined) profissional.especialidades = data.especialidades;
    if (data.bairro !== undefined) profissional.bairro = data.bairro;
    if (data.rua !== undefined) profissional.rua = data.rua;
    if (data.temaCor !== undefined) profissional.temaCor = data.temaCor;
    if (data.servicos !== undefined) {
      profissional.servicos = data.servicos.map((s, idx) => ({
        nome: s.nome,
        duracaoMin: s.duracaoMin,
        preco: s.preco,
        ativo: s.ativo,
        ordem: s.ordem ?? idx
      }));
    }
    if (data.horariosFuncionamento !== undefined) {
      profissional.horariosFuncionamento = data.horariosFuncionamento;
      profissional.markModified('horariosFuncionamento');
    }
    if (data.onboardingConcluido !== undefined) {
      profissional.onboardingConcluido = data.onboardingConcluido;
    }
    if (data.configAgenda) {
      if (data.configAgenda.limiteCancelamentoHoras !== undefined) {
        profissional.configAgenda.limiteCancelamentoHoras = data.configAgenda.limiteCancelamentoHoras;
      }
      if (data.configAgenda.lembrete24hAtivo !== undefined) {
        profissional.configAgenda.lembrete24hAtivo = data.configAgenda.lembrete24hAtivo;
      }
      if (data.configAgenda.faltasParaConfirmacao1h !== undefined) {
        profissional.configAgenda.faltasParaConfirmacao1h = data.configAgenda.faltasParaConfirmacao1h;
      }
    }

    await profissional.save();
    res.json({ profissional });
  } catch (err) {
    next(err);
  }
});

proRouter.get('/mensagens', async (req: AuthenticatedRequest, res, next) => {
  try {
    const mensagens = await MensagemLogModel.find({ profissionalId: req.tenantId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const custoTotalEstimado = mensagens.reduce((acc, m) => acc + (m.custoEstimado || 0), 0);

    res.json({
      mensagens,
      resumo: {
        total: mensagens.length,
        custoTotalEstimado: Number(custoTotalEstimado.toFixed(2))
      }
    });
  } catch (err) {
    next(err);
  }
});
