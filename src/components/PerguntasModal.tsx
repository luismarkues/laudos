import React, { useMemo, useState } from 'react';
import {
  Check,
  HelpCircle,
  ListPlus,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Demanda,
  DemandaPergunta,
  ForensicDatabase,
  ModPergunta,
  Resposta,
  Usuario,
} from '../types/forensic';
import {
  extractQuestionsFromText,
  processF3AtCursor,
  resolveKnownTags,
} from '../lib/forensicUtils';

interface PerguntasModalProps {
  isOpen: boolean;
  db: ForensicDatabase;
  demanda: Demanda;
  usuario: Usuario;
  onClose: () => void;
  onRequestSubstitution: (text: string, onResolved: (resolved: string) => void) => void;
  onCreateDemandaPergunta: (demanda: string, payload: Partial<DemandaPergunta>) => Promise<void>;
  onUpdateDemandaPergunta: (demanda: string, id: number, payload: Partial<DemandaPergunta>) => Promise<void>;
  onDeleteDemandaPergunta: (demanda: string, id: number) => Promise<void>;
  onCreateModPergunta: (payload: Partial<ModPergunta>) => Promise<void>;
  onUpdateModPergunta: (tcodpergunta: number, payload: Partial<ModPergunta>) => Promise<void>;
  onCreateResposta: (payload: Partial<Resposta> & { codpergunta?: number }) => Promise<void>;
  onLinkPerguntaResposta: (codpergunta: number, codresposta: number) => Promise<void>;
  onUnlinkPerguntaResposta: (codpergunta: number, codresposta: number) => Promise<void>;
}

export const PerguntasModal: React.FC<PerguntasModalProps> = ({
  isOpen,
  db,
  demanda,
  usuario,
  onClose,
  onRequestSubstitution,
  onCreateDemandaPergunta,
  onUpdateDemandaPergunta,
  onDeleteDemandaPergunta,
  onCreateModPergunta,
  onUpdateModPergunta,
  onCreateResposta,
  onLinkPerguntaResposta,
}) => {
  const [subTab, setSubTab] = useState<'demanda' | 'lote' | 'catalogo'>('demanda');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [codPergunta, setCodPergunta] = useState<number>(0);
  const [descPergunta, setDescPergunta] = useState('');
  const [respostaText, setRespostaText] = useState('');
  const [batchRaw, setBatchRaw] = useState('');
  const [extractedList, setExtractedList] = useState<string[]>([]);
  const [searchCat, setSearchCat] = useState('');
  const [newStdPergunta, setNewStdPergunta] = useState('');
  const [newStdResposta, setNewStdResposta] = useState('');
  const [selectedStdId, setSelectedStdId] = useState<number | null>(
    db.modPerguntas[0]?.tcodpergunta || null
  );
  const [newLinkedResposta, setNewLinkedResposta] = useState('');

  const demandaPerguntas = useMemo(
    () =>
      db.demandaPerguntas
        .filter((q) => q.demanda === demanda.demanda)
        .sort((a, b) => a.ordem - b.ordem),
    [db.demandaPerguntas, demanda.demanda]
  );

  const veiculosDemanda = useMemo(
    () => db.veiculos.filter((v) => v.demandaveiculo === demanda.demanda),
    [db.veiculos, demanda.demanda]
  );

  const sortedModPerguntas = useMemo(
    () =>
      [...db.modPerguntas].sort((a, b) =>
        a.tpergunta.localeCompare(b.tpergunta, 'pt-BR', { sensitivity: 'base' })
      ),
    [db.modPerguntas]
  );

  const filteredCatalog = useMemo(() => {
    const q = searchCat.trim().toLowerCase();
    if (!q) return sortedModPerguntas;
    return sortedModPerguntas.filter(
      (mp) =>
        mp.tpergunta.toLowerCase().includes(q) ||
        mp.tresposta.toLowerCase().includes(q)
    );
  }, [sortedModPerguntas, searchCat]);

  const linkedRespostas = useMemo(() => {
    const activeCod = codPergunta || selectedStdId;
    if (!activeCod) return [];
    const linkedIds = new Set(
      db.perguntaRespostas
        .filter((pr) => pr.codpergunta === activeCod)
        .map((pr) => pr.codresposta)
    );
    return db.respostas
      .filter((r) => linkedIds.has(r.codresposta))
      .sort((a, b) =>
        a.descresposta.localeCompare(b.descresposta, 'pt-BR', { sensitivity: 'base' })
      );
  }, [codPergunta, selectedStdId, db.perguntaRespostas, db.respostas]);

  if (!isOpen) return null;

  const applyWithTagCheck = (raw: string, setter: (v: string) => void) => {
    const { resolvedText, pendingTags } = resolveKnownTags(raw, { demanda, usuario, db });
    if (pendingTags.length > 0) {
      onRequestSubstitution(resolvedText, setter);
    } else {
      setter(resolvedText);
    }
  };

  const handleSaveDemandaQuesito = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!descPergunta.trim()) return;
    if (editingId) {
      await onUpdateDemandaPergunta(demanda.demanda, editingId, {
        codpergunta: codPergunta,
        descpergunta: descPergunta.trim(),
        resposta: respostaText.trim(),
      });
    } else {
      await onCreateDemandaPergunta(demanda.demanda, {
        codpergunta: codPergunta,
        descpergunta: descPergunta.trim(),
        resposta: respostaText.trim(),
      });
    }
    setEditingId(null);
    setCodPergunta(0);
    setDescPergunta('');
    setRespostaText('');
  };

  const handleExtractBatch = () => {
    setExtractedList(extractQuestionsFromText(batchRaw));
  };

  const handleInsertBatchAll = async () => {
    for (const q of extractedList) {
      const match = db.modPerguntas.find(
        (mp) => mp.tpergunta.toLowerCase().trim() === q.toLowerCase().trim()
      );
      const ans = match
        ? resolveKnownTags(match.tresposta, { demanda, usuario, db }).resolvedText
        : '';
      await onCreateDemandaPergunta(demanda.demanda, {
        codpergunta: match?.tcodpergunta || 0,
        descpergunta: q,
        resposta: ans,
      });
    }
    setBatchRaw('');
    setExtractedList([]);
    setSubTab('demanda');
  };

  const handleF3Resposta = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'F3') {
      e.preventDefault();
      const target = e.currentTarget;
      const res = processF3AtCursor(respostaText, target.selectionStart || 0, veiculosDemanda);
      if (res.matched) {
        setRespostaText(res.nextText);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-[#004258] px-5 py-3.5 text-white flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-sky-200" />
              <h2 className="text-sm font-semibold">
                Quesitos e Respostas — Demanda {demanda.demanda}
              </h2>
            </div>
            <div className="flex items-center bg-white/10 rounded-md p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSubTab('demanda')}
                className={`px-3 py-1 rounded cursor-pointer ${
                  subTab === 'demanda' ? 'bg-white text-[#004258] font-semibold' : 'text-white/90'
                }`}
              >
                Quesitos da Demanda ({demandaPerguntas.length})
              </button>
              <button
                type="button"
                onClick={() => setSubTab('lote')}
                className={`px-3 py-1 rounded cursor-pointer ${
                  subTab === 'lote' ? 'bg-white text-[#004258] font-semibold' : 'text-white/90'
                }`}
              >
                Extrair em Lote (?)
              </button>
              <button
                type="button"
                onClick={() => setSubTab('catalogo')}
                className={`px-3 py-1 rounded cursor-pointer ${
                  subTab === 'catalogo' ? 'bg-white text-[#004258] font-semibold' : 'text-white/90'
                }`}
              >
                Catálogo Padrão
              </button>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/15 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {subTab === 'demanda' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Existing Demand Quesitos */}
              <div className="lg:col-span-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Quesitos Inseridos na Demanda
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setCodPergunta(0);
                      setDescPergunta('');
                      setRespostaText('');
                    }}
                    className="inline-flex items-center gap-1 text-xs text-[#004258] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Novo Quesito
                  </button>
                </div>

                <div className="border border-slate-200 rounded-md divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
                  {demandaPerguntas.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500">
                      Nenhum quesito adicionado. Use o formulário ao lado ou extraia em lote.
                    </div>
                  ) : (
                    demandaPerguntas.map((q, idx) => (
                      <div
                        key={q.id}
                        onClick={() => {
                          setEditingId(q.id);
                          setCodPergunta(q.codpergunta);
                          setDescPergunta(q.descpergunta);
                          setRespostaText(q.resposta);
                        }}
                        className={`p-3 cursor-pointer transition-colors ${
                          editingId === q.id ? 'bg-[#004258]/8' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-800">
                            {idx + 1}. {q.descpergunta}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteDemandaPergunta(demanda.demanda, q.id);
                            }}
                            className="text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                          R: {q.resposta || '(Sem resposta preenchida)'}
                        </p>
                      </div>
                    ))
                  )}
                </div>

                {/* Quick Pick from Standard Catalog */}
                <div className="pt-2 space-y-2">
                  <div className="text-xs font-semibold text-slate-600">
                    Adicionar do Catálogo Padrão
                  </div>
                  <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-md divide-y divide-slate-100">
                    {sortedModPerguntas.map((mp) => (
                      <button
                        key={mp.tcodpergunta}
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setCodPergunta(mp.tcodpergunta);
                          setDescPergunta(mp.tpergunta);
                          applyWithTagCheck(mp.tresposta, setRespostaText);
                        }}
                        className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
                      >
                        <span className="font-medium text-slate-800">{mp.tpergunta}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: Quesito Editor + Linked Respostas */}
              <form onSubmit={handleSaveDemandaQuesito} className="lg:col-span-6 space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Texto do Quesito
                  </label>
                  <textarea
                    required
                    value={descPergunta}
                    onChange={(e) => setDescPergunta(e.target.value)}
                    rows={3}
                    placeholder="Pergunta oficial formulada pela autoridade..."
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-slate-600">
                      Resposta Pericial (F3 para extenso / V1)
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        applyWithTagCheck(respostaText, setRespostaText)
                      }
                      className="text-[11px] text-[#004258] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" /> Resolver &lt;tags&gt;
                    </button>
                  </div>
                  <textarea
                    value={respostaText}
                    onChange={(e) => setRespostaText(e.target.value)}
                    onKeyDown={handleF3Resposta}
                    rows={5}
                    placeholder="Resposta técnica fundamentada..."
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
                  />
                </div>

                {linkedRespostas.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-medium text-slate-600">
                      Respostas Padrão Vinculadas (clique para aplicar):
                    </div>
                    <div className="space-y-1 max-h-32 overflow-y-auto">
                      {linkedRespostas.map((r) => (
                        <button
                          key={r.codresposta}
                          type="button"
                          onClick={() => applyWithTagCheck(r.descresposta, setRespostaText)}
                          className="w-full text-left px-2.5 py-1.5 text-xs bg-slate-50 hover:bg-[#004258]/10 border border-slate-200 rounded cursor-pointer"
                        >
                          {r.descresposta}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#004258] hover:bg-[#003344] rounded-md cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {editingId ? 'Atualizar Quesito' : 'Inserir Quesito na Demanda'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {subTab === 'lote' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-600">
                Cole abaixo o bloco de texto contendo múltiplos quesitos terminados em ponto de interrogação (
                <span className="font-mono">?</span>) para extração automática (função <em>Listar</em> de FPerguntas).
              </p>
              <textarea
                value={batchRaw}
                onChange={(e) => setBatchRaw(e.target.value)}
                rows={6}
                placeholder="Ex: 1) Houve arrombamento? 2) Qual o instrumento utilizado? 3) Qual o valor do prejuízo?"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExtractBatch}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#004258] hover:bg-[#003344] rounded-md cursor-pointer"
                >
                  <ListPlus className="w-3.5 h-3.5" />
                  Extrair Perguntas (?)
                </button>
              </div>

              {extractedList.length > 0 && (
                <div className="border border-slate-200 rounded-md p-4 space-y-3 bg-slate-50">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">
                      {extractedList.length} quesito(s) identificado(s)
                    </span>
                    <button
                      type="button"
                      onClick={handleInsertBatchAll}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Inserir Todos na Demanda
                    </button>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-700">
                    {extractedList.map((q, i) => (
                      <li key={i} className="bg-white px-3 py-2 border border-slate-200 rounded">
                        {i + 1}. {q}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {subTab === 'catalogo' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-6 space-y-3">
                <input
                  type="text"
                  value={searchCat}
                  onChange={(e) => setSearchCat(e.target.value)}
                  placeholder="Filtrar quesitos padrão..."
                  className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                />
                <div className="border border-slate-200 rounded-md divide-y divide-slate-100 max-h-[340px] overflow-y-auto">
                  {filteredCatalog.map((mp) => (
                    <button
                      key={mp.tcodpergunta}
                      type="button"
                      onClick={() => {
                        setSelectedStdId(mp.tcodpergunta);
                        setNewStdPergunta(mp.tpergunta);
                        setNewStdResposta(mp.tresposta);
                      }}
                      className={`w-full text-left p-3 text-xs cursor-pointer ${
                        selectedStdId === mp.tcodpergunta ? 'bg-[#004258]/10' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="font-semibold text-slate-800">
                        #{mp.tcodpergunta} — {mp.tpergunta}
                      </div>
                      <div className="text-slate-500 mt-0.5 line-clamp-1">{mp.tresposta}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-6 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    {selectedStdId ? `Editar Quesito #${selectedStdId}` : 'Novo Quesito Padrão'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStdId(null);
                      setNewStdPergunta('');
                      setNewStdResposta('');
                    }}
                    className="text-xs text-[#004258] hover:underline cursor-pointer"
                  >
                    + Novo Padrão
                  </button>
                </div>

                <textarea
                  value={newStdPergunta}
                  onChange={(e) => setNewStdPergunta(e.target.value)}
                  rows={2}
                  placeholder="Pergunta padrão..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
                />
                <textarea
                  value={newStdResposta}
                  onChange={(e) => setNewStdResposta(e.target.value)}
                  rows={3}
                  placeholder="Resposta padrão sugerida..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
                />

                <button
                  type="button"
                  onClick={async () => {
                    if (!newStdPergunta.trim()) return;
                    if (selectedStdId) {
                      await onUpdateModPergunta(selectedStdId, {
                        tpergunta: newStdPergunta.trim(),
                        tresposta: newStdResposta.trim(),
                      });
                    } else {
                      await onCreateModPergunta({
                        tpergunta: newStdPergunta.trim(),
                        tresposta: newStdResposta.trim(),
                      });
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#004258] rounded-md cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" /> Salvar Quesito no Catálogo
                </button>

                {selectedStdId && (
                  <div className="pt-3 border-t border-slate-200 space-y-2">
                    <div className="text-xs font-semibold text-slate-700">
                      Vincular Nova Resposta Alternativa (FRespostas)
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newLinkedResposta}
                        onChange={(e) => setNewLinkedResposta(e.target.value)}
                        placeholder="Nova resposta vinculada..."
                        className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (!newLinkedResposta.trim()) return;
                          await onCreateResposta({
                            descresposta: newLinkedResposta.trim(),
                            codpergunta: selectedStdId,
                          });
                          setNewLinkedResposta('');
                        }}
                        className="px-3 py-1.5 text-xs font-medium bg-slate-800 text-white rounded-md cursor-pointer"
                      >
                        Vincular
                      </button>
                    </div>
                    <div className="space-y-1">
                      {db.respostas
                        .filter(
                          (r) =>
                            !db.perguntaRespostas.some(
                              (pr) =>
                                pr.codpergunta === selectedStdId && pr.codresposta === r.codresposta
                            )
                        )
                        .sort((a, b) =>
                          a.descresposta.localeCompare(b.descresposta, 'pt-BR', {
                            sensitivity: 'base',
                          })
                        )
                        .slice(0, 4)
                        .map((r) => (
                          <button
                            key={r.codresposta}
                            type="button"
                            onClick={() => onLinkPerguntaResposta(selectedStdId, r.codresposta)}
                            className="block w-full text-left px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                          >
                            + Vincular existente: {r.descresposta}
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
