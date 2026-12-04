import { AlertTriangle, Download, MessageCircle, Search, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ClienteItem } from '../../lib/api';

interface CarteiraClientesViewProps {
  clientes: ClienteItem[];
  nomeFantasia: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onAddNota: (clienteId: string, texto: string) => Promise<void>;
  onExportLGPD: () => void;
}

type FiltroCliente = 'todas' | 'faltas' | 'vip';

function formatarReais(val: number): string {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function CarteiraClientesView({
  clientes,
  nomeFantasia,
  searchQuery,
  onSearchChange,
  onAddNota,
  onExportLGPD
}: CarteiraClientesViewProps) {
  const [filtro, setFiltro] = useState<FiltroCliente>('todas');
  const [notaDraft, setNotaDraft] = useState<Record<string, string>>({});
  const [savingNotaId, setSavingNotaId] = useState<string | null>(null);

  const listaFiltrada = useMemo(() => {
    const base = [...clientes];
    if (filtro === 'faltas') return base.filter((c) => c.faltas > 0);
    if (filtro === 'vip') return base.sort((a, b) => b.totalGasto - a.totalGasto);
    return base;
  }, [clientes, filtro]);

  async function handleSaveNota(id: string) {
    const texto = (notaDraft[id] || '').trim();
    if (texto.length < 2) return;
    setSavingNotaId(id);
    try {
      await onAddNota(id, texto);
      setNotaDraft((prev) => ({ ...prev, [id]: '' }));
    } finally {
      setSavingNotaId(null);
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="dondoca-titulo text-xl font-bold text-[#1F1918]">
            Carteira de Clientes ({clientes.length})
          </h2>
          <p className="text-xs text-[#635652]">
            Seus contatos, preferências e histórico — 100% seus (LGPD).
          </p>
        </div>

        <button
          type="button"
          onClick={onExportLGPD}
          className="dondoca-cta-secundario inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" /> Exportar LGPD
        </button>
      </div>

      {/* Busca + Filtros rápidos */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#635652]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar cliente por nome ou WhatsApp..."
            className="w-full rounded-xl border border-[#EAE2DA] bg-white py-2.5 pl-9 pr-3 text-sm text-[#1F1918] focus:border-[#B81D4E] focus:outline-none"
          />
        </div>

        <div className="flex gap-1.5">
          {(
            [
              { id: 'todas', label: 'Todas' },
              { id: 'vip', label: 'Maiores gastos' },
              { id: 'faltas', label: 'Com faltas' }
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFiltro(f.id)}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                filtro === f.id
                  ? 'bg-[#1F1918] text-white'
                  : 'border border-[#EAE2DA] bg-white text-[#635652] hover:bg-[#F4EEE8]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {listaFiltrada.length === 0 ? (
        <div className="dondoca-card-editorial p-8 text-center">
          <Sparkles className="mx-auto h-6 w-6 text-[#C98A5B]" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-[#1F1918]">
            {filtro === 'faltas'
              ? 'Nenhuma cliente com falta registrada — excelente!'
              : 'Sua carteira ainda está vazia.'}
          </p>
          <p className="mt-1 text-xs text-[#635652]">
            Assim que a primeira cliente agendar pelo seu link ou por encaixe manual, a ficha dela
            aparece aqui automaticamente.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {listaFiltrada.map((cli) => {
            const msgRetorno = encodeURIComponent(
              `Oi ${cli.nome}! Aqui é da ${nomeFantasia}. Passando pra saber se já está na hora de renovar suas unhas!`
            );
            return (
              <article key={cli._id} className="dondoca-card-editorial flex flex-col justify-between gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#1F1918]">{cli.nome}</p>
                    <p className="text-xs text-[#635652]">{cli.whatsapp}</p>
                    {cli.faltas > 0 && (
                      <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#FEF6E7] px-2 py-0.5 text-[11px] font-semibold text-[#B45309]">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        {cli.faltas} {cli.faltas === 1 ? 'falta' : 'faltas'}
                      </span>
                    )}
                  </div>

                  <div className="text-right">
                    <p className="text-sm font-bold text-[#177245]">{formatarReais(cli.totalGasto)}</p>
                    <a
                      href={`https://wa.me/${cli.whatsapp}?text=${msgRetorno}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 rounded-md bg-[#EBF7F0] px-2.5 py-1 text-[11px] font-semibold text-[#177245] hover:bg-[#D7F0E1]"
                    >
                      <MessageCircle className="h-3 w-3" aria-hidden="true" /> WhatsApp
                    </a>
                  </div>
                </div>

                {cli.notas.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {cli.notas.map((n, idx) => (
                      <span
                        key={idx}
                        className="rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-2.5 py-1 text-[11px] text-[#1F1918]"
                      >
                        {n.texto}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex gap-1.5 pt-1">
                  <input
                    type="text"
                    value={notaDraft[cli._id] || ''}
                    onChange={(e) =>
                      setNotaDraft((prev) => ({ ...prev, [cli._id]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSaveNota(cli._id);
                      }
                    }}
                    placeholder="Preferência (ex: gel nude, formato amendoado)"
                    className="flex-1 rounded-lg border border-[#EAE2DA] bg-[#FAF7F4] px-2.5 py-1.5 text-xs text-[#1F1918] focus:border-[#B81D4E] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={savingNotaId === cli._id}
                    onClick={() => handleSaveNota(cli._id)}
                    className="dondoca-cta-primario px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                  >
                    Salvar
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
