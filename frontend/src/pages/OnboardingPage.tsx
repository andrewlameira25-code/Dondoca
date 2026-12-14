import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  GripVertical,
  Headphones,
  HelpCircle,
  LogOut,
  Plus,
  QrCode,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trash2,
  X
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GuidedTour, TourStep } from '../components/GuidedTour';
import { MelhorarPaginaNudge } from '../components/MelhorarPaginaNudge';
import { ThemeToggleButton } from '../components/ThemeToggleButton';
import {
  CATEGORIAS_CATALOGO,
  CATEGORIAS_LISTA,
  CategoriaProfissional
} from '../data/categorias';
import '../features/landing/landing.css';
import { ApiError, clearToken, fetchMyProfile, getToken, updateMyProfile } from '../lib/api';
import {
  DIAS_SEMANA,
  HorariosFuncionamento,
  ModalidadeAtendimento,
  Profissional,
  Servico,
  TEMAS,
  TemaCor
} from '../types/profile';

const PASSOS = [
  { num: 1, label: 'Serviços' },
  { num: 2, label: 'Horários' },
  { num: 3, label: 'Perfil & Pix' },
  { num: 4, label: 'No ar!' }
] as const;

const DURACOES_OPCOES = [
  { min: 15, label: '15 min' },
  { min: 30, label: '30 min' },
  { min: 45, label: '45 min' },
  { min: 60, label: '1h' },
  { min: 75, label: '1h15' },
  { min: 90, label: '1h30' },
  { min: 120, label: '2h' },
  { min: 150, label: '2h30' },
  { min: 180, label: '3h' },
  { min: 240, label: '4h' },
  { min: 300, label: '5h' },
  { min: 360, label: '6h' },
  { min: 420, label: '7h' },
  { min: 480, label: '8h' }
];

function slugPreview(raw?: string): string {
  return (
    String(raw || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'seu-link'
  );
}

const ONBOARDING_TOUR_STEPS: TourStep[] = [
  {
    target: '[data-tour="onboarding-steps"]',
    title: 'Configure sua página em 4 passos rápidos',
    description:
      'Você pode navegar entre os 4 passos acima a qualquer momento: Serviços, Horários, Visual/Pix e Publicação do seu link.'
  },
  {
    title: 'Passo 1: Área, Serviços e Sinal Pix',
    description:
      'Escolha sua área de atuação, cadastre seus serviços com duração (até 8h) e defina um Sinal Pix opcional para evitar faltas.'
  },
  {
    title: 'Passo 2 e 3: Horários, Cancelamento e Chave Pix',
    description:
      'Defina seus horários, o intervalo entre clientes, o prazo mínimo de cancelamento (2h a 24h) e sua Chave Pix direta.'
  },
  {
    title: 'Passo 4: Link pronto para divulgar!',
    description:
      'Ao finalizar, seu link /m/seu-nome já fica no ar para receber agendamentos 24h por dia e abrir o Painel "Hoje".'
  }
];

export function OnboardingPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [tourOpen, setTourOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const [pro, setPro] = useState<Profissional | null>(null);
  const [nome, setNome] = useState('');
  const [nomeFantasia, setNomeFantasia] = useState('');
  const [bairro, setBairro] = useState('');
  const [categoria, setCategoria] = useState<CategoriaProfissional>('manicure');
  const [categoriasServicos, setCategoriasServicos] = useState<string[]>([
    'Alongamento',
    'Postiça',
    'Manutenção',
    'Outros'
  ]);
  const [novaCategoriaNome, setNovaCategoriaNome] = useState('');
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [dragServiceIdx, setDragServiceIdx] = useState<number | null>(null);
  const [dragOverServiceIdx, setDragOverServiceIdx] = useState<number | null>(null);
  const [dragOverCategory, setDragOverCategory] = useState<string | null>(null);
  const [dragCategoryIdx, setDragCategoryIdx] = useState<number | null>(null);
  const [dragOverCategoryIdx, setDragOverCategoryIdx] = useState<number | null>(null);
  const [showAreaSelect, setShowAreaSelect] = useState(false);
  const [showAdvancedServicos, setShowAdvancedServicos] = useState(false);
  const [showAdvancedHorarios, setShowAdvancedHorarios] = useState(false);
  const [showAdvancedPerfil, setShowAdvancedPerfil] = useState(false);
  const [horarios, setHorarios] = useState<HorariosFuncionamento>({});
  const [bufferMin, setBufferMin] = useState<0 | 10 | 15 | 30>(0);
  const [limiteCancelamentoHoras, setLimiteCancelamentoHoras] = useState<2 | 6 | 12 | 24>(6);
  const [modalidade, setModalidade] = useState<ModalidadeAtendimento>('espaco_proprio');
  const [taxaDeslocamento, setTaxaDeslocamento] = useState(0);
  const [chavePix, setChavePix] = useState('');
  const [perguntasPreTriagem, setPerguntasPreTriagem] = useState<string[]>([]);
  const [novaPergunta, setNovaPergunta] = useState('');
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
        const cat = profissional.categoria || 'manicure';
        const preset = CATEGORIAS_CATALOGO[cat] || CATEGORIAS_CATALOGO.manicure;

        setPro(profissional);
        setNome(profissional.nome || '');
        setNomeFantasia(profissional.nomeFantasia || '');
        setBairro(profissional.bairro || '');
        setCategoria(cat);

        const initialServicos: Servico[] =
          profissional.servicos.length > 0
            ? profissional.servicos
            : preset.servicosRapidos.slice(0, 3).map((s, idx) => ({
                ...s,
                sinalPixValor: s.sinalPixValor ?? 0,
                ativo: true,
                ordem: idx
              }));

        const savedCats =
          profissional.categoriasServicos && profissional.categoriasServicos.length > 0
            ? [...profissional.categoriasServicos]
            : [...preset.categoriasServicos];

        for (const s of initialServicos) {
          const catName = s.categoria?.trim();
          if (catName && !savedCats.some((c) => c.toLowerCase() === catName.toLowerCase())) {
            savedCats.push(catName);
          }
        }
        if (!savedCats.some((c) => c.toLowerCase() === 'outros')) {
          savedCats.push('Outros');
        }

        setCategoriasServicos(savedCats);
        const mappedServicos = initialServicos.map((s) => ({
          ...s,
          categoria: s.categoria?.trim() || 'Outros'
        }));
        setServicos(mappedServicos);

        // Se já possui 2+ categorias com serviços cadastrados (ex.: salão organizado), abre o modo Categorias automaticamente
        const distinctUsedCats = new Set(
          mappedServicos
            .map((s) => (s.categoria || '').trim().toLowerCase())
            .filter(Boolean)
        );
        if (profissional.servicos.length > 0 && distinctUsedCats.size >= 2) {
          setShowAdvancedServicos(true);
        }
        setHorarios(profissional.horariosFuncionamento || {});
        setBufferMin(profissional.configAgenda?.intervaloEntreAtendimentosMin ?? 0);
        setLimiteCancelamentoHoras(profissional.configAgenda?.limiteCancelamentoHoras ?? 6);
        setModalidade(profissional.configAgenda?.modalidadeAtendimento ?? 'espaco_proprio');
        setTaxaDeslocamento(profissional.configAgenda?.taxaDeslocamento ?? 0);
        setChavePix(profissional.configAgenda?.chavePix ?? '');
        setPerguntasPreTriagem(profissional.configAgenda?.perguntasPreTriagem ?? []);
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

  const presetAtual = CATEGORIAS_CATALOGO[categoria] || CATEGORIAS_CATALOGO.manicure;

  function resolveCategoriaServico(raw?: string): string {
    const clean = raw?.trim();
    if (!clean) return categoriasServicos[categoriasServicos.length - 1] || 'Outros';
    const found = categoriasServicos.find((c) => c.toLowerCase() === clean.toLowerCase());
    return found || clean;
  }

  function handleAreaChange(novaArea: CategoriaProfissional) {
    setCategoria(novaArea);
    const novoPreset = CATEGORIAS_CATALOGO[novaArea] || CATEGORIAS_CATALOGO.manicure;
    setCategoriasServicos((prev) => {
      const usadas = prev.filter((catName) =>
        servicos.some((s) => resolveCategoriaServico(s.categoria).toLowerCase() === catName.toLowerCase())
      );
      const merged = [...novoPreset.categoriasServicos];
      for (const u of usadas) {
        if (!merged.some((c) => c.toLowerCase() === u.toLowerCase())) {
          merged.push(u);
        }
      }
      if (!merged.some((c) => c.toLowerCase() === 'outros')) {
        merged.push('Outros');
      }
      return merged;
    });
  }

  function addCategoriaServico() {
    const clean = novaCategoriaNome.trim();
    if (clean.length < 2 || categoriasServicos.length >= 20) return;
    if (categoriasServicos.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      setNovaCategoriaNome('');
      return;
    }
    setCategoriasServicos((prev) => {
      const outrosIdx = prev.findIndex((c) => c.toLowerCase() === 'outros');
      if (outrosIdx >= 0) {
        const next = [...prev];
        next.splice(outrosIdx, 0, clean);
        return next;
      }
      return [...prev, clean];
    });
    setNovaCategoriaNome('');
  }

  function removeCategoriaServico(catName: string) {
    if (catName.toLowerCase() === 'outros') return;
    const fallbackCat =
      categoriasServicos.find((c) => c.toLowerCase() === 'outros') ||
      categoriasServicos.find((c) => c !== catName) ||
      'Outros';

    setServicos((prev) =>
      prev.map((s) =>
        resolveCategoriaServico(s.categoria).toLowerCase() === catName.toLowerCase()
          ? { ...s, categoria: fallbackCat }
          : s
      )
    );
    setCategoriasServicos((prev) => prev.filter((c) => c !== catName));
  }

  function moveCategoria(fromIdx: number, toIdx: number) {
    if (fromIdx === toIdx || toIdx < 0 || toIdx >= categoriasServicos.length) return;
    setCategoriasServicos((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  }

  function addServico(preset?: {
    nome: string;
    categoria?: string;
    duracaoMin: number;
    preco: number;
    sinalPixValor?: number;
  }) {
    const targetCat = preset?.categoria?.trim() || categoriasServicos[0] || 'Outros';
    if (!categoriasServicos.some((c) => c.toLowerCase() === targetCat.toLowerCase())) {
      setCategoriasServicos((prev) => [...prev, targetCat]);
    }
    setServicos((prev) => [
      ...prev,
      {
        nome: preset?.nome ?? '',
        categoria: targetCat,
        duracaoMin: preset?.duracaoMin ?? 60,
        preco: preset?.preco ?? 50,
        sinalPixValor: preset?.sinalPixValor ?? 0,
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

  function moveServicoWithinCategory(globalIdx: number, direction: -1 | 1) {
    const targetCat = resolveCategoriaServico(servicos[globalIdx]?.categoria);
    const sameCatIndices = servicos
      .map((s, i) => ({ s, i }))
      .filter(({ s }) => resolveCategoriaServico(s.categoria).toLowerCase() === targetCat.toLowerCase())
      .map(({ i }) => i);

    const pos = sameCatIndices.indexOf(globalIdx);
    const swapPos = pos + direction;
    if (pos < 0 || swapPos < 0 || swapPos >= sameCatIndices.length) return;

    const otherGlobalIdx = sameCatIndices[swapPos];
    setServicos((prev) => {
      const next = [...prev];
      const temp = next[globalIdx];
      next[globalIdx] = next[otherGlobalIdx];
      next[otherGlobalIdx] = temp;
      return next;
    });
  }

  function dropServicoOnServico(fromIdx: number, toIdx: number, targetCategory: string) {
    if (fromIdx === toIdx) return;
    setServicos((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      if (!moved) return prev;
      const adjustedToIdx = fromIdx < toIdx ? toIdx - 1 : toIdx;
      next.splice(adjustedToIdx, 0, { ...moved, categoria: targetCategory });
      return next;
    });
  }

  function dropServicoOnCategory(fromIdx: number, targetCategory: string) {
    setServicos((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      if (!moved) return prev;
      next.push({ ...moved, categoria: targetCategory });
      return next;
    });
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

  function aplicarExpedientePreset(preset: 'seg_sex' | 'seg_sab' | 'ter_sab') {
    const diaPadrao = (inicio: string, fim: string) => ({
      ativo: true,
      inicio,
      fim,
      almocoInicio: '12:00',
      almocoFim: '13:00'
    });
    const fechado = { ativo: false, inicio: '09:00', fim: '18:00' };

    if (preset === 'seg_sex') {
      setHorarios({
        '0': { ...fechado },
        '1': diaPadrao('09:00', '18:00'),
        '2': diaPadrao('09:00', '18:00'),
        '3': diaPadrao('09:00', '18:00'),
        '4': diaPadrao('09:00', '18:00'),
        '5': diaPadrao('09:00', '18:00'),
        '6': { ...fechado }
      });
    } else if (preset === 'seg_sab') {
      setHorarios({
        '0': { ...fechado },
        '1': diaPadrao('09:00', '18:00'),
        '2': diaPadrao('09:00', '18:00'),
        '3': diaPadrao('09:00', '18:00'),
        '4': diaPadrao('09:00', '18:00'),
        '5': diaPadrao('09:00', '18:00'),
        '6': diaPadrao('09:00', '16:00')
      });
    } else {
      setHorarios({
        '0': { ...fechado },
        '1': { ...fechado },
        '2': diaPadrao('09:00', '19:00'),
        '3': diaPadrao('09:00', '19:00'),
        '4': diaPadrao('09:00', '19:00'),
        '5': diaPadrao('09:00', '19:00'),
        '6': diaPadrao('09:00', '18:00')
      });
    }
  }

  function toggleEspecialidade(item: string) {
    setEspecialidades((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  }

  function addPerguntaPreTriagem(texto: string) {
    const clean = texto.trim();
    if (clean.length < 3 || perguntasPreTriagem.length >= 3) return;
    if (!perguntasPreTriagem.includes(clean)) {
      setPerguntasPreTriagem((prev) => [...prev, clean]);
    }
    setNovaPergunta('');
  }

  async function saveStep(nextStep: 1 | 2 | 3 | 4) {
    if (step === 4) {
      setStep(nextStep);
      return;
    }
    setError('');
    setSaving(true);
    try {
      const payload: Partial<Profissional> = { categoria };
      if (step === 1) {
        const orderedByCategories: Servico[] = [];
        for (const catName of categoriasServicos) {
          const items = servicos.filter(
            (s) =>
              s.nome.trim().length >= 2 &&
              resolveCategoriaServico(s.categoria).toLowerCase() === catName.toLowerCase()
          );
          for (const item of items) {
            orderedByCategories.push({ ...item, categoria: catName });
          }
        }
        for (const s of servicos) {
          if (
            s.nome.trim().length >= 2 &&
            !orderedByCategories.includes(s) &&
            !categoriasServicos.some(
              (c) => c.toLowerCase() === resolveCategoriaServico(s.categoria).toLowerCase()
            )
          ) {
            orderedByCategories.push({ ...s, categoria: resolveCategoriaServico(s.categoria) });
          }
        }

        const validServicos = orderedByCategories.map((s, idx) => ({
          ...s,
          sinalPixValor: s.sinalPixValor ?? 0,
          ordem: idx
        }));
        if (validServicos.length === 0) {
          setError('Adicione pelo menos 1 serviço com nome para continuar.');
          setSaving(false);
          return;
        }
        payload.categoriasServicos = categoriasServicos;
        payload.servicos = validServicos;
      } else if (step === 2) {
        payload.horariosFuncionamento = horarios;
        payload.configAgenda = {
          ...(pro?.configAgenda || {
            lembrete24hAtivo: false,
            faltasParaConfirmacao1h: 2,
            perguntasPreTriagem: []
          }),
          limiteCancelamentoHoras,
          intervaloEntreAtendimentosMin: bufferMin,
          modalidadeAtendimento: modalidade,
          taxaDeslocamento: modalidade === 'espaco_proprio' ? 0 : taxaDeslocamento
        };
      } else if (step === 3) {
        if (nome.trim()) payload.nome = nome.trim();
        if (nomeFantasia.trim()) payload.nomeFantasia = nomeFantasia.trim();
        if (bairro.trim()) payload.bairro = bairro.trim();
        payload.bio = bio;
        payload.rua = rua;
        payload.temaCor = temaCor;
        payload.especialidades = especialidades;
        if (nextStep === 4) {
          payload.onboardingConcluido = true;
        }
        payload.configAgenda = {
          ...(pro?.configAgenda || {
            lembrete24hAtivo: false,
            faltasParaConfirmacao1h: 2
          }),
          limiteCancelamentoHoras,
          intervaloEntreAtendimentosMin: bufferMin,
          modalidadeAtendimento: modalidade,
          taxaDeslocamento: modalidade === 'espaco_proprio' ? 0 : taxaDeslocamento,
          chavePix: chavePix.trim(),
          perguntasPreTriagem
        };
        if (pro && slug.trim() && slug.trim() !== pro.slug) {
          payload.slug = slug.trim();
        }
      }

      const { profissional } = await updateMyProfile(payload);
      setPro(profissional);
      if (profissional?.slug) {
        setSlug(profissional.slug);
      }
      setStep(nextStep);
      window.scrollTo({ top: 0, behavior: 'smooth' });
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
    <div className="dondoca-landing min-h-screen pb-28">
      <header className="sticky top-0 z-20 border-b border-[#EAE2DA] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-2 px-4 py-3 sm:py-3.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            {pro.onboardingConcluido ? (
              <Link
                to="/painel"
                aria-label="Voltar ao painel"
                className="shrink-0 rounded-lg border border-[#EAE2DA] p-1.5 text-[#635652] hover:bg-[#FAF7F4]"
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
            ) : (
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#B81D4E] text-xs font-bold text-white">
                D
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-[#C98A5B]">
                {pro.nomeFantasia}
              </p>
              <h1 className="dondoca-titulo truncate text-sm font-bold text-[#1F1918] sm:text-base">
                Configurar sua página
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <a
              href={`https://wa.me/5591987642600?text=${encodeURIComponent(
                'Oi! Preciso de ajuda para configurar minha página no Dondocca.'
              )}`}
              target="_blank"
              rel="noreferrer"
              aria-label="Ajuda no WhatsApp"
              title="Precisa de ajuda? Fale no WhatsApp"
              className="inline-flex items-center gap-1 rounded-lg border border-[#CBEAD7] bg-[#EBF7F0] px-2 py-1.5 text-xs font-semibold text-[#177245] hover:bg-[#DCF3E6]"
            >
              <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Ajuda Zap</span>
            </a>
            <ThemeToggleButton />
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              aria-label="Abrir tour guiado"
              title="Tour guiado"
              className="inline-flex items-center gap-1 rounded-lg border border-[#EAE2DA] p-2 text-xs font-medium text-[#635652] hover:bg-[#FAF7F4] sm:px-2.5 sm:py-1.5"
            >
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Tour</span>
            </button>
            <button
              type="button"
              onClick={() => {
                clearToken();
                navigate('/entrar');
              }}
              aria-label="Sair da conta"
              title="Sair"
              className="inline-flex items-center gap-1 rounded-lg border border-[#EAE2DA] p-2 text-xs font-medium text-[#635652] hover:bg-[#FAF7F4] sm:px-2.5 sm:py-1.5"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-xl space-y-5 px-4 pt-6">
        <nav
          data-tour="onboarding-steps"
          aria-label="Passos de configuração"
          className="grid grid-cols-4 gap-2"
        >
          {PASSOS.map((p) => {
            const ativo = step === p.num;
            const concluido = step > p.num;
            return (
              <button
                key={p.num}
                type="button"
                disabled={saving}
                onClick={() => {
                  if (p.num !== step) void saveStep(p.num);
                }}
                className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-center transition disabled:opacity-60 ${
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

        {/* PASSO 1: SERVIÇOS (MODO SIMPLES POR PADRÃO + AVANÇADO RECOLHÍVEL) */}
        {step === 1 && (
          <section className="dondoca-card-editorial space-y-5 p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="dondoca-titulo text-xl font-bold text-[#1F1918]">
                  1. Seus serviços e preços
                </h2>
                <p className="mt-1 text-xs text-[#635652]">
                  Toque nas sugestões abaixo ou edite nome, valor e tempo. Você pode mudar tudo depois.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAreaSelect((prev) => !prev)}
                className="rounded-full border border-[#EAE2DA] bg-[#FAF7F4] px-2.5 py-1 text-[11px] font-semibold text-[#635652] hover:border-[#C98A5B] hover:text-[#1F1918]"
              >
                Área: <strong className="text-[#1F1918]">{presetAtual.label}</strong> • Trocar
              </button>
            </div>

            {showAreaSelect && (
              <div className="rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3">
                <label className="mb-1 block text-xs font-semibold text-[#1F1918]">
                  Escolha sua área de atuação
                </label>
                <select
                  value={categoria}
                  onChange={(e) => {
                    handleAreaChange(e.target.value as CategoriaProfissional);
                    setShowAreaSelect(false);
                  }}
                  className="w-full rounded-lg border border-[#EAE2DA] bg-white px-3 py-2 text-sm font-semibold text-[#1F1918]"
                >
                  {CATEGORIAS_LISTA.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#C98A5B]">
                Adicionar rápido em 1 toque:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {presetAtual.servicosRapidos.map((item) => (
                  <button
                    key={item.nome}
                    type="button"
                    onClick={() => addServico(item)}
                    className="rounded-full border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-1.5 text-xs font-medium text-[#1F1918] transition hover:border-[#B81D4E] hover:bg-[#FDF1F5] hover:text-[#B81D4E]"
                  >
                    + {item.nome}
                  </button>
                ))}
              </div>
            </div>

            {/* Toggle Modo Simples vs Organizar Categorias / Sinal Pix */}
            <button
              type="button"
              onClick={() => setShowAdvancedServicos((prev) => !prev)}
              className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] px-3.5 py-2.5 text-left text-xs font-semibold text-[#1F1918] transition hover:border-[#C98A5B]"
            >
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#B81D4E]" aria-hidden="true" />
                {showAdvancedServicos
                  ? 'Ocultar categorias, ordem e Sinal Pix (Modo Simples)'
                  : 'Organizar por categorias, reordenar ou cobrar Sinal Pix (opcional)'}
              </span>
              {showAdvancedServicos ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-[#635652]" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-[#635652]" aria-hidden="true" />
              )}
            </button>

            {!showAdvancedServicos ? (
              /* MODO SIMPLES: apenas Nome, Preço e Duração */
              <div className="space-y-3">
                {servicos.map((servico, idx) => (
                  <div
                    key={`${idx}-${servico._id || 'simple'}`}
                    className="space-y-2.5 rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3.5"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={servico.nome}
                        onChange={(e) => updateServico(idx, { nome: e.target.value })}
                        placeholder="Nome do serviço (ex.: Pé e Mão)"
                        className="min-w-0 flex-1 rounded-lg border border-[#EAE2DA] bg-white px-3 py-2 text-sm font-medium text-[#1F1918] focus:border-[#B81D4E] focus:outline-none"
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
                          Tempo de atendimento
                        </label>
                        <select
                          value={servico.duracaoMin}
                          onChange={(e) =>
                            updateServico(idx, { duracaoMin: Number(e.target.value) })
                          }
                          className="w-full rounded-lg border border-[#EAE2DA] bg-white px-2.5 py-2 text-sm text-[#1F1918]"
                        >
                          {DURACOES_OPCOES.map((d) => (
                            <option key={d.min} value={d.min}>
                              {d.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() => addServico({ nome: '', duracaoMin: 60, preco: 50 })}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#C98A5B] bg-[#FAF7F4] py-2.5 text-xs font-semibold text-[#1F1918] hover:bg-[#F4EEE8]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" /> Adicionar outro serviço
                </button>
              </div>
            ) : (
              /* MODO AVANÇADO: Categorias, Arrastar e Soltar, Setas ↑/↓ e Sinal Pix */
              <div className="space-y-4">
                <div className="space-y-2.5 rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#C98A5B]">
                      <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                      Categorias de serviços (arraste para ordenar)
                    </p>
                    <span className="text-[11px] text-[#635652]">
                      {categoriasServicos.length}/20
                    </span>
                  </div>

              <div className="flex flex-wrap gap-1.5">
                {categoriasServicos.map((catName, catIdx) => {
                  const isOutros = catName.toLowerCase() === 'outros';
                  const count = servicos.filter(
                    (s) =>
                      resolveCategoriaServico(s.categoria).toLowerCase() === catName.toLowerCase()
                  ).length;
                  return (
                    <div
                      key={catName}
                      draggable
                      onDragStart={() => setDragCategoryIdx(catIdx)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragCategoryIdx !== null && dragCategoryIdx !== catIdx) {
                          setDragOverCategoryIdx(catIdx);
                        }
                      }}
                      onDragLeave={() => setDragOverCategoryIdx(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragCategoryIdx !== null) {
                          moveCategoria(dragCategoryIdx, catIdx);
                        }
                        setDragCategoryIdx(null);
                        setDragOverCategoryIdx(null);
                      }}
                      onDragEnd={() => {
                        setDragCategoryIdx(null);
                        setDragOverCategoryIdx(null);
                      }}
                      className={`inline-flex cursor-grab items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition active:cursor-grabbing ${
                        dragOverCategoryIdx === catIdx
                          ? 'border-[#B81D4E] bg-[#FDF1F5] text-[#B81D4E] ring-2 ring-[#B81D4E]/30'
                          : 'border-[#EAE2DA] bg-white text-[#1F1918]'
                      }`}
                    >
                      <GripVertical className="h-3 w-3 text-[#9E918B]" aria-hidden="true" />
                      <span>{catName}</span>
                      <span className="rounded-full bg-[#F4EEE8] px-1.5 text-[10px] text-[#635652]">
                        {count}
                      </span>
                      {!isOutros && (
                        <button
                          type="button"
                          onClick={() => removeCategoriaServico(catName)}
                          aria-label={`Remover categoria ${catName}`}
                          title="Remover categoria (serviços vão para Outros)"
                          className="ml-0.5 rounded-full p-0.5 text-[#9E918B] hover:bg-red-50 hover:text-red-600"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={40}
                  value={novaCategoriaNome}
                  onChange={(e) => setNovaCategoriaNome(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCategoriaServico();
                    }
                  }}
                  placeholder="Nova categoria (ex.: Blindagem, Spa, Combos...)"
                  className="flex-1 rounded-lg border border-[#EAE2DA] bg-white px-3 py-1.5 text-xs text-[#1F1918] focus:border-[#B81D4E] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addCategoriaServico}
                  disabled={novaCategoriaNome.trim().length < 2}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#1F1918] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#3a302e] disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Criar
                </button>
              </div>
            </div>

            {/* Grupos de serviços por categoria com Arrastar e Soltar + Setas ↑/↓ */}
            <div className="space-y-4">
              {categoriasServicos.map((catName, catIdx) => {
                const itensDaCategoria = servicos
                  .map((servico, globalIdx) => ({ servico, globalIdx }))
                  .filter(
                    ({ servico }) =>
                      resolveCategoriaServico(servico.categoria).toLowerCase() ===
                      catName.toLowerCase()
                  );

                const isCategoryDropTarget =
                  dragServiceIdx !== null && dragOverCategory === catName;

                return (
                  <div
                    key={catName}
                    onDragOver={(e) => {
                      if (dragServiceIdx !== null) {
                        e.preventDefault();
                        setDragOverCategory(catName);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverCategory === catName) setDragOverCategory(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragServiceIdx !== null) {
                        dropServicoOnCategory(dragServiceIdx, catName);
                      }
                      setDragServiceIdx(null);
                      setDragOverServiceIdx(null);
                      setDragOverCategory(null);
                    }}
                    className={`space-y-2.5 rounded-2xl border p-3.5 transition ${
                      isCategoryDropTarget
                        ? 'border-[#B81D4E] bg-[#FDF1F5]/60 ring-2 ring-[#B81D4E]/25'
                        : 'border-[#EAE2DA] bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-[#F4EEE8] pb-2">
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#B81D4E]" />
                        <h3 className="text-sm font-bold text-[#1F1918]">{catName}</h3>
                        <span className="rounded-full bg-[#FAF7F4] px-2 py-0.5 text-[11px] font-semibold text-[#635652]">
                          {itensDaCategoria.length}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={catIdx === 0}
                          onClick={() => moveCategoria(catIdx, catIdx - 1)}
                          aria-label={`Subir categoria ${catName}`}
                          title="Subir categoria"
                          className="rounded-md border border-[#EAE2DA] p-1 text-[#635652] hover:bg-[#FAF7F4] disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={catIdx === categoriasServicos.length - 1}
                          onClick={() => moveCategoria(catIdx, catIdx + 1)}
                          aria-label={`Descer categoria ${catName}`}
                          title="Descer categoria"
                          className="rounded-md border border-[#EAE2DA] p-1 text-[#635652] hover:bg-[#FAF7F4] disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {itensDaCategoria.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-[#EAE2DA] bg-[#FAF7F4] px-3 py-3 text-center text-xs text-[#9E918B]">
                        Arraste um serviço para cá ou clique abaixo para adicionar em{' '}
                        <strong className="text-[#635652]">{catName}</strong>.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {itensDaCategoria.map(({ servico, globalIdx }, posInCat) => (
                          <div
                            key={`${globalIdx}-${servico._id || 'new'}`}
                            draggable
                            onDragStart={(e) => {
                              e.stopPropagation();
                              setDragServiceIdx(globalIdx);
                            }}
                            onDragOver={(e) => {
                              if (dragServiceIdx !== null) {
                                e.preventDefault();
                                e.stopPropagation();
                                setDragOverServiceIdx(globalIdx);
                                setDragOverCategory(catName);
                              }
                            }}
                            onDrop={(e) => {
                              if (dragServiceIdx !== null) {
                                e.preventDefault();
                                e.stopPropagation();
                                dropServicoOnServico(dragServiceIdx, globalIdx, catName);
                                setDragServiceIdx(null);
                                setDragOverServiceIdx(null);
                                setDragOverCategory(null);
                              }
                            }}
                            onDragEnd={() => {
                              setDragServiceIdx(null);
                              setDragOverServiceIdx(null);
                              setDragOverCategory(null);
                            }}
                            className={`space-y-2.5 rounded-xl border p-3 transition ${
                              dragServiceIdx === globalIdx
                                ? 'border-[#B81D4E] bg-[#FDF1F5] opacity-60'
                                : dragOverServiceIdx === globalIdx
                                  ? 'border-[#B81D4E] bg-[#FDF1F5]/50 ring-2 ring-[#B81D4E]/30'
                                  : 'border-[#EAE2DA] bg-[#FAF7F4]'
                            }`}
                          >
                            <div className="flex items-center gap-1.5">
                              <span
                                title="Arraste para reordenar ou mover de categoria"
                                className="cursor-grab p-1 text-[#9E918B] hover:text-[#1F1918] active:cursor-grabbing"
                              >
                                <GripVertical className="h-4 w-4" aria-hidden="true" />
                              </span>
                              <input
                                type="text"
                                value={servico.nome}
                                onChange={(e) => updateServico(globalIdx, { nome: e.target.value })}
                                placeholder="Nome do serviço (ex.: Soft Gel)"
                                className="min-w-0 flex-1 rounded-lg border border-[#EAE2DA] bg-white px-3 py-2 text-sm font-medium text-[#1F1918] focus:border-[#B81D4E] focus:outline-none"
                              />
                              <div className="flex items-center gap-0.5">
                                <button
                                  type="button"
                                  disabled={posInCat === 0}
                                  onClick={() => moveServicoWithinCategory(globalIdx, -1)}
                                  aria-label="Subir serviço"
                                  title="Subir serviço"
                                  className="rounded-lg border border-[#EAE2DA] bg-white p-1.5 text-[#635652] hover:bg-[#FAF7F4] disabled:opacity-30"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={posInCat === itensDaCategoria.length - 1}
                                  onClick={() => moveServicoWithinCategory(globalIdx, 1)}
                                  aria-label="Descer serviço"
                                  title="Descer serviço"
                                  className="rounded-lg border border-[#EAE2DA] bg-white p-1.5 text-[#635652] hover:bg-[#FAF7F4] disabled:opacity-30"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeServico(globalIdx)}
                                  aria-label="Remover serviço"
                                  className="rounded-lg border border-transparent p-1.5 text-[#635652] hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                              <div>
                                <label className="mb-1 block text-[11px] font-semibold text-[#635652]">
                                  Categoria
                                </label>
                                <select
                                  value={resolveCategoriaServico(servico.categoria)}
                                  onChange={(e) =>
                                    updateServico(globalIdx, { categoria: e.target.value })
                                  }
                                  className="w-full rounded-lg border border-[#EAE2DA] bg-white px-2 py-2 text-xs font-medium text-[#1F1918]"
                                >
                                  {categoriasServicos.map((c) => (
                                    <option key={c} value={c}>
                                      {c}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] font-semibold text-[#635652]">
                                  Preço (R$)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  step="1"
                                  value={servico.preco}
                                  onChange={(e) =>
                                    updateServico(globalIdx, { preco: Number(e.target.value) })
                                  }
                                  className="w-full rounded-lg border border-[#EAE2DA] bg-white px-2.5 py-2 text-sm text-[#1F1918]"
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] font-semibold text-[#635652]">
                                  Duração
                                </label>
                                <select
                                  value={servico.duracaoMin}
                                  onChange={(e) =>
                                    updateServico(globalIdx, { duracaoMin: Number(e.target.value) })
                                  }
                                  className="w-full rounded-lg border border-[#EAE2DA] bg-white px-2 py-2 text-sm text-[#1F1918]"
                                >
                                  {DURACOES_OPCOES.map((d) => (
                                    <option key={d.min} value={d.min}>
                                      {d.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="mb-1 block text-[11px] font-semibold text-[#635652]">
                                  Sinal Pix (R$)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  step="5"
                                  value={servico.sinalPixValor ?? 0}
                                  onChange={(e) =>
                                    updateServico(globalIdx, {
                                      sinalPixValor: Number(e.target.value)
                                    })
                                  }
                                  placeholder="0"
                                  className="w-full rounded-lg border border-[#EAE2DA] bg-white px-2.5 py-2 text-sm text-[#1F1918]"
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        addServico({ nome: '', categoria: catName, duracaoMin: 60, preco: 50 })
                      }
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#C98A5B] bg-[#FAF7F4] py-2 text-xs font-semibold text-[#1F1918] hover:bg-[#F4EEE8]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Adicionar serviço em{' '}
                      {catName}
                    </button>
                  </div>
                );
              })}
            </div>
              </div>
            )}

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

        {/* PASSO 2: HORÁRIOS (ATALHOS 1-TOQUE + REGRAS AVANÇADAS RECOLHÍVEIS) */}
        {step === 2 && (
          <section className="dondoca-card-editorial space-y-5 p-5 sm:p-6">
            <div>
              <h2 className="dondoca-titulo text-xl font-bold text-[#1F1918]">
                2. Dias e horários que você atende
              </h2>
              <p className="mt-1 text-xs text-[#635652]">
                Escolha um modelo pronto em 1 toque ou ajuste cada dia abaixo.
              </p>
            </div>

            {/* Atalhos rápidos de expediente */}
            <div className="space-y-2 rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#C98A5B]">
                Preencher semana em 1 toque:
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => aplicarExpedientePreset('seg_sex')}
                  className="rounded-lg border border-[#EAE2DA] bg-white px-3 py-2 text-xs font-semibold text-[#1F1918] hover:border-[#B81D4E] hover:bg-[#FDF1F5] hover:text-[#B81D4E]"
                >
                  Seg a Sex (9h–18h)
                </button>
                <button
                  type="button"
                  onClick={() => aplicarExpedientePreset('seg_sab')}
                  className="rounded-lg border border-[#EAE2DA] bg-white px-3 py-2 text-xs font-semibold text-[#1F1918] hover:border-[#B81D4E] hover:bg-[#FDF1F5] hover:text-[#B81D4E]"
                >
                  Seg a Sáb (9h–18h)
                </button>
                <button
                  type="button"
                  onClick={() => aplicarExpedientePreset('ter_sab')}
                  className="rounded-lg border border-[#EAE2DA] bg-white px-3 py-2 text-xs font-semibold text-[#1F1918] hover:border-[#B81D4E] hover:bg-[#FDF1F5] hover:text-[#B81D4E]"
                >
                  Ter a Sáb (9h–19h)
                </button>
              </div>
              <button
                type="button"
                onClick={copiarSegundaParaSemana}
                className="text-[11px] font-semibold text-[#B81D4E] hover:underline"
              >
                Ou copiar horário de Segunda para Ter–Sex
              </button>
            </div>

            {/* Toggle regras avançadas (pausa, cancelamento, domicílio) */}
            <button
              type="button"
              onClick={() => setShowAdvancedHorarios((prev) => !prev)}
              className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] px-3.5 py-2.5 text-left text-xs font-semibold text-[#1F1918] transition hover:border-[#C98A5B]"
            >
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#B81D4E]" aria-hidden="true" />
                {showAdvancedHorarios
                  ? 'Ocultar regras avançadas'
                  : 'Regras avançadas: pausa entre clientes, cancelamento e domicílio (opcional)'}
              </span>
              {showAdvancedHorarios ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-[#635652]" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-[#635652]" aria-hidden="true" />
              )}
            </button>

            {showAdvancedHorarios && (
              <div className="space-y-3.5">
                {/* Intervalo entre atendimentos (RF42) */}
                <div className="rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3.5 space-y-2">
                  <label className="block text-xs font-bold text-[#1F1918]">
                    Intervalo de preparo/higienização entre clientes
                  </label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {([0, 10, 15, 30] as const).map((min) => (
                      <button
                        key={min}
                        type="button"
                        onClick={() => setBufferMin(min)}
                        className={`rounded-lg border py-2 text-xs font-semibold ${
                          bufferMin === min
                            ? 'border-[#1F1918] bg-[#1F1918] text-white'
                            : 'border-[#EAE2DA] bg-white text-[#635652]'
                        }`}
                      >
                        {min === 0 ? 'Sem pausa' : `${min} min`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Prazo limite de cancelamento pela cliente (RF12) */}
                <div className="rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3.5 space-y-2">
                  <div>
                    <label className="block text-xs font-bold text-[#1F1918]">
                      Prazo mínimo para a cliente cancelar pelo link
                    </label>
                    <p className="text-[11px] text-[#635652]">
                      Depois desse prazo, o cancelamento bloqueia e direciona ela para o seu WhatsApp.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {([2, 6, 12, 24] as const).map((horas) => (
                      <button
                        key={horas}
                        type="button"
                        onClick={() => setLimiteCancelamentoHoras(horas)}
                        className={`rounded-lg border py-2 text-xs font-semibold ${
                          limiteCancelamentoHoras === horas
                            ? 'border-[#B81D4E] bg-[#FDF1F5] text-[#B81D4E]'
                            : 'border-[#EAE2DA] bg-white text-[#635652]'
                        }`}
                      >
                        {horas}h antes
                      </button>
                    ))}
                  </div>
                </div>

                {/* Modalidade de atendimento (RF43) */}
                <div className="rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3.5 space-y-2.5">
                  <label className="block text-xs font-bold text-[#1F1918]">Onde você atende?</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'espaco_proprio', label: 'No meu espaço' },
                        { id: 'domicilio', label: 'A domicílio' },
                        { id: 'ambos', label: 'Ambos' }
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setModalidade(opt.id)}
                        className={`rounded-lg border py-2 text-xs font-semibold ${
                          modalidade === opt.id
                            ? 'border-[#B81D4E] bg-[#FDF1F5] text-[#B81D4E]'
                            : 'border-[#EAE2DA] bg-white text-[#635652]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  {modalidade !== 'espaco_proprio' && (
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#635652]">
                        Taxa de deslocamento opcional (R$)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="5"
                        value={taxaDeslocamento}
                        onChange={(e) => setTaxaDeslocamento(Number(e.target.value))}
                        className="w-36 rounded-lg border border-[#EAE2DA] bg-white px-3 py-1.5 text-sm text-[#1F1918]"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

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
                {saving ? 'Salvando...' : 'Salvar e ir para Perfil & Pix'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </section>
        )}

        {/* PASSO 3: COR, LINK E PIX (ESSENCIAL EM DESTAQUE + EXTRAS RECOLHÍVEIS) */}
        {step === 3 && (
          <section className="dondoca-card-editorial space-y-4 p-5 sm:p-6">
            <div>
              <h2 className="dondoca-titulo text-xl font-bold text-[#1F1918]">
                3. Seu link, cor e Pix
              </h2>
              <p className="mt-1 text-xs text-[#635652]">
                Falta só um toque para publicar sua página de agendamento!
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#1F1918]">
                Escolha a cor da sua página
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(TEMAS) as TemaCor[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTemaCor(key)}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-semibold ${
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

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1F1918]">
                Seu link exclusivo (para colocar no Instagram e WhatsApp)
              </label>
              <div className="flex items-center rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-xs">
                <span className="text-[#635652]">dondocca.vercel.app/m/</span>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  className="ml-0.5 flex-1 bg-transparent text-sm font-bold text-[#B81D4E] focus:outline-none"
                />
              </div>
              <p className="mt-1 text-[11px] text-[#635652]">
                Prévia: <strong>/m/{slugPreview(slug)}</strong>
              </p>
            </div>

            {/* Chave Pix (RF46) */}
            <div className="rounded-xl border border-[#CBEAD7] bg-[#EBF7F0] p-3.5 space-y-1.5">
              <label className="block text-xs font-bold text-[#177245]">
                Sua Chave Pix para Sinal de Garantia (opcional)
              </label>
              <input
                type="text"
                maxLength={140}
                value={chavePix}
                onChange={(e) => setChavePix(e.target.value)}
                placeholder="CPF, telefone, e-mail ou chave aleatória"
                className="w-full rounded-lg border border-[#CBEAD7] bg-white px-3 py-2 text-sm text-[#1F1918]"
              />
              <p className="text-[11px] text-[#177245]">
                Se não quiser pedir sinal agora, pode deixar em branco e preencher depois.
              </p>
            </div>

            {/* Toggle detalhes extras do perfil */}
            <button
              type="button"
              onClick={() => setShowAdvancedPerfil((prev) => !prev)}
              className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] px-3.5 py-2.5 text-left text-xs font-semibold text-[#1F1918] transition hover:border-[#C98A5B]"
            >
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#B81D4E]" aria-hidden="true" />
                {showAdvancedPerfil
                  ? 'Ocultar detalhes extras'
                  : 'Personalizar detalhes extras: nome, bairro, bio, especialidades e perguntas (opcional)'}
              </span>
              {showAdvancedPerfil ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-[#635652]" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-[#635652]" aria-hidden="true" />
              )}
            </button>

            {showAdvancedPerfil && (
              <div className="space-y-4">
                <div className="space-y-3 rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#1F1918]">
                      Nome do seu espaço / negócio (ex: Ana Unhas)
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={nomeFantasia}
                      onChange={(e) => setNomeFantasia(e.target.value)}
                      placeholder="Ex: Studio Ana Unhas"
                      className="w-full rounded-lg border border-[#EAE2DA] bg-white px-3 py-2 text-sm text-[#1F1918]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#1F1918]">
                        Seu nome
                      </label>
                      <input
                        type="text"
                        maxLength={100}
                        value={nome}
                        onChange={(e) => setNome(e.target.value)}
                        className="w-full rounded-lg border border-[#EAE2DA] bg-white px-3 py-2 text-xs text-[#1F1918]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#1F1918]">
                        Bairro
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={bairro}
                        onChange={(e) => setBairro(e.target.value)}
                        className="w-full rounded-lg border border-[#EAE2DA] bg-white px-3 py-2 text-xs text-[#1F1918]"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#1F1918]">Bio curta</label>
                  <textarea
                    rows={2}
                    maxLength={240}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Conte brevemente sobre o seu trabalho..."
                    className="w-full rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-sm text-[#1F1918]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#1F1918]">
                    Rua ou referência (opcional)
                  </label>
                  <input
                    type="text"
                    value={rua}
                    onChange={(e) => setRua(e.target.value)}
                    placeholder="Ex: Próximo à praça principal"
                    className="w-full rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2.5 text-sm text-[#1F1918]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#1F1918]">
                    Especialidades ({presetAtual.label})
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {presetAtual.especialidades.map((item) => {
                      const selected = especialidades.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => toggleEspecialidade(item)}
                          className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                            selected
                              ? 'bg-[#B81D4E] text-white'
                              : 'border border-[#EAE2DA] bg-[#FAF7F4] text-[#635652]'
                          }`}
                        >
                          {selected ? '✓ ' : ''}
                          {item}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Perguntas de pré-triagem / anamnese rápida (RF44) */}
                <div className="rounded-xl border border-[#EAE2DA] bg-[#FAF7F4] p-3.5 space-y-2.5">
                  <div>
                    <p className="text-xs font-bold text-[#1F1918]">
                      Perguntas rápidas no agendamento (opcional, até 3)
                    </p>
                    <p className="text-[11px] text-[#635652]">
                      Ex.: alergias, gestante, comprimento de cabelo ou se traz o material.
                    </p>
                  </div>

                  {perguntasPreTriagem.length < 3 && (
                    <button
                      type="button"
                      onClick={() => addPerguntaPreTriagem(presetAtual.perguntaSugerida)}
                      className="rounded-full border border-[#EAE2DA] bg-white px-3 py-1 text-[11px] font-medium text-[#B81D4E] hover:bg-[#FDF1F5]"
                    >
                      + Usar sugestão: “{presetAtual.perguntaSugerida}”
                    </button>
                  )}

                  {perguntasPreTriagem.map((p, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#EAE2DA] bg-white px-3 py-2 text-xs text-[#1F1918]"
                    >
                      <span>{p}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setPerguntasPreTriagem((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-[#635652] hover:text-red-600"
                        aria-label="Remover pergunta"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}

                  {perguntasPreTriagem.length < 3 && (
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        maxLength={120}
                        value={novaPergunta}
                        onChange={(e) => setNovaPergunta(e.target.value)}
                        placeholder="Digite uma pergunta curta..."
                        className="flex-1 rounded-lg border border-[#EAE2DA] bg-white px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => addPerguntaPreTriagem(novaPergunta)}
                        className="rounded-lg bg-[#1F1918] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Adicionar
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => void saveStep(2)}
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

              <MelhorarPaginaNudge pro={pro} variant="card" context="onboarding" />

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

      {/* Barra fixa inferior sempre visível nos Passos 1, 2 e 3 */}
      {step < 4 && (
        <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#EAE2DA] bg-white/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-xl items-center gap-2.5">
            {step > 1 && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void saveStep((step - 1) as 1 | 2)}
                className="dondoca-cta-secundario w-1/3 py-3 text-xs font-semibold disabled:opacity-60"
              >
                ← Voltar
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveStep((step + 1) as 2 | 3 | 4)}
              className={`dondoca-cta-primario inline-flex items-center justify-center gap-2 py-3 text-sm font-semibold disabled:opacity-60 ${
                step === 1 ? 'w-full' : 'w-2/3'
              }`}
            >
              {saving
                ? 'Salvando...'
                : step === 1
                  ? 'Salvar e ir para Horários'
                  : step === 2
                    ? 'Salvar e ir para Link & Cor'
                    : 'Publicar minha página!'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <GuidedTour
        tourKey="dondocca_tour_onboarding_v1"
        steps={ONBOARDING_TOUR_STEPS}
        forceOpen={tourOpen}
        onFinish={() => setTourOpen(false)}
      />
    </div>
  );
}
