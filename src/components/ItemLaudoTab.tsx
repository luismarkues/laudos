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
  FichaLocalPdfAttachment,
  ForensicDatabase,
  Usuario,
} from '../types/forensic';
import { AiLaudoChatModal } from './AiLaudoChatModal';
import { AiEngineSelect } from './AiEngineSelect';
import { CroquiParamModal } from './CroquiParamModal';
import { api } from '../lib/api';
import {
  calculateObjetosTotals,
  compareNumerador,
  formatCurrencyBRL,
  isItemDanos,
  isItemObjetos,
  isItemVeiculos,
  normalizeDateBR,
  normalizeDemandaCode,
  normalizeTimeBR,
  processF3AtCursor,
  resolveKnownTags,
} from '../lib/forensicUtils';

interface ItemLaudoTabProps {
  db: ForensicDatabase;
  usuario: Usuario;
  demanda: Demanda | null;
  onSaveItem: (demandaCode: string, itemId: number, descricao: string) => Promise<void>;
  onSaveChatLaudoDrafts?: (
    demandaCode: string,
    payload: {
      itens: Array<{ itemId: number; descricao: string }>;
      quesitos: Array<{ perguntaId: number; resposta: string }>;
    }
  ) => Promise<void>;
  onEnsureDemandaItems?: (demandaCode: string) => Promise<void>;
  onUpdateDemandaFields?: (demandaCode: string, patch: Partial<Demanda>) => Promise<void>;
  onSaveFichaLocalItems?: (
    demandaCode: string,
    payload: {
      dinamicaTexto?: string;
      conclusaoTexto?: string;
      overwriteExisting?: boolean;
    }
  ) => Promise<{ savedNames: string[]; skippedNames: string[] }>;
  onImportVeiculos?: (code: string, veiculos: ExtractedVeiculoFicha[]) => Promise<void>;
  onNotify: (text: string, kind?: 'success' | 'error') => void;
  onOpenModItem: (item: DemandaItem) => void;
  onOpenSubstituir: (rawText: string, onResolved: (text: string, newLacre?: number) => void) => void;
  onOpenPerguntas: () => void;
  onOpenVeiculos: () => void;
  onOpenObjetos: () => void;
  onOpenGaleriaForInsert: (
    item: DemandaItem,
    onInsertSnippet: (snippet: string) => void
  ) => void;
  onOpenItensDemanda: () => void;
  onGerarLaudo: () => void;
  onGoToDemanda: () => void;
  fichaLocalPdf?: FichaLocalPdfAttachment | null;
  onChangeFichaLocalPdf?: (attachment: FichaLocalPdfAttachment | null) => void;
  onUpdateChatFontSize?: (size: number) => Promise<void>;
}

export const ItemLaudoTab: React.FC<ItemLaudoTabProps> = ({
  db,
  usuario,
  demanda,
  onSaveItem,
  onSaveChatLaudoDrafts,
  onEnsureDemandaItems,
  onUpdateDemandaFields,
  onSaveFichaLocalItems,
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
  fichaLocalPdf: fichaLocalPdfProp,
  onChangeFichaLocalPdf,
  onUpdateChatFontSize,
}) => {
  const ensuredItemsRef = useRef<Set<string>>(new Set());

  const itens = useMemo(() => {
    if (!demanda) return [];
    const norm = normalizeDemandaCode(demanda.demanda);
    return db.demandaItens
      .filter(
        (i) => i.demanda === demanda.demanda || (norm && normalizeDemandaCode(i.demanda) === norm)
      )
      .sort((a, b) => compareNumerador(a.numerador, b.numerador));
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
  const [showAiChatModal, setShowAiChatModal] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiMode, setAiMode] = useState<'replace' | 'append'>('replace');
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [useCroquiParameter, setUseCroquiParameter] = useState(true);
  const [showCroquiParamModal, setShowCroquiParamModal] = useState(false);
  const [localFichaLocalPdf, setLocalFichaLocalPdf] = useState<FichaLocalPdfAttachment | null>(null);
  const fichaLocalPdf = fichaLocalPdfProp !== undefined ? fichaLocalPdfProp : localFichaLocalPdf;
  const setFichaLocalPdf = onChangeFichaLocalPdf || setLocalFichaLocalPdf;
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

  const tipoObj = demanda
    ? db.tipos.find((t) => t.codTipo === demanda.tipo)
    : undefined;

  const autoPreviewText = useMemo(() => {
    if (!demanda || !activeItem) return '';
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

  const itemBoundPhotos = useMemo(() => {
    if (!activeItem) return [];
    return fotosCaso
      .map((foto, idx) => ({ figNum: idx + 1, foto }))
      .filter(
        ({ foto }) =>
          foto.itemId === activeItem.id ||
          (foto.itemNumerador && foto.itemNumerador === activeItem.numerador)
      );
  }, [activeItem, fotosCaso]);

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

  const handleInsertPhotoSnippet = () => {
    if (!activeItem) return;
    const cursorPos = textareaRef.current?.selectionStart ?? editorText.length;
    onOpenGaleriaForInsert(activeItem, (snippet) => {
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
      'Redija tecnicamente este item do laudo exclusivamente sob a perspectiva de exame direto realizado no local, utilizando os dados, imagens e documentos anexos apenas como subsídio fático e sem mencionar análise de fotografias ou ficha de local (exceto em perícia de cunho indireto).';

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
        fichaExtraction: fichaLocalPdf?.extraction,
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
      onNotify('Texto técnico gerado com IA. Revise antes de salvar.');
      setTimeout(() => {
        textareaRef.current?.focus();
      }, 0);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Falha ao redigir item com IA.';
      setAiError(msg);
      onNotify(msg, 'error');
    } finally {
      setGeneratingAi(false);
    }
  };

  const processFichaLocalExtraction = async (fileName: string, dataUrl: string) => {
    if (!demanda) return;
    setExtractingFichaVeiculos(true);
    try {
      const res = await api.extrairPdfDemanda({
        fileName,
        dataUrl,
        currentDemandaCode: demanda.demanda,
      });

      setFichaLocalPdf({
        fileName,
        dataUrl,
        extraction: res,
      });

      const isEmptyStr = (v: unknown) => !String(v ?? '').trim();
      const patch: Partial<Demanda> = {};
      if (res.dtatendimento && isEmptyStr(demanda.dtatendimento)) {
        patch.dtatendimento = normalizeDateBR(res.dtatendimento);
      }
      if (res.horaPericia && isEmptyStr(demanda.horaPericia)) {
        patch.horaPericia = normalizeTimeBR(res.horaPericia);
      }
      if (res.coordenadas && isEmptyStr(demanda.coordenadas)) {
        patch.coordenadas = res.coordenadas.trim();
      }
      if (res.endereco && isEmptyStr(demanda.endereco)) {
        patch.endereco = res.endereco.trim();
      }
      if (res.numero && isEmptyStr(demanda.numero)) {
        patch.numero = res.numero.trim();
      }
      if (res.bairro && isEmptyStr(demanda.bairro)) {
        patch.bairro = res.bairro.trim();
      }
      if (res.observacao && isEmptyStr(demanda.observacao)) {
        patch.observacao = res.observacao.trim();
      }
      if (res.documento && isEmptyStr(demanda.documento)) {
        patch.documento = res.documento.trim();
      }
      if (res.procedimento && isEmptyStr(demanda.procedimento)) {
        patch.procedimento = res.procedimento.trim();
      }
      if (res.dtdocumento && isEmptyStr(demanda.dtdocumento)) {
        patch.dtdocumento = normalizeDateBR(res.dtdocumento);
      }
      if ((res.dtrecebimento || res.dtdocumento) && isEmptyStr(demanda.dtrecebimento)) {
        patch.dtrecebimento = normalizeDateBR(res.dtrecebimento || res.dtdocumento);
      }

      const appliedLabels: string[] = [];
      if (Object.keys(patch).length > 0 && onUpdateDemandaFields) {
        await onUpdateDemandaFields(demanda.demanda, patch);
        if (patch.dtatendimento) appliedLabels.push(`Data ${patch.dtatendimento}`);
        if (patch.horaPericia) appliedLabels.push(`Hora ${patch.horaPericia}`);
        if (patch.coordenadas) appliedLabels.push(`GPS ${patch.coordenadas}`);
        if (patch.endereco) appliedLabels.push('Endereço');
        if (patch.observacao) appliedLabels.push('Observação');
      }

      if (onImportVeiculos && res.veiculosDetectados && res.veiculosDetectados.length > 0) {
        await onImportVeiculos(demanda.demanda, res.veiculosDetectados);
        appliedLabels.push(`${res.veiculosDetectados.length} veículo(s)`);
      }

      if (onSaveFichaLocalItems && (res.dinamicaTexto || res.conclusaoTexto)) {
        const itemsRes = await onSaveFichaLocalItems(demanda.demanda, {
          dinamicaTexto: res.dinamicaTexto,
          conclusaoTexto: res.conclusaoTexto,
        });
        if (itemsRes.savedNames.length > 0) {
          appliedLabels.push(`Itens salvos: ${itemsRes.savedNames.join(', ')}`);
        }
        if (itemsRes.skippedNames.length > 0) {
          appliedLabels.push(`Preservados (já preenchidos): ${itemsRes.skippedNames.join(', ')}`);
        }
      }

      if (appliedLabels.length > 0) {
        onNotify(`Ficha de Local aplicada sem alterar campos já preenchidos: ${appliedLabels.join(' · ')}.`);
      } else {
        onNotify('Ficha de Local anexada para análise da IA.');
      }
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Falha ao extrair dados da Ficha de Local.',
        'error'
      );
    } finally {
      setExtractingFichaVeiculos(false);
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
                  Fotos do Item ({itemBoundPhotos.length}/{fotosCaso.length})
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
                    setAiError(null);
                    setShowAiChatModal(true);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-md cursor-pointer ${
                    showAiChatModal
                      ? 'bg-[#004258]/10 text-[#004258] border-[#004258]/40'
                      : 'text-slate-700 bg-white hover:bg-slate-50 border-slate-300'
                  }`}
                >
                  <Wand2 className="w-3.5 h-3.5 text-[#004258]" />
                  Redigir com IA
                </button>
              </div>
            </div>

            {showAiPanel && activeItem && (
              <div className="p-3.5 bg-slate-50 border border-[#004258]/25 rounded-md space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#004258]">
                      <Wand2 className="w-3.5 h-3.5" />
                      Redação Técnica Assistida
                    </div>
                    <AiEngineSelect compact onNotify={onNotify} />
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
                          const dataUrl = String(reader.result || '');
                          setFichaLocalPdf({
                            fileName: file.name,
                            dataUrl,
                          });
                          void processFichaLocalExtraction(file.name, dataUrl);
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
                        <button
                          type="button"
                          disabled={extractingFichaVeiculos}
                          onClick={() =>
                            void processFichaLocalExtraction(
                              fichaLocalPdf.fileName,
                              fichaLocalPdf.dataUrl
                            )
                          }
                          className="text-[#004258] font-semibold hover:underline cursor-pointer disabled:opacity-50"
                        >
                          {extractingFichaVeiculos
                            ? 'Analisando Ficha...'
                            : 'Extrair Ficha (Campos, Dinâmica, Conclusão e Veículos)'}
                        </button>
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

            <div className="flex justify-end">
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

            {(itemBoundPhotos.length > 0 || referencedPhotosInEditor.length > 0) && (
              <div className="pt-2 border-t border-slate-100 space-y-3">
                {itemBoundPhotos.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#004258]">
                      Fotografias Atreladas a Este Item ({itemBoundPhotos.length}) — inseridas ao final do item no laudo
                    </div>
                    <div className="flex flex-wrap gap-3">
                      {itemBoundPhotos.map(({ figNum, foto }) => (
                        <div
                          key={`bound-${foto.id}`}
                          className="flex items-center gap-2.5 p-2 bg-sky-50/60 border border-sky-200 rounded-md max-w-xs"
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

                {referencedPhotosInEditor.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Figuras Citadas no Texto ({referencedPhotosInEditor.length})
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
            )}
          </div>

          {/* Veiculos Mini-Table */}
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

        {/* Right (25%): Numbered Structure Tree (ordenado pelo numerador) */}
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
                const boundCount = fotosCaso.filter(
                  (f) =>
                    f.itemId === item.id ||
                    (f.itemNumerador && f.itemNumerador === item.numerador)
                ).length;
                const hasContent =
                  item.descricao.trim().length > 0 ||
                  boundCount > 0 ||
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
                    <span className="flex items-center gap-1 shrink-0">
                      {boundCount > 0 && (
                        <span
                          className={`text-[10px] font-mono px-1 rounded ${
                            isSelected
                              ? 'bg-white/20 text-white'
                              : 'bg-sky-100 text-[#004258]'
                          }`}
                        >
                          {boundCount}F
                        </span>
                      )}
                      {hasContent && (
                        <Check
                          className={`w-3.5 h-3.5 ${
                            isSelected ? 'text-sky-200' : 'text-emerald-600'
                          }`}
                        />
                      )}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <div className="pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onGerarLaudo}
              className="w-full py-2 px-3 text-xs font-semibold text-white bg-[#004258] hover:bg-[#003344] rounded-md cursor-pointer"
            >
              Visualizar e Exportar .DOCX
            </button>
          </div>
        </aside>
      </div>

      <AiLaudoChatModal
        isOpen={showAiChatModal}
        db={db}
        usuario={usuario}
        demanda={demanda}
        fichaLocalPdf={fichaLocalPdf}
        onChangeFichaLocalPdf={setFichaLocalPdf}
        useCroquiParameter={useCroquiParameter}
        onChangeUseCroquiParameter={setUseCroquiParameter}
        onApplyDrafts={async (payload) => {
          if (onSaveChatLaudoDrafts) {
            await onSaveChatLaudoDrafts(demanda.demanda, payload);
          } else {
            for (const it of payload.itens) {
              await onSaveItem(demanda.demanda, it.itemId, it.descricao);
            }
          }
          if (activeItem) {
            const updatedCurrent = payload.itens.find((i) => i.itemId === activeItem.id);
            if (updatedCurrent) {
              setEditorText(updatedCurrent.descricao);
              setDirty(false);
            }
          }
        }}
        onNotify={onNotify}
        onUpdateChatFontSize={onUpdateChatFontSize}
        onClose={() => setShowAiChatModal(false)}
      />

      <CroquiParamModal
        isOpen={showCroquiParamModal}
        currentDemandaCode={demanda.demanda}
        onClose={() => setShowCroquiParamModal(false)}
      />
    </div>
  );
};
