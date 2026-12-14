import cron from 'node-cron';
import { env } from '../config/env';
import { AgendamentoModel } from '../models/Agendamento';
import { ClienteModel } from '../models/Cliente';
import { MensagemLogModel } from '../models/MensagemLog';
import { ProfissionalModel } from '../models/Profissional';
import { formatBelemDateTimePtBR, getBelemDayBounds } from '../services/slots.service';
import { sendPushToClient, sendPushToPro } from '../services/push.service';
import { getSystemConfig } from '../models/SystemConfig';
import { evaluateTrialMilestone } from '../services/trial.service';
import { sendAndLogWhatsApp } from '../services/whatsapp.service';

let isRunningExpiration = false;
let isRunningReminders = false;
let isRunningTrial = false;
let isRunningReviews = false;
let isRunningRenewal = false;
let isRunningUrgent = false;
let isRunningMorning = false;
let isRunningEvening = false;
let isRunningWinback = false;

export async function runExpirationJob(now = new Date()): Promise<number> {
  if (isRunningExpiration) return 0;
  isRunningExpiration = true;

  try {
    const expiredList = await AgendamentoModel.find({
      status: 'pendente',
      expiraConfirmacaoEm: { $lte: now }
    })
      .select('_id profissionalId clienteId dataHora servicoSnapshot')
      .limit(50);

    let processed = 0;

    for (const item of expiredList) {
      const updated = await AgendamentoModel.findOneAndUpdate(
        { _id: item._id, status: 'pendente' },
        {
          $set: {
            status: 'cancelado',
            motivoCancelamento: 'expirado_sem_confirmacao'
          }
        },
        { new: true }
      );

      if (!updated) continue;
      processed += 1;

      const [pro, cli] = await Promise.all([
        ProfissionalModel.findById(updated.profissionalId).select('nomeFantasia whatsapp').lean(),
        ClienteModel.findById(updated.clienteId).select('nome').lean()
      ]);

      if (pro?.whatsapp) {
        const dataFormatada = formatBelemDateTimePtBR(updated.dataHora);
        await sendAndLogWhatsApp({
          profissionalId: updated.profissionalId,
          agendamentoId: updated._id,
          to: pro.whatsapp,
          tipo: 'expiracao_slot',
          templateName: 'aviso_expiracao_slot',
          text: `Aviso da sua agenda (${pro.nomeFantasia}): ${cli?.nome || 'Uma cliente'} não confirmou ${updated.servicoSnapshot.nome} de ${dataFormatada} dentro do prazo. O horário voltou a ficar livre!`
        });
      }
    }

    return processed;
  } finally {
    isRunningExpiration = false;
  }
}

export async function runRemindersJob(now = new Date()): Promise<{ sent2h: number; sent24h: number }> {
  if (isRunningReminders) return { sent2h: 0, sent24h: 0 };
  isRunningReminders = true;

  try {
    let sent2h = 0;
    let sent24h = 0;

    // Janela 2h antes (com margem de segurança para RNF04 ±2 min e resiliência de cold start)
    const min2h = new Date(now.getTime() + 60 * 60 * 1000);
    const max2h = new Date(now.getTime() + 122 * 60 * 1000);

    const due2h = await AgendamentoModel.find({
      status: 'confirmado',
      dataHora: { $gte: min2h, $lte: max2h },
      'lembretesEnviados.lembrete2h': null
    })
      .select('_id')
      .limit(50)
      .lean();

    for (const candidate of due2h) {
      const locked = await AgendamentoModel.findOneAndUpdate(
        {
          _id: candidate._id,
          status: 'confirmado',
          'lembretesEnviados.lembrete2h': null
        },
        { $set: { 'lembretesEnviados.lembrete2h': now } },
        { new: true }
      );

      if (!locked) continue;

      const [pro, cli] = await Promise.all([
        ProfissionalModel.findById(locked.profissionalId).select('nomeFantasia bairro').lean(),
        ClienteModel.findById(locked.clienteId).select('nome whatsapp').lean()
      ]);

      if (pro && cli?.whatsapp) {
        const dataFormatada = formatBelemDateTimePtBR(locked.dataHora);
        await sendAndLogWhatsApp({
          profissionalId: locked.profissionalId,
          agendamentoId: locked._id,
          to: cli.whatsapp,
          tipo: 'lembrete_2h',
          templateName: 'lembrete_2h',
          templateParams: [cli.nome, pro.nomeFantasia, locked.servicoSnapshot.nome, dataFormatada],
          text: `Oi ${cli.nome}! Aqui é da agenda da ${pro.nomeFantasia}. Lembrete: seu horário de ${locked.servicoSnapshot.nome} é hoje (${dataFormatada}). Te esperamos!`
        });
        await sendPushToClient(cli.whatsapp, {
          title: `Lembrete: ${pro.nomeFantasia} daqui a 2h!`,
          body: `${locked.servicoSnapshot.nome} hoje às ${dataFormatada}.`,
          url: `/agendamento/${locked.tokenConfirmacao}`
        });
        sent2h += 1;
      }
    }

    // Janela 24h antes (apenas para manicures com lembrete24hAtivo = true)
    const min24h = new Date(now.getTime() + 23 * 60 * 60 * 1000);
    const max24h = new Date(now.getTime() + 24 * 60 * 60 * 1000 + 5 * 60 * 1000);

    const due24h = await AgendamentoModel.find({
      status: 'confirmado',
      dataHora: { $gte: min24h, $lte: max24h },
      'lembretesEnviados.lembrete24h': null
    })
      .select('_id profissionalId')
      .limit(50)
      .lean();

    for (const candidate of due24h) {
      const pro = await ProfissionalModel.findById(candidate.profissionalId)
        .select('nomeFantasia configAgenda')
        .lean();

      if (!pro?.configAgenda?.lembrete24hAtivo) continue;

      const locked = await AgendamentoModel.findOneAndUpdate(
        {
          _id: candidate._id,
          status: 'confirmado',
          'lembretesEnviados.lembrete24h': null
        },
        { $set: { 'lembretesEnviados.lembrete24h': now } },
        { new: true }
      );

      if (!locked) continue;

      const cli = await ClienteModel.findById(locked.clienteId).select('nome whatsapp').lean();
      if (cli?.whatsapp) {
        const dataFormatada = formatBelemDateTimePtBR(locked.dataHora);
        await sendAndLogWhatsApp({
          profissionalId: locked.profissionalId,
          agendamentoId: locked._id,
          to: cli.whatsapp,
          tipo: 'lembrete_24h',
          templateName: 'lembrete_24h',
          templateParams: [cli.nome, pro.nomeFantasia, locked.servicoSnapshot.nome, dataFormatada],
          text: `Oi ${cli.nome}! Aqui é da agenda da ${pro.nomeFantasia}. Passando para lembrar do seu horário amanhã (${dataFormatada}) — ${locked.servicoSnapshot.nome}.`
        });
        sent24h += 1;
      }
    }

    return { sent2h, sent24h };
  } finally {
    isRunningReminders = false;
  }
}

export async function runTrialRuleJob(now = new Date()): Promise<number> {
  if (isRunningTrial) return 0;
  isRunningTrial = true;

  try {
    const professionals = await ProfissionalModel.find({ statusAssinatura: 'trial' });
    let actions = 0;

    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);

    const sysCfg = await getSystemConfig();

    for (const pro of professionals) {
      const totalAgendamentos = await AgendamentoModel.countDocuments({
        profissionalId: pro._id,
        status: { $ne: 'cancelado' }
      });

      const action = evaluateTrialMilestone({
        createdAt: pro.createdAt,
        nomeFantasia: pro.nomeFantasia,
        totalAgendamentos,
        precoCentavos: sysCfg.precoAssinaturaCentavos,
        diasTrial: sysCfg.diasTrial,
        now
      });

      if (!action) continue;

      if (action.shouldSuspendTrial) {
        pro.statusAssinatura = 'suspenso';
        await pro.save();
      }

      if (action.message) {
        const alreadySentToday = await MensagemLogModel.exists({
          profissionalId: pro._id,
          tipo: 'trial',
          createdAt: { $gte: startOfDay }
        });

        if (!alreadySentToday) {
          await sendAndLogWhatsApp({
            profissionalId: pro._id,
            to: pro.whatsapp,
            tipo: 'trial',
            templateName: `trial_dia_${action.day}`,
            text: action.message
          });
          actions += 1;
        }
      }
    }

    return actions;
  } finally {
    isRunningTrial = false;
  }
}

export async function runReviewRequestJob(now = new Date()): Promise<number> {
  if (isRunningReviews) return 0;
  isRunningReviews = true;

  try {
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const candidates = await AgendamentoModel.find({
      status: 'concluido',
      avaliacaoSolicitadaEm: null,
      avaliacaoEnviada: { $ne: true },
      updatedAt: { $lte: twoHoursAgo, $gte: dayAgo }
    })
      .select('_id')
      .limit(30)
      .lean();

    let sent = 0;
    const appUrl = env.APP_PUBLIC_URL.replace(/\/+$/, '');

    for (const c of candidates) {
      const locked = await AgendamentoModel.findOneAndUpdate(
        { _id: c._id, avaliacaoSolicitadaEm: null },
        { $set: { avaliacaoSolicitadaEm: now } },
        { new: true }
      );
      if (!locked) continue;

      const [pro, cli] = await Promise.all([
        ProfissionalModel.findById(locked.profissionalId).select('nomeFantasia').lean(),
        ClienteModel.findById(locked.clienteId).select('nome whatsapp').lean()
      ]);

      if (pro && cli?.whatsapp) {
        const link = `${appUrl}/agendamento/${locked.tokenConfirmacao}`;
        await sendAndLogWhatsApp({
          profissionalId: locked.profissionalId,
          agendamentoId: locked._id,
          to: cli.whatsapp,
          tipo: 'avaliacao',
          text: `Oi ${cli.nome}! Obrigada por atender com ${pro.nomeFantasia}. Como foi seu atendimento de ${locked.servicoSnapshot.nome}? Avalie em 10 segundos (1 a 5 estrelas): ${link}`
        });
        await sendPushToClient(cli.whatsapp, {
          title: `Como foi com ${pro.nomeFantasia}?`,
          body: `Toque para dar sua nota (1 a 5 estrelas) para ${locked.servicoSnapshot.nome}.`,
          url: `/agendamento/${locked.tokenConfirmacao}`
        });
        sent += 1;
      }
    }

    return sent;
  } finally {
    isRunningReviews = false;
  }
}

export async function runRenewalReminderJob(now = new Date()): Promise<number> {
  if (isRunningRenewal) return 0;
  isRunningRenewal = true;

  try {
    const inThreeDays = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    const fiveDaysAgo = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000);
    const appUrl = env.APP_PUBLIC_URL.replace(/\/+$/, '');

    const pros = await ProfissionalModel.find({
      statusAssinatura: 'pro',
      assinaturaValidaAte: { $gt: now, $lte: inThreeDays },
      $or: [{ avisoRenovacaoEnviadoEm: null }, { avisoRenovacaoEnviadoEm: { $lte: fiveDaysAgo } }]
    }).limit(50);

    let sent = 0;
    for (const pro of pros) {
      const dias = Math.max(
        1,
        Math.ceil(((pro.assinaturaValidaAte?.getTime() || now.getTime()) - now.getTime()) / 86400000)
      );
      pro.avisoRenovacaoEnviadoEm = now;
      await pro.save();

      await sendAndLogWhatsApp({
        profissionalId: pro._id,
        to: pro.whatsapp,
        tipo: 'trial',
        text: `Oi ${pro.nomeFantasia}! Sua assinatura Dondocca Pro vence em ${dias} dia(s). Renove por R$ 10/mês no Pix ou Cartão direto no seu painel: ${appUrl}/painel`
      });
      await sendPushToPro(pro._id, {
        title: `Sua assinatura vence em ${dias} dia(s)`,
        body: 'Renove por R$ 10/mês no Pix ou Cartão para manter sua agenda ilimitada ativa.',
        url: '/painel'
      });
      sent += 1;
    }

    return sent;
  } finally {
    isRunningRenewal = false;
  }
}

/**
 * Gatilhos rápidos (cron 2 min):
 * 1) Último chamado 30 min antes de expirar confirmação (Cliente)
 * 2) Próxima cliente chega em 15 minutos (Empreendedora)
 */
export async function runUrgentAlertsJob(now = new Date()): Promise<{
  sent30m: number;
  sent15mPro: number;
}> {
  if (isRunningUrgent) return { sent30m: 0, sent15mPro: 0 };
  isRunningUrgent = true;

  try {
    let sent30m = 0;
    let sent15mPro = 0;

    // 1. Último chamado 30 min antes de expirar (Cliente)
    const expMin = new Date(now.getTime() + 5 * 60 * 1000);
    const expMax = new Date(now.getTime() + 32 * 60 * 1000);
    const expiringSoon = await AgendamentoModel.find({
      status: 'pendente',
      expiraConfirmacaoEm: { $gte: expMin, $lte: expMax },
      'lembretesEnviados.ultimoChamado30m': null
    })
      .select('_id')
      .limit(40)
      .lean();

    for (const c of expiringSoon) {
      const locked = await AgendamentoModel.findOneAndUpdate(
        { _id: c._id, status: 'pendente', 'lembretesEnviados.ultimoChamado30m': null },
        { $set: { 'lembretesEnviados.ultimoChamado30m': now } },
        { new: true }
      );
      if (!locked) continue;

      const [pro, cli] = await Promise.all([
        ProfissionalModel.findById(locked.profissionalId).select('nomeFantasia').lean(),
        ClienteModel.findById(locked.clienteId).select('whatsapp').lean()
      ]);

      if (pro && cli?.whatsapp) {
        const dataFormatada = formatBelemDateTimePtBR(locked.dataHora);
        await sendPushToClient(cli.whatsapp, {
          title: '⏰ Faltam 30 min para confirmar seu horário!',
          body: `Confirme ${locked.servicoSnapshot.nome} (${dataFormatada}) com ${pro.nomeFantasia} antes que a vaga volte a ficar livre.`,
          url: `/agendamento/${locked.tokenConfirmacao}`,
          tag: `exp30m-${locked.id}`
        });
        sent30m += 1;
      }
    }

    // 2. Próxima cliente em 15 minutos (Empreendedora)
    const min15 = new Date(now.getTime() + 5 * 60 * 1000);
    const max15 = new Date(now.getTime() + 17 * 60 * 1000);
    const comingUp = await AgendamentoModel.find({
      status: 'confirmado',
      dataHora: { $gte: min15, $lte: max15 },
      'lembretesEnviados.avisoPro15m': null
    })
      .select('_id')
      .limit(40)
      .lean();

    for (const c of comingUp) {
      const locked = await AgendamentoModel.findOneAndUpdate(
        { _id: c._id, status: 'confirmado', 'lembretesEnviados.avisoPro15m': null },
        { $set: { 'lembretesEnviados.avisoPro15m': now } },
        { new: true }
      );
      if (!locked) continue;

      const cli = await ClienteModel.findById(locked.clienteId).select('nome').lean();
      await sendPushToPro(locked.profissionalId, {
        title: `⏱️ Daqui a 15 min: ${cli?.nome || 'Próxima cliente'}`,
        body: `${locked.servicoSnapshot.nome} • R$ ${locked.servicoSnapshot.preco.toFixed(2).replace('.', ',')}`,
        url: '/painel',
        tag: `pro15m-${locked.id}`
      });
      sent15mPro += 1;
    }

    return { sent30m, sent15mPro };
  } finally {
    isRunningUrgent = false;
  }
}

/**
 * Resumo Matinal da Agenda (07:30 America/Belem — Empreendedora)
 */
export async function runMorningSummaryJob(now = new Date()): Promise<number> {
  if (isRunningMorning) return 0;
  isRunningMorning = true;

  try {
    const hojeYMD = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Belem' }).format(now);
    const { inicio, fim } = getBelemDayBounds(hojeYMD);

    const bookingsToday = await AgendamentoModel.find({
      status: { $in: ['pendente', 'confirmado'] },
      dataHora: { $gte: inicio, $lte: fim }
    })
      .populate('clienteId', 'nome')
      .sort({ dataHora: 1 })
      .lean();

    const byPro = new Map<
      string,
      { count: number; totalPrevisto: number; firstHora: string; firstCliente: string }
    >();

    for (const b of bookingsToday) {
      const proId = String(b.profissionalId);
      const existing = byPro.get(proId);
      const hora = new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Belem',
        hour: '2-digit',
        minute: '2-digit'
      }).format(b.dataHora);
      const cliNome = (b.clienteId as unknown as { nome?: string } | null)?.nome || 'Cliente';

      if (!existing) {
        byPro.set(proId, {
          count: 1,
          totalPrevisto: b.servicoSnapshot.preco,
          firstHora: hora,
          firstCliente: cliNome
        });
      } else {
        existing.count += 1;
        existing.totalPrevisto += b.servicoSnapshot.preco;
      }
    }

    let sent = 0;
    for (const [proId, info] of byPro.entries()) {
      const valorFmt = info.totalPrevisto.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
      });
      await sendPushToPro(proId, {
        title: `☀️ Bom dia! ${info.count} atendimento${info.count > 1 ? 's' : ''} hoje (${valorFmt})`,
        body: `Primeiro horário às ${info.firstHora} com ${info.firstCliente}. Bom trabalho!`,
        url: '/painel',
        tag: `morning-${hojeYMD}`
      });
      sent += 1;
    }

    return sent;
  } finally {
    isRunningMorning = false;
  }
}

/**
 * Fechamento do Caixa do Dia (20:00 America/Belem — Empreendedora com pendências)
 */
export async function runEveningCashierJob(now = new Date()): Promise<number> {
  if (isRunningEvening) return 0;
  isRunningEvening = true;

  try {
    const hojeYMD = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Belem' }).format(now);
    const { inicio, fim } = getBelemDayBounds(hojeYMD);

    const openToday = await AgendamentoModel.find({
      status: { $in: ['pendente', 'confirmado'] },
      dataHora: { $gte: inicio, $lte: fim }
    })
      .select('profissionalId')
      .lean();

    const countByPro = new Map<string, number>();
    for (const item of openToday) {
      const proId = String(item.profissionalId);
      countByPro.set(proId, (countByPro.get(proId) || 0) + 1);
    }

    let sent = 0;
    for (const [proId, qtd] of countByPro.entries()) {
      await sendPushToPro(proId, {
        title: '💰 Feche seu Caixa do Dia!',
        body: `Você ainda tem ${qtd} atendimento${qtd > 1 ? 's' : ''} de hoje sem marcar como Concluído. Atualize em 10 segundos.`,
        url: '/painel',
        tag: `cashier-${hojeYMD}`
      });
      sent += 1;
    }

    return sent;
  } finally {
    isRunningEvening = false;
  }
}

/**
 * Resgate Automático de Cliente Sumida (25 a 45 dias sem retorno — Cliente)
 */
export async function runWinbackJob(now = new Date()): Promise<number> {
  if (isRunningWinback) return 0;
  isRunningWinback = true;

  try {
    const minIdle = new Date(now.getTime() - 45 * 24 * 60 * 60 * 1000);
    const maxIdle = new Date(now.getTime() - 25 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const idleClients = await ClienteModel.find({
      ultimaVisita: { $gte: minIdle, $lte: maxIdle },
      $or: [{ ultimoResgateEnviadoEm: null }, { ultimoResgateEnviadoEm: { $lte: thirtyDaysAgo } }]
    })
      .limit(50);

    let sent = 0;
    for (const cli of idleClients) {
      const hasFuture = await AgendamentoModel.exists({
        clienteId: cli._id,
        status: { $in: ['pendente', 'confirmado'] },
        dataHora: { $gte: now }
      });
      if (hasFuture) continue;

      const pro = await ProfissionalModel.findById(cli.profissionalId)
        .select('nomeFantasia slug statusAssinatura')
        .lean();
      if (!pro || pro.statusAssinatura === 'suspenso') continue;

      const diasSemVoltar = Math.max(
        25,
        Math.floor((now.getTime() - (cli.ultimaVisita?.getTime() || now.getTime())) / 86400000)
      );

      cli.ultimoResgateEnviadoEm = now;
      await cli.save();

      await sendPushToClient(cli.whatsapp, {
        title: `✨ ${pro.nomeFantasia} está com saudades!`,
        body: `Já faz ${diasSemVoltar} dias desde sua última visita. Toque para garantir seu horário desta semana!`,
        url: `/m/${pro.slug}`,
        tag: `winback-${pro.slug}`
      });
      sent += 1;
    }

    return sent;
  } finally {
    isRunningWinback = false;
  }
}

export function startSchedulerWorkers(): void {
  const tz = env.APP_TIMEZONE;

  // A cada 2 minutos: expira agendamentos pendentes, lembretes 2h/24h, último chamado 30m e aviso pro 15m
  cron.schedule(
    '*/2 * * * *',
    async () => {
      try {
        await runExpirationJob();
        await runRemindersJob();
        await runUrgentAlertsJob();
      } catch (err) {
        console.error('[Cron:2min] Erro:', err);
      }
    },
    { timezone: tz }
  );

  // A cada 15 minutos: pede avaliação 2h após conclusão
  cron.schedule(
    '*/15 * * * *',
    async () => {
      try {
        await runReviewRequestJob();
      } catch (err) {
        console.error('[Cron:Avaliacao] Erro:', err);
      }
    },
    { timezone: tz }
  );

  // 07:30 diário: Resumo Matinal da Agenda
  cron.schedule(
    '30 7 * * *',
    async () => {
      try {
        await runMorningSummaryJob();
      } catch (err) {
        console.error('[Cron:ResumoMatinal] Erro:', err);
      }
    },
    { timezone: tz }
  );

  // 09:00 diário: régua de Trial 14 dias + aviso renovação 3 dias antes
  cron.schedule(
    '0 9 * * *',
    async () => {
      try {
        await runTrialRuleJob();
        await runRenewalReminderJob();
      } catch (err) {
        console.error('[Cron:Trial/Renovacao] Erro:', err);
      }
    },
    { timezone: tz }
  );

  // 10:30 diário: Resgate automático de clientes sumidas (25-45 dias)
  cron.schedule(
    '30 10 * * *',
    async () => {
      try {
        await runWinbackJob();
      } catch (err) {
        console.error('[Cron:Winback] Erro:', err);
      }
    },
    { timezone: tz }
  );

  // 20:00 diário: Fechamento do Caixa do Dia (pendências)
  cron.schedule(
    '0 20 * * *',
    async () => {
      try {
        await runEveningCashierJob();
      } catch (err) {
        console.error('[Cron:FechamentoCaixa] Erro:', err);
      }
    },
    { timezone: tz }
  );

  console.log(`[Workers] Crons completos de agenda, retenção, avaliação e caixa iniciados (fuso: ${tz}).`);
}
