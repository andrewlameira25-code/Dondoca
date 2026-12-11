import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { AuthenticatedRequest } from '../middlewares/auth';
import { AgendamentoModel } from '../models/Agendamento';
import { AssinaturaPagamentoModel } from '../models/AssinaturaPagamento';
import { AvaliacaoModel } from '../models/Avaliacao';
import { BloqueioAgendaModel } from '../models/BloqueioAgenda';
import { ClienteModel } from '../models/Cliente';
import { ProfissionalModel } from '../models/Profissional';
import { getSystemConfig } from '../models/SystemConfig';
import {
  confirmSubscriptionPayment,
  createInfinitePaySubscriptionCheckout,
  isInfinitePayConfigured
} from '../services/infinitepay.service';
import { getBelemDayBounds, parseBelemDateTime } from '../services/slots.service';
import {
  doesBookingBelongToMember,
  getActiveEquipe,
  getNormalizedEquipe,
  getOwnerMember,
  selectAvailableMemberForBooking
} from '../services/team.service';
import { savePushSubscription, sendPushToClient, sendPushToEndpoint } from '../services/push.service';
import { normalizeWhatsappBR } from '../utils/slug';

export const proPanelRouter = Router();

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^\d{2}:\d{2}$/;

function getTodayBelemYMD(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Belem',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

const updateStatusSchema = z.object({
  status: z.enum(['confirmado', 'concluido', 'cancelado', 'falta']),
  pagamento: z
    .object({
      metodo: z.enum(['pix', 'dinheiro', 'cartao']),
      valorPago: z.coerce.number().min(0).optional()
    })
    .optional()
});

const createBloqueioSchema = z.object({
  data: z.string().regex(dateRegex, 'Data inválida (YYYY-MM-DD)'),
  horaInicio: z.string().regex(timeRegex, 'Hora inicial inválida (HH:mm)'),
  horaFim: z.string().regex(timeRegex, 'Hora final inválida (HH:mm)'),
  motivo: z.string().trim().max(140).optional().default(''),
  membroEquipeId: z.string().trim().max(40).optional().nullable()
});

const addNotaSchema = z.object({
  texto: z.string().trim().min(2, 'Escreva uma nota').max(300)
});

const createManualBookingSchema = z.object({
  servicoId: z.string().min(1, 'Selecione um serviço'),
  membroEquipeId: z.string().trim().max(40).optional(),
  data: z.string().regex(dateRegex, 'Data inválida (YYYY-MM-DD)'),
  hora: z.string().regex(timeRegex, 'Horário inválido (HH:mm)'),
  nomeCliente: z.string().trim().min(2, 'Informe o nome da cliente').max(100),
  whatsappCliente: z.string().trim().min(10, 'Informe o WhatsApp com DDD'),
  status: z.enum(['confirmado', 'pendente']).optional().default('confirmado')
});

// 1. Agenda do dia ou intervalo
proPanelRouter.get('/agendamentos', async (req: AuthenticatedRequest, res, next) => {
  try {
    const dataParam = typeof req.query.data === 'string' && dateRegex.test(req.query.data)
      ? req.query.data
      : getTodayBelemYMD();

    let inicio: Date;
    let fim: Date;

    if (typeof req.query.inicio === 'string' && typeof req.query.fim === 'string') {
      inicio = new Date(req.query.inicio);
      fim = new Date(req.query.fim);
    } else {
      const bounds = getBelemDayBounds(dataParam);
      inicio = bounds.inicio;
      fim = bounds.fim;
    }

    const [agendamentosRaw, proDoc] = await Promise.all([
      AgendamentoModel.find({
        profissionalId: req.tenantId,
        dataHora: { $gte: inicio, $lte: fim }
      })
        .populate('clienteId', 'nome whatsapp faltas notas')
        .sort({ dataHora: 1 })
        .lean(),
      ProfissionalModel.findById(req.tenantId).select('nome fotoUrl equipe').lean()
    ]);

    const membroFiltro =
      typeof req.query.membroEquipeId === 'string' && req.query.membroEquipeId.trim()
        ? req.query.membroEquipeId.trim()
        : '';

    let agendamentos = agendamentosRaw;
    if (membroFiltro && membroFiltro !== 'todas' && proDoc) {
      const equipe = getNormalizedEquipe(proDoc);
      const owner = getOwnerMember(proDoc);
      const target = equipe.find((m) => m._id === membroFiltro);
      if (target) {
        agendamentos = agendamentosRaw.filter((a) =>
          doesBookingBelongToMember(a.membroEquipeId, target, owner._id)
        );
      }
    }

    res.json({ data: dataParam, agendamentos });
  } catch (err) {
    next(err);
  }
});

// 1.1 Encaixe manual rápido pela manicure (anti-conflito + isolamento tenant)
proPanelRouter.post('/agendamentos/manual', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = createManualBookingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Preencha cliente, WhatsApp, serviço, data e horário.'
      });
      return;
    }

    const profissional = await ProfissionalModel.findById(req.tenantId);
    if (!profissional) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Profissional não encontrada.' });
      return;
    }

    const { servicoId, membroEquipeId, data, hora, nomeCliente, status } = parsed.data;
    const whatsapp = normalizeWhatsappBR(parsed.data.whatsappCliente);
    if (whatsapp.length < 12) {
      res.status(400).json({
        error: 'INVALID_WHATSAPP',
        message: 'Informe um WhatsApp válido com DDD (ex: 91 99999-9999).'
      });
      return;
    }

    const servico = profissional.servicos.find((s) => String(s._id) === servicoId);
    if (!servico) {
      res.status(404).json({ error: 'SERVICE_NOT_FOUND', message: 'Serviço não encontrado.' });
      return;
    }

    const dataHora = parseBelemDateTime(data, hora);
    const dataFim = new Date(dataHora.getTime() + servico.duracaoMin * 60 * 1000);

    const activeMembers = getActiveEquipe(profissional);
    const ownerMember = getOwnerMember(profissional);
    const dayBounds = getBelemDayBounds(data);

    const [dayBookings, dayBloqueios] = await Promise.all([
      AgendamentoModel.find({
        profissionalId: profissional._id,
        status: { $in: ['pendente', 'confirmado'] },
        dataHora: { $lt: dayBounds.fim },
        dataFim: { $gt: dayBounds.inicio }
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

    const assignedMember = selectAvailableMemberForBooking({
      activeMembers,
      ownerId: ownerMember._id,
      requestedMemberId: membroEquipeId || ownerMember._id,
      start: dataHora,
      end: dataFim,
      dayBookings,
      dayBloqueios
    });

    if (!assignedMember) {
      res.status(409).json({
        error: 'SLOT_CONFLICT',
        message: 'Já existe um atendimento ou bloqueio nesse horário para esta profissional.'
      });
      return;
    }

    const now = new Date();
    let cliente = await ClienteModel.findOne({ profissionalId: profissional._id, whatsapp });
    if (!cliente) {
      cliente = await ClienteModel.create({
        profissionalId: profissional._id,
        nome: nomeCliente,
        whatsapp,
        consentimentoLGPD: { aceito: true, em: now }
      });
    } else if (cliente.nome !== nomeCliente) {
      cliente.nome = nomeCliente;
      await cliente.save();
    }

    const agendamento = await AgendamentoModel.create({
      profissionalId: profissional._id,
      membroEquipeId: assignedMember._id,
      membroEquipeNome: assignedMember.nome,
      clienteId: cliente._id,
      servicoSnapshot: {
        servicoId: String(servico._id),
        nome: servico.nome,
        duracaoMin: servico.duracaoMin,
        preco: servico.preco
      },
      dataHora,
      dataFim,
      status,
      origem: 'manual',
      tokenConfirmacao: crypto.randomBytes(24).toString('hex')
    });

    res.status(201).json({ agendamento });
  } catch (err) {
    next(err);
  }
});

// 2. Atualizar status do agendamento (confirmar / concluir + pagamento / falta / cancelar)
proPanelRouter.patch('/agendamentos/:id/status', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = updateStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Status ou dados de pagamento inválidos.'
      });
      return;
    }

    const agendamento = await AgendamentoModel.findOne({
      _id: req.params.id,
      profissionalId: req.tenantId
    });

    if (!agendamento) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Agendamento não encontrado.' });
      return;
    }

    const previousStatus = agendamento.status;
    const { status, pagamento } = parsed.data;
    agendamento.status = status;

    if (status === 'concluido') {
      const valorPago = pagamento?.valorPago ?? agendamento.servicoSnapshot.preco;
      const metodo = pagamento?.metodo ?? 'pix';
      agendamento.pagamento = {
        metodo,
        valorPago,
        registradoEm: new Date()
      };

      if (previousStatus !== 'concluido') {
        await ClienteModel.updateOne(
          { _id: agendamento.clienteId, profissionalId: req.tenantId },
          {
            $inc: { totalGasto: valorPago },
            $set: { ultimaVisita: agendamento.dataHora }
          }
        );
      }
    }

    if (status === 'falta' && previousStatus !== 'falta') {
      await ClienteModel.updateOne(
        { _id: agendamento.clienteId, profissionalId: req.tenantId },
        { $inc: { faltas: 1 } }
      );
    }

    await agendamento.save();

    // Dispara push para a cliente quando a profissional confirma ou cancela
    if (status === 'confirmado' || status === 'cancelado') {
      const cli = await ClienteModel.findById(agendamento.clienteId).select('whatsapp').lean();
      if (cli?.whatsapp) {
        await sendPushToClient(cli.whatsapp, {
          title: status === 'confirmado' ? 'Horário confirmado!' : 'Agendamento cancelado',
          body:
            status === 'confirmado'
              ? `Seu horário de ${agendamento.servicoSnapshot.nome} foi confirmado.`
              : `Seu horário de ${agendamento.servicoSnapshot.nome} foi cancelado pela profissional.`,
          url: `/agendamento/${agendamento.tokenConfirmacao}`
        });
      }
    }

    res.json({ agendamento });
  } catch (err) {
    next(err);
  }
});

// 10. Avaliações recebidas (para gerar Card 5★ pro Status) + Meta do Sistema (Aviso Global & Indique e Ganhe)
proPanelRouter.get('/avaliacoes', async (req: AuthenticatedRequest, res, next) => {
  try {
    const avaliacoes = await AvaliacaoModel.find({ profissionalId: req.tenantId })
      .sort({ createdAt: -1 })
      .limit(12)
      .lean();
    res.json({ avaliacoes });
  } catch (err) {
    next(err);
  }
});

proPanelRouter.get('/sistema/meta', async (req: AuthenticatedRequest, res, next) => {
  try {
    const [sysCfg, pro] = await Promise.all([
      getSystemConfig(),
      ProfissionalModel.findById(req.tenantId)
        .select('totalIndicacoesConvertidas slug')
        .lean()
    ]);
    res.json({
      avisoGlobalAtivo: sysCfg.avisoGlobalAtivo,
      avisoGlobalTexto: sysCfg.avisoGlobalTexto,
      indicacaoAtiva: sysCfg.indicacaoAtiva,
      diasBonusIndicacao: sysCfg.diasBonusIndicacao,
      suporteWhatsapp: sysCfg.suporteWhatsapp,
      totalIndicacoesConvertidas: pro?.totalIndicacoesConvertidas || 0
    });
  } catch (err) {
    next(err);
  }
});

// 2.1 Confirmar recebimento do Sinal Pix (RF46)
proPanelRouter.patch('/agendamentos/:id/sinal', async (req: AuthenticatedRequest, res, next) => {
  try {
    const agendamento = await AgendamentoModel.findOne({
      _id: req.params.id,
      profissionalId: req.tenantId
    });

    if (!agendamento || !agendamento.sinalPix) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Sinal Pix não encontrado neste agendamento.' });
      return;
    }

    agendamento.sinalPix.status = 'confirmado';
    agendamento.sinalPix.confirmadoEm = new Date();
    if (agendamento.status === 'pendente') {
      agendamento.status = 'confirmado';
    }

    await agendamento.save();

    // Dispara push para a cliente avisando que o Sinal Pix foi confirmado
    const cli = await ClienteModel.findById(agendamento.clienteId).select('whatsapp').lean();
    if (cli?.whatsapp) {
      await sendPushToClient(cli.whatsapp, {
        title: 'Sinal Pix confirmado!',
        body: `Seu sinal de R$ ${agendamento.sinalPix.valor.toFixed(2)} para ${agendamento.servicoSnapshot.nome} foi confirmado.`,
        url: `/agendamento/${agendamento.tokenConfirmacao}`
      });
    }

    res.json({ agendamento });
  } catch (err) {
    next(err);
  }
});

// 10. Avaliações recebidas (para gerar Card 5★ pro Status) + Meta do Sistema (Aviso Global & Indique e Ganhe)
proPanelRouter.get('/avaliacoes', async (req: AuthenticatedRequest, res, next) => {
  try {
    const avaliacoes = await AvaliacaoModel.find({ profissionalId: req.tenantId })
      .sort({ createdAt: -1 })
      .limit(12)
      .lean();
    res.json({ avaliacoes });
  } catch (err) {
    next(err);
  }
});

proPanelRouter.get('/sistema/meta', async (req: AuthenticatedRequest, res, next) => {
  try {
    const [sysCfg, pro] = await Promise.all([
      getSystemConfig(),
      ProfissionalModel.findById(req.tenantId)
        .select('totalIndicacoesConvertidas slug')
        .lean()
    ]);
    res.json({
      avisoGlobalAtivo: sysCfg.avisoGlobalAtivo,
      avisoGlobalTexto: sysCfg.avisoGlobalTexto,
      indicacaoAtiva: sysCfg.indicacaoAtiva,
      diasBonusIndicacao: sysCfg.diasBonusIndicacao,
      suporteWhatsapp: sysCfg.suporteWhatsapp,
      totalIndicacoesConvertidas: pro?.totalIndicacoesConvertidas || 0
    });
  } catch (err) {
    next(err);
  }
});

// 3. Caixa do dia (RF26 / RF28)
proPanelRouter.get('/financeiro/hoje', async (req: AuthenticatedRequest, res, next) => {
  try {
    const dataParam = typeof req.query.data === 'string' && dateRegex.test(req.query.data)
      ? req.query.data
      : getTodayBelemYMD();

    const { inicio, fim } = getBelemDayBounds(dataParam);

    const [concluidos, previstos] = await Promise.all([
      AgendamentoModel.find({
        profissionalId: req.tenantId,
        status: 'concluido',
        dataHora: { $gte: inicio, $lte: fim }
      })
        .select('pagamento servicoSnapshot')
        .lean(),
      AgendamentoModel.find({
        profissionalId: req.tenantId,
        status: { $in: ['pendente', 'confirmado'] },
        dataHora: { $gte: inicio, $lte: fim }
      })
        .select('servicoSnapshot')
        .lean()
    ]);

    const resumo = {
      data: dataParam,
      totalConcluidos: concluidos.length,
      totalGeral: 0,
      totalPrevisto: previstos.reduce((acc, item) => acc + (item.servicoSnapshot?.preco ?? 0), 0),
      porMetodo: {
        pix: 0,
        dinheiro: 0,
        cartao: 0
      }
    };

    for (const item of concluidos) {
      const valor = item.pagamento?.valorPago ?? item.servicoSnapshot.preco ?? 0;
      const metodo = item.pagamento?.metodo ?? 'pix';
      resumo.totalGeral += valor;
      resumo.porMetodo[metodo] += valor;
    }

    res.json({ caixa: resumo });
  } catch (err) {
    next(err);
  }
});

// 4. Bloqueios manuais (RF09)
proPanelRouter.get('/bloqueios', async (req: AuthenticatedRequest, res, next) => {
  try {
    const bloqueios = await BloqueioAgendaModel.find({
      profissionalId: req.tenantId,
      fim: { $gte: new Date() }
    })
      .sort({ inicio: 1 })
      .limit(50)
      .lean();

    res.json({ bloqueios });
  } catch (err) {
    next(err);
  }
});

proPanelRouter.post('/bloqueios', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = createBloqueioSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Informe data, hora de início e hora de fim.'
      });
      return;
    }

    const inicio = parseBelemDateTime(parsed.data.data, parsed.data.horaInicio);
    const fim = parseBelemDateTime(parsed.data.data, parsed.data.horaFim);

    if (inicio >= fim) {
      res.status(400).json({
        error: 'INVALID_RANGE',
        message: 'O horário de fim precisa ser maior que o de início.'
      });
      return;
    }

    let membroEquipeId: string | null = null;
    let membroEquipeNome = '';
    if (parsed.data.membroEquipeId && parsed.data.membroEquipeId !== 'todos') {
      const proDoc = await ProfissionalModel.findById(req.tenantId)
        .select('nome fotoUrl equipe')
        .lean();
      if (proDoc) {
        const equipe = getNormalizedEquipe(proDoc);
        const found = equipe.find((m) => m._id === parsed.data.membroEquipeId);
        if (found) {
          membroEquipeId = found._id;
          membroEquipeNome = found.nome;
        }
      }
    }

    const bloqueio = await BloqueioAgendaModel.create({
      profissionalId: req.tenantId,
      membroEquipeId,
      membroEquipeNome: membroEquipeNome || undefined,
      inicio,
      fim,
      motivo: parsed.data.motivo || undefined
    });

    res.status(201).json({ bloqueio });
  } catch (err) {
    next(err);
  }
});

proPanelRouter.delete('/bloqueios/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const deleted = await BloqueioAgendaModel.findOneAndDelete({
      _id: req.params.id,
      profissionalId: req.tenantId
    });

    if (!deleted) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Bloqueio não encontrado.' });
      return;
    }

    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

// 5. Carteira de clientes isolada + Notas + Exportação LGPD (RF21, RF22, RF23, RF25)
proPanelRouter.get('/clientes', async (req: AuthenticatedRequest, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const filter: Record<string, unknown> = { profissionalId: req.tenantId };

    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { nome: { $regex: escaped, $options: 'i' } },
        { whatsapp: { $regex: escaped, $options: 'i' } }
      ];
    }

    const clientes = await ClienteModel.find(filter)
      .sort({ ultimaVisita: -1, createdAt: -1 })
      .limit(200)
      .lean();

    res.json({ clientes });
  } catch (err) {
    next(err);
  }
});

proPanelRouter.get('/clientes/export/lgpd', async (req: AuthenticatedRequest, res, next) => {
  try {
    const [profissional, clientes, agendamentos] = await Promise.all([
      ProfissionalModel.findById(req.tenantId).select('nome nomeFantasia slug bairro whatsapp').lean(),
      ClienteModel.find({ profissionalId: req.tenantId }).lean(),
      AgendamentoModel.find({ profissionalId: req.tenantId }).sort({ dataHora: -1 }).lean()
    ]);

    res.setHeader('Content-Disposition', 'attachment; filename="carteira-dondoca-lgpd.json"');
    res.json({
      exportadoEm: new Date().toISOString(),
      controladora: profissional,
      totalClientes: clientes.length,
      totalAgendamentos: agendamentos.length,
      clientes,
      agendamentos
    });
  } catch (err) {
    next(err);
  }
});

proPanelRouter.get('/clientes/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const cliente = await ClienteModel.findOne({
      _id: req.params.id,
      profissionalId: req.tenantId
    }).lean();

    if (!cliente) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Cliente não encontrada.' });
      return;
    }

    const historico = await AgendamentoModel.find({
      profissionalId: req.tenantId,
      clienteId: cliente._id
    })
      .sort({ dataHora: -1 })
      .limit(20)
      .lean();

    res.json({ cliente, historico });
  } catch (err) {
    next(err);
  }
});

proPanelRouter.post('/clientes/:id/notas', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = addNotaSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Escreva uma nota válida.' });
      return;
    }

    const cliente = await ClienteModel.findOneAndUpdate(
      { _id: req.params.id, profissionalId: req.tenantId },
      { $push: { notas: { texto: parsed.data.texto, criadoEm: new Date() } } },
      { new: true }
    );

    if (!cliente) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Cliente não encontrada.' });
      return;
    }

    res.status(201).json({ cliente });
  } catch (err) {
    next(err);
  }
});

// 6. Inscrição Web Push da Empreendedora
const pushSubSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1)
  })
});

proPanelRouter.post('/push/subscribe', async (req: AuthenticatedRequest, res, next) => {
  try {
    const rawSub = req.body?.subscription ?? req.body;
    const parsed = pushSubSchema.safeParse(rawSub);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Inscrição push inválida.' });
      return;
    }

    const { isNew } = await savePushSubscription({
      ownerType: 'pro',
      profissionalId: req.tenantId,
      endpoint: parsed.data.endpoint,
      keys: parsed.data.keys,
      userAgent: req.headers['user-agent']
    });

    const isStandalone = Boolean(req.body?.standalone);
    if (isNew && !isStandalone) {
      void sendPushToEndpoint(parsed.data.endpoint, parsed.data.keys, {
        title: 'Instale o App Dondocca na sua tela!',
        body: 'Toque aqui para adicionar o ícone na tela inicial e abrir sua agenda em 1 toque.',
        url: '/painel?instalar=1',
        tag: 'dondocca-pwa-install-pro'
      });
    }

    res.status(201).json({ subscribed: true });
  } catch (err) {
    next(err);
  }
});

// 7. Assinatura InfinitePay (Status, Checkout e Verificação server-to-server)
proPanelRouter.get('/assinatura/status', async (req: AuthenticatedRequest, res, next) => {
  try {
    const [pro, pagamentos, sysCfg] = await Promise.all([
      ProfissionalModel.findById(req.tenantId)
        .select('statusAssinatura trialTerminaEm assinaturaValidaAte totalIndicacoesConvertidas')
        .lean(),
      AssinaturaPagamentoModel.find({ profissionalId: req.tenantId })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      getSystemConfig()
    ]);

    if (!pro) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Profissional não encontrada.' });
      return;
    }

    res.json({
      infinitePayEnabled: isInfinitePayConfigured(),
      precoCentavos: sysCfg.precoAssinaturaCentavos,
      statusAssinatura: pro.statusAssinatura,
      trialTerminaEm: pro.trialTerminaEm,
      assinaturaValidaAte: pro.assinaturaValidaAte,
      totalIndicacoesConvertidas: pro.totalIndicacoesConvertidas || 0,
      pagamentos: pagamentos.map((p) => ({
        orderNsu: p.orderNsu,
        valorCentavos: p.valorCentavos,
        diasAcesso: p.diasAcesso,
        status: p.status,
        pagoEm: p.pagoEm,
        createdAt: p.createdAt
      }))
    });
  } catch (err) {
    next(err);
  }
});

proPanelRouter.post('/assinatura/checkout', async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!isInfinitePayConfigured()) {
      res.status(503).json({
        error: 'INFINITEPAY_NOT_CONFIGURED',
        message: 'Pagamento online InfinitePay ainda não configurado pelo administrador.'
      });
      return;
    }

    const pro = await ProfissionalModel.findById(req.tenantId)
      .select('nome nomeFantasia whatsapp')
      .lean();
    if (!pro) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Profissional não encontrada.' });
      return;
    }

    const checkout = await createInfinitePaySubscriptionCheckout({
      profissionalId: String(req.tenantId),
      nome: pro.nome || pro.nomeFantasia,
      whatsapp: pro.whatsapp
    });

    res.status(201).json(checkout);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro ao comunicar com a InfinitePay.';
    res.status(502).json({ error: 'INFINITEPAY_ERROR', message: msg });
  }
});

proPanelRouter.post('/assinatura/verificar', async (req: AuthenticatedRequest, res, next) => {
  try {
    const orderNsuParam = typeof req.body?.orderNsu === 'string' ? req.body.orderNsu.trim() : '';
    const transactionNsu =
      typeof req.body?.transactionNsu === 'string' ? req.body.transactionNsu.trim() : undefined;
    const slug = typeof req.body?.slug === 'string' ? req.body.slug.trim() : undefined;

    let targetOrderNsu = orderNsuParam;
    if (!targetOrderNsu) {
      const lastPending = await AssinaturaPagamentoModel.findOne({
        profissionalId: req.tenantId,
        status: 'pendente'
      })
        .sort({ createdAt: -1 })
        .lean();
      if (!lastPending) {
        res.json({ confirmed: false, message: 'Nenhum pagamento pendente encontrado.' });
        return;
      }
      targetOrderNsu = lastPending.orderNsu;
    } else {
      // Garantir isolamento multi-tenant: orderNsu pertence à profissional autenticada
      const owns = await AssinaturaPagamentoModel.exists({
        profissionalId: req.tenantId,
        orderNsu: targetOrderNsu
      });
      if (!owns) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Pedido de assinatura não encontrado.' });
        return;
      }
    }

    const result = await confirmSubscriptionPayment({
      orderNsu: targetOrderNsu,
      transactionNsu,
      slug
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

// 8. Relatório Financeiro Semanal e Mensal + Serviço Mais Vendido
proPanelRouter.get('/financeiro/resumo', async (req: AuthenticatedRequest, res, next) => {
  try {
    const hojeYMD = getTodayBelemYMD();
    const { fim: fimHoje } = getBelemDayBounds(hojeYMD);
    const inicio7d = new Date(fimHoje.getTime() - 7 * 24 * 60 * 60 * 1000 + 1);
    const inicioMesYMD = `${hojeYMD.slice(0, 7)}-01`;
    const { inicio: inicioMes } = getBelemDayBounds(inicioMesYMD);

    const [concluidos7d, concluidosMes] = await Promise.all([
      AgendamentoModel.find({
        profissionalId: req.tenantId,
        status: 'concluido',
        dataHora: { $gte: inicio7d, $lte: fimHoje }
      })
        .select('servicoSnapshot pagamento')
        .lean(),
      AgendamentoModel.find({
        profissionalId: req.tenantId,
        status: 'concluido',
        dataHora: { $gte: inicioMes, $lte: fimHoje }
      })
        .select('servicoSnapshot pagamento')
        .lean()
    ]);

    const summarize = (list: typeof concluidosMes) => {
      let totalRecebido = 0;
      const porServico = new Map<string, { nome: string; qtd: number; valor: number }>();

      for (const item of list) {
        const valor = item.pagamento?.valorPago ?? item.servicoSnapshot.preco;
        totalRecebido += valor;
        const nome = item.servicoSnapshot.nome;
        const prev = porServico.get(nome) || { nome, qtd: 0, valor: 0 };
        prev.qtd += 1;
        prev.valor += valor;
        porServico.set(nome, prev);
      }

      const ranking = Array.from(porServico.values()).sort((a, b) => b.qtd - a.qtd || b.valor - a.valor);
      const servicoCampeao = ranking[0] || null;

      return {
        totalRecebido,
        atendimentos: list.length,
        ticketMedio: list.length > 0 ? Math.round((totalRecebido / list.length) * 100) / 100 : 0,
        servicoCampeao
      };
    };

    res.json({
      semana: summarize(concluidos7d),
      mes: summarize(concluidosMes)
    });
  } catch (err) {
    next(err);
  }
});

// 9. Reagendamento em 1 clique pela empreendedora
const proRescheduleSchema = z.object({
  data: z.string().regex(dateRegex, 'Data inválida (YYYY-MM-DD)'),
  hora: z.string().regex(timeRegex, 'Hora inválida (HH:MM)')
});

proPanelRouter.patch('/agendamentos/:id/reagendar', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = proRescheduleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Informe nova data e horário válidos.' });
      return;
    }

    const agendamento = await AgendamentoModel.findOne({
      _id: req.params.id,
      profissionalId: req.tenantId
    });
    if (!agendamento) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Agendamento não encontrado.' });
      return;
    }

    if (!['pendente', 'confirmado'].includes(agendamento.status)) {
      res.status(400).json({
        error: 'INVALID_STATUS',
        message: 'Apenas agendamentos pendentes ou confirmados podem ser reagendados.'
      });
      return;
    }

    const dataHora = parseBelemDateTime(parsed.data.data, parsed.data.hora);
    const dataFim = new Date(dataHora.getTime() + agendamento.servicoSnapshot.duracaoMin * 60 * 1000);

    const proDoc = await ProfissionalModel.findById(req.tenantId)
      .select('nome fotoUrl equipe')
      .lean();
    const activeMembers = proDoc ? getActiveEquipe(proDoc) : [];
    const ownerMember = proDoc ? getOwnerMember(proDoc) : { _id: 'owner', nome: 'Proprietária', cargo: '', fotoUrl: '', ativo: true, isProprietaria: true };
    const dayBounds = getBelemDayBounds(parsed.data.data);

    const [dayBookings, dayBloqueios] = await Promise.all([
      AgendamentoModel.find({
        _id: { $ne: agendamento._id },
        profissionalId: req.tenantId,
        status: { $in: ['pendente', 'confirmado'] },
        dataHora: { $lt: dayBounds.fim },
        dataFim: { $gt: dayBounds.inicio }
      })
        .select('dataHora dataFim membroEquipeId')
        .lean(),
      BloqueioAgendaModel.find({
        profissionalId: req.tenantId,
        inicio: { $lt: dayBounds.fim },
        fim: { $gt: dayBounds.inicio }
      })
        .select('inicio fim membroEquipeId')
        .lean()
    ]);

    const selected = selectAvailableMemberForBooking({
      activeMembers: activeMembers.length > 0 ? activeMembers : [ownerMember],
      ownerId: ownerMember._id,
      requestedMemberId: agendamento.membroEquipeId || ownerMember._id,
      start: dataHora,
      end: dataFim,
      dayBookings,
      dayBloqueios
    });

    if (!selected) {
      res.status(409).json({
        error: 'SLOT_CONFLICT',
        message: 'Já existe outro atendimento ou bloqueio nesse horário para esta profissional.'
      });
      return;
    }

    agendamento.dataHora = dataHora;
    agendamento.dataFim = dataFim;
    agendamento.lembretesEnviados.lembrete2h = undefined;
    agendamento.lembretesEnviados.lembrete24h = undefined;
    await agendamento.save();

    const cli = await ClienteModel.findById(agendamento.clienteId).select('whatsapp').lean();
    if (cli?.whatsapp) {
      await sendPushToClient(cli.whatsapp, {
        title: 'Seu horário foi reagendado',
        body: `${agendamento.servicoSnapshot.nome} foi movido para ${parsed.data.data.split('-').reverse().join('/')} às ${parsed.data.hora}.`,
        url: `/agendamento/${agendamento.tokenConfirmacao}`
      });
    }

    res.json({ agendamento });
  } catch (err) {
    next(err);
  }
});

// 10. Avaliações recebidas (para gerar Card 5★ pro Status) + Meta do Sistema (Aviso Global & Indique e Ganhe)
proPanelRouter.get('/avaliacoes', async (req: AuthenticatedRequest, res, next) => {
  try {
    const avaliacoes = await AvaliacaoModel.find({ profissionalId: req.tenantId })
      .sort({ createdAt: -1 })
      .limit(12)
      .lean();
    res.json({ avaliacoes });
  } catch (err) {
    next(err);
  }
});

proPanelRouter.get('/sistema/meta', async (req: AuthenticatedRequest, res, next) => {
  try {
    const [sysCfg, pro] = await Promise.all([
      getSystemConfig(),
      ProfissionalModel.findById(req.tenantId)
        .select('totalIndicacoesConvertidas slug')
        .lean()
    ]);
    res.json({
      avisoGlobalAtivo: sysCfg.avisoGlobalAtivo,
      avisoGlobalTexto: sysCfg.avisoGlobalTexto,
      indicacaoAtiva: sysCfg.indicacaoAtiva,
      diasBonusIndicacao: sysCfg.diasBonusIndicacao,
      suporteWhatsapp: sysCfg.suporteWhatsapp,
      totalIndicacoesConvertidas: pro?.totalIndicacoesConvertidas || 0
    });
  } catch (err) {
    next(err);
  }
});


// 11. Aba "Detalhes": Grade Semanal + Raio-X 30 dias + Checklist de Saúde + Assinatura
function getMondayOfWeekYMD(referenceYMD: string): string {
  const ref = new Date(`${referenceYMD}T12:00:00-03:00`);
  const dow = ref.getUTCDay(); // 0 = Dom, 1 = Seg ...
  const diffToMonday = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(ref.getTime() + diffToMonday * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Belem',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(monday);
}

proPanelRouter.get('/detalhes', async (req: AuthenticatedRequest, res, next) => {
  try {
    const hojeYMD = getTodayBelemYMD();
    const rawSemana =
      typeof req.query.semanaInicio === 'string' && dateRegex.test(req.query.semanaInicio)
        ? req.query.semanaInicio
        : getMondayOfWeekYMD(hojeYMD);

    const { inicio: inicioSemana } = getBelemDayBounds(rawSemana);
    const fimSemana = new Date(inicioSemana.getTime() + 7 * 24 * 60 * 60 * 1000 - 1);
    const now = new Date();
    const trintaDiasAtras = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [pro, agendamentosSemana, bloqueiosSemana, agendamentos30d, pagamentos] =
      await Promise.all([
        ProfissionalModel.findById(req.tenantId)
          .select(
            'nomeFantasia slug fotoUrl bio servicos horariosFuncionamento portfolio configAgenda whatsappConexao statusAssinatura trialTerminaEm assinaturaValidaAte totalIndicacoesConvertidas notaMedia totalAvaliacoes'
          )
          .lean(),
        AgendamentoModel.find({
          profissionalId: req.tenantId,
          status: { $ne: 'cancelado' },
          dataHora: { $gte: inicioSemana, $lte: fimSemana }
        })
          .populate('clienteId', 'nome whatsapp')
          .sort({ dataHora: 1 })
          .lean(),
        BloqueioAgendaModel.find({
          profissionalId: req.tenantId,
          inicio: { $lte: fimSemana },
          fim: { $gte: inicioSemana }
        })
          .sort({ inicio: 1 })
          .lean(),
        AgendamentoModel.find({
          profissionalId: req.tenantId,
          dataHora: { $gte: trintaDiasAtras, $lte: now }
        })
          .select('status dataHora servicoSnapshot pagamento')
          .lean(),
        AssinaturaPagamentoModel.find({ profissionalId: req.tenantId })
          .sort({ createdAt: -1 })
          .limit(5)
          .select('orderNsu valorCentavos diasAcesso status pagoEm createdAt captureMethod')
          .lean()
      ]);

    if (!pro) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Profissional não encontrada.' });
      return;
    }

    // Raio-X dos últimos 30 dias
    let concluidos = 0;
    let faltas = 0;
    let cancelados = 0;
    let faturamento30d = 0;
    const servicosMap = new Map<string, { nome: string; qtd: number; valor: number }>();
    const diasSemanaCount = [0, 0, 0, 0, 0, 0, 0];
    const turnosCount = { manha: 0, tarde: 0, noite: 0 };

    for (const ag of agendamentos30d) {
      if (ag.status === 'concluido') {
        concluidos += 1;
        const valor = ag.pagamento?.valorPago ?? ag.servicoSnapshot.preco;
        faturamento30d += valor;
        const nome = ag.servicoSnapshot.nome;
        const cur = servicosMap.get(nome) || { nome, qtd: 0, valor: 0 };
        cur.qtd += 1;
        cur.valor += valor;
        servicosMap.set(nome, cur);

        const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Belem' }).format(
          ag.dataHora
        );
        const dow = new Date(`${ymd}T12:00:00-03:00`).getUTCDay();
        diasSemanaCount[dow] += 1;

        const horaNum = Number(
          new Intl.DateTimeFormat('en-GB', {
            timeZone: 'America/Belem',
            hour: '2-digit',
            hour12: false
          }).format(ag.dataHora)
        );
        if (horaNum < 12) turnosCount.manha += 1;
        else if (horaNum < 18) turnosCount.tarde += 1;
        else turnosCount.noite += 1;
      } else if (ag.status === 'falta') {
        faltas += 1;
      } else if (ag.status === 'cancelado') {
        cancelados += 1;
      }
    }

    const baseComparecimento = concluidos + faltas;
    const taxaComparecimentoPct =
      baseComparecimento > 0 ? Math.round((concluidos / baseComparecimento) * 100) : 100;

    const topServicos = Array.from(servicosMap.values())
      .sort((a, b) => b.valor - a.valor || b.qtd - a.qtd)
      .slice(0, 5);

    const DIAS_NOMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
    let bestDowIdx = -1;
    let bestDowCount = 0;
    diasSemanaCount.forEach((cnt, idx) => {
      if (cnt > bestDowCount) {
        bestDowCount = cnt;
        bestDowIdx = idx;
      }
    });

    const turnoPico =
      concluidos === 0
        ? null
        : turnosCount.tarde >= turnosCount.manha && turnosCount.tarde >= turnosCount.noite
          ? 'Tarde (12h–18h)'
          : turnosCount.manha >= turnosCount.noite
            ? 'Manhã (até 12h)'
            : 'Noite (após 18h)';

    const horariosObj = (pro.horariosFuncionamento || {}) as Record<string, { ativo?: boolean }>;
    const temHorarios = Object.values(horariosObj).some((d) => Boolean(d?.ativo));

    res.json({
      semanaInicio: rawSemana,
      agendamentosSemana: agendamentosSemana.map((a) => ({
        _id: String(a._id),
        dataHora: a.dataHora,
        dataFim: a.dataFim,
        status: a.status,
        servicoNome: a.servicoSnapshot.nome,
        preco: a.servicoSnapshot.preco,
        duracaoMin: a.servicoSnapshot.duracaoMin,
        clienteNome: (a.clienteId as unknown as { nome?: string } | null)?.nome || 'Cliente'
      })),
      bloqueiosSemana: bloqueiosSemana.map((b) => ({
        _id: String(b._id),
        inicio: b.inicio,
        fim: b.fim,
        motivo: b.motivo
      })),
      performance30d: {
        concluidos,
        faltas,
        cancelados,
        faturamento30d,
        taxaComparecimentoPct,
        topServicos,
        diaPico: bestDowIdx >= 0 ? DIAS_NOMES[bestDowIdx] : null,
        turnoPico
      },
      checklist: {
        temServicos: (pro.servicos || []).some((s) => s.ativo),
        temHorarios,
        temFoto: Boolean(pro.fotoUrl?.trim()),
        temBio: Boolean(pro.bio?.trim()),
        qtdPortfolio: (pro.portfolio || []).length,
        temChavePix: Boolean(pro.configAgenda?.chavePix?.trim()),
        whatsappConectado: pro.whatsappConexao?.status === 'conectado',
        notaMedia: pro.notaMedia || 0,
        totalAvaliacoes: pro.totalAvaliacoes || 0
      },
      conta: {
        statusAssinatura: pro.statusAssinatura,
        trialTerminaEm: pro.trialTerminaEm,
        assinaturaValidaAte: pro.assinaturaValidaAte,
        totalIndicacoesConvertidas: pro.totalIndicacoesConvertidas || 0,
        modoAusenteAte: pro.configAgenda?.modoAusenteAte || null,
        pagamentos
      }
    });
  } catch (err) {
    next(err);
  }
});

// 12. Modo Férias / Pausar Agenda em 1 toque
proPanelRouter.patch('/pausa-agenda', async (req: AuthenticatedRequest, res, next) => {
  try {
    const modoAusenteAte = req.body?.modoAusenteAte;
    let parsedDate: Date | null = null;
    if (typeof modoAusenteAte === 'string' && modoAusenteAte.trim()) {
      const candidate = new Date(
        dateRegex.test(modoAusenteAte.trim())
          ? `${modoAusenteAte.trim()}T23:59:59-03:00`
          : modoAusenteAte.trim()
      );
      if (Number.isNaN(candidate.getTime())) {
        res.status(400).json({ error: 'INVALID_DATE', message: 'Data de pausa inválida.' });
        return;
      }
      parsedDate = candidate;
    }

    const updated = await ProfissionalModel.findByIdAndUpdate(
      req.tenantId,
      parsedDate
        ? { $set: { 'configAgenda.modoAusenteAte': parsedDate } }
        : { $unset: { 'configAgenda.modoAusenteAte': 1 } },
      { new: true }
    )
      .select('configAgenda.modoAusenteAte')
      .lean();

    res.json({
      modoAusenteAte: updated?.configAgenda?.modoAusenteAte || null
    });
  } catch (err) {
    next(err);
  }
});
