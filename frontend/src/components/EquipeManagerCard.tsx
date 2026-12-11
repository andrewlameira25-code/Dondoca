import { Check, PauseCircle, PlayCircle, Plus, Trash2, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ApiError, updateMyProfile } from '../lib/api';
import { MembroEquipe, Profissional } from '../types/profile';

const MAX_EQUIPE = 5;

interface EquipeManagerCardProps {
  pro: Profissional;
  onUpdated: (updatedPro: Profissional) => void;
}

export function EquipeManagerCard({ pro, onUpdated }: EquipeManagerCardProps) {
  const buildInitial = (): MembroEquipe[] => {
    if (pro.equipe && pro.equipe.length > 0) {
      return pro.equipe.map((m) => ({ ...m }));
    }
    return [
      {
        _id: 'owner',
        nome: pro.nome || 'Proprietária',
        cargo: 'Proprietária',
        fotoUrl: pro.fotoUrl || '',
        ativo: true,
        isProprietaria: true
      }
    ];
  };

  const [membros, setMembros] = useState<MembroEquipe[]>(buildInitial);
  const [novoNome, setNovoNome] = useState('');
  const [novoCargo, setNovoCargo] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    setMembros(buildInitial());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pro._id, pro.equipe?.length]);

  async function persistEquipe(nextList: MembroEquipe[], successText: string) {
    setSaving(true);
    setErr('');
    setMsg('');
    try {
      const { profissional } = await updateMyProfile({ equipe: nextList });
      onUpdated(profissional);
      if (profissional.equipe) {
        setMembros(profissional.equipe);
      }
      setMsg(successText);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Erro ao atualizar equipe.');
    } finally {
      setSaving(false);
    }
  }

  function handleAddMember() {
    const nomeClean = novoNome.trim();
    if (nomeClean.length < 2 || membros.length >= MAX_EQUIPE) return;
    const nextList: MembroEquipe[] = [
      ...membros,
      {
        nome: nomeClean,
        cargo: novoCargo.trim(),
        fotoUrl: '',
        ativo: true,
        isProprietaria: false
      }
    ];
    setNovoNome('');
    setNovoCargo('');
    void persistEquipe(nextList, `${nomeClean} adicionada à equipe!`);
  }

  function handleToggleAtivo(idx: number) {
    const target = membros[idx];
    if (!target || target.isProprietaria) return;
    const nextList = membros.map((m, i) => (i === idx ? { ...m, ativo: !m.ativo } : m));
    void persistEquipe(
      nextList,
      target.ativo ? `${target.nome} pausada na vitrine.` : `${target.nome} reativada!`
    );
  }

  function handleRemove(idx: number) {
    const target = membros[idx];
    if (!target || target.isProprietaria) return;
    const nextList = membros.filter((_, i) => i !== idx);
    void persistEquipe(nextList, `${target.nome} removida da equipe.`);
  }

  const activeCount = membros.filter((m) => m.ativo).length;

  return (
    <section className="dondoca-card-editorial space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1F1918]">
            <Users className="h-4 w-4 text-[#B81D4E]" aria-hidden="true" />
            Equipe / Profissionais do Salão
          </h3>
          <p className="mt-0.5 text-xs text-[#635652]">
            {activeCount > 1
              ? `Agendas paralelas ativas: até ${activeCount} clientes podem marcar no mesmo horário.`
              : 'Trabalha com mais pessoas? Cadastre até 5 profissionais para liberar horários simultâneos.'}
          </p>
        </div>
        <span className="rounded-full border border-[#EAE2DA] bg-[#FAF7F4] px-2.5 py-1 text-[11px] font-bold text-[#1F1918]">
          {membros.length}/{MAX_EQUIPE}
        </span>
      </div>

      {err && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
          {err}
        </p>
      )}
      {msg && (
        <p className="inline-flex w-full items-center gap-1.5 rounded-xl border border-[#CBEAD7] bg-[#EBF7F0] px-3 py-2 text-xs font-semibold text-[#177245]">
          <Check className="h-3.5 w-3.5" aria-hidden="true" /> {msg}
        </p>
      )}

      <div className="space-y-2">
        {membros.map((membro, idx) => (
          <div
            key={membro._id || `${membro.nome}-${idx}`}
            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${
              membro.ativo
                ? 'border-[#EAE2DA] bg-[#FAF7F4]'
                : 'border-dashed border-[#EAE2DA] bg-[#FAF7F4]/60 opacity-70'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FDF1F5] text-xs font-bold text-[#B81D4E]">
                {membro.nome.trim().slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 truncate text-xs font-bold text-[#1F1918]">
                  <span className="truncate">{membro.nome}</span>
                  {membro.isProprietaria && (
                    <span className="shrink-0 rounded-full bg-[#FDF1F5] px-2 py-0.5 text-[10px] font-bold text-[#B81D4E]">
                      Proprietária
                    </span>
                  )}
                  {!membro.ativo && (
                    <span className="shrink-0 rounded-full bg-[#EAE2DA] px-2 py-0.5 text-[10px] font-semibold text-[#635652]">
                      Pausada
                    </span>
                  )}
                </p>
                <p className="truncate text-[11px] text-[#635652]">
                  {membro.cargo || (membro.isProprietaria ? 'Titular da página' : 'Profissional da equipe')}
                </p>
              </div>
            </div>

            {!membro.isProprietaria && (
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleToggleAtivo(idx)}
                  title={membro.ativo ? 'Pausar na vitrine' : 'Reativar na vitrine'}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#EAE2DA] bg-white px-2 py-1 text-[11px] font-semibold text-[#635652] hover:bg-[#FAF7F4] disabled:opacity-50"
                >
                  {membro.ativo ? (
                    <>
                      <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" /> Pausar
                    </>
                  ) : (
                    <>
                      <PlayCircle className="h-3.5 w-3.5 text-[#177245]" aria-hidden="true" /> Ativar
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleRemove(idx)}
                  aria-label={`Remover ${membro.nome}`}
                  className="rounded-lg border border-transparent p-1.5 text-[#635652] hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {membros.length < MAX_EQUIPE ? (
        <div className="space-y-2 rounded-xl border border-dashed border-[#C98A5B] bg-[#FAF7F4] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#C98A5B]">
            Adicionar nova profissional
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              maxLength={80}
              value={novoNome}
              onChange={(e) => setNovoNome(e.target.value)}
              placeholder="Nome (ex.: Juliana)"
              className="rounded-lg border border-[#EAE2DA] bg-white px-3 py-2 text-xs text-[#1F1918] focus:border-[#B81D4E] focus:outline-none"
            />
            <input
              type="text"
              maxLength={60}
              value={novoCargo}
              onChange={(e) => setNovoCargo(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddMember();
                }
              }}
              placeholder="Especialidade (opcional, ex.: Nail Designer)"
              className="rounded-lg border border-[#EAE2DA] bg-white px-3 py-2 text-xs text-[#1F1918] focus:border-[#B81D4E] focus:outline-none"
            />
          </div>
          <button
            type="button"
            disabled={saving || novoNome.trim().length < 2}
            onClick={handleAddMember}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1F1918] py-2 text-xs font-semibold text-white hover:bg-[#3a302e] disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {saving ? 'Salvando...' : 'Adicionar profissional à equipe'}
          </button>
        </div>
      ) : (
        <p className="text-center text-[11px] font-medium text-[#635652]">
          Limite máximo de {MAX_EQUIPE} profissionais atingido no plano atual.
        </p>
      )}
    </section>
  );
}
