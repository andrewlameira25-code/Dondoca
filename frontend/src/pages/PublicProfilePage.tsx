import { BadgeCheck, Calendar, Clock, MapPin } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ApiError, fetchPublicProfile } from '../lib/api';
import { DIAS_SEMANA, PublicProfissional, Servico, TEMAS } from '../types/profile';

function formatCurrency(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h${m}`;
}

export function PublicProfilePage() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<PublicProfissional | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedService, setSelectedService] = useState<Servico | null>(null);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    setError('');

    fetchPublicProfile(slug)
      .then(({ profissional }) => setProfile(profissional))
      .catch((err) => {
        if (err instanceof ApiError && err.status === 301 && err.redirectSlug) {
          navigate(`/m/${err.redirectSlug}`, { replace: true });
          return;
        }
        setError(err instanceof ApiError ? err.message : 'Não foi possível carregar esta página.');
      })
      .finally(() => setLoading(false));
  }, [slug, navigate]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-sm text-slate-500">
        Carregando agenda...
      </main>
    );
  }

  if (error || !profile) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-bold text-slate-900">Ops!</h1>
          <p className="mt-1 text-sm text-slate-600">{error || 'Página não encontrada.'}</p>
        </div>
      </main>
    );
  }

  const tema = TEMAS[profile.temaCor] || TEMAS.rose;
  const initials = profile.nomeFantasia
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  return (
    <main className="min-h-screen bg-slate-50 pb-12">
      {/* Cabeçalho com paleta própria */}
      <header className={`bg-gradient-to-br ${tema.headerBg} px-4 pb-10 pt-8 text-white`}>
        <div className="mx-auto max-w-md text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border-4 border-white/30 bg-white/20 text-2xl font-bold shadow-sm">
            {profile.fotoUrl ? (
              <img
                src={profile.fotoUrl}
                alt={profile.nomeFantasia}
                className="h-full w-full rounded-full object-cover"
              />
            ) : (
              initials
            )}
          </div>

          <h1 className="mt-3 inline-flex items-center justify-center gap-1.5 text-2xl font-bold">
            {profile.nomeFantasia}
            {profile.seloVerificado && <BadgeCheck className="h-5 w-5 text-white" />}
          </h1>

          <p className="mt-1 inline-flex items-center justify-center gap-1 text-xs text-white/90">
            <MapPin className="h-3.5 w-3.5" />
            {profile.bairro}
            {profile.rua ? ` • ${profile.rua}` : ''}
          </p>

          {profile.bio && <p className="mt-3 text-sm text-white/95">{profile.bio}</p>}
        </div>
      </header>

      <div className="mx-auto -mt-5 max-w-md space-y-4 px-4">
        {/* Especialidades */}
        {profile.especialidades.length > 0 && (
          <section className="flex flex-wrap justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            {profile.especialidades.map((esp) => (
              <span
                key={esp}
                className={`rounded-full px-2.5 py-1 text-xs font-medium ${tema.badge}`}
              >
                {esp}
              </span>
            ))}
          </section>
        )}

        {/* Serviços */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Serviços</h2>

          {profile.servicos.length === 0 ? (
            <p className="text-xs text-slate-500">Nenhum serviço cadastrado ainda.</p>
          ) : (
            <div className="space-y-2.5">
              {profile.servicos.map((servico, idx) => (
                <div
                  key={servico._id || idx}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{servico.nome}</p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
                      <Clock className="h-3.5 w-3.5" />
                      {formatDuration(servico.duracaoMin)} •{' '}
                      <strong className="text-slate-800">{formatCurrency(servico.preco)}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedService(servico)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${tema.button}`}
                  >
                    Agendar
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Horários */}
        <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="inline-flex items-center gap-1.5 text-base font-bold text-slate-900">
            <Calendar className="h-4 w-4 text-slate-500" /> Horários de atendimento
          </h2>
          <div className="divide-y divide-slate-100 text-xs">
            {DIAS_SEMANA.map(({ key, label }) => {
              const dia = profile.horariosFuncionamento?.[key];
              return (
                <div key={key} className="flex items-center justify-between py-1.5">
                  <span className="text-slate-600">{label}</span>
                  {dia?.ativo ? (
                    <span className="font-medium text-slate-900">
                      {dia.inicio} às {dia.fim}
                    </span>
                  ) : (
                    <span className="text-slate-400">Fechado</span>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <footer className="pt-2 text-center text-[11px] text-slate-400">
          Agenda inteligente por <strong>Dondoca</strong>
        </footer>
      </div>

      {/* Modal de prévia do agendamento (motor completo entra na Entrega 2) */}
      {selectedService && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Agendar {selectedService.nome}</h3>
            <p className="text-xs text-slate-600">
              Duração: {formatDuration(selectedService.duracaoMin)} •{' '}
              {formatCurrency(selectedService.preco)}
            </p>
            <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
              A seleção de horários livres em tempo real e confirmação automática no WhatsApp será
              ativada na <strong>Entrega 2</strong>.
            </div>
            <button
              type="button"
              onClick={() => setSelectedService(null)}
              className={`w-full rounded-xl py-2.5 text-sm font-semibold ${tema.button}`}
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
