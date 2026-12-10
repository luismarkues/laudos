import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Car, FileUp, Loader2, Plus, Save, Trash2, Wrench, X } from 'lucide-react';
import type {
  Dano,
  Demanda,
  ExtractedVeiculoFicha,
  ForensicDatabase,
  Veiculo,
} from '../types/forensic';
import { api } from '../lib/api';
import { maskDateBR, normalizeDateBR, processF3AtCursor } from '../lib/forensicUtils';

interface VeiculosModalProps {
  isOpen: boolean;
  db: ForensicDatabase;
  demanda: Demanda;
  onClose: () => void;
  onCreateVeiculo: (payload: Partial<Veiculo>) => Promise<void>;
  onUpdateVeiculo: (ordemveiculo: number, payload: Partial<Veiculo>) => Promise<void>;
  onDeleteVeiculo: (ordemveiculo: number) => Promise<void>;
  onCreateDano: (payload: Partial<Dano>) => Promise<void>;
  onDeleteDano: (ordDanos: number) => Promise<void>;
  onImportVeiculosFicha: (veiculos: ExtractedVeiculoFicha[]) => Promise<void>;
  onNotify?: (text: string, kind?: 'success' | 'error') => void;
}

const EMPTY_VEICULO: Omit<Veiculo, 'ordemveiculo' | 'demandaveiculo'> = {
  placa: '',
  cidadeplaca: '',
  estadoplaca: '',
  tipo: 'Automóvel',
  descricao: '',
  observacoes: '',
  cor: '',
  anofabricacao: 0,
  anomodelo: 0,
  niv: '',
  proprietario: '',
  condutor: '',
  enderecocondutor: '',
  registro: '',
  categoria: '',
  datavalidade: '',
};

export const VeiculosModal: React.FC<VeiculosModalProps> = ({
  isOpen,
  db,
  demanda,
  onClose,
  onCreateVeiculo,
  onUpdateVeiculo,
  onDeleteVeiculo,
  onCreateDano,
  onDeleteDano,
  onImportVeiculosFicha,
  onNotify,
}) => {
  const veiculosDemanda = useMemo(
    () => db.veiculos.filter((v) => v.demandaveiculo === demanda.demanda),
    [db.veiculos, demanda.demanda]
  );

  const [selectedId, setSelectedId] = useState<number | null>(
    veiculosDemanda[0]?.ordemveiculo || null
  );
  const [form, setForm] = useState<Omit<Veiculo, 'ordemveiculo' | 'demandaveiculo'>>(
    veiculosDemanda[0] ? { ...veiculosDemanda[0] } : EMPTY_VEICULO
  );
  const [newDanoText, setNewDanoText] = useState('');
  const [extractingFicha, setExtractingFicha] = useState(false);
  const [fichaStatus, setFichaStatus] = useState<string | null>(null);
  const fichaInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!selectedId && veiculosDemanda.length > 0) {
      const first = veiculosDemanda[0];
      setSelectedId(first.ordemveiculo);
      setForm({
        placa: first.placa,
        cidadeplaca: first.cidadeplaca,
        estadoplaca: first.estadoplaca,
        tipo: first.tipo,
        descricao: first.descricao,
        observacoes: first.observacoes,
        cor: first.cor,
        anofabricacao: first.anofabricacao,
        anomodelo: first.anomodelo,
        niv: first.niv,
        proprietario: first.proprietario,
        condutor: first.condutor,
        enderecocondutor: first.enderecocondutor,
        registro: first.registro,
        categoria: first.categoria,
        datavalidade: first.datavalidade,
      });
    }
  }, [selectedId, veiculosDemanda]);

  const danosVeiculo = useMemo(() => {
    if (!selectedId) return [];
    return db.danos.filter((d) => d.codVeiculo === selectedId);
  }, [db.danos, selectedId]);

  if (!isOpen) return null;

  const handleSelect = (v: Veiculo) => {
    setSelectedId(v.ordemveiculo);
    setForm({
      placa: v.placa,
      cidadeplaca: v.cidadeplaca,
      estadoplaca: v.estadoplaca,
      tipo: v.tipo,
      descricao: v.descricao,
      observacoes: v.observacoes,
      cor: v.cor,
      anofabricacao: v.anofabricacao,
      anomodelo: v.anomodelo,
      niv: v.niv,
      proprietario: v.proprietario,
      condutor: v.condutor,
      enderecocondutor: v.enderecocondutor,
      registro: v.registro,
      categoria: v.categoria,
      datavalidade: v.datavalidade,
    });
  };

  const handleNovo = () => {
    setSelectedId(null);
    setForm(EMPTY_VEICULO);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedForm = {
      ...form,
      datavalidade: normalizeDateBR(form.datavalidade),
    };
    if (selectedId) {
      await onUpdateVeiculo(selectedId, normalizedForm);
    } else {
      await onCreateVeiculo({
        ...normalizedForm,
        demandaveiculo: demanda.demanda,
      });
    }
  };

  const handleFichaPdfUpload = async (file: File | null | undefined) => {
    if (!file) return;
    setExtractingFicha(true);
    setFichaStatus(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Falha ao ler arquivo PDF.'));
        reader.readAsDataURL(file);
      });

      const extracted = await api.extrairPdfDemanda({
        fileName: file.name,
        dataUrl,
        currentDemandaCode: demanda.demanda,
      });

      const detectados = extracted.veiculosDetectados || [];
      if (detectados.length === 0) {
        const msg = `Nenhum veículo ou condutor identificado na Ficha de Local "${file.name}".`;
        setFichaStatus(msg);
        onNotify?.(msg, 'error');
        return;
      }

      await onImportVeiculosFicha(detectados);
      setFichaStatus(
        `${detectados.length} veículo(s) e condutor(es) importado(s) para a Demanda ${demanda.demanda}.`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Falha ao buscar veículos na Ficha de Local.';
      setFichaStatus(msg);
      onNotify?.(msg, 'error');
    } finally {
      setExtractingFicha(false);
      if (fichaInputRef.current) fichaInputRef.current.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="bg-[#004258] px-5 py-3.5 text-white flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Car className="w-4 h-4 text-sky-200" />
            <h2 className="text-sm font-semibold">
              Cadastro de Veículos e Danos (FVeiculos) — Demanda {demanda.demanda}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fichaInputRef}
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={(e) => void handleFichaPdfUpload(e.target.files?.[0])}
            />
            <button
              type="button"
              disabled={extractingFicha}
              onClick={() => fichaInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-white/15 hover:bg-white/25 disabled:opacity-60 rounded cursor-pointer"
            >
              {extractingFicha ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileUp className="w-3.5 h-3.5" />
              )}
              {extractingFicha ? 'Lendo Ficha...' : 'Buscar na Ficha de Local (PDF)'}
            </button>
            <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/15 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {fichaStatus && (
          <div className="px-5 py-2 bg-sky-50 border-b border-sky-200 text-xs text-slate-700 flex items-center justify-between gap-2">
            <span>{fichaStatus}</span>
            <button
              type="button"
              onClick={() => setFichaStatus(null)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Vehicles List + Danos */}
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Veículos ({veiculosDemanda.length})
              </h3>
              <button
                type="button"
                onClick={handleNovo}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#004258] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Novo Veículo
              </button>
            </div>

            <div className="border border-slate-200 rounded-md divide-y divide-slate-100">
              {veiculosDemanda.length === 0 ? (
                <div className="p-4 text-xs text-slate-500">
                  Nenhum veículo cadastrado nesta demanda. Use &quot;Buscar na Ficha de Local (PDF)&quot; ou cadastre manualmente.
                </div>
              ) : (
                veiculosDemanda.map((v, idx) => (
                  <div
                    key={v.ordemveiculo}
                    onClick={() => handleSelect(v)}
                    className={`p-3 cursor-pointer flex items-start justify-between gap-2 ${
                      selectedId === v.ordemveiculo ? 'bg-[#004258]/10' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs">
                      <div className="font-semibold text-slate-900">
                        <span className="font-mono text-[#004258] mr-1">V{idx + 1}</span>
                        {v.tipo} {v.descricao}
                      </div>
                      <div className="text-slate-500 font-mono mt-0.5">
                        {v.placa || 'S/P'} · {v.cor || 'Cor N/I'}
                      </div>
                      {v.condutor && (
                        <div className="text-slate-600 mt-0.5 truncate max-w-[200px]">
                          Condutor: {v.condutor}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteVeiculo(v.ordemveiculo);
                        if (selectedId === v.ordemveiculo) handleNovo();
                      }}
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Danos do Veiculo */}
            {selectedId && (
              <div className="border border-slate-200 rounded-md p-3.5 space-y-3 bg-slate-50">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <Wrench className="w-3.5 h-3.5 text-[#004258]" />
                  Danos Constatados ({danosVeiculo.length})
                </div>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {danosVeiculo.map((dn) => (
                    <div
                      key={dn.ordDanos}
                      className="bg-white border border-slate-200 rounded p-2 text-xs flex items-start justify-between gap-2"
                    >
                      <span className="text-slate-700">{dn.descDanos}</span>
                      <button
                        type="button"
                        onClick={() => onDeleteDano(dn.ordDanos)}
                        className="text-slate-400 hover:text-red-600 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="space-y-2">
                  <textarea
                    value={newDanoText}
                    onChange={(e) => setNewDanoText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'F3') {
                        e.preventDefault();
                        const res = processF3AtCursor(
                          newDanoText,
                          e.currentTarget.selectionStart || 0,
                          veiculosDemanda
                        );
                        if (res.matched) setNewDanoText(res.nextText);
                      }
                    }}
                    rows={2}
                    placeholder="Descrever avaria/dano (F3 extenso)..."
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!newDanoText.trim()) return;
                      await onCreateDano({
                        codVeiculo: selectedId,
                        descDanos: newDanoText.trim(),
                      });
                      setNewDanoText('');
                    }}
                    className="w-full py-1.5 text-xs font-medium text-white bg-[#004258] rounded cursor-pointer"
                  >
                    Adicionar Dano
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Vehicle Details Form */}
          <form onSubmit={handleSave} className="lg:col-span-8 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-4">
                <label className="block text-xs font-medium text-slate-600 mb-1">Tipo</label>
                <input
                  type="text"
                  required
                  value={form.tipo}
                  onChange={(e) => setForm({ ...form, tipo: e.target.value })}
                  placeholder="Automóvel, Motocicleta..."
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Marca / Modelo / Versão
                </label>
                <input
                  type="text"
                  required
                  value={form.descricao}
                  onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                  placeholder="Ex: Fiat Argo Drive 1.0"
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-600 mb-1">Cor</label>
                <input
                  type="text"
                  value={form.cor}
                  onChange={(e) => setForm({ ...form, cor: e.target.value })}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-600 mb-1">Placa</label>
                <input
                  type="text"
                  value={form.placa}
                  onChange={(e) => setForm({ ...form, placa: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-1.5 text-sm font-mono uppercase border border-slate-300 rounded-md"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-xs font-medium text-slate-600 mb-1">Cidade</label>
                <input
                  type="text"
                  value={form.cidadeplaca}
                  onChange={(e) => setForm({ ...form, cidadeplaca: e.target.value })}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">UF</label>
                <input
                  type="text"
                  maxLength={2}
                  value={form.estadoplaca}
                  onChange={(e) => setForm({ ...form, estadoplaca: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-1.5 text-sm font-mono uppercase border border-slate-300 rounded-md"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Ano Fab / Mod
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="number"
                    value={form.anofabricacao || ''}
                    onChange={(e) => setForm({ ...form, anofabricacao: Number(e.target.value) })}
                    placeholder="Fab"
                    className="w-full px-2 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                  />
                  <input
                    type="number"
                    value={form.anomodelo || ''}
                    onChange={(e) => setForm({ ...form, anomodelo: Number(e.target.value) })}
                    placeholder="Mod"
                    className="w-full px-2 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Chassi / NIV
                </label>
                <input
                  type="text"
                  value={form.niv}
                  onChange={(e) => setForm({ ...form, niv: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-1.5 text-sm font-mono uppercase border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Proprietário
                </label>
                <input
                  type="text"
                  value={form.proprietario}
                  onChange={(e) => setForm({ ...form, proprietario: e.target.value })}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5">
                <label className="block text-xs font-medium text-slate-600 mb-1">Condutor</label>
                <input
                  type="text"
                  value={form.condutor}
                  onChange={(e) => setForm({ ...form, condutor: e.target.value })}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Registro CNH
                </label>
                <input
                  type="text"
                  value={form.registro}
                  onChange={(e) => setForm({ ...form, registro: e.target.value })}
                  className="w-full px-3 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">Cat.</label>
                <input
                  type="text"
                  value={form.categoria}
                  onChange={(e) => setForm({ ...form, categoria: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-1.5 text-sm font-mono uppercase border border-slate-300 rounded-md"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">Validade</label>
                <input
                  type="text"
                  maxLength={10}
                  value={form.datavalidade}
                  onChange={(e) => setForm({ ...form, datavalidade: maskDateBR(e.target.value) })}
                  onBlur={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      datavalidade: normalizeDateBR(e.target.value),
                    }))
                  }
                  placeholder="dd/mm/aaaa"
                  className="w-full px-2 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Endereço do Condutor
              </label>
              <input
                type="text"
                value={form.enderecocondutor}
                onChange={(e) => setForm({ ...form, enderecocondutor: e.target.value })}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Observações do Veículo
              </label>
              <textarea
                value={form.observacoes}
                onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
                rows={3}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#004258] hover:bg-[#003344] rounded-md cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {selectedId ? 'Atualizar Veículo' : 'Cadastrar Veículo'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
