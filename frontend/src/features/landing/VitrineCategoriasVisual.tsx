import { ArrowRight, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CategoriaProfissional } from '../../data/categorias';

interface CardCategoriaVisual {
  id: CategoriaProfissional;
  titulo: string;
  imagem: string;
  alt: string;
}

const CARDS_CATEGORIAS: CardCategoriaVisual[] = [
  {
    id: 'manicure',
    titulo: 'Manicure',
    imagem: '/images/landing/manicure.jpg',
    alt: 'Dondocca para Manicure — Agenda inteligente para nails'
  },
  {
    id: 'cabelo',
    titulo: 'Cabelo',
    imagem: '/images/landing/cabelo.jpg',
    alt: 'Dondocca para Cabelo — Cortes, mechas e escovas'
  },
  {
    id: 'trancista',
    titulo: 'Trancista',
    imagem: '/images/landing/trancista.jpg',
    alt: 'Dondocca para Trancista — Tranças, box braids e nagô'
  },
  {
    id: 'sobrancelha_cilios',
    titulo: 'Sobrancelha & Cílios',
    imagem: '/images/landing/sobrancelha-cilios.jpg',
    alt: 'Dondocca para Sobrancelha e Cílios — Extensão de cílios e design'
  },
  {
    id: 'estetica',
    titulo: 'Estética',
    imagem: '/images/landing/estetica.jpg',
    alt: 'Dondocca para Estética — Limpeza de pele e tratamentos'
  },
  {
    id: 'maquiagem',
    titulo: 'Maquiagem',
    imagem: '/images/landing/maquiagem.jpg',
    alt: 'Dondocca para Maquiagem — Produção social e noivas'
  },
  {
    id: 'depilacao',
    titulo: 'Depilação',
    imagem: '/images/landing/depilacao.jpg',
    alt: 'Dondocca para Depilação — Cera e laser sem conflito'
  },
  {
    id: 'massoterapia',
    titulo: 'Massoterapia',
    imagem: '/images/landing/massoterapia.jpg',
    alt: 'Dondocca para Massoterapia — Relaxante, modeladora e drenagem'
  }
];

export function VitrineCategoriasVisual() {
  return (
    <section aria-labelledby="titulo-vitrine-areas" className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-xl space-y-2">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#B81D4E]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Feito sob medida para sua área
          </p>
          <h2 id="titulo-vitrine-areas" className="dondoca-titulo text-2xl font-bold text-[#1F1918] sm:text-3xl">
            Escolha seu segmento e já comece com os serviços prontos.
          </h2>
        </div>
        <p className="text-xs font-medium text-[#635652] sm:text-right">
          Toque na sua área para testar 14 dias grátis
        </p>
      </div>

      {/* Carrossel horizontal no celular + Grid 4x2 simétrico no desktop */}
      <div className="-mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
        {CARDS_CATEGORIAS.map((item) => (
          <Link
            key={item.id}
            to={`/cadastro?categoria=${item.id}`}
            className="group relative flex w-[68vw] max-w-[240px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-[#EAE2DA] bg-[#FAF7F4] shadow-sm transition duration-200 hover:-translate-y-1 hover:border-[#D9A7B8] hover:shadow-md sm:w-auto sm:max-w-none"
          >
            <div className="aspect-[4/5] w-full overflow-hidden bg-[#FAF7F4]">
              <img
                src={item.imagem}
                alt={item.alt}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
              />
            </div>
            <div className="flex items-center justify-between border-t border-[#EAE2DA] bg-white px-3.5 py-2.5">
              <span className="text-xs font-bold text-[#1F1918]">{item.titulo}</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B81D4E] group-hover:translate-x-0.5 transition">
                Criar <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
