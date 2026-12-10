import React, { useMemo, useState } from 'react';
import { BookTemplate, Package, Plus, Save, Trash2, X } from 'lucide-react';
import type { Demanda, ForensicDatabase, ModObjeto, Objeto } from '../types/forensic';
import { calculateObjetosTotals, formatCurrencyBRL, processF3AtCursor } from '../lib/forensicUtils';

interface ObjetosModalProps {
  isOpen: boolean;
  db: ForensicDatabase;
  demanda: Demanda;
  onClose: () => void;
  onRequestSubstitution: (text: string, onResolved: (resolved: string) => void) => void;
  onCreateObjeto: (payload: Partial<Objeto>) => Promise<void>;
  onUpdateObjeto: (codobjeto: number, payload: Partial<Objeto>) => Promise<void>;
  onDeleteObjeto: (codobjeto: number) => Promise<void>;
  onCreateModObjeto: (payload: ModObjeto) => Promise<void>;
  onUpdateModObjeto: (codObjeto: string, payload: Partial<ModObjeto>) => Promise<void>;
}

export const ObjetosModal: React.FC<ObjetosModalProps> = ({
  isOpen,
  db,
  demanda,
  onClose,
  onRequestSubstitution,
  onCreateObjeto,
  onUpdateObjeto,
  onDeleteObjeto,
  onCreateModObjeto,
  onUpdateModObjeto,
}) => {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [objetoText, setObjetoText] = useState('');
  const [quantidade, setQuantidade] = useState('1');
  const [valor, setValor] = useState('0');
  const [depreciacao, setDepreciacao] = useState('0');
  const [fonte, setFonte] = useState('');
  const [showModelos, setShowModelos] = useState(false);

  const [modKey, setModKey] = useState('');
  const [modDesc, setModDesc] = useState('');
  const [editingModKey, setEditingModKey] = useState<string | null>(null);

  const objetosDemanda = useMemo(
    () =>
      db.objetos
        .filter((o) => o.demanda === demanda.demanda)
        .sort((a, b) =>
          a.objeto.localeCompare(b.objeto, 'pt-BR', { sensitivity: 'base' })
        ),
    [db.objetos, demanda.demanda]
  );

  const sortedModObjetos = useMemo(
    () =>
      [...db.modObjetos].sort((a, b) =>
        a.descricao.localeCompare(b.descricao, 'pt-BR', { sensitivity: 'base' })
      ),
    [db.modObjetos]
  );

  const totals = useMemo(() => calculateObjetosTotals(objetosDemanda), [objetosDemanda]);

  if (!isOpen) return null;

  const resetForm = () => {
    setEditingId(null);
    setObjetoText('');
    setQuantidade('1');
    setValor('0');
    setDepreciacao('0');
    setFonte('');
  };

  const handleSaveObjeto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!objetoText.trim()) return;
    const payload: Partial<Objeto> = {
      demanda: demanda.demanda,
      objeto: objetoText.trim(),
      quantidade: Number(quantidade) || 1,
      valor: Number(String(valor).replace(',', '.')) || 0,
      depreciacao: Number(String(depreciacao).replace(',', '.')) || 0,
      fonte: fonte.trim(),
    };
    if (editingId) {
      await onUpdateObjeto(editingId, payload);
    } else {
      await onCreateObjeto(payload);
    }
    resetForm();
  };

  const handleApplyModelo = (m: ModObjeto) => {
    onRequestSubstitution(m.descricao, (resolved) => {
      setObjetoText(resolved);
      setShowModelos(false);
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="bg-[#004258] px-5 py-3.5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Package className="w-4 h-4 text-sky-200" />
            <h2 className="text-sm font-semibold">
              Objetos e Avaliação Econômica (TelaObjeto) — Demanda {demanda.demanda}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowModelos((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-white/15 hover:bg-white/25 rounded cursor-pointer"
            >
              <BookTemplate className="w-3.5 h-3.5" />
              {showModelos ? 'Voltar para Objetos' : 'F2 Modelos de Objeto'}
            </button>
            <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/15 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {showModelos ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-6 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Modelos de Objeto Cadastrados (ModeloModobjeto)
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingModKey(null);
                      setModKey('');
                      setModDesc('');
                    }}
                    className="text-xs text-[#004258] hover:underline cursor-pointer"
                  >
                    + Novo Modelo
                  </button>
                </div>
                <div className="border border-slate-200 rounded-md divide-y divide-slate-100 max-h-[340px] overflow-y-auto">
                  {sortedModObjetos.map((m) => (
                    <div key={m.codObjeto} className="p-3 hover:bg-slate-50 flex items-start justify-between gap-3">
                      <div
                        className="cursor-pointer flex-1"
                        onClick={() => {
                          setEditingModKey(m.codObjeto);
                          setModKey(m.codObjeto);
                          setModDesc(m.descricao);
                        }}
                      >
                        <div className="font-mono text-xs font-semibold text-[#004258]">
                          {m.codObjeto}
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">{m.descricao}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleApplyModelo(m)}
                        className="shrink-0 px-2.5 py-1 text-xs font-medium text-white bg-[#004258] rounded cursor-pointer"
                      >
                        Usar
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-6 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                  {editingModKey ? `Editando Modelo ${editingModKey}` : 'Novo Modelo de Objeto'}
                </h3>
                <input
                  type="text"
                  disabled={Boolean(editingModKey)}
                  value={modKey}
                  onChange={(e) => setModKey(e.target.value.toUpperCase())}
                  placeholder="Chave (ex: CELULAR, NOTEBOOK, ARMA)"
                  className="w-full px-3 py-1.5 text-sm font-mono bg-white disabled:bg-slate-50 border border-slate-300 rounded-md"
                />
                <textarea
                  value={modDesc}
                  onChange={(e) => setModDesc(e.target.value)}
                  rows={6}
                  placeholder="Descrição padrão com <marcadores>, <opção1§opção2> ou <LACRE>..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!modKey.trim() || !modDesc.trim()) return;
                    if (editingModKey) {
                      await onUpdateModObjeto(editingModKey, { descricao: modDesc.trim() });
                    } else {
                      await onCreateModObjeto({ codObjeto: modKey.trim(), descricao: modDesc.trim() });
                    }
                    setEditingModKey(null);
                    setModKey('');
                    setModDesc('');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#004258] rounded-md cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Salvar Modelo de Objeto
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Totals Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-md p-3.5">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Valor Total Bruto (&lt;valortotal&gt;)
                  </div>
                  <div className="text-base font-semibold font-mono tabular-nums text-slate-900">
                    {formatCurrencyBRL(totals.valorTotal)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Depreciação Total (&lt;depreciacaototal&gt;)
                  </div>
                  <div className="text-base font-semibold font-mono tabular-nums text-amber-700">
                    -{formatCurrencyBRL(totals.depreciacaoTotal)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Valor Final Avaliado (&lt;valorfinal&gt;)
                  </div>
                  <div className="text-base font-semibold font-mono tabular-nums text-[#004258]">
                    {formatCurrencyBRL(totals.valorFinal)}
                  </div>
                </div>
              </div>

              {/* Form */}
              <form
                onSubmit={handleSaveObjeto}
                className="border border-slate-200 rounded-md p-4 space-y-3 bg-white"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    {editingId ? `Editando Objeto #${editingId}` : 'Adicionar Novo Objeto'}
                  </span>
                  {editingId && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="inline-flex items-center gap-1 text-xs text-[#004258] hover:underline cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Novo
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Descrição do Objeto (F2 abre modelos · F3 extenso)
                  </label>
                  <textarea
                    required
                    value={objetoText}
                    onChange={(e) => setObjetoText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'F2') {
                        e.preventDefault();
                        setShowModelos(true);
                      } else if (e.key === 'F3') {
                        e.preventDefault();
                        const res = processF3AtCursor(
                          objetoText,
                          e.currentTarget.selectionStart || 0,
                          []
                        );
                        if (res.matched) setObjetoText(res.nextText);
                      }
                    }}
                    rows={2}
                    placeholder="Ex: Aparelho celular marca..., lacre nº..."
                    className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Quantidade
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={quantidade}
                      onChange={(e) => setQuantidade(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Valor Unitário (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={valor}
                      onChange={(e) => setValor(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Depreciação (%)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      max={100}
                      value={depreciacao}
                      onChange={(e) => setDepreciacao(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Fonte da Pesquisa
                    </label>
                    <input
                      type="text"
                      value={fonte}
                      onChange={(e) => setFonte(e.target.value)}
                      placeholder="Ex: Tabela FIPE / Varejo"
                      className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-[#004258] hover:bg-[#003344] rounded-md cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {editingId ? 'Atualizar Objeto' : 'Adicionar Objeto'}
                  </button>
                </div>
              </form>

              {/* Table */}
              <div className="border border-slate-200 rounded-md overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                      <th className="py-2.5 px-3">Descrição</th>
                      <th className="py-2.5 px-3 text-right">Qtd.</th>
                      <th className="py-2.5 px-3 text-right">Valor Unit.</th>
                      <th className="py-2.5 px-3 text-right">Deprec.</th>
                      <th className="py-2.5 px-3 text-right">Líquido</th>
                      <th className="py-2.5 px-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {objetosDemanda.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-500">
                          Nenhum objeto cadastrado nesta demanda.
                        </td>
                      </tr>
                    ) : (
                      objetosDemanda.map((obj) => {
                        const liquido = obj.quantidade * obj.valor * (1 - obj.depreciacao / 100);
                        return (
                          <tr
                            key={obj.codobjeto}
                            onClick={() => {
                              setEditingId(obj.codobjeto);
                              setObjetoText(obj.objeto);
                              setQuantidade(String(obj.quantidade));
                              setValor(String(obj.valor));
                              setDepreciacao(String(obj.depreciacao));
                              setFonte(obj.fonte);
                            }}
                            className="hover:bg-slate-50 cursor-pointer"
                          >
                            <td className="py-2.5 px-3 text-slate-800 max-w-md">
                              <div>{obj.objeto}</div>
                              {obj.fonte && (
                                <div className="text-[11px] text-slate-500">Fonte: {obj.fonte}</div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                              {obj.quantidade}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                              {formatCurrencyBRL(obj.valor)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                              {obj.depreciacao}%
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-[#004258]">
                              {formatCurrencyBRL(liquido)}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteObjeto(obj.codobjeto);
                                }}
                                className="text-slate-400 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
