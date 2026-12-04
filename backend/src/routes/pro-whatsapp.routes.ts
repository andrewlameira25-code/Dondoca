import { Router } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middlewares/auth';
import { MensagemLogModel } from '../models/MensagemLog';
import { ProfissionalModel } from '../models/Profissional';
import {
  connectProWhatsapp,
  disconnectProWhatsapp,
  getProWhatsappStatus,
  isEvolutionConfigured
} from '../services/evolution.service';
import { sendAndLogWhatsApp } from '../services/whatsapp.service';

export const proWhatsappRouter = Router();

const connectSchema = z.object({
  pairingPhone: z.string().trim().min(10).max(20).optional()
});

proWhatsappRouter.get('/status', async (req: AuthenticatedRequest, res, next) => {
  try {
    const tenantId = req.tenantId!;
    const [conexao, ultimasMensagens] = await Promise.all([
      getProWhatsappStatus(tenantId),
      MensagemLogModel.find({ profissionalId: tenantId })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean()
    ]);

    res.json({
      conexao,
      ultimasMensagens
    });
  } catch (err) {
    next(err);
  }
});

proWhatsappRouter.post('/connect', async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!isEvolutionConfigured()) {
      res.status(503).json({
        error: 'EVOLUTION_NOT_CONFIGURED',
        message: 'Servidor de WhatsApp (Evolution API) ainda não está configurado no servidor.'
      });
      return;
    }

    const parsed = connectSchema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Informe um número de WhatsApp válido com DDD.'
      });
      return;
    }

    const result = await connectProWhatsapp(req.tenantId!, parsed.data.pairingPhone);
    res.json(result);
  } catch (err) {
    if (err instanceof Error && err.message === 'EVOLUTION_NOT_CONFIGURED') {
      res.status(503).json({
        error: 'EVOLUTION_NOT_CONFIGURED',
        message: 'Servidor de WhatsApp (Evolution API) ainda não configurado.'
      });
      return;
    }
    next(err);
  }
});

proWhatsappRouter.post('/disconnect', async (req: AuthenticatedRequest, res, next) => {
  try {
    await disconnectProWhatsapp(req.tenantId!);
    res.json({
      status: 'desconectado',
      message: 'WhatsApp desconectado com sucesso.'
    });
  } catch (err) {
    next(err);
  }
});

proWhatsappRouter.post('/test', async (req: AuthenticatedRequest, res, next) => {
  try {
    const profissional = await ProfissionalModel.findById(req.tenantId).select(
      'nomeFantasia whatsapp whatsappConexao'
    );

    if (!profissional) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Profissional não encontrada.' });
      return;
    }

    const status = await getProWhatsappStatus(req.tenantId!);
    const customTo = typeof req.body?.to === 'string' ? req.body.to.replace(/\D/g, '') : '';
    const destino = customTo || status.numeroConectado || profissional.whatsapp;

    const sendResult = await sendAndLogWhatsApp({
      profissionalId: profissional._id,
      to: destino,
      tipo: 'teste',
      text: `Teste Dondocca OK! O WhatsApp de ${profissional.nomeFantasia} está conectado e pronto para enviar lembretes automáticos.`
    });

    if (!sendResult.success) {
      res.status(400).json({
        error: 'WHATSAPP_SEND_FAILED',
        message: sendResult.error || 'Não foi possível enviar a mensagem de teste.'
      });
      return;
    }

    res.json({
      success: true,
      provider: sendResult.provider,
      destino,
      message: `Mensagem de teste enviada para ${destino}!`
    });
  } catch (err) {
    next(err);
  }
});
