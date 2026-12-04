import { Check, Copy, ExternalLink, LogOut, Plus, Share2, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
        if (profissional.onboardingConcluido) {
          setStep(4);
        }
      })
      .catch(() => {
        clearToken();
        navigate('/entrar');
      })
      .finally(() => setLoading(false));
  }, [navigate]);

  function addServico() {
    setServicos((prev) => [
      ...prev,
      { nome: '', duracaoMin: 60, preco: 40, ativo: true, ordem: prev.length }
    ]);
  }

  function updateServico(index: number, patch: Partial<Servico>) {
    setServicos((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  }

  function removeServico(index: number) {
    setServicos((prev) => prev.filter((_, i) => i !== index));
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

  function handleLogout() {
    clearToken();
    navigate('/entrar');
  }

  if (loading || !pro) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6 text-sm text-slate-600">
        Carregando seu espaço...
      </main>
    );
  }

  const publicUrl = `${window.location.origin}/m/${pro.slug}`;
  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `Oi! Agora você pode agendar seu horário comigo direto pela minha página: ${publicUrl}`
  )}`;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6">
      <div className="mx-auto max-w-md space-y-5">
        <header className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">
              {pro.nomeFantasia}
            </p>
            <h1 className="text-lg font-bold text-slate-900">Configuração da Página</h1>
          </div>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100"
          >
            <LogOut className="h-3.5 w-3.5" /> Sair
          </button>
        </header>

        {/* Barra de progresso 4 passos */}
        <div className="grid grid-cols-4 gap-2">
          {[1, 2, 3, 4].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => setStep(num as 1 | 2 | 3 | 4)}
              className={`h-2 rounded-full transition ${
                step >= num ? 'bg-brand-600' : 'bg-slate-200'
              }`}
              aria-label={`Ir para passo ${num}`}
            />
          ))}
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        {/* PASSO 1: SERVIÇOS */}
        {step === 1 && (
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div>
              <h2 className="text-base font-bold">1. Seus serviços e preços</h2>
              <p className="text-xs text-slate-500">
                A duração bloqueia automaticamente o tempo certo na sua agenda.
              </p>
            </div>

            <div className="space-y-3">
              {servicos.map((servico, idx) => (
                <div key={idx} className="space-y-2 rounded-xl border border-slate-200 p-3">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={servico.nome}
                      onChange={(e) => updateServico(idx, { nome: e.target.value })}
                      placeholder="Nome do serviço (ex: Pé e Mão)"
                      className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => removeServico(idx)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      aria-label="Remover serviço"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] text-slate-500">Preço (R$)</label>
                      <input
                        type="number"
                        min={0}
                        step="1"
                        value={servico.preco}
                        onChange={(e) => updateServico(idx, { preco: Number(e.target.value) })}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-500">Duração (min)</label>
                      <select
                        value={servico.duracaoMin}
                        onChange={(e) => updateServico(idx, { duracaoMin: Number(e.target.value) })}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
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
              onClick={addServico}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-brand-300 py-2.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
            >
              <Plus className="h-4 w-4" /> Adicionar outro serviço
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => saveStep(2)}
              className="w-full rounded-xl bg-brand-600 py-3 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {saving ? 'Salvando...' : 'Salvar e ir para Horários →'}
            </button>
          </section>
        )}

        {/* PASSO 2: HORÁRIOS */}
        {step === 2 && (
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div>
              <h2 className="text-base font-bold">2. Horários de atendimento</h2>
              <p className="text-xs text-slate-500">
                Marque os dias que você trabalha (fuso America/Belem).
              </p>
            </div>

            <div className="space-y-2.5">
              {DIAS_SEMANA.map(({ key, short }) => {
                const dia = horarios[key] || { ativo: false, inicio: '09:00', fim: '18:00' };
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2"
                  >
                    <label className="flex items-center gap-2 text-sm font-medium">
                      <input
                        type="checkbox"
                        checked={dia.ativo}
                        onChange={(e) =>
                          setHorarios((prev) => ({
                            ...prev,
                            [key]: { ...dia, ativo: e.target.checked }
                          }))
                        }
                        className="h-4 w-4 accent-brand-600"
                      />
                      <span className="w-8">{short}</span>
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
                          className="rounded-lg border border-slate-300 px-1.5 py-1"
                        />
                        <span>às</span>
                        <input
                          type="time"
                          value={dia.fim}
                          onChange={(e) =>
                            setHorarios((prev) => ({
                              ...prev,
                              [key]: { ...dia, fim: e.target.value }
                            }))
                          }
                          className="rounded-lg border border-slate-300 px-1.5 py-1"
                        />
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">Fechado</span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-1/3 rounded-xl border border-slate-300 py-3 text-xs font-semibold text-slate-700"
              >
                ← Voltar
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => saveStep(3)}
                className="w-2/3 rounded-xl bg-brand-600 py-3 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {saving ? 'Salvando...' : 'Salvar e ir para Perfil →'}
              </button>
            </div>
          </section>
        )}

        {/* PASSO 3: PERFIL, ESPECIALIDADES, TEMA E SLUG */}
        {step === 3 && (
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div>
              <h2 className="text-base font-bold">3. Cara da sua página</h2>
              <p className="text-xs text-slate-500">
                Escolha sua cor, especialidades e personalize seu link.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Seu link exclusivo {pro.slugTravado && '(travado)'}
              </label>
              <div className="flex items-center rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs">
                <span className="text-slate-400">/m/</span>
                <input
                  type="text"
                  disabled={pro.slugTravado}
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  className="ml-1 flex-1 bg-transparent text-sm font-semibold text-slate-900 focus:outline-none disabled:text-slate-500"
                />
              </div>
              {!pro.slugTravado && (
                <p className="mt-1 text-[11px] text-slate-500">
                  Você pode personalizar 1 vez; depois o link trava para não quebrar QR impresso.
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Bio curta</label>
              <textarea
                rows={2}
                maxLength={240}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Ex: Especialista em fibra de vidro e gel. Atendimento com hora marcada no Coqueiro."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Rua / referência (opcional)
              </label>
              <input
                type="text"
                value={rua}
                onChange={(e) => setRua(e.target.value)}
                placeholder="Ex: Próximo à praça do Coqueiro"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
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
                      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                        selected
                          ? 'bg-brand-600 text-white'
                          : 'border border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">Cor da página</label>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(TEMAS) as TemaCor[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTemaCor(key)}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-medium ${
                      temaCor === key ? 'border-slate-900 bg-slate-50' : 'border-slate-200'
                    }`}
                  >
                    <span className={`h-4 w-4 rounded-full ${TEMAS[key].swatch}`} />
                    <span className="truncate">{TEMAS[key].label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="w-1/3 rounded-xl border border-slate-300 py-3 text-xs font-semibold text-slate-700"
              >
                ← Voltar
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => saveStep(4)}
                className="w-2/3 rounded-xl bg-brand-600 py-3 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {saving ? 'Publicando...' : 'Publicar minha página!'}
              </button>
            </div>
          </section>
        )}

        {/* PASSO 4: PÁGINA PRONTA */}
        {step === 4 && (
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <Check className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Sua página está no ar!</h2>
              <p className="mt-1 text-xs text-slate-600">
                Trial grátis de 14 dias ativo. Compartilhe seu link no status do WhatsApp:
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-mono text-slate-800 break-all">
              {publicUrl}
            </div>

            <div className="grid gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(publicUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-3 text-sm font-semibold text-white hover:bg-brand-700"
              >
                <Copy className="h-4 w-4" />
                {copied ? 'Link copiado!' : 'Copiar meu link'}
              </button>

              <a
                href={whatsappShareUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <Share2 className="h-4 w-4" /> Enviar no WhatsApp
              </a>

              <Link
                to="/painel/pagina"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-brand-300 bg-brand-50 py-3 text-sm font-semibold text-brand-700 hover:bg-brand-100"
              >
                ✨ Melhorar minha página de vendas (fotos e layout)
              </Link>

              <Link
                to="/painel/divulgar"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Baixar QR Code e Cartão para Status
              </Link>

              <Link
                to="/painel"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Abrir meu Painel "Hoje" →
              </Link>

              <Link
                to={`/m/${pro.slug}`}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <ExternalLink className="h-4 w-4" /> Ver minha página pública
              </Link>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
