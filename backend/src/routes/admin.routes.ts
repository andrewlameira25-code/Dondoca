import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env';
import { requireAdminAuth } from '../middlewares/auth';
import { AgendamentoModel } from '../models/Agendamento';
import { AssinaturaPagamentoModel } from '../models/AssinaturaPagamento';
import { AvaliacaoModel } from '../models/Avaliacao';
import { BloqueioAgendaModel } from '../models/BloqueioAgenda';
import { ClienteModel } from '../models/Cliente';
import { ContaClienteModel } from '../models/ContaCliente';
import { MensagemLogModel } from '../models/MensagemLog';
import { ProfissionalModel } from '../models/Profissional';
import { PushSubscriptionModel } from '../models/PushSubscription';
import { getSystemConfig, SystemConfigModel } from '../models/SystemConfig';
import { confirmSubscriptionPayment, isInfinitePayConfigured } from '../services/infinitepay.service';
import { isPushConfigured, sendPushToPro } from '../services/push.service';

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

async function checkWhatsappWorkerHealth(): Promise<{ online: boolean; url: string }> {
  const baseUrl = env.EVOLUTION_API_URL.trim().replace(/\/+$/, '');
  if (!baseUrl) return { online: false, url: '' };
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${baseUrl}/health`, {
      method: 'GET',
      headers: {
        'ngrok-skip-browser-warning': '1',
        ...(env.EVOLUTION_API_KEY.trim() ? { apikey: env.EVOLUTION_API_KEY.trim() } : {})
      },
      signal: controller.signal
    });
    clearTimeout(timer);
    return { online: res.ok, url: baseUrl };
  } catch {
    return { online: false, url: baseUrl };
  }
}

adminRouter.get('/overview', async (_req, res, next) => {
  try {
    const now = new Date();
    const inicioMes = new Date(now.getFullYear(), now.getMonth(), 1);
    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const inThreeDays = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

    const [
      pros,
      contasCliente,
      totalFichasClientes,
      totalAgendamentos,
      contagemPorPro,
      pagamentosRaw,
      msgsEnviadas24h,
      msgsFalhas24h,
      systemConfig,
      workerHealth
    ] = await Promise.all([
      ProfissionalModel.find()
        .select(
          'nome nomeFantasia categoria slug whatsapp bairro statusAssinatura seloVerificado onboardingConcluido trialTerminaEm assinaturaValidaAte whatsappConexao totalIndicacoesConvertidas indicadoPor createdAt'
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
      ]),
      AssinaturaPagamentoModel.find()
        .populate('profissionalId', 'nomeFantasia whatsapp slug')
        .sort({ createdAt: -1 })
        .limit(40)
        .lean(),
      MensagemLogModel.countDocuments({ status: 'enviado', createdAt: { $gte: last24h } }),
      MensagemLogModel.countDocuments({ status: 'falhou', createdAt: { $gte: last24h } }),
      getSystemConfig(),
      checkWhatsappWorkerHealth()
    ]);

    const agendamentosMap = new Map(contagemPorPro.map((row) => [row._id, row.total]));

    const porPlano = { trial: 0, free: 0, pro: 0, pro_plus: 0, suspenso: 0 };
    let trialSemAtivacao = 0;
    let prosComZapConectado = 0;

    const vencendoEm3Dias: Array<{
      _id: string;
      nomeFantasia: string;
      whatsapp: string;
      tipo: 'trial' | 'pro';
      venceEm: Date;
    }> = [];

    const profissionais = pros.map((p) => {
      const status = p.statusAssinatura as keyof typeof porPlano;
      if (porPlano[status] !== undefined) porPlano[status] += 1;
      const totalAg = agendamentosMap.get(String(p._id)) ?? 0;
      if (p.statusAssinatura === 'trial' && totalAg === 0) trialSemAtivacao += 1;
      if (p.whatsappConexao?.status === 'conectado') prosComZapConectado += 1;

      if (
        p.statusAssinatura === 'pro' &&
        p.assinaturaValidaAte &&
        p.assinaturaValidaAte > now &&
        p.assinaturaValidaAte <= inThreeDays
      ) {
        vencendoEm3Dias.push({
          _id: String(p._id),
          nomeFantasia: p.nomeFantasia,
          whatsapp: p.whatsapp,
          tipo: 'pro',
          venceEm: p.assinaturaValidaAte
        });
      } else if (
        p.statusAssinatura === 'trial' &&
        p.trialTerminaEm &&
        p.trialTerminaEm > now &&
        p.trialTerminaEm <= inThreeDays
      ) {
        vencendoEm3Dias.push({
          _id: String(p._id),
          nomeFantasia: p.nomeFantasia,
          whatsapp: p.whatsapp,
          tipo: 'trial',
          venceEm: p.trialTerminaEm
        });
      }

      return {
        ...p,
        totalAgendamentos: totalAg
      };
    });

    const precoReais = systemConfig.precoAssinaturaCentavos / 100;
    const mrrEstimado = Number((porPlano.pro * precoReais + porPlano.pro_plus * 19.9).toFixed(2));

    let receitaMesConfirmada = 0;
    let receitaTotalConfirmada = 0;
    const pagamentos = pagamentosRaw.map((pg) => {
      if (pg.status === 'pago') {
        const val = pg.valorCentavos / 100;
        receitaTotalConfirmada += val;
        if (pg.pagoEm && new Date(pg.pagoEm) >= inicioMes) {
          receitaMesConfirmada += val;
        }
      }
      const proInfo = pg.profissionalId as unknown as {
        _id?: string;
        nomeFantasia?: string;
        whatsapp?: string;
        slug?: string;
      } | null;
      return {
        orderNsu: pg.orderNsu,
        valorCentavos: pg.valorCentavos,
        diasAcesso: pg.diasAcesso,
        status: pg.status,
        captureMethod: pg.captureMethod,
        pagoEm: pg.pagoEm,
        createdAt: pg.createdAt,
        profissional: proInfo
          ? {
              nomeFantasia: proInfo.nomeFantasia || 'Removida',
              whatsapp: proInfo.whatsapp || '',
              slug: proInfo.slug || ''
            }
          : null
      };
    });

    const taxaConversaoPct =
      pros.length > 0 ? Math.round(((porPlano.pro + porPlano.pro_plus) / pros.length) * 100) : 0;

    res.json({
      kpis: {
        totalProfissionais: pros.length,
        porPlano,
        mrrEstimado,
        receitaMesConfirmada: Number(receitaMesConfirmada.toFixed(2)),
        receitaTotalConfirmada: Number(receitaTotalConfirmada.toFixed(2)),
        taxaConversaoPct,
        trialSemAtivacao,
        prosComZapConectado,
        totalContasCliente: contasCliente.length,
        totalFichasClientes,
        totalAgendamentos
      },
      saude: {
        whatsappWorkerOnline: workerHealth.online,
        whatsappWorkerUrl: workerHealth.url,
        whatsappProvider: env.WHATSAPP_PROVIDER,
        pushConfigured: isPushConfigured(),
        infinitePayConfigured: isInfinitePayConfigured(),
        msgsEnviadas24h,
        msgsFalhas24h
      },
      vencendoEm3Dias,
      systemConfig,
      pagamentos,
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

// +30 dias de bônus/cortesia em 1 clique
adminRouter.post('/profissionais/:id/bonus-dias', async (req, res, next) => {
  try {
    const dias = Math.min(365, Math.max(1, Number(req.body?.dias) || 30));
    const pro = await ProfissionalModel.findById(req.params.id);
    if (!pro) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Empreendedora não encontrada.' });
      return;
    }

    const agora = Date.now();
    const baseMs =
      pro.assinaturaValidaAte && pro.assinaturaValidaAte.getTime() > agora
        ? pro.assinaturaValidaAte.getTime()
        : agora;

    pro.statusAssinatura = 'pro';
    pro.assinaturaValidaAte = new Date(baseMs + dias * 24 * 60 * 60 * 1000);
    await pro.save();

    await sendPushToPro(pro._id, {
      title: `🎁 Você ganhou +${dias} dias de Dondocca Pro!`,
      body: 'Seu acesso Pro foi estendido pela equipe Dondocca. Bom trabalho!',
      url: '/painel'
    });

    res.json({ ok: true, assinaturaValidaAte: pro.assinaturaValidaAte });
  } catch (err) {
    next(err);
  }
});

// Excluir conta de teste e dados vinculados
adminRouter.delete('/profissionais/:id', async (req, res, next) => {
  try {
    const pro = await ProfissionalModel.findById(req.params.id).select('_id nomeFantasia');
    if (!pro) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Empreendedora não encontrada.' });
      return;
    }

    await Promise.all([
      AgendamentoModel.deleteMany({ profissionalId: pro._id }),
      ClienteModel.deleteMany({ profissionalId: pro._id }),
      BloqueioAgendaModel.deleteMany({ profissionalId: pro._id }),
      AvaliacaoModel.deleteMany({ profissionalId: pro._id }),
      PushSubscriptionModel.deleteMany({ profissionalId: pro._id }),
      ProfissionalModel.deleteOne({ _id: pro._id })
    ]);

    res.json({ ok: true, message: `Conta "${pro.nomeFantasia}" removida com sucesso.` });
  } catch (err) {
    next(err);
  }
});

// Revalidar pagamento pendente na InfinitePay (/payment_check)
adminRouter.post('/pagamentos/:orderNsu/revalidar', async (req, res, next) => {
  try {
    const result = await confirmSubscriptionPayment({ orderNsu: req.params.orderNsu });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Configurações Globais sem mexer no código
const systemConfigSchema = z.object({
  precoAssinaturaCentavos: z.coerce.number().int().min(100).max(500000),
  diasTrial: z.coerce.number().int().min(1).max(90),
  indicacaoAtiva: z.boolean(),
  diasBonusIndicacao: z.coerce.number().int().min(1).max(180),
  suporteWhatsapp: z.string().trim().min(10).max(20),
  avisoGlobalAtivo: z.boolean(),
  avisoGlobalTexto: z.string().trim().max(260).optional().default('')
});

adminRouter.put('/config', async (req, res, next) => {
  try {
    const parsed = systemConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Verifique os valores das configurações globais.'
      });
      return;
    }

    const updated = await SystemConfigModel.findOneAndUpdate(
      { chave: 'global' },
      { $set: { chave: 'global', ...parsed.data } },
      { upsert: true, new: true }
    ).lean();

    res.json({ systemConfig: updated });
  } catch (err) {
    next(err);
  }
});

// Enviar Push em massa para todas as empreendedoras ativas
adminRouter.post('/broadcast-push', async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().trim().min(3).max(80),
      body: z.string().trim().min(5).max(200),
      url: z.string().trim().max(120).optional().default('/painel')
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Preencha título e mensagem do comunicado.' });
      return;
    }

    const pros = await ProfissionalModel.find({ statusAssinatura: { $ne: 'suspenso' } })
      .select('_id')
      .lean();

    await Promise.all(
      pros.map((p) =>
        sendPushToPro(p._id, {
          title: parsed.data.title,
          body: parsed.data.body,
          url: parsed.data.url || '/painel',
          tag: `admin-broadcast-${Date.now()}`
        })
      )
    );

    res.json({ ok: true, sentTo: pros.length });
  } catch (err) {
    next(err);
  }
});
