import cron from 'node-cron';
import { env } from '../config/env';
import { AgendamentoModel } from '../models/Agendamento';
import { ClienteModel } from '../models/Cliente';
import { MensagemLogModel } from '../models/MensagemLog';
import { ProfissionalModel } from '../models/Profissional';
import { formatBelemDateTimePtBR } from '../services/slots.service';
import { sendPushToClient, sendPushToPro } from '../services/push.service';
import { evaluateTrialMilestone } from '../services/trial.service';
import { sendAndLogWhatsApp } from '../services/whatsapp.service';

let isRunningExpiration = false;
let isRunningReminders = false;
let isRunningTrial = false;
let isRunningReviews = false;
let isRunningRenewal = false;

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

    for (const pro of professionals) {
      const totalAgendamentos = await AgendamentoModel.countDocuments({
        profissionalId: pro._id,
        status: { $ne: 'cancelado' }
      });

      const action = evaluateTrialMilestone({
        createdAt: pro.createdAt,
        nomeFantasia: pro.nomeFantasia,
        totalAgendamentos,
        now
      });

      if (!action) continue;

      if (action.shouldDowngradeToFree) {
        pro.statusAssinatura = 'free';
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

export function startSchedulerWorkers(): void {
  const tz = env.APP_TIMEZONE;

  // A cada 2 minutos: expira agendamentos pendentes e dispara lembretes 2h/24h
  cron.schedule(
    '*/2 * * * *',
    async () => {
      try {
        await runExpirationJob();
        await runRemindersJob();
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

  // Diariamente às 09:00 em America/Belem: régua de Trial 14 dias + aviso renovação 3 dias antes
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

  console.log(`[Workers] Crons de agenda, avaliação e renovação iniciados (fuso: ${tz}).`);
}
