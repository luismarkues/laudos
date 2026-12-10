import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Car,
  Check,
  Eye,
  FileCheck2,
  FileUp,
  HelpCircle,
  ImagePlus,
  ListChecks,
  Loader2,
  Package,
  Save,
  Sparkles,
  Tag,
  Wand2,
  X,
} from 'lucide-react';
import type {
  Demanda,
  DemandaItem,
  ExtractedVeiculoFicha,
  ForensicDatabase,
  Usuario,
} from '../types/forensic';
import { CroquiParamModal } from './CroquiParamModal';
import { api } from '../lib/api';
import {
  calculateObjetosTotals,
  formatCurrencyBRL,
  isItemDanos,
  isItemObjetos,
  isItemVeiculos,
  normalizeDemandaCode,
  processF3AtCursor,
  resolveKnownTags,
} from '../lib/forensicUtils';

interface ItemLaudoTabProps {
  db: ForensicDatabase;
  usuario: Usuario;
  demanda: Demanda | null;
  onSaveItem: (demandaCode: string, itemId: number, descricao: string) => Promise<void>;
  onEnsureDemandaItems?: (demandaCode: string) => Promise<void>;
  onImportVeiculos?: (code: string, veiculos: ExtractedVeiculoFicha[]) => Promise<void>;
  onNotify: (text: string, kind?: 'success' | 'error') => void;
  onOpenModItem: (item: DemandaItem) => void;
  onOpenSubstituir: (rawText: string, onResolved: (text: string, newLacre?: number) => void) => void;
  onOpenPerguntas: () => void;
  onOpenVeiculos: () => void;
  onOpenObjetos: () => void;
  onOpenGaleriaForInsert: (onInsertSnippet: (snippet: string) => void) => void;
  onOpenItensDemanda: () => void;
  onGerarLaudo: () => void;
  onGoToDemanda: () => void;
}

export const ItemLaudoTab: React.FC<ItemLaudoTabProps> = ({
  db,
  usuario,
  demanda,
  onSaveItem,
  onEnsureDemandaItems,
  onImportVeiculos,
  onNotify,
  onOpenModItem,
  onOpenSubstituir,
  onOpenPerguntas,
  onOpenVeiculos,
  onOpenObjetos,
  onOpenGaleriaForInsert,
  onOpenItensDemanda,
  onGerarLaudo,
  onGoToDemanda,
}) => {
  const ensuredItemsRef = useRef<Set<string>>(new Set());

  const itens = useMemo(() => {
    if (!demanda) return [];
    const norm = normalizeDemandaCode(demanda.demanda);
    return db.demandaItens
      .filter(
        (i) => i.demanda === demanda.demanda || (norm && normalizeDemandaCode(i.demanda) === norm)
      )
      .sort((a, b) => a.ordem - b.ordem);
  }, [db.demandaItens, demanda]);

  useEffect(() => {
    if (!demanda || !onEnsureDemandaItems) return;
    if (itens.length > 0) return;
    const key = `${demanda.demanda}:${demanda.tipo}:${demanda.modalidade}`;
    if (ensuredItemsRef.current.has(key)) return;
    ensuredItemsRef.current.add(key);
    void onEnsureDemandaItems(demanda.demanda);
  }, [demanda, itens.length, onEnsureDemandaItems]);

  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const [editorText, setEditorText] = useState('');
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiMode, setAiMode] = useState<'replace' | 'append'>('replace');
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [useCroquiParameter, setUseCroquiParameter] = useState(true);
  const [showCroquiParamModal, setShowCroquiParamModal] = useState(false);
  const [fichaLocalPdf, setFichaLocalPdf] = useState<{
    fileName: string;
    dataUrl: string;
  } | null>(null);
  const [extractingFichaVeiculos, setExtractingFichaVeiculos] = useState(false);
  const fichaLocalInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const activeItem = useMemo(
    () => itens.find((i) => i.id === selectedItemId) || itens[0] || null,
    [itens, selectedItemId]
  );

  useEffect(() => {
    if (activeItem) {
      setSelectedItemId(activeItem.id);
      setEditorText(activeItem.descricao || '');
      setDirty(false);
      setAiError(null);
    } else {
      setEditorText('');
      setDirty(false);
      setAiError(null);
    }
  }, [activeItem?.id, activeItem?.descricao]);

  const veiculosDemanda = useMemo(() => {
    if (!demanda) return [];
    const norm = normalizeDemandaCode(demanda.demanda);
    return db.veiculos.filter(
      (v) =>
        v.demandaveiculo === demanda.demanda ||
        (norm && normalizeDemandaCode(v.demandaveiculo) === norm)
    );
  }, [db.veiculos, demanda]);

  const objetosDemanda = useMemo(() => {
    if (!demanda) return [];
    const norm = normalizeDemandaCode(demanda.demanda);
    return db.objetos.filter(
      (o) => o.demanda === demanda.demanda || (norm && normalizeDemandaCode(o.demanda) === norm)
    );
  }, [db.objetos, demanda]);

  const quesitosDemanda = useMemo(() => {
    if (!demanda) return [];
    return db.demandaPerguntas
      .filter((q) => q.demanda === demanda.demanda)
      .sort((a, b) => a.ordem - b.ordem);
  }, [db.demandaPerguntas, demanda]);

  if (!demanda) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="bg-white border border-slate-200 rounded-lg p-6 max-w-md text-center space-y-3">
          <FileCheck2 className="w-8 h-8 text-[#004258] mx-auto" />
          <h3 className="text-sm font-semibold text-slate-900">
            Nenhuma demanda selecionada
          </h3>
          <p className="text-xs text-slate-600">
            Selecione ou cadastre uma demanda na aba Dados da Demanda para redigir os itens e quesitos do laudo.
          </p>
          <button
            type="button"
            onClick={onGoToDemanda}
            className="px-4 py-2 text-xs font-medium text-white bg-[#004258] rounded-md cursor-pointer"
          >
            Ir para Dados da Demanda
          </button>
        </div>
      </div>
    );
  }

  const activeCat = activeItem
    ? db.tipoItens.find((ti) => ti.codItem === activeItem.numitem)
    : undefined;
  const tipoObj = db.tipos.find((t) => t.codTipo === demanda.tipo);

  const autoPreviewText = useMemo(() => {
    if (!activeItem) return '';
    if (activeItem.numitem === 1) {
      return resolveKnownTags(usuario.introducao, { demanda, usuario, db }).resolvedText;
    }
    if (activeItem.numitem === 2) {
      return resolveKnownTags(tipoObj?.historico || usuario.historico, {
        demanda,
        usuario,
        db,
      }).resolvedText;
    }
    if (activeItem.numitem === 850) {
      return resolveKnownTags(usuario.conclusao, { demanda, usuario, db }).resolvedText;
    }
    return '';
  }, [activeItem, demanda, usuario, db, tipoObj]);

  const handleSaveCurrent = async () => {
    if (!activeItem) return;
    setSaving(true);
    try {
      await onSaveItem(demanda.demanda, activeItem.id, editorText);
      setDirty(false);
    } finally {
      setSaving(false);
    }
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'F2' && activeItem) {
      e.preventDefault();
      onOpenModItem(activeItem);
      return;
    }
    if (e.key === 'F3') {
      e.preventDefault();
      const target = e.currentTarget;
      const cursor = target.selectionStart || 0;
      const res = processF3AtCursor(editorText, cursor, veiculosDemanda);
      if (res.matched) {
        setEditorText(res.nextText);
        setDirty(true);
        setTimeout(() => {
          textareaRef.current?.setSelectionRange(res.nextCursor, res.nextCursor);
        }, 0);
      }
    }
  };

  const handleRunF3Button = () => {
    const cursor = textareaRef.current?.selectionStart ?? editorText.length;
    const res = processF3AtCursor(editorText, cursor, veiculosDemanda);
    if (res.matched) {
      setEditorText(res.nextText);
      setDirty(true);
    }
  };

  const objTotals = calculateObjetosTotals(objetosDemanda);

  const fotosCaso = useMemo(() => {
    if (!demanda) return [];
    const norm = normalizeDemandaCode(demanda.demanda);
    return db.galeriaFotos
      .filter(
        (f) => f.demanda === demanda.demanda || (norm && normalizeDemandaCode(f.demanda) === norm)
      )
      .sort((a, b) => a.ordem - b.ordem || a.id - b.id);
  }, [db.galeriaFotos, demanda]);

  const referencedPhotosInEditor = useMemo(() => {
    const matches = editorText.match(/(?:\[FIGURA:(\d+)\]|<figura:(\d+)>)/gi) || [];
    const ids = matches.map((m) => Number(m.replace(/\D+/g, '')));
    return ids
      .map((id) => {
        const idx = fotosCaso.findIndex((f) => f.id === id);
        if (idx < 0) return null;
        return { figNum: idx + 1, foto: fotosCaso[idx] };
      })
      .filter((x): x is { figNum: number; foto: (typeof fotosCaso)[number] } => x !== null);
  }, [editorText, fotosCaso]);

  const handleInsertPhotoSnippet = () => {
    const cursorPos = textareaRef.current?.selectionStart ?? editorText.length;
    onOpenGaleriaForInsert((snippet) => {
      const updated =
        editorText.slice(0, cursorPos) + snippet + editorText.slice(cursorPos);
      setEditorText(updated);
      setDirty(true);
    });
  };

  const handleGenerateWithAi = async () => {
    if (!demanda || !activeItem) return;
    const rawPrompt = aiPrompt.trim();
    if (!rawPrompt && fotosCaso.length === 0 && !fichaLocalPdf) {
      setAiError('Descreva os achados ou envie fotografias/Ficha de Local para que a IA redija.');
      return;
    }

    const effectivePrompt =
      rawPrompt ||
      'Redija tecnicamente este item do laudo analisando fielmente os dados da demanda atual, veículos/objetos vinculados, Ficha de Local (se anexada) e as fotografias enviadas.';

    const veiculoIds = new Set(veiculosDemanda.map((v) => v.ordemveiculo));
    const danosDemanda = db.danos.filter((d) => veiculoIds.has(d.codVeiculo));

    setGeneratingAi(true);
    setAiError(null);
    try {
      const { text } = await api.redigirItemIa({
        demanda: demanda.demanda,
        itemId: activeItem.id,
        prompt: effectivePrompt,
        currentText: editorText,
        mode: aiMode,
        codUsuario: usuario.codUsuario,
        fichaLocalPdfDataUrl: fichaLocalPdf?.dataUrl,
        useCroquiParameter,
        fallbackContext: {
          demandaObj: demanda,
          itemObj: activeItem,
          usuarioObj: usuario,
          tipos: db.tipos,
          tipoItens: db.tipoItens,
          veiculos: veiculosDemanda,
          danos: danosDemanda,
          objetos: objetosDemanda,
          galeriaFotos: fotosCaso,
        },
      });

      if (aiMode === 'append' && editorText.trim().length > 0) {
        setEditorText(`${editorText.trimEnd()}\n\n${text}`);
      } else {
        setEditorText(text);
      }
      setDirty(true);
      onNotify('Texto técnico gerado com Gemini. Revise antes de salvar.');
      setTimeout(() => {
        textareaRef.current?.focus();
      }, 0);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Falha ao redigir item com Gemini.';
      setAiError(msg);
      onNotify(msg, 'error');
    } finally {
      setGeneratingAi(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 lg:p-6">
      <div
        className="grid gap-5 items-start"
        style={{ gridTemplateColumns: 'minmax(0, 75fr) minmax(0, 25fr)' }}
      >
        {/* Left (75%): Active Item Editor + Vehicles + Quesitos */}
        <div className="min-w-0 space-y-5">
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
              <div>
                <div className="text-xs text-slate-500">
                  Demanda <span className="font-mono text-slate-800">{demanda.demanda}</span> ·{' '}
                  {tipoObj?.descricao}
                </div>
                <h2 className="text-base font-semibold text-slate-900">
                  {activeItem
                    ? `${activeItem.numerador} ${activeCat?.descitem || `Item ${activeItem.numitem}`}`
                    : 'Selecione um item à direita'}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeItem && isItemVeiculos(activeItem.numitem) && (
                  <button
                    type="button"
                    onClick={onOpenVeiculos}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#004258] bg-[#004258]/10 hover:bg-[#004258]/15 rounded-md cursor-pointer"
                  >
                    <Car className="w-3.5 h-3.5" />
                    Gerenciar Veículos ({veiculosDemanda.length})
                  </button>
                )}

                {activeItem && isItemDanos(activeItem.numitem) && (
                  <button
                    type="button"
                    onClick={onOpenVeiculos}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#004258] bg-[#004258]/10 hover:bg-[#004258]/15 rounded-md cursor-pointer"
                  >
                    <Car className="w-3.5 h-3.5" />
                    Abrir Danos / Veículos
                  </button>
                )}

                {activeItem && isItemObjetos(activeItem.numitem) && (
                  <button
                    type="button"
                    onClick={onOpenObjetos}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#004258] bg-[#004258]/10 hover:bg-[#004258]/15 rounded-md cursor-pointer"
                  >
                    <Package className="w-3.5 h-3.5" />
                    Avaliar Objetos ({formatCurrencyBRL(objTotals.valorFinal)})
                  </button>
                )}

                {activeItem && activeItem.numitem === 800 && (
                  <button
                    type="button"
                    onClick={onOpenPerguntas}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#004258] bg-[#004258]/10 hover:bg-[#004258]/15 rounded-md cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    Editar Quesitos ({quesitosDemanda.length})
                  </button>
                )}

                <button
                  type="button"
                  disabled={!activeItem}
                  onClick={() => activeItem && onOpenModItem(activeItem)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#004258]" />
                  F2 Modelos
                </button>

                <button
                  type="button"
                  disabled={!activeItem}
                  onClick={handleRunF3Button}
                  title="Converte número/moeda ou código V1 no cursor"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#004258]" />
                  F3 Extenso / V1
                </button>

                <button
                  type="button"
                  disabled={!activeItem}
                  onClick={handleInsertPhotoSnippet}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#004258]" />
                  Inserir Foto ({fotosCaso.length})
                </button>

                <button
                  type="button"
                  disabled={!editorText.trim()}
                  onClick={() =>
                    onOpenSubstituir(editorText, (resolved) => {
                      setEditorText(resolved);
                      setDirty(true);
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md cursor-pointer"
                >
                  <Tag className="w-3.5 h-3.5 text-[#004258]" />
                  Resolver &lt;Tags&gt;
                </button>

                <button
                  type="button"
                  disabled={!activeItem}
                  onClick={() => {
                    setShowAiPanel((prev) => {
                      const next = !prev;
                      if (next && editorText.trim().length > 0) {
                        setAiMode('append');
                      } else if (next) {
                        setAiMode('replace');
                      }
                      return next;
                    });
                    setAiError(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-md cursor-pointer ${
                    showAiPanel
                      ? 'bg-[#004258]/10 text-[#004258] border-[#004258]/40'
                      : 'text-slate-700 bg-white hover:bg-slate-50 border-slate-300'
                  }`}
                >
                  <Wand2 className="w-3.5 h-3.5 text-[#004258]" />
                  Redigir com IA
                </button>

                <button
                  type="button"
                  disabled={!activeItem || saving}
                  onClick={handleSaveCurrent}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#004258] hover:bg-[#003344] disabled:opacity-40 rounded-md cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Salvando...' : dirty ? 'Salvar Item*' : 'Salvar Item'}
                </button>
              </div>
            </div>

            {showAiPanel && activeItem && (
              <div className="p-3.5 bg-slate-50 border border-[#004258]/25 rounded-md space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#004258]">
                    <Wand2 className="w-3.5 h-3.5" />
                    Redação Técnica Assistida (Gemini)
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="inline-flex rounded border border-slate-300 overflow-hidden text-[11px]">
                      <button
                        type="button"
                        onClick={() => setAiMode('replace')}
                        className={`px-2.5 py-1 font-medium cursor-pointer ${
                          aiMode === 'replace'
                            ? 'bg-[#004258] text-white'
                            : 'bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        Substituir texto
                      </button>
                      <button
                        type="button"
                        onClick={() => setAiMode('append')}
                        className={`px-2.5 py-1 font-medium cursor-pointer ${
                          aiMode === 'append'
                            ? 'bg-[#004258] text-white'
                            : 'bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        Complementar ao final
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAiPanel(false)}
                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <textarea
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                      e.preventDefault();
                      void handleGenerateWithAi();
                    }
                  }}
                  rows={3}
                  placeholder="Descreva os achados periciais, medidas, vestígios, danos ou dinâmica que deseja redigir neste item..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
                />

                {aiError && (
                  <div className="flex items-start gap-2 px-3 py-2 bg-red-50 border border-red-200 rounded text-xs text-red-800">
                    <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                    <span>{aiError}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200 text-[11px]">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useCroquiParameter}
                        onChange={(e) => setUseCroquiParameter(e.target.checked)}
                        className="rounded border-slate-300 text-[#004258] focus:ring-[#004258]"
                      />
                      Usar Croqui enviado como parâmetro do laudo
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowCroquiParamModal(true)}
                      className="inline-flex items-center gap-1 text-[#004258] font-medium hover:underline cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      Ver Parâmetro (.PDF)
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fichaLocalInputRef}
                      type="file"
                      accept=".pdf,application/pdf"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          setFichaLocalPdf({
                            fileName: file.name,
                            dataUrl: String(reader.result || ''),
                          });
                        };
                        reader.readAsDataURL(file);
                        if (fichaLocalInputRef.current) fichaLocalInputRef.current.value = '';
                      }}
                    />
                    {fichaLocalPdf ? (
                      <div className="inline-flex items-center gap-1.5 px-2 py-1 bg-sky-50 border border-sky-200 rounded text-slate-700">
                        <span className="truncate max-w-[160px]" title={fichaLocalPdf.fileName}>
                          Ficha: {fichaLocalPdf.fileName}
                        </span>
                        {onImportVeiculos && (
                          <button
                            type="button"
                            disabled={extractingFichaVeiculos}
                            onClick={async () => {
                              setExtractingFichaVeiculos(true);
                              try {
                                const res = await api.extrairPdfDemanda({
                                  fileName: fichaLocalPdf.fileName,
                                  dataUrl: fichaLocalPdf.dataUrl,
                                  currentDemandaCode: demanda.demanda,
                                });
                                if (res.veiculosDetectados && res.veiculosDetectados.length > 0) {
                                  await onImportVeiculos(
                                    demanda.demanda,
                                    res.veiculosDetectados
                                  );
                                } else {
                                  onNotify(
                                    'Nenhum veículo ou condutor identificado nesta Ficha de Local.',
                                    'error'
                                  );
                                }
                              } catch (err) {
                                onNotify(
                                  err instanceof Error
                                    ? err.message
                                    : 'Falha ao extrair veículos da Ficha.',
                                  'error'
                                );
                              } finally {
                                setExtractingFichaVeiculos(false);
                              }
                            }}
                            className="text-[#004258] font-semibold hover:underline cursor-pointer disabled:opacity-50"
                          >
                            {extractingFichaVeiculos
                              ? 'Extraindo...'
                              : 'Extrair Veículos/Condutores'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setFichaLocalPdf(null)}
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                          title="Remover Ficha anexada"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => fichaLocalInputRef.current?.click()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 rounded text-slate-700 cursor-pointer"
                      >
                        <FileUp className="w-3 h-3 text-[#004258]" />
                        Anexar Ficha de Local (.PDF)
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500">
                    Demanda atual <strong className="font-mono">{demanda.demanda}</strong> ·{' '}
                    {veiculosDemanda.length} veículo(s), {objetosDemanda.length} objeto(s) e{' '}
                    {fotosCaso.length} fotografia(s) enviada(s) serão consideradas pela IA.
                  </span>
                  <button
                    type="button"
                    disabled={
                      generatingAi || (!aiPrompt.trim() && fotosCaso.length === 0 && !fichaLocalPdf)
                    }
                    onClick={() => void handleGenerateWithAi()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#004258] hover:bg-[#003344] disabled:opacity-50 rounded-md cursor-pointer"
                  >
                    {generatingAi ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    {generatingAi ? 'Redigindo...' : 'Gerar Redação'}
                  </button>
                </div>
              </div>
            )}

            {activeItem && !activeItem.editavel && !editorText.trim() && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-600 space-y-1">
                <div className="font-semibold text-slate-700">
                  Item Automático (Preenchido na geração do Laudo)
                </div>
                {activeItem.numitem === 800 ? (
                  <p>
                    Este item insere automaticamente a lista de quesitos e respostas cadastrada abaixo (
                    {quesitosDemanda.length} quesito(s)). Você também pode redigir texto introdutório se desejar.
                  </p>
                ) : (
                  autoPreviewText && <p className="font-serif text-slate-700">{autoPreviewText}</p>
                )}
              </div>
            )}

            <textarea
              ref={textareaRef}
              value={editorText}
              onChange={(e) => {
                setEditorText(e.target.value);
                setDirty(true);
              }}
              onKeyDown={handleEditorKeyDown}
              rows={12}
              placeholder="Redija o conteúdo pericial deste item. Pressione F2 para buscar modelos ou F3 sobre números (ex: 12,5m, R$1500) e códigos V1..."
              className="w-full px-4 py-3 text-sm leading-relaxed font-serif bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
            />

            {referencedPhotosInEditor.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Figuras Inseridas Neste Item ({referencedPhotosInEditor.length})
                </div>
                <div className="flex flex-wrap gap-3">
                  {referencedPhotosInEditor.map(({ figNum, foto }, idx) => (
                    <div
                      key={`${foto.id}-${idx}`}
                      className="flex items-center gap-2.5 p-2 bg-slate-50 border border-slate-200 rounded-md max-w-xs"
                    >
                      <img
                        src={foto.url}
                        alt={foto.legenda}
                        className="w-12 h-12 object-cover rounded border border-slate-200 shrink-0"
                      />
                      <div className="text-xs min-w-0">
                        <div className="font-semibold text-[#004258]">Figura {figNum}</div>
                        <div className="text-slate-600 truncate">{foto.legenda}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Veiculos Mini-Table (when present or relevant) */}
          {veiculosDemanda.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Veículos Vinculados (Atalho V1, V2 + F3 no editor)
                </h3>
                <button
                  type="button"
                  onClick={onOpenVeiculos}
                  className="text-xs font-medium text-[#004258] hover:underline cursor-pointer"
                >
                  Editar Veículos e Danos
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <th className="py-2 px-4">Código</th>
                      <th className="py-2 px-4">Tipo / Descrição</th>
                      <th className="py-2 px-4">Placa</th>
                      <th className="py-2 px-4">Cor</th>
                      <th className="py-2 px-4">Condutor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {veiculosDemanda.map((v, idx) => (
                      <tr key={v.ordemveiculo} className="hover:bg-slate-50">
                        <td className="py-2 px-4 font-mono font-semibold text-[#004258]">
                          V{idx + 1}
                        </td>
                        <td className="py-2 px-4 text-slate-800">
                          {v.tipo} {v.descricao}
                        </td>
                        <td className="py-2 px-4 font-mono">{v.placa || '—'}</td>
                        <td className="py-2 px-4">{v.cor || '—'}</td>
                        <td className="py-2 px-4">{v.condutor || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

	            {/* Bottom Quesitos Section */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Quesitos da Demanda ({quesitosDemanda.length})
              </h3>
              <button
                type="button"
                onClick={onOpenPerguntas}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-[#004258] bg-[#004258]/10 hover:bg-[#004258]/15 rounded-md cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                Gerenciar / Extrair Quesitos
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {quesitosDemanda.length === 0 ? (
                <div className="p-4 text-xs text-slate-500">
                  Nenhum quesito cadastrado para esta demanda.
                </div>
              ) : (
                quesitosDemanda.map((q, idx) => (
                  <div key={q.id} className="px-4 py-2.5 text-xs space-y-0.5">
                    <div className="font-semibold text-slate-800">
                      {idx + 1}. {q.descpergunta}
                    </div>
                    <div className="text-slate-600">
                      R: {q.resposta || '(Sem resposta preenchida)'}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right (30%): Numbered Structure Tree */}
        <aside className="min-w-0 bg-white border border-slate-200 rounded-lg p-4 space-y-3 sticky top-0 max-h-[calc(100vh-3rem)] overflow-y-auto">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Estrutura do Laudo
            </h3>
            <button
              type="button"
              onClick={onOpenItensDemanda}
              className="inline-flex items-center gap-1 text-xs text-[#004258] hover:underline cursor-pointer"
            >
              <ListChecks className="w-3.5 h-3.5" /> Editar Lista
            </button>
          </div>

          <div className="space-y-1">
            {itens.length === 0 ? (
              <div className="p-3 text-center text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded-md space-y-2">
                <p>Nenhum item cadastrado para esta demanda.</p>
                {onEnsureDemandaItems && (
                  <button
                    type="button"
                    onClick={() => void onEnsureDemandaItems(demanda.demanda)}
                    className="px-2.5 py-1.5 text-xs font-medium text-white bg-[#004258] rounded cursor-pointer"
                  >
                    Carregar Itens do Tipo
                  </button>
                )}
              </div>
            ) : (
              itens.map((item) => {
                const cat = db.tipoItens.find((ti) => ti.codItem === item.numitem);
                const dotCount = (item.numerador.match(/\./g) || []).length;
                const indentPx = Math.max(0, dotCount - 1) * 12;
                const isSelected = activeItem?.id === item.id;
                const hasContent =
                  item.descricao.trim().length > 0 ||
                  (!item.editavel &&
                    (item.numitem === 1 ||
                      item.numitem === 2 ||
                      item.numitem === 850 ||
                      (item.numitem === 800 && quesitosDemanda.length > 0)));

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedItemId(item.id);
                      setEditorText(item.descricao || '');
                      setDirty(false);
                    }}
                    style={{ paddingLeft: `${10 + indentPx}px` }}
                    className={`w-full flex items-center justify-between gap-2 pr-2.5 py-2 text-left text-xs rounded-md transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#004258] text-white font-medium'
                        : 'hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    <span className="truncate">
                      <span className="font-mono mr-1.5 opacity-80">{item.numerador}</span>
                      {cat?.descitem || `Item ${item.numitem}`}
                    </span>
                    {hasContent && (
                      <Check
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isSelected ? 'text-sky-200' : 'text-emerald-600'
                        }`}
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>

          
        </aside>
      </div>

      <CroquiParamModal
        isOpen={showCroquiParamModal}
        currentDemandaCode={demanda.demanda}
        onClose={() => setShowCroquiParamModal(false)}
      />
	  <div className="pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onGerarLaudo}
              className="w-full py-2 px-3 text-xs font-semibold text-white bg-[#004258] hover:bg-[#003344] rounded-md cursor-pointer"
            >
              Visualizar e Exportar .DOCX
            </button>
          </div>
    </div>
  );
};