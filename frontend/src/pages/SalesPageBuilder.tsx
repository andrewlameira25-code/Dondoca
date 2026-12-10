import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  ImagePlus,
  Layers,
  Palette,
  Save,
  Sparkles,
  Trash2,
  Upload
} from 'lucide-react';
import { ChangeEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, clearToken, fetchMyProfile, getToken, updateMyProfile } from '../lib/api';
import { compressImageFile } from '../lib/imageCompress';
import {
  BLOCOS_LABELS,
  BlocoPagina,
  DEFAULT_PAGINA_CONFIG,
  PaginaConfig,
  PortfolioItem,
  Profissional,
  TEMAS,
  TemaCor
} from '../types/profile';

type BuilderTab = 'visual' | 'portfolio' | 'posicao' | 'extras';

const CTA_SUGESTOES = ['Agendar', 'Garantir horário', 'Quero marcar', 'Reservar agora'];

export function SalesPageBuilder() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<BuilderTab>('visual');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [error, setError] = useState('');

  const [pro, setPro] = useState<Profissional | null>(null);
  const [nome, setNome] = useState('');
  const [nomeFantasia, setNomeFantasia] = useState('');
  const [bairro, setBairro] = useState('');
  const [slug, setSlug] = useState('');
  const [fotoUrl, setFotoUrl] = useState('');
  const [capaUrl, setCapaUrl] = useState('');
  const [bio, setBio] = useState('');
  const [temaCor, setTemaCor] = useState<TemaCor>('rose');
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [config, setConfig] = useState<PaginaConfig>(DEFAULT_PAGINA_CONFIG);

  useEffect(() => {
    if (!getToken()) {
      navigate('/entrar');
      return;
    }

    fetchMyProfile()
      .then(({ profissional }) => {
        setPro(profissional);
        setNome(profissional.nome || '');
        setNomeFantasia(profissional.nomeFantasia || '');
        setBairro(profissional.bairro || '');
        setSlug(profissional.slug || '');
        setFotoUrl(profissional.fotoUrl || '');
        setCapaUrl(profissional.capaUrl || '');
        setBio(profissional.bio || '');
        setTemaCor(profissional.temaCor || 'rose');
        setPortfolio(profissional.portfolio || []);
        setConfig({
          ...DEFAULT_PAGINA_CONFIG,
          ...(profissional.paginaConfig || {}),
          ordemBlocos:
            profissional.paginaConfig?.ordemBlocos?.length
              ? profissional.paginaConfig.ordemBlocos
              : DEFAULT_PAGINA_CONFIG.ordemBlocos,
          blocosOcultos: profissional.paginaConfig?.blocosOcultos || []
        });
      })
      .catch(() => {
        clearToken();
        navigate('/entrar');
      })
      .finally(() => setLoading(false));
  }, [navigate]);

  const maxPhotos = pro?.statusAssinatura === 'free' ? 5 : 12;

  async function handleSingleImageUpload(
    e: ChangeEvent<HTMLInputElement>,
    target: 'perfil' | 'capa'
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageFile(file, target === 'perfil' ? 420 : 960, 0.78);
      if (target === 'perfil') {
        setFotoUrl(compressed);
      } else {
        setCapaUrl(compressed);
        setConfig((prev) => ({ ...prev, estiloCabecalho: 'capa' }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar foto.');
    } finally {
      e.target.value = '';
    }
  }

  async function handlePortfolioUpload(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setError('');

    const remaining = maxPhotos - portfolio.length;
    if (remaining <= 0) {
      setError(`Limite atingido: seu plano permite até ${maxPhotos} fotos no portfólio.`);
      e.target.value = '';
      return;
    }

    const toProcess = files.slice(0, remaining);
    try {
      const compressedList = await Promise.all(
        toProcess.map((file) => compressImageFile(file, 800, 0.76))
      );
      setPortfolio((prev) => [
        ...prev,
        ...compressedList.map((imagemUrl) => ({ imagemUrl, legenda: '' }))
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao anexar fotos.');
    } finally {
      e.target.value = '';
    }
  }

  function movePortfolio(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= portfolio.length) return;
    setPortfolio((prev) => {
      const copy = [...prev];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  }

  function moveBlock(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= config.ordemBlocos.length) return;
    setConfig((prev) => {
      const copy = [...prev.ordemBlocos];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return { ...prev, ordemBlocos: copy };
    });
  }

  function toggleBlockVisibility(bloco: BlocoPagina) {
    setConfig((prev) => {
      const hidden = prev.blocosOcultos.includes(bloco);
      return {
        ...prev,
        blocosOcultos: hidden
          ? prev.blocosOcultos.filter((b) => b !== bloco)
          : [...prev.blocosOcultos, bloco]
      };
    });
  }

  function togglePagamento(metodo: 'pix' | 'dinheiro' | 'cartao') {
    setConfig((prev) => {
      const exists = prev.formasPagamento.includes(metodo);
      return {
        ...prev,
        formasPagamento: exists
          ? prev.formasPagamento.filter((m) => m !== metodo)
          : [...prev.formasPagamento, metodo]
      };
    });
  }

  async function handleSave() {
    setSaving(true);
    setError('');
    setSavedToast(false);
    try {
      const payload: Partial<Profissional> = {
        nome: nome.trim() || undefined,
        nomeFantasia: nomeFantasia.trim() || undefined,
        bairro: bairro.trim() || undefined,
        fotoUrl,
        capaUrl,
        bio,
        temaCor,
        portfolio,
        paginaConfig: config
      };
      if (pro && slug.trim() && slug.trim() !== pro.slug) {
        payload.slug = slug.trim();
      }
      const { profissional } = await updateMyProfile(payload);
      setPro(profissional);
      setSlug(profissional.slug);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2600);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao salvar sua página de vendas.');
    } finally {
      setSaving(false);
    }
  }

  if (loading || !pro) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-sm text-slate-500">
        Abrindo editor da página...
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-28">
      {/* Cabeçalho */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white px-4 py-3">
        <div className="mx-auto flex max-w-md items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Link
              to="/painel"
              className="shrink-0 rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
              aria-label="Voltar ao painel"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold text-slate-900">Melhorar página de vendas</h1>
              <p className="truncate text-[11px] text-slate-500">/m/{pro.slug}</p>
            </div>
          </div>

          <Link
            to={`/m/${pro.slug}`}
            target="_blank"
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-700"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Prévia
          </Link>
        </div>

        {/* Abas do editor */}
        <div className="mx-auto mt-3 grid max-w-md grid-cols-4 gap-1.5">
          {(
            [
              { id: 'visual', label: 'Perfil', icon: Palette },
              { id: 'portfolio', label: `Fotos (${portfolio.length})`, icon: ImagePlus },
              { id: 'posicao', label: 'Posição', icon: Layers },
              { id: 'extras', label: 'Vendas', icon: Sparkles }
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-semibold transition ${
                tab === id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-md space-y-4 px-4 pt-4">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        {savedToast && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
            <Check className="h-4 w-4" /> Página de vendas atualizada com sucesso!
          </div>
        )}

        {/* ABA 1: PERFIL & VISUAL */}
        {tab === 'visual' && (
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            {/* Nome do Espaço, Seu Nome, Bairro e Link */}
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <p className="text-xs font-bold text-slate-800">Identidade e Link da Página</p>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Nome do Espaço / Negócio (ex: Ana Unhas)
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={nomeFantasia}
                  onChange={(e) => setNomeFantasia(e.target.value)}
                  placeholder="Ex: Studio Ana Unhas"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Seu nome
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Seu nome"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Bairro
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={bairro}
                    onChange={(e) => setBairro(e.target.value)}
                    placeholder="Seu bairro"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Link da sua página (links antigos redirecionam sozinhos)
                </label>
                <div className="flex items-center rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs">
                  <span className="text-slate-400">/m/</span>
                  <input
                    type="text"
                    maxLength={48}
                    value={slug}
                    onChange={(e) =>
                      setSlug(
                        e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9-]+/g, '-')
                          .replace(/^-+/, '')
                      )
                    }
                    className="w-full bg-transparent font-semibold text-slate-900 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Foto de perfil + Capa */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2 rounded-xl border border-slate-200 p-3 text-center">
                <p className="text-xs font-semibold text-slate-700">Foto de Perfil</p>
                {fotoUrl ? (
                  <img
                    src={fotoUrl}
                    alt="Perfil"
                    className={`mx-auto h-16 w-16 object-cover ${
                      config.formatoFoto === 'redondo' ? 'rounded-full' : 'rounded-xl'
                    }`}
                  />
                ) : (
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-xs text-slate-400">
                    Sem foto
                  </div>
                )}
                <div className="flex justify-center gap-1">
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-brand-600 px-2.5 py-1.5 text-[11px] font-semibold text-white">
                    <Upload className="h-3 w-3" /> Anexar
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleSingleImageUpload(e, 'perfil')}
                      className="hidden"
                    />
                  </label>
                  {fotoUrl && (
                    <button
                      type="button"
                      onClick={() => setFotoUrl('')}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:text-red-600"
                      title="Remover foto"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-slate-200 p-3 text-center">
                <p className="text-xs font-semibold text-slate-700">Foto de Capa</p>
                {capaUrl ? (
                  <img
                    src={capaUrl}
                    alt="Capa"
                    className="mx-auto h-16 w-full rounded-lg object-cover"
                  />
                ) : (
                  <div className="mx-auto flex h-16 w-full items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-400">
                    Sem capa
                  </div>
                )}
                <div className="flex justify-center gap-1">
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white">
                    <Upload className="h-3 w-3" /> Anexar
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleSingleImageUpload(e, 'capa')}
                      className="hidden"
                    />
                  </label>
                  {capaUrl && (
                    <button
                      type="button"
                      onClick={() => setCapaUrl('')}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:text-red-600"
                      title="Remover capa"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Estilo do cabeçalho */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Estilo do perfil no topo
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'classico', label: 'Clássico' },
                    { id: 'capa', label: 'Com Capa' },
                    { id: 'minimal', label: 'Clean' }
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, estiloCabecalho: opt.id }))}
                    className={`rounded-xl border py-2 text-xs font-semibold ${
                      config.estiloCabecalho === opt.id
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Formato da foto */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Formato da foto de perfil
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'redondo', label: 'Redonda' },
                    { id: 'quadrado', label: 'Quadrada arredondada' }
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, formatoFoto: opt.id }))}
                    className={`rounded-xl border py-2 text-xs font-semibold ${
                      config.formatoFoto === opt.id
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Paleta de cor */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Paleta de cor
              </label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {(Object.keys(TEMAS) as TemaCor[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTemaCor(key)}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-medium ${
                      temaCor === key ? 'border-slate-900 bg-slate-50' : 'border-slate-200'
                    }`}
                  >
                    <span className={`h-4 w-4 shrink-0 rounded-full ${TEMAS[key].swatch}`} />
                    <span className="truncate">{TEMAS[key].label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Chamada promocional no topo */}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Faixa de destaque no topo (opcional)
              </label>
              <input
                type="text"
                maxLength={120}
                value={config.chamadaTopo}
                onChange={(e) => setConfig((prev) => ({ ...prev, chamadaTopo: e.target.value }))}
                placeholder="Ex: 10% OFF na 1ª visita • Atendimento com hora marcada"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            {/* Bio */}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Descrição / Bio
              </label>
              <textarea
                rows={3}
                maxLength={240}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Conte um pouco sobre seu trabalho para passar confiança..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </section>
        )}

        {/* ABA 2: PORTFÓLIO (ANEXOS) */}
        {tab === 'portfolio' && (
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Portfólio de Unhas</h2>
                <p className="text-[11px] text-slate-500">
                  {portfolio.length} de {maxPhotos} fotos usadas ({pro.statusAssinatura === 'free' ? 'Plano Free' : 'Trial/Pro'})
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-brand-600 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-700">
                <ImagePlus className="h-4 w-4" /> Anexar fotos
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePortfolioUpload}
                  className="hidden"
                />
              </label>
            </div>

            {portfolio.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                Anexe fotos reais das unhas que você faz. Páginas com fotos convertem muito mais!
              </div>
            ) : (
              <div className="space-y-2.5">
                {portfolio.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 p-2.5"
                  >
                    <img
                      src={item.imagemUrl}
                      alt={item.legenda || `Foto ${idx + 1}`}
                      className="h-16 w-16 shrink-0 rounded-lg object-cover"
                    />
                    <div className="flex-1 space-y-1.5">
                      <input
                        type="text"
                        maxLength={80}
                        value={item.legenda || ''}
                        onChange={(e) =>
                          setPortfolio((prev) =>
                            prev.map((p, i) => (i === idx ? { ...p, legenda: e.target.value } : p))
                          )
                        }
                        placeholder="Legenda opcional (ex: Fibra nude)"
                        className="w-full rounded-lg border border-slate-200 px-2 py-1 text-xs"
                      />
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => movePortfolio(idx, -1)}
                          className="rounded border border-slate-200 p-1 text-slate-500 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === portfolio.length - 1}
                          onClick={() => movePortfolio(idx, 1)}
                          className="rounded border border-slate-200 p-1 text-slate-500 disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPortfolio((prev) => prev.filter((_, i) => i !== idx))}
                          className="ml-auto rounded border border-red-200 p-1 text-red-500 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ABA 3: POSIÇÃO DOS BLOCOS */}
        {tab === 'posicao' && (
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Posição das seções na página</h2>
              <p className="text-xs text-slate-500">
                Use as setas para subir ou descer cada bloco, ou oculte o que não quiser mostrar.
              </p>
            </div>

            <div className="space-y-2">
              {config.ordemBlocos.map((bloco, idx) => {
                const isHidden = config.blocosOcultos.includes(bloco);
                const info = BLOCOS_LABELS[bloco];
                return (
                  <div
                    key={bloco}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                      isHidden ? 'border-slate-200 bg-slate-50 opacity-60' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900">
                        {idx + 1}. {info.titulo}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">{info.descricao}</p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveBlock(idx, -1)}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 disabled:opacity-30"
                        title="Subir"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === config.ordemBlocos.length - 1}
                        onClick={() => moveBlock(idx, 1)}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 disabled:opacity-30"
                        title="Descer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleBlockVisibility(bloco)}
                        className={`rounded-lg border p-1.5 ${
                          isHidden
                            ? 'border-slate-300 bg-slate-200 text-slate-600'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        }`}
                        title={isHidden ? 'Mostrar bloco' : 'Ocultar bloco'}
                      >
                        {isHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* ABA 4: VENDAS & EXTRAS */}
        {tab === 'extras' && (
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Texto do botão de agendamento
              </label>
              <input
                type="text"
                maxLength={28}
                value={config.textoBotaoAgendar}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, textoBotaoAgendar: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {CTA_SUGESTOES.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, textoBotaoAgendar: sug }))}
                    className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-200"
                  >
                    {sug}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Instagram (opcional)
              </label>
              <input
                type="text"
                maxLength={60}
                value={config.instagram}
                onChange={(e) => setConfig((prev) => ({ ...prev, instagram: e.target.value }))}
                placeholder="@anaunhas.belem"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs">
              <div>
                <p className="font-semibold text-slate-900">Botão "Tirar dúvida no WhatsApp"</p>
                <p className="text-[11px] text-slate-500">
                  Exibe um atalho direto para o seu WhatsApp na página.
                </p>
              </div>
              <input
                type="checkbox"
                checked={config.mostrarBotaoWhatsapp}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, mostrarBotaoWhatsapp: e.target.checked }))
                }
                className="h-4 w-4 accent-brand-600"
              />
            </label>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Formas de pagamento aceitas
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'pix', label: 'Pix' },
                    { id: 'dinheiro', label: 'Dinheiro' },
                    { id: 'cartao', label: 'Cartão' }
                  ] as const
                ).map((m) => {
                  const active = config.formasPagamento.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => togglePagamento(m.id)}
                      className={`rounded-xl border py-2 text-xs font-semibold ${
                        active
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      {active ? '✓ ' : ''}
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Aviso importante / Regras do espaço
              </label>
              <textarea
                rows={3}
                maxLength={260}
                value={config.avisoImportante}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, avisoImportante: e.target.value }))
                }
                placeholder="Ex: Tolerância máxima de 15 minutos de atraso. Não atendemos acompanhantes."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </section>
        )}
      </main>

      {/* Botão fixo de salvar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white px-4 py-3">
        <div className="mx-auto flex max-w-md gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand-600 py-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Salvando alterações...' : 'Salvar página de vendas'}
          </button>
        </div>
      </div>
    </div>
  );
}
