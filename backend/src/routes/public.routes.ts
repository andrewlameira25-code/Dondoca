import { Router } from 'express';
import { ProfissionalModel } from '../models/Profissional';
import { slugify } from '../utils/slug';

export const publicRouter = Router();

publicRouter.get('/m/:slug', async (req, res, next) => {
  try {
    const slug = slugify(req.params.slug);

    const profissional = await ProfissionalModel.findOne({ slug }).lean();

    if (!profissional) {
      const redirected = await ProfissionalModel.findOne({ slugsAnteriores: slug })
        .select('slug')
        .lean();

      if (redirected) {
        res.status(301).json({
          redirectSlug: redirected.slug,
          message: 'Esta página mudou de endereço.'
        });
        return;
      }

      res.status(404).json({
        error: 'PROFILE_NOT_FOUND',
        message: 'Página da manicure não encontrada.'
      });
      return;
    }

    if (profissional.statusAssinatura === 'suspenso') {
      res.status(403).json({
        error: 'PROFILE_UNAVAILABLE',
        message: 'Esta agenda está temporariamente indisponível.'
      });
      return;
    }

    const servicosAtivos = (profissional.servicos || [])
      .filter((s) => s.ativo)
      .sort((a, b) => a.ordem - b.ordem);

    res.json({
      profissional: {
        nomeFantasia: profissional.nomeFantasia,
        slug: profissional.slug,
        fotoUrl: profissional.fotoUrl,
        bio: profissional.bio,
        especialidades: profissional.especialidades,
        bairro: profissional.bairro,
        rua: profissional.rua,
        temaCor: profissional.temaCor,
        seloVerificado: profissional.seloVerificado,
        notaMedia: profissional.notaMedia,
        totalAvaliacoes: profissional.totalAvaliacoes,
        servicos: servicosAtivos,
        horariosFuncionamento: profissional.horariosFuncionamento,
        modoAusenteAte: profissional.configAgenda?.modoAusenteAte ?? null
      }
    });
  } catch (err) {
    next(err);
  }
});
