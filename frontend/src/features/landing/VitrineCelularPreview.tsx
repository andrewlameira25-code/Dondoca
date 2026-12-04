import { ArrowRight, CheckCircle2, Clock, Sparkles } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CATEGORIAS_CATALOGO, CategoriaProfissional } from '../../data/categorias';

interface VitrineCelularPreviewProps {
  categoria: CategoriaProfissional;
  onChangeCategoria: (cat: CategoriaProfissional) => void;
  nomeEspaco: string;
  onChangeNomeEspaco: (valor: string) => void;
}

const CATEGORIAS_DESTAQUE: { id: CategoriaProfissional; curto: string }[] = [
  { id: 'manicure', curto: 'Manicure' },
  { id: 'trancista', curto: 'Trancista' },
  { id: 'cabelo', curto: 'Cabelo' },
  { id: 'estetica', curto: 'Estética' },
  { id: 'massoterapia', curto: 'Massoterapia' }
];

function gerarSlugPreview(texto: string): string {
  const limpo = texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30);
  return limpo || 'seu-espaco';
}

function formatDuracaoCurta(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m}min`;
  if (m === 0) return `${h}h`;
  return `${h}h${m}`;
}

export function VitrineCelularPreview({
  categoria,
  onChangeCategoria,
  nomeEspaco,
  onChangeNomeEspaco
}: VitrineCelularPreviewProps) {
  const preset = CATEGORIAS_CATALOGO[categoria] || CATEGORIAS_CATALOGO.manicure;
  const nomeExibido = nomeEspaco.trim() || preset.nomeExemplo;
  const slugGerado = useMemo(() => gerarSlugPreview(nomeExibido), [nomeExibido]);
  const iniciais = useMemo(
    () =>
      nomeExibido
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((parte) => parte[0])
        .join('')
        .toUpperCase(),
    [nomeExibido]
  );

  const cadastroUrl = `/cadastro?categoria=${categoria}${
    nomeEspaco.trim() ? `&espaco=${encodeURIComponent(nomeEspaco.trim())}` : ''
  }`;

  return (
    <div className="relative mx-auto w-full max-w-[360px]">
      {/* Seletor rápido de área + nome do espaço */}
      <div className="dondoca-card-editorial mb-4 space-y-2.5 p-3.5">
        <div className="flex flex-wrap gap-1">
          {CATEGORIAS_DESTAQUE.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onChangeCategoria(cat.id)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                categoria === cat.id
                  ? 'bg-[#B81D4E] text-white'
                  : 'bg-[#FAF7F4] text-[#635652] hover:bg-[#F4EEE8]'
              }`}
            >
              {cat.curto}
            </button>
          ))}
        </div>

        <label
          htmlFor="simulador-nome-espaco"
          className="flex items-center gap-1.5 text-xs font-semibold text-[#635652]"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#B81D4E]" aria-hidden="true" />
          Digite o nome do seu negócio:
        </label>
        <input
          id="simulador-nome-espaco"
          type="text"
          maxLength={40}
          value={nomeEspaco}
          onChange={(e) => onChangeNomeEspaco(e.target.value)}
          placeholder={`Ex: ${preset.nomeExemplo}...`}
          className="dondoca-foco w-full rounded-md border border-[#EAE2DA] bg-[#FAF7F4] px-3 py-2 text-sm font-medium text-[#1F1918] placeholder:text-[#8E817C]"
        />
        <p className="truncate font-mono text-[11px] text-[#635652]" aria-live="polite">
          Seu link: <strong className="text-[#B81D4E]">dondocca.vercel.app/m/{slugGerado}</strong>
        </p>
      </div>

      {/* Mockup do celular */}
      <div className="dondoca-mockup-celular overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#EAE2DA] bg-[#FAF7F4] px-4 py-2 text-[11px] text-[#635652]">
          <span className="truncate font-mono">dondocca.vercel.app/m/{slugGerado}</span>
          <span className="rounded bg-[#EBF7F0] px-1.5 py-0.5 text-[10px] font-semibold text-[#177245]">
            3G OK
          </span>
        </div>

        <div className="bg-gradient-to-br from-[#B81D4E] to-[#8F153C] px-4 pb-6 pt-5 text-center text-white">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/40 bg-white/20 text-lg font-bold">
            {iniciais}
          </div>
          <p className="dondoca-titulo mt-2 text-lg font-bold text-white">{nomeExibido}</p>
          <p className="text-[11px] text-white/85">{preset.label} • Hora marcada</p>
        </div>

        <div className="space-y-2.5 bg-[#FAF7F4] p-3.5">
          {preset.servicosRapidos.slice(0, 2).map((item) => (
            <div
              key={item.nome}
              className="flex items-center justify-between rounded-xl border border-[#EAE2DA] bg-white px-3 py-2.5"
            >
              <div>
                <p className="text-xs font-semibold text-[#1F1918]">{item.nome}</p>
                <p className="inline-flex items-center gap-1 text-[11px] text-[#635652]">
                  <Clock className="h-3 w-3" aria-hidden="true" />{' '}
                  {formatDuracaoCurta(item.duracaoMin)} •{' '}
                  <strong className="text-[#1F1918]">R$ {item.preco}</strong>
                </p>
              </div>
              <span className="rounded-md bg-[#B81D4E] px-2.5 py-1 text-[11px] font-semibold text-white">
                Agendar
              </span>
            </div>
          ))}

          <div className="rounded-xl border border-[#CBEAD7] bg-[#EBF7F0] p-3">
            <div className="flex items-center justify-between text-[10px] font-semibold text-[#177245]">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Lembrete automático • 2h antes
              </span>
              <span>WhatsApp</span>
            </div>
            <p className="mt-1 text-[11px] leading-snug text-[#1F1918]">
              “Oi Maria! Aqui é da agenda da <strong>{nomeExibido}</strong>. Seu horário é hoje às
              14h. Te esperamos!”
            </p>
          </div>
        </div>
      </div>

      {nomeEspaco.trim().length >= 2 && (
        <div className="mt-3 text-center">
          <Link
            to={cadastroUrl}
            className="dondoca-cta-primario inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
          >
            Garantir /m/{slugGerado} grátis <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}
