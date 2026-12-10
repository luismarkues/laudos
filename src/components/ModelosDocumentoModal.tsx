import React, { useEffect, useMemo, useState } from 'react';
import {
  CopyPlus,
  FileCode2,
  FilePlus2,
  Layers,
  Play,
  Plus,
  Save,
  Trash2,
  Variable,
  X,
} from 'lucide-react';
import type {
  CampoVariavelModelo,
  CampoVariavelTipo,
  Demanda,
  ForensicDatabase,
  ModalidadeLaudo,
  ModeloDocumento,
  ModeloDocumentoItem,
  ModeloDocumentoQuesito,
  Usuario,
} from '../types/forensic';
import {
  DEMANDA_FORMAT_REGEX,
  PLACEHOLDER_TAGS,
  compareNumerador,
  formatTodayBR,
  getModalityLabel,
  isZeroDemandaCode,
  maskDemandaInput,
  normalizeDemandaCode,
} from '../lib/forensicUtils';

interface ModelosDocumentoModalProps {
  isOpen: boolean;
  db: ForensicDatabase;
  usuario: Usuario;
  activeDemanda: Demanda | null;
  onClose: () => void;
  onCreateModelo: (payload: Partial<ModeloDocumento>) => Promise<void>;
  onUpdateModelo: (id: number, payload: Partial<ModeloDocumento>) => Promise<void>;
  onDeleteModelo: (id: number) => Promise<void>;
  onApplyToExistingDemanda: (
    demandaCode: string,
    payload: {
      tipo: number;
      modalidade: ModalidadeLaudo;
      endereco?: string;
      dtatendimento?: string;
      observacao?: string;
      itens: ModeloDocumentoItem[];
      quesitos: ModeloDocumentoQuesito[];
    }
  ) => Promise<void>;
  onCreateNewDemandaFromModelo: (
    newDemandaPayload: Demanda,
    itens: ModeloDocumentoItem[],
    quesitos: ModeloDocumentoQuesito[]
  ) => Promise<void>;
}

const SYSTEM_TAG_SET = new Set(PLACEHOLDER_TAGS.map((p) => p.tag.toLowerCase()));

function applyVariableValues(text: string, values: Record<string, string>): string {
  let out = text;
  for (const [chave, val] of Object.entries(values)) {
    const cleanKey = chave.replace(/[<>]/g, '').trim();
    if (!cleanKey) continue;
    out = out.split(`<${cleanKey}>`).join(val ?? '');
    out = out.split(`{{${cleanKey}}}`).join(val ?? '');
  }
  return out;
}

export const ModelosDocumentoModal: React.FC<ModelosDocumentoModalProps> = ({
  isOpen,
  db,
  usuario,
  activeDemanda,
  onClose,
  onCreateModelo,
  onUpdateModelo,
  onDeleteModelo,
  onApplyToExistingDemanda,
  onCreateNewDemandaFromModelo,
}) => {
  const [mode, setMode] = useState<'carregar' | 'editar'>('carregar');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedModeloId, setSelectedModeloId] = useState<number | null>(
    db.modelosDocumento[0]?.id || null
  );

  // Fill / Load state
  const [varValues, setVarValues] = useState<Record<string, string>>({});
  const [newDemandaNum, setNewDemandaNum] = useState('');
  const [newDocumentoNum, setNewDocumentoNum] = useState('');
  const [newProcNum, setNewProcNum] = useState('');
  const [applying, setApplying] = useState(false);

  // Editor state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [modalidade, setModalidade] = useState<ModalidadeLaudo>('laudo');
  const [tipoId, setTipoId] = useState<number>(db.tipos[0]?.codTipo || 1);
  const [observacaoPadrao, setObservacaoPadrao] = useState('');
  const [camposVariaveis, setCamposVariaveis] = useState<CampoVariavelModelo[]>([]);
  const [itens, setItens] = useState<ModeloDocumentoItem[]>([]);
  const [quesitos, setQuesitos] = useState<ModeloDocumentoQuesito[]>([]);
  const [activeItemIdx, setActiveItemIdx] = useState<number>(0);

  // New variable field inputs
  const [varChave, setVarChave] = useState('');
  const [varRotulo, setVarRotulo] = useState('');
  const [varTipo, setVarTipo] = useState<CampoVariavelTipo>('texto');
  const [varPadrao, setVarPadrao] = useState('');
  const [varOpcoes, setVarOpcoes] = useState('');

  const sortedTipos = useMemo(
    () =>
      [...db.tipos].sort((a, b) =>
        a.descricao.localeCompare(b.descricao, 'pt-BR', { sensitivity: 'base' })
      ),
    [db.tipos]
  );

  const sortedTipoItens = useMemo(
    () =>
      [...db.tipoItens].sort((a, b) =>
        a.descitem.localeCompare(b.descitem, 'pt-BR', { sensitivity: 'base' })
      ),
    [db.tipoItens]
  );

  const sortedModelos = useMemo(
    () =>
      [...db.modelosDocumento].sort((a, b) =>
        a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' })
      ),
    [db.modelosDocumento]
  );

  const filteredModelos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sortedModelos;
    return sortedModelos.filter(
      (m) =>
        m.nome.toLowerCase().includes(q) ||
        m.descricao.toLowerCase().includes(q)
    );
  }, [sortedModelos, searchQuery]);

  const selectedModelo = useMemo(
    () =>
      sortedModelos.find((m) => m.id === selectedModeloId) ||
      sortedModelos[0] ||
      null,
    [sortedModelos, selectedModeloId]
  );

  useEffect(() => {
    if (!selectedModelo) return;
    const nextVals: Record<string, string> = {};
    for (const campo of selectedModelo.camposVariaveis) {
      const kLower = campo.chave.toLowerCase();
      if (activeDemanda && kLower.includes('local') && activeDemanda.endereco) {
        nextVals[campo.chave] = activeDemanda.endereco;
      } else if (activeDemanda && kLower.includes('data') && activeDemanda.dtatendimento) {
        nextVals[campo.chave] = activeDemanda.dtatendimento;
      } else if (activeDemanda && (kLower.includes('parte') || kLower.includes('vitima')) && activeDemanda.observacao) {
        nextVals[campo.chave] = activeDemanda.observacao;
      } else if (campo.tipo === 'data' && !campo.valorPadrao) {
        nextVals[campo.chave] = formatTodayBR();
      } else {
        nextVals[campo.chave] = campo.valorPadrao || '';
      }
    }
    setVarValues(nextVals);
  }, [selectedModelo, activeDemanda]);

  if (!isOpen) return null;

  const loadModeloIntoEditor = (m: ModeloDocumento) => {
    setEditingId(m.id);
    setNome(m.nome);
    setDescricao(m.descricao);
    setModalidade(m.modalidade);
    setTipoId(m.tipoId);
    setObservacaoPadrao(m.observacaoPadrao || '');
    setCamposVariaveis(m.camposVariaveis.map((c) => ({ ...c })));
    setItens(
      [...m.itens]
        .sort((a, b) => compareNumerador(a.numerador, b.numerador))
        .map((i) => ({ ...i }))
    );
    setQuesitos(m.quesitos.map((q) => ({ ...q })));
    setActiveItemIdx(0);
    setMode('editar');
  };

  const startBlankEditor = () => {
    setEditingId(null);
    setNome('');
    setDescricao('');
    setModalidade('laudo');
    setTipoId(sortedTipos[0]?.codTipo || db.tipos[0]?.codTipo || 1);
    setObservacaoPadrao('Partes: <nome_partes>');
    setCamposVariaveis([
      { chave: 'nome_partes', rotulo: 'Nome das Partes', tipo: 'texto', valorPadrao: '' },
      { chave: 'data_fato', rotulo: 'Data do Fato', tipo: 'data', valorPadrao: '' },
      { chave: 'local_fato', rotulo: 'Local do Exame', tipo: 'texto', valorPadrao: '' },
      { chave: 'conclusao_tecnica', rotulo: 'Conclusão Técnica', tipo: 'textarea', valorPadrao: '' },
    ]);
    setItens([
      { numitem: 1, numerador: '1.', editavel: false, descricao: '' },
      { numitem: 2, numerador: '2.', editavel: true, descricao: 'Exame realizado em <data_fato> no local <local_fato>, envolvendo <nome_partes>.' },
      { numitem: 800, numerador: '3.', editavel: false, descricao: '' },
      { numitem: 850, numerador: '4.', editavel: true, descricao: '<conclusao_tecnica>' },
    ]);
    setQuesitos([]);
    setActiveItemIdx(1);
    setMode('editar');
  };

  const captureFromActiveDemanda = () => {
    if (!activeDemanda) return;
    const demItens = db.demandaItens
      .filter((i) => i.demanda === activeDemanda.demanda)
      .sort((a, b) => compareNumerador(a.numerador, b.numerador));
    const demQuesitos = db.demandaPerguntas
      .filter((p) => p.demanda === activeDemanda.demanda)
      .sort((a, b) => a.ordem - b.ordem);

    const tipoName = db.tipos.find((t) => t.codTipo === activeDemanda.tipo)?.descricao || 'Exame';
    setEditingId(null);
    setNome(`Modelo — ${tipoName} (${activeDemanda.demanda})`);
    setDescricao(`Estrutura capturada da demanda ${activeDemanda.demanda}`);
    setModalidade(activeDemanda.modalidade);
    setTipoId(activeDemanda.tipo);
    setObservacaoPadrao(activeDemanda.observacao || '');
    setItens(
      demItens.map((i) => ({
        numitem: i.numitem,
        numerador: i.numerador,
        editavel: i.editavel,
        descricao: i.descricao,
      }))
    );
    setQuesitos(
      demQuesitos.map((q) => ({
        codpergunta: q.codpergunta,
        descpergunta: q.descpergunta,
        resposta: q.resposta,
      }))
    );

    // Detect custom <tags> inside captured texts
    const detected = new Map<string, CampoVariavelModelo>();
    const allTexts = [
      ...demItens.map((i) => i.descricao),
      ...demQuesitos.flatMap((q) => [q.descpergunta, q.resposta]),
    ].join('\n');
    const matches = allTexts.match(/<([a-zA-Z0-9_]+)>/g) || [];
    for (const m of matches) {
      if (SYSTEM_TAG_SET.has(m.toLowerCase())) continue;
      const key = m.slice(1, -1);
      if (!detected.has(key)) {
        detected.set(key, {
          chave: key,
          rotulo: key.replace(/_/g, ' '),
          tipo: key.includes('data') ? 'data' : key.includes('conclus') ? 'textarea' : 'texto',
          valorPadrao: '',
        });
      }
    }
    if (detected.size === 0) {
      detected.set('nome_partes', {
        chave: 'nome_partes',
        rotulo: 'Nome das Partes',
        tipo: 'texto',
        valorPadrao: activeDemanda.observacao || '',
      });
      detected.set('data_fato', {
        chave: 'data_fato',
        rotulo: 'Data do Fato',
        tipo: 'data',
        valorPadrao: activeDemanda.dtatendimento || '',
      });
      detected.set('local_fato', {
        chave: 'local_fato',
        rotulo: 'Local do Exame',
        tipo: 'texto',
        valorPadrao: activeDemanda.endereco || '',
      });
      detected.set('conclusao_tecnica', {
        chave: 'conclusao_tecnica',
        rotulo: 'Conclusão Técnica',
        tipo: 'textarea',
        valorPadrao: '',
      });
    }
    setCamposVariaveis(Array.from(detected.values()));
    setActiveItemIdx(0);
    setMode('editar');
  };

  const handleAddVariavel = () => {
    const cleanKey = varChave
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '_')
      .replace(/[^a-z0-9_]/g, '');
    if (!cleanKey) return;
    if (camposVariaveis.some((c) => c.chave === cleanKey)) return;
    const opcoesArr =
      varTipo === 'selecao'
        ? varOpcoes
            .split(';')
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;
    setCamposVariaveis((prev) => [
      ...prev,
      {
        chave: cleanKey,
        rotulo: varRotulo.trim() || cleanKey,
        tipo: varTipo,
        valorPadrao: varPadrao,
        ...(opcoesArr && opcoesArr.length > 0 ? { opcoes: opcoesArr } : {}),
      },
    ]);
    setVarChave('');
    setVarRotulo('');
    setVarPadrao('');
    setVarOpcoes('');
  };

  const handleSaveModelo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) return;
    const payload: Partial<ModeloDocumento> = {
      nome: nome.trim(),
      descricao: descricao.trim(),
      modalidade,
      tipoId,
      observacaoPadrao,
      camposVariaveis,
      itens,
      quesitos,
    };
    if (editingId) {
      await onUpdateModelo(editingId, payload);
    } else {
      await onCreateModelo(payload);
    }
    setMode('carregar');
  };

  const resolveModeloPayload = (m: ModeloDocumento) => {
    const resolvedItens: ModeloDocumentoItem[] = m.itens.map((it) => ({
      ...it,
      descricao: applyVariableValues(it.descricao, varValues),
    }));
    const resolvedQuesitos: ModeloDocumentoQuesito[] = m.quesitos.map((q) => ({
      ...q,
      descpergunta: applyVariableValues(q.descpergunta, varValues),
      resposta: applyVariableValues(q.resposta, varValues),
    }));
    const localVal = Object.entries(varValues).find(([k]) =>
      k.toLowerCase().includes('local')
    )?.[1];
    const dataVal = Object.entries(varValues).find(([k]) =>
      k.toLowerCase().includes('data')
    )?.[1];
    const obsVal = m.observacaoPadrao
      ? applyVariableValues(m.observacaoPadrao, varValues)
      : Object.entries(varValues).find(([k]) => k.toLowerCase().includes('parte'))?.[1];

    return {
      resolvedItens,
      resolvedQuesitos,
      localVal,
      dataVal,
      obsVal,
    };
  };

  const handleApplyActive = async () => {
    if (!selectedModelo || !activeDemanda) return;
    setApplying(true);
    try {
      const { resolvedItens, resolvedQuesitos, localVal, dataVal, obsVal } =
        resolveModeloPayload(selectedModelo);
      await onApplyToExistingDemanda(activeDemanda.demanda, {
        tipo: selectedModelo.tipoId,
        modalidade: selectedModelo.modalidade,
        endereco: localVal || activeDemanda.endereco,
        dtatendimento: dataVal || activeDemanda.dtatendimento,
        observacao: obsVal || activeDemanda.observacao,
        itens: resolvedItens,
        quesitos: resolvedQuesitos,
      });
      onClose();
    } finally {
      setApplying(false);
    }
  };

  const handleCreateNewDemanda = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedModelo) return;
    const code = normalizeDemandaCode(newDemandaNum);
    if (!code || isZeroDemandaCode(code) || !DEMANDA_FORMAT_REGEX.test(code)) return;

    setApplying(true);
    try {
      const { resolvedItens, resolvedQuesitos, localVal, dataVal, obsVal } =
        resolveModeloPayload(selectedModelo);
      const today = formatTodayBR();
      const newDemanda: Demanda = {
        demanda: code,
        tipo: selectedModelo.tipoId,
        delegado: db.delegados[0]?.coddelegado || 1,
        delegRequisitante: db.delegados[0]?.delegacia || db.delegacias[0]?.coddelegacia || 1,
        delegLaudo: db.delegados[0]?.delegacia || db.delegacias[0]?.coddelegacia || 1,
        endereco: localVal || '',
        bairro: '',
        numero: '',
        tipodoc: db.documentos[0]?.coddocumento || 1,
        documento: newDocumentoNum.trim(),
        tipoproc: db.procedimentos[0]?.codprocedimento || 1,
        procedimento: newProcNum.trim(),
        dtdocumento: today,
        dtrecebimento: today,
        dtatendimento: dataVal || today,
        dtEntrega: '',
        matricula: usuario.codUsuario,
        observacao: obsVal || '',
        ematendimento: true,
        cobranca: false,
        concluido: selectedModelo.modalidade === 'it',
        modalidade: selectedModelo.modalidade,
        lacre: usuario.lacre,
      };
      await onCreateNewDemandaFromModelo(newDemanda, resolvedItens, resolvedQuesitos);
      onClose();
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="w-full max-w-6xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-[#004258] px-5 py-3.5 text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-sky-200" />
              <h2 className="text-sm font-semibold">
                Modelos de Documentos Estruturados
              </h2>
            </div>
            <div className="flex items-center bg-white/10 rounded-md p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setMode('carregar')}
                className={`px-3 py-1 rounded cursor-pointer ${
                  mode === 'carregar'
                    ? 'bg-white text-[#004258] font-semibold'
                    : 'text-white/90 hover:bg-white/10'
                }`}
              >
                Carregar e Preencher
              </button>
              <button
                type="button"
                onClick={() => setMode('editar')}
                className={`px-3 py-1 rounded cursor-pointer ${
                  mode === 'editar'
                    ? 'bg-white text-[#004258] font-semibold'
                    : 'text-white/90 hover:bg-white/10'
                }`}
              >
                Editor de Estrutura
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activeDemanda && (
              <button
                type="button"
                onClick={captureFromActiveDemanda}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white/15 hover:bg-white/25 rounded-md cursor-pointer"
              >
                <CopyPlus className="w-3.5 h-3.5" />
                Salvar Demanda Atual como Modelo
              </button>
            )}
            <button
              type="button"
              onClick={startBlankEditor}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white text-[#004258] hover:bg-sky-50 rounded-md cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Novo Modelo
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded hover:bg-white/15 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {mode === 'carregar' ? (
          <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Saved Templates List */}
            <div className="lg:col-span-5 space-y-3">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar modelo estruturado..."
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
              />

              <div className="border border-slate-200 rounded-md divide-y divide-slate-100 max-h-[480px] overflow-y-auto">
                {filteredModelos.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    Nenhum modelo estruturado encontrado.
                  </div>
                ) : (
                  filteredModelos.map((m) => {
                    const isSelected = selectedModelo?.id === m.id;
                    const tipoDesc =
                      db.tipos.find((t) => t.codTipo === m.tipoId)?.descricao || '';
                    return (
                      <div
                        key={m.id}
                        onClick={() => setSelectedModeloId(m.id)}
                        className={`p-3.5 cursor-pointer transition-colors ${
                          isSelected ? 'bg-[#004258]/8' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-xs font-semibold text-slate-900">{m.nome}</div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                loadModeloIntoEditor(m);
                              }}
                              className="px-2 py-0.5 text-[11px] font-medium text-[#004258] hover:bg-[#004258]/10 rounded cursor-pointer"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteModelo(m.id);
                              }}
                              className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        {m.descricao && (
                          <p className="mt-1 text-xs text-slate-600 line-clamp-2">{m.descricao}</p>
                        )}
                        <div className="mt-2 text-[11px] text-slate-500">
                          {getModalityLabel(m.modalidade)} · {tipoDesc} · {m.itens.length} itens ·{' '}
                          {m.camposVariaveis.length} campos variáveis
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right: Variable Fields Form & Launch Actions */}
            <div className="lg:col-span-7 space-y-4">
              {selectedModelo ? (
                <>
                  <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-1">
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Campos Variáveis do Modelo
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900">{selectedModelo.nome}</h3>
                    <p className="text-xs text-slate-600">
                      Preencha os campos abaixo para popular automaticamente os itens, dados da demanda e quesitos.
                    </p>
                  </div>

                  <div className="space-y-3">
                    {selectedModelo.camposVariaveis.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Este modelo não possui campos variáveis customizados — usa apenas os marcadores padrão da demanda.
                      </p>
                    ) : (
                      selectedModelo.camposVariaveis.map((campo) => (
                        <div key={campo.chave}>
                          <label className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1">
                            <span>{campo.rotulo}</span>
                            <span className="font-mono text-[11px] text-slate-400">
                              &lt;{campo.chave}&gt;
                            </span>
                          </label>
                          {campo.tipo === 'textarea' ? (
                            <textarea
                              rows={3}
                              value={varValues[campo.chave] ?? ''}
                              onChange={(e) =>
                                setVarValues((prev) => ({
                                  ...prev,
                                  [campo.chave]: e.target.value,
                                }))
                              }
                              className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
                            />
                          ) : campo.tipo === 'selecao' && campo.opcoes?.length ? (
                            <select
                              value={varValues[campo.chave] ?? ''}
                              onChange={(e) =>
                                setVarValues((prev) => ({
                                  ...prev,
                                  [campo.chave]: e.target.value,
                                }))
                              }
                              className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
                            >
                              {campo.opcoes.map((op) => (
                                <option key={op} value={op}>
                                  {op}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type="text"
                              value={varValues[campo.chave] ?? ''}
                              onChange={(e) =>
                                setVarValues((prev) => ({
                                  ...prev,
                                  [campo.chave]: e.target.value,
                                }))
                              }
                              placeholder={campo.tipo === 'data' ? 'dd/mm/aaaa' : ''}
                              className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
                            />
                          )}
                        </div>
                      ))
                    )}
                  </div>

                  {/* Option A: Apply to Active Demand */}
                  {activeDemanda && (
                    <div className="border border-slate-200 rounded-md p-3.5 flex flex-wrap items-center justify-between gap-3 bg-white">
                      <div className="text-xs">
                        <div className="font-semibold text-slate-800">
                          Aplicar na Demanda Ativa ({activeDemanda.demanda})
                        </div>
                        <div className="text-slate-500">
                          Carrega os {selectedModelo.itens.length} itens e {selectedModelo.quesitos.length}{' '}
                          quesitos preenchidos na demanda atual.
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={applying}
                        onClick={handleApplyActive}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#004258] bg-[#004258]/10 hover:bg-[#004258]/15 rounded-md cursor-pointer whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Aplicar na Demanda Ativa
                      </button>
                    </div>
                  )}

                  {/* Option B: Create Brand New Demand from Template */}
                  <form
                    onSubmit={handleCreateNewDemanda}
                    className="border border-[#004258]/30 bg-[#004258]/5 rounded-md p-4 space-y-3"
                  >
                    <div className="text-xs font-semibold text-[#004258]">
                      Criar Novo Laudo / Demanda a partir deste Modelo
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        required
                        maxLength={11}
                        value={newDemandaNum}
                        onChange={(e) => setNewDemandaNum(maskDemandaInput(e.target.value))}
                        onBlur={() =>
                          setNewDemandaNum((prev) => {
                            const normalized = prev ? normalizeDemandaCode(prev) : '';
                            return isZeroDemandaCode(normalized) ? '' : normalized;
                          })
                        }
                        placeholder="Nº Demanda (00170515-92) *"
                        className="px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                      />
                      <input
                        type="text"
                        value={newDocumentoNum}
                        onChange={(e) => setNewDocumentoNum(e.target.value)}
                        placeholder="Nº Ofício/REP (opcional)"
                        className="px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                      />
                      <input
                        type="text"
                        value={newProcNum}
                        onChange={(e) => setNewProcNum(e.target.value)}
                        placeholder="Nº IP / BO (opcional)"
                        className="px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={applying}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#004258] hover:bg-[#003344] disabled:opacity-50 rounded-md cursor-pointer"
                      >
                        <FilePlus2 className="w-3.5 h-3.5" />
                        Gerar Nova Demanda Preenchida
                      </button>
                    </div>
                  </form>
                </>
              ) : (
                <div className="p-8 text-center text-xs text-slate-500">
                  Selecione ou crie um modelo estruturado para começar.
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Editor Mode */
          <form onSubmit={handleSaveModelo} className="flex-1 overflow-y-auto p-5 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
              <div className="md:col-span-5">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Nome do Modelo Estruturado
                </label>
                <input
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Laudo Padrão — Exame de Danos Veiculares"
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="md:col-span-4">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Tipo de Exame Vinculado
                </label>
                <select
                  value={tipoId}
                  onChange={(e) => setTipoId(Number(e.target.value))}
                  className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md"
                >
                  {sortedTipos.map((t) => (
                    <option key={t.codTipo} value={t.codTipo}>
                      {t.descricao}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Modalidade
                </label>
                <select
                  value={modalidade}
                  onChange={(e) => setModalidade(e.target.value as ModalidadeLaudo)}
                  className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md"
                >
                  <option value="laudo">Laudo Pericial</option>
                  <option value="it">Informação Técnica</option>
                  <option value="errata">Errata</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <input
                type="text"
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                placeholder="Descrição breve da finalidade do modelo..."
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-md"
              />
              <input
                type="text"
                value={observacaoPadrao}
                onChange={(e) => setObservacaoPadrao(e.target.value)}
                placeholder="Observação padrão (ex: Partes: <nome_partes>)"
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-md"
              />
            </div>

            {/* Variables Builder */}
            <div className="border border-slate-200 rounded-md p-4 space-y-3 bg-slate-50">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700">
                <Variable className="w-3.5 h-3.5 text-[#004258]" />
                Definição de Campos Variáveis ({camposVariaveis.length})
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  value={varChave}
                  onChange={(e) => setVarChave(e.target.value)}
                  placeholder="Chave (ex: nome_partes)"
                  className="sm:col-span-3 px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
                />
                <input
                  type="text"
                  value={varRotulo}
                  onChange={(e) => setVarRotulo(e.target.value)}
                  placeholder="Rótulo exibido ao perito"
                  className="sm:col-span-3 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
                />
                <select
                  value={varTipo}
                  onChange={(e) => setVarTipo(e.target.value as CampoVariavelTipo)}
                  className="sm:col-span-2 px-2 py-1.5 text-xs bg-white border border-slate-300 rounded"
                >
                  <option value="texto">Texto curto</option>
                  <option value="data">Data</option>
                  <option value="textarea">Texto longo</option>
                  <option value="selecao">Lista (opções)</option>
                </select>
                <input
                  type="text"
                  value={varTipo === 'selecao' ? varOpcoes : varPadrao}
                  onChange={(e) =>
                    varTipo === 'selecao'
                      ? setVarOpcoes(e.target.value)
                      : setVarPadrao(e.target.value)
                  }
                  placeholder={
                    varTipo === 'selecao' ? 'Opções separadas por ;' : 'Valor padrão (opcional)'
                  }
                  className="sm:col-span-3 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
                />
                <button
                  type="button"
                  onClick={handleAddVariavel}
                  className="sm:col-span-1 py-1.5 text-xs font-medium text-white bg-[#004258] rounded cursor-pointer"
                >
                  Add
                </button>
              </div>

              {camposVariaveis.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {camposVariaveis.map((c) => (
                    <div
                      key={c.chave}
                      className="inline-flex items-center gap-2 bg-white border border-slate-200 rounded px-2.5 py-1 text-xs"
                    >
                      <button
                        type="button"
                        title="Inserir no item selecionado abaixo"
                        onClick={() => {
                          if (!itens[activeItemIdx]) return;
                          setItens((prev) =>
                            prev.map((it, idx) =>
                              idx === activeItemIdx
                                ? { ...it, descricao: `${it.descricao}<${c.chave}>` }
                                : it
                            )
                          );
                        }}
                        className="font-mono text-[#004258] hover:underline cursor-pointer"
                      >
                        &lt;{c.chave}&gt;
                      </button>
                      <span className="text-slate-500">({c.rotulo})</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCamposVariaveis((prev) => prev.filter((x) => x.chave !== c.chave))
                        }
                        className="text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Structured Items + Quesitos */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase text-slate-600">
                    Itens do Documento ({itens.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const nextNum = `${itens.length + 1}.`;
                      setItens((prev) => [
                        ...prev,
                        {
                          numitem: db.tipoItens[0]?.codItem || 10,
                          numerador: nextNum,
                          editavel: true,
                          descricao: '',
                        },
                      ]);
                      setActiveItemIdx(itens.length);
                    }}
                    className="text-xs text-[#004258] hover:underline cursor-pointer"
                  >
                    + Item
                  </button>
                </div>

                <div className="border border-slate-200 rounded-md divide-y divide-slate-100 max-h-64 overflow-y-auto">
                  {itens.map((it, idx) => {
                    const cat = db.tipoItens.find((ti) => ti.codItem === it.numitem);
                    return (
                      <div
                        key={idx}
                        onClick={() => setActiveItemIdx(idx)}
                        className={`px-3 py-2 text-xs flex items-center justify-between cursor-pointer ${
                          activeItemIdx === idx ? 'bg-[#004258]/10 font-semibold' : 'hover:bg-slate-50'
                        }`}
                      >
                        <span className="truncate">
                          <span className="font-mono text-[#004258] mr-1.5">{it.numerador}</span>
                          {cat?.descitem || `Item ${it.numitem}`}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setItens((prev) => prev.filter((_, i) => i !== idx));
                            setActiveItemIdx(0);
                          }}
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-8 space-y-3">
                {itens[activeItemIdx] ? (
                  <div className="border border-slate-200 rounded-md p-3.5 space-y-2.5">
                    <div className="grid grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        value={itens[activeItemIdx].numerador}
                        onChange={(e) =>
                          setItens((prev) =>
                            prev.map((it, idx) =>
                              idx === activeItemIdx ? { ...it, numerador: e.target.value } : it
                            )
                          )
                        }
                        className="col-span-3 px-2.5 py-1 text-xs font-mono border border-slate-300 rounded"
                      />
                      <select
                        value={itens[activeItemIdx].numitem}
                        onChange={(e) =>
                          setItens((prev) =>
                            prev.map((it, idx) =>
                              idx === activeItemIdx
                                ? { ...it, numitem: Number(e.target.value) }
                                : it
                            )
                          )
                        }
                        className="col-span-6 px-2.5 py-1 text-xs border border-slate-300 rounded"
                      >
                        {sortedTipoItens.map((ti) => (
                          <option key={ti.codItem} value={ti.codItem}>
                            {ti.descitem} ({ti.codItem})
                          </option>
                        ))}
                      </select>
                      <label className="col-span-3 inline-flex items-center gap-1.5 text-xs">
                        <input
                          type="checkbox"
                          checked={itens[activeItemIdx].editavel}
                          onChange={(e) =>
                            setItens((prev) =>
                              prev.map((it, idx) =>
                                idx === activeItemIdx
                                  ? { ...it, editavel: e.target.checked }
                                  : it
                              )
                            )
                          }
                        />
                        Editável
                      </label>
                    </div>
                    <textarea
                      rows={5}
                      value={itens[activeItemIdx].descricao}
                      onChange={(e) =>
                        setItens((prev) =>
                          prev.map((it, idx) =>
                            idx === activeItemIdx ? { ...it, descricao: e.target.value } : it
                          )
                        )
                      }
                      placeholder="Texto padrão deste item (clique nas variáveis acima para inserir <chave>)..."
                      className="w-full px-3 py-2 text-xs leading-relaxed border border-slate-300 rounded-md"
                    />
                  </div>
                ) : (
                  <div className="text-xs text-slate-500 p-4 border border-slate-200 rounded-md">
                    Adicione um item ao lado para editar seu texto estruturado.
                  </div>
                )}

                {/* Quesitos in Template */}
                <div className="border border-slate-200 rounded-md p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <FileCode2 className="w-3.5 h-3.5 text-[#004258]" />
                      Quesitos do Modelo ({quesitos.length})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setQuesitos((prev) => [
                          ...prev,
                          { codpergunta: 0, descpergunta: '', resposta: '' },
                        ])
                      }
                      className="text-xs text-[#004258] hover:underline cursor-pointer"
                    >
                      + Quesito
                    </button>
                  </div>
                  {quesitos.map((q, qIdx) => (
                    <div key={qIdx} className="grid grid-cols-12 gap-2 items-start">
                      <input
                        type="text"
                        value={q.descpergunta}
                        onChange={(e) =>
                          setQuesitos((prev) =>
                            prev.map((item, i) =>
                              i === qIdx ? { ...item, descpergunta: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Pergunta do quesito..."
                        className="col-span-5 px-2.5 py-1 text-xs border border-slate-300 rounded"
                      />
                      <input
                        type="text"
                        value={q.resposta}
                        onChange={(e) =>
                          setQuesitos((prev) =>
                            prev.map((item, i) =>
                              i === qIdx ? { ...item, resposta: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Resposta padrão (ex: <conclusao_tecnica>)"
                        className="col-span-6 px-2.5 py-1 text-xs border border-slate-300 rounded"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setQuesitos((prev) => prev.filter((_, i) => i !== qIdx))
                        }
                        className="col-span-1 py-1 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setMode('carregar')}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#004258] hover:bg-[#003344] rounded-md cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {editingId ? 'Atualizar Modelo Estruturado' : 'Salvar Modelo Estruturado'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
