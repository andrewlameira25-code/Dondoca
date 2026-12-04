import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  LogOut,
  Plus,
  QrCode,
  Share2,
  Sparkles,
  Trash2
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import '../features/landing/landing.css';
import { ApiError, clearToken, fetchMyProfile, getToken, updateMyProfile } from '../lib/api';
import {
  DIAS_SEMANA,
  ESPECIALIDADES_SUGERIDAS,
  HorariosFuncionamento,
  Profissional,
  Servico,
  TEMAS,
  TemaCor
} from '../types/profile';

const SERVICOS_MODELO: Servico[] = [
  { nome: 'Pé e Mão', duracaoMin: 60, preco: 45, ativo: true, ordem: 0 },
  { nome: 'Alongamento em Gel', duracaoMin: 120, preco: 120, ativo: true, ordem: 1 },
  { nome: 'Manutenção em Gel', duracaoMin: 90, preco: 80, ativo: true, ordem: 2 }
];

const SERVICOS_RAPIDOS: Omit<Servico, 'ativo' | 'ordem'>[] = [
  { nome: 'Pé e Mão', duracaoMin: 60, preco: 45 },
  { nome: 'Mão Simples', duracaoMin: 45, preco: 25 },
  { nome: 'Fibra de Vidro', duracaoMin: 150, preco: 140 },
  { nome: 'Esmaltação em Gel', duracaoMin: 60, preco: 60 },
  { nome: 'Blindagem', duracaoMin: 60, preco: 70 },
  { nome: 'Spa dos Pés', duracaoMin: 60, preco: 55 }
];

const PASSOS = [
  { num: 1, label: 'Serviços' },
  { num: 2, label: 'Horários' },
  { num: 3, label: 'Perfil' },
  { num: 4, label: 'No ar!' }
] as const;

function slugPreview(raw: string): string {
  return (
    raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'seu-link'
  );
}

export function OnboardingPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const [pro, setPro] = useState<Profissional | null>(null);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [horarios, setHorarios] = useState<HorariosFuncionamento>({});
  const [bio, setBio] = useState('');
  const [rua, setRua] = useState('');
  const [slug, setSlug] = useState('');
  const [temaCor, setTemaCor] = useState<TemaCor>('rose');
  const [especialidades, setEspecialidades] = useState<string[]>([]);

  useEffect(() => {
    if (!getToken()) {
      navigate('/entrar');
      return;
    }

    fetchMyProfile()
      .then(({ profissional }) => {
        setPro(profissional);
        setServicos(profissional.servicos.length > 0 ? profissional.servicos : SERVICOS_MODELO);
        setHorarios(profissional.horariosFuncionamento || {});
        setBio(profissional.bio || '');
        setRua(profissional.rua || '');
        setSlug(profissional.slug);
        setTemaCor(profissional.temaCor || 'rose');
        setEspecialidades(profissional.especialidades || []);
      })
      .catch(() => {
        clearToken();
        navigate('/entrar');
      })
      .finally(() => setLoading(false));
  }, [navigate]);

  function addServico(preset?: Omit<Servico, 'ativo' | 'ordem'>) {
    setServicos((prev) => [
      ...prev,
      {
        nome: preset?.nome ?? '',
        duracaoMin: preset?.duracaoMin ?? 60,
        preco: preset?.preco ?? 40,
        ativo: true,
        ordem: prev.length
      }
    ]);
  }

  function updateServico(index: number, patch: Partial<Servico>) {
    setServicos((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  }

  function removeServico(index: number) {
    setServicos((prev) => prev.filter((_, i) => i !== index));
  }

  function copiarSegundaParaSemana() {
    const seg = horarios['1'] || {
      ativo: true,
      inicio: '09:00',
      fim: '18:00',
      almocoInicio: '12:00',
      almocoFim: '13:00'
    };
    setHorarios((prev) => ({
      ...prev,
      '1': { ...seg },
      '2': { ...seg },
      '3': { ...seg },
      '4': { ...seg },
      '5': { ...seg }
    }));
  }

  function toggleEspecialidade(item: string) {
    setEspecialidades((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  }

  async function saveStep(nextStep: 2 | 3 | 4) {
    setError('');
    setSaving(true);
    try {
      const payload: Partial<Profissional> = {};
      if (step === 1) {
        const validServicos = servicos
          .filter((s) => s.nome.trim().length >= 2)
          .map((s, idx) => ({ ...s, ordem: idx }));
        if (validServicos.length === 0) {
          setError('Adicione pelo menos 1 serviço para continuar.');
          setSaving(false);
          return;
        }
        payload.servicos = validServicos;
      } else if (step === 2) {
        payload.horariosFuncionamento = horarios;
      } else if (step === 3) {
        payload.bio = bio;
        payload.rua = rua;
        payload.temaCor = temaCor;
        payload.especialidades = especialidades;
        payload.onboardingConcluido = true;
        if (pro && !pro.slugTravado && slug.trim() !== pro.slug) {
          payload.slug = slug.trim();
        }
      }

      const { profissional } = await updateMyProfile(payload);
      setPro(profissional);
      setSlug(profissional.slug);
      setStep(nextStep);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao salvar alterações.');
    } finally {
      setSaving(false);
    }
  }

  if (loading || !pro) {
    return (
      <main className="dondoca-landing min-h-screen px-4 py-8">
        <div className="mx-auto max-w-xl animate-pulse space-y-4">
          <div className="h-12 rounded-2xl bg-[#EAE2DA]" />
          <div className="h-16 rounded-2xl bg-[#EAE2DA]" />
          <div className="h-72 rounded-2xl bg-[#EAE2DA]" />
        </div>
      </main>
    );
  }

  const publicUrl = `${window.location.origin}/m/${pro.slug}`;
  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `Oi! Agora você pode agendar seu horário comigo direto pela minha página no Dondocca: ${publicUrl}`
  )}`;

  return (
    <div className="dondoca-landing min-h-screen pb-14">
      {/* Cabeçalho unificado */}
      <header className="sticky top-0 z-20 border-b border-[#EAE2DA] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            {pro.onboardingConcluido ? (
              <Link
                to="/painel"
                aria-label="Voltar ao painel"
                className="rounded-lg border border-[#EAE2DA] p-1.5 text-[#635652] hover:bg-[#FAF7F4]"
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
            ) : (
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#B81D4E] text-xs font-bold text-white">
                D
              </span>
            )}
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#C98A5B]">
                {pro.nomeFantasia}
              </p>
              <h1 className="dondoca-titulo text-base font-bold text-[#1F1918]">
                Configurar sua página
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              clearToken();
              navigate('/entrar');
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-[#EAE2DA] px-2.5 py-1.5 text-xs font-medium text-[#635652] hover:bg-[#FAF7F4]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" /> Sair
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-xl space-y-5 px-4 pt-6">
        {/* Stepper numerado com rótulos */}
        <nav aria-label="Passos de configuração" className="grid grid-cols-4 gap-2">
          {PASSOS.map((p) => {
            const ativo = step === p.num;
            const concluido = step > p.num;
            return (
              <button
                key={p.num}
                type="button"
                onClick={() => setStep(p.num)}
                className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-center transition ${
                  ativo
                    ? 'border-[#B81D4E] bg-[#FDF1F5] text-[#B81D4E]'
                    : concluido
                      ? 'border-[#CBEAD7] bg-[#EBF7F0] text-[#177245]'
                      : 'border-[#EAE2DA] bg-white text-[#635652]'
                }`}
              >
                <span className="text-[11px] font-bold">
                  {concluido ? '✓' : p.num}. {p.label}
                </span>
              </button>
            );
          })}
        </nav>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
          >
            {error}
          </div>
        )}

        {/* PASSO 1: SERVIÇOS */}
        {step === 1 && (
          <section className="dondoca-card-editorial space-y-5 p-5 sm:p-6">
            <div>
              <h2 className="dondoca-titulo text-xl font-bold text-[#1F1918]">
                1. Quais serviços você faz?
              </h2>
              <p className="mt-1 text-xs text-[#635652]">
                A duração bloqueia automaticamente o tempo certo na sua agenda (ex.: 1h30 bloqueia
                1h30).
              </p>
            </div>

            {/* Atalhos 1-toque */}
            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#C98A5B]">
                Adicionar rápido em 1 toque:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SERVICOS_RAPIDOS.map((item) => (
                  <button
                    key={item.nome}
                    type="button"
                    onClick={() => addServico(item)}
                    className="rounded-full border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-1 text-xs font-medium text-[#1F1918] transition hover:border-[#B81D4E] hover:bg-[#FDF1F5] hover:text-[#B81D4E]"
                  >
                    + {item.nome}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {servicos.map((servico, idx) => (
                <div
                  key={idx}
                  className="space-y-2.5 rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3.5"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={servico.nome}
                      onChange={(e) => updateServico(idx, { nome: e.target.value })}
                      placeholder="Nome do serviço (ex: Pé e Mão)"
                      className="flex-1 rounded-lg border border-[#EAE2DA] bg-white px-3 py-2 text-sm font-medium text-[#1F1918] focus:border-[#B81D4E] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => removeServico(idx)}
                      aria-label="Remover serviço"
                      className="rounded-lg border border-transparent p-2 text-[#635652] hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#635652]">
                        Preço (R$)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="1"
                        value={servico.preco}
                        onChange={(e) => updateServico(idx, { preco: Number(e.target.value) })}
                        className="w-full rounded-lg border border-[#EAE2DA] bg-white px-3 py-2 text-sm text-[#1F1918]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#635652]">
                        Duração
                      </label>
                      <select
                        value={servico.duracaoMin}
                        onChange={(e) => updateServico(idx, { duracaoMin: Number(e.target.value) })}
                        className="w-full rounded-lg border border-[#EAE2DA] bg-white px-3 py-2 text-sm text-[#1F1918]"
                      >
                        <option value={30}>30 min</option>
                        <option value={45}>45 min</option>
                        <option value={60}>1h</option>
                        <option value={90}>1h30</option>
                        <option value={120}>2h</option>
                        <option value={150}>2h30</option>
                        <option value={180}>3h</option>
                      </select>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => addServico()}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#C98A5B] bg-[#FAF7F4] py-2.5 text-xs font-semibold text-[#1F1918] hover:bg-[#F4EEE8]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" /> Adicionar serviço personalizado
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => saveStep(2)}
              className="dondoca-cta-primario inline-flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold disabled:opacity-60"
            >
              {saving ? 'Salvando...' : 'Salvar e ir para Horários'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </section>
        )}

        {/* PASSO 2: HORÁRIOS + ALMOÇO */}
        {step === 2 && (
          <section className="dondoca-card-editorial space-y-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="dondoca-titulo text-xl font-bold text-[#1F1918]">
                  2. Seus horários de atendimento
                </h2>
                <p className="mt-1 text-xs text-[#635652]">
                  Marque os dias em que trabalha (fuso America/Belem).
                </p>
              </div>
              <button
                type="button"
                onClick={copiarSegundaParaSemana}
                className="rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-2.5 py-1.5 text-[11px] font-semibold text-[#1F1918] hover:bg-[#F4EEE8]"
              >
                Copiar Seg para Ter–Sex
              </button>
            </div>

            <div className="space-y-2.5">
              {DIAS_SEMANA.map(({ key, short }) => {
                const dia = horarios[key] || { ativo: false, inicio: '09:00', fim: '18:00' };
                return (
                  <div
                    key={key}
                    className="space-y-2 rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] px-3.5 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2 text-sm font-semibold text-[#1F1918]">
                        <input
                          type="checkbox"
                          checked={dia.ativo}
                          onChange={(e) =>
                            setHorarios((prev) => ({
                              ...prev,
                              [key]: { ...dia, ativo: e.target.checked }
                            }))
                          }
                          className="h-4 w-4 accent-[#B81D4E]"
                        />
                        <span className="w-9">{short}</span>
                      </label>

                      {dia.ativo ? (
                        <div className="flex items-center gap-1.5 text-xs">
                          <input
                            type="time"
                            value={dia.inicio}
                            onChange={(e) =>
                              setHorarios((prev) => ({
                                ...prev,
                                [key]: { ...dia, inicio: e.target.value }
                              }))
                            }
                            className="rounded-lg border border-[#EAE2DA] bg-white px-2 py-1 text-[#1F1918]"
                          />
                          <span className="text-[#635652]">às</span>
                          <input
                            type="time"
                            value={dia.fim}
                            onChange={(e) =>
                              setHorarios((prev) => ({
                                ...prev,
                                [key]: { ...dia, fim: e.target.value }
                              }))
                            }
                            className="rounded-lg border border-[#EAE2DA] bg-white px-2 py-1 text-[#1F1918]"
                          />
                        </div>
                      ) : (
                        <span className="text-xs font-medium text-[#8E817C]">Fechado</span>
                      )}
                    </div>

                    {dia.ativo && (
                      <div className="flex items-center justify-between border-t border-[#EAE2DA]/70 pt-2 text-[11px] text-[#635652]">
                        <span>Almoço (opcional):</span>
                        <div className="flex items-center gap-1">
                          <input
                            type="time"
                            value={dia.almocoInicio || ''}
                            onChange={(e) =>
                              setHorarios((prev) => ({
                                ...prev,
                                [key]: { ...dia, almocoInicio: e.target.value }
                              }))
                            }
                            className="rounded border border-[#EAE2DA] bg-white px-1.5 py-0.5 text-[11px]"
                          />
                          <span>–</span>
                          <input
                            type="time"
                            value={dia.almocoFim || ''}
                            onChange={(e) =>
                              setHorarios((prev) => ({
                                ...prev,
                                [key]: { ...dia, almocoFim: e.target.value }
                              }))
                            }
                            className="rounded border border-[#EAE2DA] bg-white px-1.5 py-0.5 text-[11px]"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="dondoca-cta-secundario w-1/3 py-3 text-xs font-semibold"
              >
                ← Voltar
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => saveStep(3)}
                className="dondoca-cta-primario inline-flex w-2/3 items-center justify-center gap-1.5 py-3 text-sm font-semibold disabled:opacity-60"
              >
                {saving ? 'Salvando...' : 'Salvar e ir para Perfil'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </section>
        )}

        {/* PASSO 3: PERFIL, COR E LINK */}
        {step === 3 && (
          <section className="dondoca-card-editorial space-y-4 p-5 sm:p-6">
            <div>
              <h2 className="dondoca-titulo text-xl font-bold text-[#1F1918]">
                3. Deixe com a sua cara
              </h2>
              <p className="mt-1 text-xs text-[#635652]">
                Personalize seu link, sua cor e suas especialidades. Fotos e layout avançado você
                também edita em “Melhorar página”.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1F1918]">
                Seu link exclusivo {pro.slugTravado && '(travado)'}
              </label>
              <div className="flex items-center rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-xs">
                <span className="text-[#635652]">dondocca.vercel.app/m/</span>
                <input
                  type="text"
                  disabled={pro.slugTravado}
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  className="ml-0.5 flex-1 bg-transparent text-sm font-bold text-[#B81D4E] focus:outline-none disabled:text-[#635652]"
                />
              </div>
              {!pro.slugTravado && (
                <p className="mt-1 text-[11px] text-[#635652]">
                  Prévia: <strong>/m/{slugPreview(slug)}</strong> — você pode personalizar 1 vez;
                  depois trava para não quebrar QR impresso.
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1F1918]">Bio curta</label>
              <textarea
                rows={2}
                maxLength={240}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Ex: Especialista em fibra de vidro e gel. Atendimento com hora marcada."
                className="w-full rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-sm text-[#1F1918] focus:border-[#B81D4E] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1F1918]">
                Rua ou ponto de referência (opcional)
              </label>
              <input
                type="text"
                value={rua}
                onChange={(e) => setRua(e.target.value)}
                placeholder="Ex: Próximo à praça principal"
                className="w-full rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-sm text-[#1F1918] focus:border-[#B81D4E] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#1F1918]">
                Especialidades
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ESPECIALIDADES_SUGERIDAS.map((item) => {
                  const selected = especialidades.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleEspecialidade(item)}
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                        selected
                          ? 'bg-[#B81D4E] text-white'
                          : 'border border-[#EAE2DA] bg-[#FAF7F4] text-[#635652] hover:bg-[#F4EEE8]'
                      }`}
                    >
                      {selected ? '✓ ' : ''}
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#1F1918]">
                Cor da sua página
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(TEMAS) as TemaCor[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTemaCor(key)}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                      temaCor === key
                        ? 'border-[#1F1918] bg-[#FAF7F4] text-[#1F1918]'
                        : 'border-[#EAE2DA] bg-white text-[#635652]'
                    }`}
                  >
                    <span className={`h-4 w-4 shrink-0 rounded-full ${TEMAS[key].swatch}`} />
                    <span className="truncate">{TEMAS[key].label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="dondoca-cta-secundario w-1/3 py-3 text-xs font-semibold"
              >
                ← Voltar
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => saveStep(4)}
                className="dondoca-cta-primario w-2/3 py-3 text-sm font-semibold disabled:opacity-60"
              >
                {saving ? 'Publicando...' : 'Publicar minha página!'}
              </button>
            </div>
          </section>
        )}

        {/* PASSO 4: PÁGINA NO AR */}
        {step === 4 && (
          <section className="dondoca-card-editorial space-y-5 p-6 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#EBF7F0] text-[#177245]">
              <Check className="h-7 w-7" aria-hidden="true" />
            </div>

            <div>
              <span className="inline-block rounded-full bg-[#FDF1F5] px-3 py-1 text-[11px] font-semibold text-[#B81D4E]">
                Trial grátis de 14 dias ativo
              </span>
              <h2 className="dondoca-titulo mt-2 text-2xl font-bold text-[#1F1918]">
                Sua página está no ar!
              </h2>
              <p className="mt-1 text-xs text-[#635652]">
                Compartilhe seu link no Status do WhatsApp e receba seu primeiro agendamento hoje.
              </p>
            </div>

            <div className="rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3.5 font-mono text-xs font-semibold text-[#1F1918] break-all">
              {publicUrl}
            </div>

            <div className="grid gap-2.5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(publicUrl);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="dondoca-cta-primario inline-flex items-center justify-center gap-1.5 py-3 text-xs font-semibold"
                >
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  {copied ? 'Link copiado!' : 'Copiar link'}
                </button>

                <a
                  href={whatsappShareUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#177245] py-3 text-xs font-semibold text-white hover:bg-[#125a36]"
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" /> WhatsApp
                </a>
              </div>

              <Link
                to="/painel/pagina"
                className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#E8C5D1] bg-[#FDF1F5] py-3 text-sm font-semibold text-[#B81D4E] hover:bg-[#FCE3EC]"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" /> Melhorar página (fotos, capa e
                portfólio)
              </Link>

              <Link
                to="/painel/divulgar"
                className="dondoca-cta-secundario inline-flex w-full items-center justify-center gap-2 py-2.5 text-xs font-semibold"
              >
                <QrCode className="h-4 w-4" aria-hidden="true" /> Baixar QR Code & Cartão pro Status
              </Link>

              <Link
                to="/painel"
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#1F1918] py-3 text-sm font-semibold text-white hover:bg-[#332A28]"
              >
                Abrir meu Painel "Hoje" <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>

              <Link
                to={`/m/${pro.slug}`}
                className="inline-flex items-center justify-center gap-1.5 pt-1 text-xs font-semibold text-[#635652] hover:text-[#1F1918]"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> Visualizar minha página
                pública
              </Link>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
