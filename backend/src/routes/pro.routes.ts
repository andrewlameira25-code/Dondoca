import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { AuthenticatedRequest, requireAuth } from '../middlewares/auth';
import { MensagemLogModel } from '../models/MensagemLog';
import {
  BlocoPagina,
  getDefaultPaginaConfig,
  ProfissionalModel
} from '../models/Profissional';
import { getNormalizedEquipe, MAX_EQUIPE_PROFISSIONAIS } from '../services/team.service';
import { slugify } from '../utils/slug';
import { proPanelRouter } from './pro-panel.routes';
import { proWhatsappRouter } from './pro-whatsapp.routes';

export const proRouter = Router();

proRouter.use(requireAuth);
proRouter.use(proPanelRouter);
proRouter.use('/whatsapp', proWhatsappRouter);

const imageStringSchema = z
  .string()
  .trim()
  .max(450_000, 'Imagem muito pesada. Escolha uma foto menor.')
  .refine(
    (val) =>
      val === '' ||
      val.startsWith('http://') ||
      val.startsWith('https://') ||
      val.startsWith('data:image/'),
    'Formato de imagem inválido.'
  );

const blocoPaginaEnum = z.enum([
  'especialidades',
  'servicos',
  'portfolio',
  'pagamento',
  'aviso',
  'horarios'
]);

const portfolioItemSchema = z.object({
  _id: z.string().optional(),
  imagemUrl: imageStringSchema.refine((v) => v.length > 0, 'Imagem obrigatória'),
  legenda: z.string().trim().max(80).optional().default('')
});

const paginaConfigSchema = z.object({
  estiloCabecalho: z.enum(['classico', 'capa', 'minimal']).optional(),
  formatoFoto: z.enum(['redondo', 'quadrado']).optional(),
  chamadaTopo: z.string().trim().max(120).optional(),
  textoBotaoAgendar: z.string().trim().min(2).max(28).optional(),
  instagram: z.string().trim().max(60).optional(),
  mostrarBotaoWhatsapp: z.boolean().optional(),
  formasPagamento: z.array(z.enum(['pix', 'dinheiro', 'cartao'])).max(3).optional(),
  avisoImportante: z.string().trim().max(260).optional(),
  ordemBlocos: z.array(blocoPaginaEnum).min(1).max(6).optional(),
  blocosOcultos: z.array(blocoPaginaEnum).max(6).optional()
});

const membroEquipeSchema = z.object({
  _id: z.string().optional(),
  nome: z.string().trim().min(2, 'Informe o nome da profissional').max(80),
  cargo: z.string().trim().max(60).optional().default(''),
  fotoUrl: imageStringSchema.optional().default(''),
  ativo: z.boolean().optional().default(true),
  isProprietaria: z.boolean().optional().default(false)
});

const servicoSchema = z.object({
  _id: z.string().optional(),
  nome: z.string().trim().min(2).max(80),
  categoria: z.string().trim().max(40).optional().default(''),
  duracaoMin: z.coerce.number().int().min(15).max(480),
  preco: z.coerce.number().min(0),
  sinalPixValor: z.coerce.number().min(0).optional().default(0),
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
  categoria: z
    .enum([
      'manicure',
      'cabelo',
      'trancista',
      'estetica',
      'massoterapia',
      'sobrancelha_cilios',
      'maquiagem',
      'depilacao',
      'outros'
    ])
    .optional(),
  slug: z.string().trim().min(3).max(48).optional(),
  travarSlug: z.boolean().optional(),
  fotoUrl: imageStringSchema.optional(),
  capaUrl: imageStringSchema.optional(),
  bio: z.string().trim().max(240).optional(),
  especialidades: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
  bairro: z.string().trim().min(2).max(80).optional(),
  rua: z.string().trim().max(120).optional(),
  temaCor: z.enum(['rose', 'lavender', 'emerald', 'amber', 'slate', 'coral']).optional(),
  portfolio: z.array(portfolioItemSchema).max(12).optional(),
  paginaConfig: paginaConfigSchema.optional(),
  categoriasServicos: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  equipe: z.array(membroEquipeSchema).min(1).max(MAX_EQUIPE_PROFISSIONAIS).optional(),
  servicos: z.array(servicoSchema).max(40).optional(),
  horariosFuncionamento: z.record(z.enum(['0', '1', '2', '3', '4', '5', '6']), horarioDiaSchema).optional(),
  onboardingConcluido: z.boolean().optional(),
  configAgenda: z
    .object({
      limiteCancelamentoHoras: z.union([z.literal(2), z.literal(6), z.literal(12), z.literal(24)]).optional(),
      lembrete24hAtivo: z.boolean().optional(),
      faltasParaConfirmacao1h: z.number().int().min(1).max(5).optional(),
      intervaloEntreAtendimentosMin: z
        .union([z.literal(0), z.literal(10), z.literal(15), z.literal(30)])
        .optional(),
      modalidadeAtendimento: z.enum(['espaco_proprio', 'domicilio', 'ambos']).optional(),
      taxaDeslocamento: z.coerce.number().min(0).optional(),
      chavePix: z.string().trim().max(140).optional(),
      perguntasPreTriagem: z.array(z.string().trim().min(2).max(120)).max(3).optional()
    })
    .optional()
});

proRouter.get('/me', async (req: AuthenticatedRequest, res, next) => {
  try {
    const isLite = req.query.lite === '1' || req.query.lite === 'true';
    const query = ProfissionalModel.findById(req.tenantId);
    if (isLite) {
      query.select('-portfolio -capaUrl');
    }
    const profissional = await query.lean();
    if (!profissional) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Profissional não encontrada.' });
      return;
    }

    res.json({
      profissional: {
        ...profissional,
        equipe: getNormalizedEquipe(profissional)
      }
    });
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
      const newSlug = slugify(data.slug);
      if (newSlug.length < 3) {
        res.status(400).json({
          error: 'INVALID_SLUG',
          message: 'O link precisa ter pelo menos 3 caracteres.'
        });
        return;
      }

      const slugInUse = await ProfissionalModel.exists({
        _id: { $ne: profissional._id },
        $or: [{ slug: newSlug }, { slugsAnteriores: newSlug }]
      });

      if (slugInUse) {
        res.status(409).json({
          error: 'SLUG_TAKEN',
          message: 'Esse link já está em uso por outra profissional. Escolha outro.'
        });
        return;
      }

      if (!profissional.slugsAnteriores.includes(profissional.slug)) {
        profissional.slugsAnteriores.push(profissional.slug);
      }
      // Remove o novo slug de slugsAnteriores caso a profissional volte para um link anterior dela
      profissional.slugsAnteriores = profissional.slugsAnteriores.filter((s) => s !== newSlug);
      profissional.slug = newSlug;
    }

    if (data.nome !== undefined) profissional.nome = data.nome;
    if (data.nomeFantasia !== undefined) profissional.nomeFantasia = data.nomeFantasia;
    if (data.categoria !== undefined) profissional.categoria = data.categoria;
    if (data.fotoUrl !== undefined) profissional.fotoUrl = data.fotoUrl || undefined;
    if (data.capaUrl !== undefined) profissional.capaUrl = data.capaUrl || undefined;
    if (data.bio !== undefined) profissional.bio = data.bio;
    if (data.especialidades !== undefined) profissional.especialidades = data.especialidades;
    if (data.bairro !== undefined) profissional.bairro = data.bairro;
    if (data.rua !== undefined) profissional.rua = data.rua;
    if (data.temaCor !== undefined) profissional.temaCor = data.temaCor;

    if (data.portfolio !== undefined) {
      const maxPhotos = profissional.statusAssinatura === 'free' ? 5 : 12;
      if (data.portfolio.length > maxPhotos) {
        res.status(403).json({
          error: 'PORTFOLIO_LIMIT_REACHED',
          message: `Seu plano atual permite até ${maxPhotos} fotos no portfólio.`
        });
        return;
      }
      profissional.portfolio = data.portfolio.map((item) => ({
        imagemUrl: item.imagemUrl,
        legenda: item.legenda || ''
      }));
    }

    if (data.paginaConfig !== undefined) {
      const currentConfig = {
        ...getDefaultPaginaConfig(),
        ...(profissional.paginaConfig || {})
      };
      profissional.paginaConfig = {
        ...currentConfig,
        ...data.paginaConfig,
        ordemBlocos: (data.paginaConfig.ordemBlocos as BlocoPagina[] | undefined) ?? currentConfig.ordemBlocos,
        blocosOcultos: (data.paginaConfig.blocosOcultos as BlocoPagina[] | undefined) ?? currentConfig.blocosOcultos
      };
      profissional.markModified('paginaConfig');
    }
    if (data.categoriasServicos !== undefined) {
      const uniqueCats: string[] = [];
      for (const rawCat of data.categoriasServicos) {
        const clean = rawCat.trim();
        if (clean && !uniqueCats.some((c) => c.toLowerCase() === clean.toLowerCase())) {
          uniqueCats.push(clean);
        }
      }
      profissional.categoriasServicos = uniqueCats;
    }
    if (data.equipe !== undefined) {
      const normalizedList = data.equipe.slice(0, MAX_EQUIPE_PROFISSIONAIS).map((m, idx) => {
        const validObjectId =
          m._id && mongoose.Types.ObjectId.isValid(m._id)
            ? new mongoose.Types.ObjectId(m._id)
            : new mongoose.Types.ObjectId();
        return {
          _id: validObjectId,
          nome: m.nome.trim(),
          cargo: (m.cargo || '').trim(),
          fotoUrl: (m.fotoUrl || '').trim(),
          ativo: Boolean(m.isProprietaria) ? true : m.ativo !== false,
          isProprietaria: Boolean(m.isProprietaria)
        };
      });

      if (!normalizedList.some((m) => m.isProprietaria)) {
        normalizedList[0].isProprietaria = true;
        normalizedList[0].ativo = true;
      }

      // Garante a proprietária sempre em 1º lugar
      normalizedList.sort((a, b) => Number(b.isProprietaria) - Number(a.isProprietaria));
      profissional.equipe = normalizedList;
    }
    if (data.servicos !== undefined) {
      profissional.servicos = data.servicos.map((s, idx) => ({
        nome: s.nome,
        categoria: s.categoria?.trim() || '',
        duracaoMin: s.duracaoMin,
        preco: s.preco,
        sinalPixValor: s.sinalPixValor ?? 0,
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
      if (data.configAgenda.intervaloEntreAtendimentosMin !== undefined) {
        profissional.configAgenda.intervaloEntreAtendimentosMin =
          data.configAgenda.intervaloEntreAtendimentosMin;
      }
      if (data.configAgenda.modalidadeAtendimento !== undefined) {
        profissional.configAgenda.modalidadeAtendimento = data.configAgenda.modalidadeAtendimento;
      }
      if (data.configAgenda.taxaDeslocamento !== undefined) {
        profissional.configAgenda.taxaDeslocamento = data.configAgenda.taxaDeslocamento;
      }
      if (data.configAgenda.chavePix !== undefined) {
        profissional.configAgenda.chavePix = data.configAgenda.chavePix;
      }
      if (data.configAgenda.perguntasPreTriagem !== undefined) {
        profissional.configAgenda.perguntasPreTriagem = data.configAgenda.perguntasPreTriagem;
      }
    }

    await profissional.save();
    const savedObj = profissional.toObject();
    res.json({
      profissional: {
        ...savedObj,
        equipe: getNormalizedEquipe(savedObj)
      }
    });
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
