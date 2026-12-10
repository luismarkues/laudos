import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Eye,
  FileUp,
  Loader2,
  MessageSquare,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AiChatDraftItem,
  AiChatDraftQuesito,
  AiChatMessage,
  Demanda,
  DemandaItem,
  DemandaPergunta,
  FichaLocalPdfAttachment,
  ForensicDatabase,
  Usuario,
} from '../types/forensic';
import { compareNumerador, normalizeDemandaCode } from '../lib/forensicUtils';
import { api } from '../lib/api';
import { CroquiParamModal } from './CroquiParamModal';

interface AiLaudoChatModalProps {
  isOpen: boolean;
  db: ForensicDatabase;
  usuario: Usuario;
  demanda: Demanda;
  fichaLocalPdf: FichaLocalPdfAttachment | null;
  onChangeFichaLocalPdf: (pdf: FichaLocalPdfAttachment | null) => void;
  useCroquiParameter: boolean;
  onChangeUseCroquiParameter: (next: boolean) => void;
  onApplyDrafts: (payload: {
    itens: Array<{ itemId: number; descricao: string }>;
    quesitos: Array<{ perguntaId: number; resposta: string }>;
  }) => Promise<void>;
  onUpdateChatFontSize?: (size: number) => Promise<void>;
  onNotify: (text: string, kind?: 'success' | 'error') => void;
  onClose: () => void;
}

const CHAT_FONT_SIZE_OPTIONS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18] as const;

const CHAT_FONT_SIZE_CLASSES: Record<number, string> = {
  8: 'text-[8pt]',
  9: 'text-[9pt]',
  10: 'text-[10pt]',
  11: 'text-[11pt]',
  12: 'text-[12pt]',
  13: 'text-[13pt]',
  14: 'text-[14pt]',
  15: 'text-[15pt]',
  16: 'text-[16pt]',
  17: 'text-[17pt]',
  18: 'text-[18pt]',
};

const CHAT_SENDER_SIZE_CLASSES: Record<number, string> = {
  8: 'text-[7.5pt]',
  9: 'text-[8pt]',
  10: 'text-[8.5pt]',
  11: 'text-[9pt]',
  12: 'text-[9.5pt]',
  13: 'text-[10pt]',
  14: 'text-[10.5pt]',
  15: 'text-[11pt]',
  16: 'text-[11.5pt]',
  17: 'text-[12pt]',
  18: 'text-[12.5pt]',
};

function clampChatFontSize(value?: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 10;
  return Math.min(18, Math.max(8, Math.round(value)));
}

interface EditableDraftRow extends AiChatDraftItem {
  selected: boolean;
  hadPreviousText: boolean;
}

interface QuesitoDraftRow extends AiChatDraftQuesito {
  selected: boolean;
  hadPreviousAnswer: boolean;
}

export const AiLaudoChatModal: React.FC<AiLaudoChatModalProps> = ({
  isOpen,
  db,
  usuario,
  demanda,
  fichaLocalPdf,
  onChangeFichaLocalPdf,
  useCroquiParameter,
  onChangeUseCroquiParameter,
  onApplyDrafts,
  onUpdateChatFontSize,
  onNotify,
  onClose,
}) => {
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [missingTopics, setMissingTopics] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<'chat' | 'review'>('chat');
  const [draftItems, setDraftItems] = useState<EditableDraftRow[]>([]);
  const [draftQuesitos, setDraftQuesitos] = useState<QuesitoDraftRow[]>([]);
  const [savingDrafts, setSavingDrafts] = useState(false);
  const [showCroquiParamModal, setShowCroquiParamModal] = useState(false);
  const [chatFontSize, setChatFontSize] = useState<number>(() =>
    clampChatFontSize(usuario.chatFontSize)
  );

  useEffect(() => {
    setChatFontSize(clampChatFontSize(usuario.chatFontSize));
  }, [usuario.chatFontSize]);

  const handleChangeChatFontSize = (nextRaw: number) => {
    const nextSize = clampChatFontSize(nextRaw);
    setChatFontSize(nextSize);
    if (onUpdateChatFontSize) {
      void onUpdateChatFontSize(nextSize);
    }
  };

  const chatFontClass = CHAT_FONT_SIZE_CLASSES[chatFontSize] || 'text-[10pt]';
  const chatSenderClass = CHAT_SENDER_SIZE_CLASSES[chatFontSize] || 'text-[8.5pt]';

  const startedForDemandaRef = useRef<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const chatInputRef = useRef<HTMLTextAreaElement | null>(null);

  const demandaCode = normalizeDemandaCode(demanda.demanda) || demanda.demanda;

  const itensDemanda = useMemo(() => {
    return db.demandaItens
      .filter(
        (i) => i.demanda === demanda.demanda || normalizeDemandaCode(i.demanda) === demandaCode
      )
      .sort((a, b) => compareNumerador(a.numerador, b.numerador));
  }, [db.demandaItens, demanda.demanda, demandaCode]);

  const editableItems = useMemo(() => {
    const ed = itensDemanda.filter((i) => i.editavel);
    return ed.length > 0 ? ed : itensDemanda;
  }, [itensDemanda]);

  const quesitosDemanda = useMemo(() => {
    return db.demandaPerguntas
      .filter(
        (q) => q.demanda === demanda.demanda || normalizeDemandaCode(q.demanda) === demandaCode
      )
      .sort((a, b) => a.ordem - b.ordem || a.id - b.id);
  }, [db.demandaPerguntas, demanda.demanda, demandaCode]);

  const veiculosDemanda = useMemo(
    () =>
      db.veiculos.filter(
        (v) =>
          v.demandaveiculo === demanda.demanda ||
          normalizeDemandaCode(v.demandaveiculo) === demandaCode
      ),
    [db.veiculos, demanda.demanda, demandaCode]
  );

  const objetosDemanda = useMemo(
    () =>
      db.objetos.filter(
        (o) => o.demanda === demanda.demanda || normalizeDemandaCode(o.demanda) === demandaCode
      ),
    [db.objetos, demanda.demanda, demandaCode]
  );

  const fotosDemanda = useMemo(
    () =>
      db.galeriaFotos
        .filter(
          (f) => f.demanda === demanda.demanda || normalizeDemandaCode(f.demanda) === demandaCode
        )
        .sort((a, b) => a.ordem - b.ordem || a.id - b.id),
    [db.galeriaFotos, demanda.demanda, demandaCode]
  );

  const danosDemanda = useMemo(() => {
    const ids = new Set(veiculosDemanda.map((v) => v.ordemveiculo));
    return db.danos.filter((d) => ids.has(d.codVeiculo));
  }, [db.danos, veiculosDemanda]);

  const tipoDescricao =
    db.tipos.find((t) => t.codTipo === demanda.tipo)?.descricao || `Tipo ${demanda.tipo}`;

  const getItemTitulo = (it: DemandaItem) =>
    db.tipoItens.find((ti) => ti.codItem === it.numitem)?.descitem || `Item ${it.numitem}`;

  const runChatTurn = async (
    nextHistory: AiChatMessage[],
    options?: { forceFinalize?: boolean; customFichaPdf?: FichaLocalPdfAttachment | null }
  ) => {
    setLoading(true);
    setErrorMsg(null);
    const activePdf =
      options && 'customFichaPdf' in options ? options.customFichaPdf : fichaLocalPdf;

    try {
      const response = await api.chatLaudoIa({
        demanda: demanda.demanda,
        codUsuario: usuario.codUsuario,
        messages: nextHistory,
        forceFinalize: Boolean(options?.forceFinalize),
        fichaLocalPdfDataUrl: activePdf?.dataUrl,
        fichaExtraction: activePdf?.extraction,
        useCroquiParameter,
        context: {
          demandaObj: demanda,
          itens: itensDemanda,
          quesitos: quesitosDemanda,
          usuarioObj: usuario,
          tipos: db.tipos,
          tipoItens: db.tipoItens,
          veiculos: veiculosDemanda,
          danos: danosDemanda,
          objetos: objetosDemanda,
          galeriaFotos: fotosDemanda,
        },
      });

      const updatedMessages: AiChatMessage[] = [
        ...nextHistory,
        { role: 'assistant', content: response.assistantMessage },
      ];
      setMessages(updatedMessages);
      setMissingTopics(response.missingTopics || []);

      if (response.status === 'ready') {
        const existingItemById = new Map<number, DemandaItem>(
          editableItems.map((it) => [it.id, it])
        );
        const mappedItems: EditableDraftRow[] = (response.itensPreenchidos || []).map((draft) => {
          const orig = existingItemById.get(draft.itemId);
          const hadPrev = Boolean(orig?.descricao?.trim());
          return {
            ...draft,
            titulo: draft.titulo || (orig ? getItemTitulo(orig) : `Item ${draft.numerador}`),
            numerador: draft.numerador || orig?.numerador || '',
            hadPreviousText: hadPrev,
            selected: true,
          };
        });

        // Garantir que todo item editável apareça na revisão caso a IA omita algum
        for (const orig of editableItems) {
          if (!mappedItems.some((m) => m.itemId === orig.id)) {
            mappedItems.push({
              itemId: orig.id,
              numerador: orig.numerador,
              titulo: getItemTitulo(orig),
              descricao: orig.descricao || '',
              hadPreviousText: Boolean(orig.descricao.trim()),
              selected: false,
            });
          }
        }
        mappedItems.sort((a, b) => compareNumerador(a.numerador, b.numerador));

        const existingQuesitoById = new Map<number, DemandaPergunta>(
          quesitosDemanda.map((q) => [q.id, q])
        );
        const mappedQuesitos: QuesitoDraftRow[] = (response.quesitosRespondidos || []).map(
          (q) => {
            const orig = existingQuesitoById.get(q.perguntaId);
            const hadPrevAns = Boolean(orig?.resposta?.trim());
            return {
              ...q,
              descpergunta: q.descpergunta || orig?.descpergunta || '',
              ordem: q.ordem || orig?.ordem || 0,
              hadPreviousAnswer: hadPrevAns,
              selected: true,
            };
          }
        );

        for (const orig of quesitosDemanda) {
          if (!mappedQuesitos.some((mq) => mq.perguntaId === orig.id)) {
            mappedQuesitos.push({
              perguntaId: orig.id,
              ordem: orig.ordem,
              descpergunta: orig.descpergunta,
              resposta: orig.resposta || '',
              hadPreviousAnswer: Boolean(orig.resposta.trim()),
              selected: false,
            });
          }
        }
        mappedQuesitos.sort((a, b) => a.ordem - b.ordem || a.perguntaId - b.perguntaId);

        setDraftItems(mappedItems);
        setDraftQuesitos(mappedQuesitos);
        setViewMode('review');
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Falha ao consultar a IA para o chat do laudo.';
      setErrorMsg(msg);
      onNotify(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const buildInitialSummaryGreeting = (): AiChatMessage => ({
    role: 'assistant',
    content:
      `Para iniciar a redação da Demanda ${demanda.demanda} (${tipoDescricao}), informe um resumo do laudo e das constatações feitas na perícia (local, vestígios, objetos, dinâmica ou conclusões).\n\n` +
      `Se preferir, você também pode anexar a Ficha de Local (.PDF) acima. A partir do seu resumo, farei apenas uma pergunta individual por vez caso falte alguma informação necessária para preencher os itens editáveis${
        quesitosDemanda.length > 0 ? ` e responder aos ${quesitosDemanda.length} quesito(s)` : ''
      }.`,
  });

  useEffect(() => {
    if (!isOpen) {
      startedForDemandaRef.current = null;
      return;
    }
    if (startedForDemandaRef.current === demandaCode) {
      return;
    }
    startedForDemandaRef.current = demandaCode;
    setMessages([buildInitialSummaryGreeting()]);
    setInputText('');
    setErrorMsg(null);
    setMissingTopics([]);
    setDraftItems([]);
    setDraftQuesitos([]);
    setViewMode('chat');
    setTimeout(() => chatInputRef.current?.focus(), 0);
  }, [isOpen, demandaCode]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  if (!isOpen) return null;

  const handleSendMessage = async () => {
    const clean = inputText.trim();
    if (!clean || loading) return;
    const nextHistory: AiChatMessage[] = [...messages, { role: 'user', content: clean }];
    setMessages(nextHistory);
    setInputText('');
    await runChatTurn(nextHistory);
    setTimeout(() => chatInputRef.current?.focus(), 0);
  };

  const handleRestartChat = () => {
    if (loading) return;
    setMessages([buildInitialSummaryGreeting()]);
    setInputText('');
    setErrorMsg(null);
    setMissingTopics([]);
    setDraftItems([]);
    setDraftQuesitos([]);
    setViewMode('chat');
    setTimeout(() => chatInputRef.current?.focus(), 0);
  };

  const handleApplyAll = async () => {
    const selectedItens = draftItems
      .filter((it) => it.selected && it.descricao.trim().length > 0)
      .map((it) => ({ itemId: it.itemId, descricao: it.descricao.trim() }));
    const selectedQuesitos = draftQuesitos
      .filter((q) => q.selected && q.resposta.trim().length > 0)
      .map((q) => ({ perguntaId: q.perguntaId, resposta: q.resposta.trim() }));

    if (selectedItens.length === 0 && selectedQuesitos.length === 0) {
      onNotify('Selecione ao menos um item ou resposta de quesito para salvar.', 'error');
      return;
    }

    setSavingDrafts(true);
    try {
      await onApplyDrafts({ itens: selectedItens, quesitos: selectedQuesitos });
      onClose();
    } finally {
      setSavingDrafts(false);
    }
  };

  const draftedItemIds = new Set(
    draftItems.filter((d) => d.descricao.trim().length > 0).map((d) => d.itemId)
  );
  const draftedQuesitoIds = new Set(
    draftQuesitos.filter((q) => q.resposta.trim().length > 0).map((q) => q.perguntaId)
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4 no-print">
      <div className="w-full max-w-6xl h-[88vh] bg-white border border-slate-200 rounded-lg shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-[#004258] px-5 py-3 text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-sky-200 shrink-0" />
              <h2 className="text-sm font-semibold truncate">
                Assistente de Redação Pericial em Chat
              </h2>
            </div>
            <p className="text-[11px] text-sky-100/85 tabular-nums truncate">
              Demanda {demanda.demanda} · {tipoDescricao} · {editableItems.length} item(ns) editável(is) ·{' '}
              {quesitosDemanda.length} quesito(s)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {draftItems.length > 0 && (
              <div className="flex items-center bg-white/10 rounded-md p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setViewMode('chat')}
                  className={`px-3 py-1 rounded cursor-pointer whitespace-nowrap ${
                    viewMode === 'chat'
                      ? 'bg-white text-[#004258] font-semibold'
                      : 'text-white/90 hover:text-white'
                  }`}
                >
                  Conversa
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('review')}
                  className={`px-3 py-1 rounded cursor-pointer whitespace-nowrap ${
                    viewMode === 'review'
                      ? 'bg-white text-[#004258] font-semibold'
                      : 'text-white/90 hover:text-white'
                  }`}
                >
                  Revisar e Aplicar ({draftItems.filter((i) => i.selected).length})
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={loading}
              onClick={() => void handleRestartChat()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white/10 hover:bg-white/20 rounded text-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
              title="Reiniciar análise e entrevista do zero"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reiniciar
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded hover:bg-white/15 cursor-pointer"
              title="Fechar chat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main 2-column Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Chat or Draft Review */}
          <div className="lg:col-span-8 flex flex-col min-h-0 border-r border-slate-200 bg-white">
            {/* Toolbar for Croqui Param & Ficha de Local PDF */}
            <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0">
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useCroquiParameter}
                    onChange={(e) => onChangeUseCroquiParameter(e.target.checked)}
                    className="rounded border-slate-300 text-[#004258] focus:ring-[#004258]"
                  />
                  Usar Croqui parâmetro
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
                <div
                  className="inline-flex items-center bg-white border border-slate-300 rounded overflow-hidden"
                  title="Tamanho da fonte do chat (Times New Roman)"
                >
                  <span className="px-2 py-1 text-[10px] font-medium text-slate-500 border-r border-slate-200 bg-slate-50">
                    Fonte
                  </span>
                  <button
                    type="button"
                    disabled={chatFontSize <= 8}
                    onClick={() => handleChangeChatFontSize(chatFontSize - 1)}
                    className="px-1.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer border-r border-slate-200"
                    title="Diminuir fonte do chat"
                  >
                    A-
                  </button>
                  <select
                    aria-label="Tamanho da fonte do chat"
                    value={chatFontSize}
                    onChange={(e) => handleChangeChatFontSize(Number(e.target.value))}
                    className="px-1.5 py-1 text-[11px] font-mono text-slate-800 bg-white focus:outline-none cursor-pointer"
                  >
                    {CHAT_FONT_SIZE_OPTIONS.map((sz) => (
                      <option key={sz} value={sz}>
                        {sz} pt
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={chatFontSize >= 18}
                    onClick={() => handleChangeChatFontSize(chatFontSize + 1)}
                    className="px-1.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer border-l border-slate-200"
                    title="Aumentar fonte do chat"
                  >
                    A+
                  </button>
                </div>

                <input
                  ref={pdfInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      const nextPdf = {
                        fileName: file.name,
                        dataUrl: String(reader.result || ''),
                      };
                      onChangeFichaLocalPdf(nextPdf);
                      const nextHistory: AiChatMessage[] = [
                        ...messages,
                        {
                          role: 'user',
                          content: `Anexei a Ficha de Local / Requisição (${file.name}). Analise os dados e, se ainda faltar algo necessário, faça a primeira pergunta.`,
                        },
                      ];
                      setMessages(nextHistory);
                      void runChatTurn(nextHistory, { customFichaPdf: nextPdf });
                    };
                    reader.readAsDataURL(file);
                    if (pdfInputRef.current) pdfInputRef.current.value = '';
                  }}
                />
                {fichaLocalPdf ? (
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-white border border-slate-300 rounded text-slate-700">
                    <span className="truncate max-w-[180px]" title={fichaLocalPdf.fileName}>
                      Ficha: {fichaLocalPdf.fileName}
                    </span>
                    <button
                      type="button"
                      onClick={() => onChangeFichaLocalPdf(null)}
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                      title="Remover Ficha anexada"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => pdfInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 rounded text-slate-700 cursor-pointer disabled:opacity-50"
                  >
                    <FileUp className="w-3 h-3 text-[#004258]" />
                    Anexar Ficha / Requisição (.PDF)
                  </button>
                )}
              </div>
            </div>

            {viewMode === 'chat' ? (
              <>
                {/* Messages Stream */}
                <div
                  className={`flex-1 overflow-y-auto p-5 space-y-4 font-['Times_New_Roman',Times,Georgia,serif] ${chatFontClass}`}
                >
                  {messages.length === 0 && loading && (
                    <div
                      className={`p-4 border border-slate-200 rounded-md bg-slate-50 flex items-center gap-3 ${chatFontClass} text-slate-700`}
                    >
                      <Loader2 className="w-4 h-4 text-[#004258] animate-spin shrink-0" />
                      <div>
                        <div className="font-semibold text-slate-900">
                          Analisando itens editáveis, dados da demanda, objetos, fotos e quesitos...
                        </div>
                        <div className="text-slate-500 mt-0.5">
                          A IA solicitará apenas as informações necessárias que ainda não constam no caso.
                        </div>
                      </div>
                    </div>
                  )}

                  {messages.map((m, idx) => (
                    <div
                      key={idx}
                      className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-lg px-4 py-3 font-['Times_New_Roman',Times,Georgia,serif] ${chatFontClass} leading-relaxed whitespace-pre-wrap ${
                          m.role === 'user'
                            ? 'bg-[#004258] text-white'
                            : 'bg-slate-50 border border-slate-200 text-slate-800'
                        }`}
                      >
                        <div
                          className={`${chatSenderClass} font-semibold uppercase tracking-wider mb-1 ${
                            m.role === 'user' ? 'text-sky-200' : 'text-[#004258]'
                          }`}
                        >
                          {m.role === 'user' ? usuario.nomeUsuario : 'Assistente Pericial (IA)'}
                        </div>
                        {m.content}
                      </div>
                    </div>
                  ))}

                  {messages.length > 0 && loading && (
                    <div className="flex justify-start">
                      <div
                        className={`bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 ${chatFontClass} text-slate-600 inline-flex items-center gap-2`}
                      >
                        <Loader2 className="w-3.5 h-3.5 text-[#004258] animate-spin" />
                        Analisando seu resumo/resposta e verificando a próxima etapa necessária...
                      </div>
                    </div>
                  )}

                  {errorMsg && (
                    <div
                      className={`p-3.5 bg-red-50 border border-red-200 rounded-md flex items-start justify-between gap-3 ${chatFontClass} text-red-800`}
                    >
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                        <span>{errorMsg}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void runChatTurn(messages)}
                        className="px-2.5 py-1 bg-white border border-red-300 rounded text-red-700 font-medium hover:bg-red-100 cursor-pointer shrink-0"
                      >
                        Tentar novamente
                      </button>
                    </div>
                  )}

                  {missingTopics.length > 0 && !loading && (
                    <div className={`${chatFontClass} text-slate-500 pt-1`}>
                      Próximos pontos ainda pendentes: {missingTopics.join(' · ')}
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>

                {/* Chat Composer */}
                <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-2.5 shrink-0">
                  <textarea
                    ref={chatInputRef}
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSendMessage();
                      }
                    }}
                    rows={3}
                    disabled={loading}
                    placeholder={
                      messages.some((m) => m.role === 'user')
                        ? 'Responda à pergunta atual da IA (Enter para enviar, Shift+Enter para nova linha)...'
                        : 'Descreva aqui um resumo do laudo e das constatações da perícia (Enter para enviar, Shift+Enter para nova linha)...'
                    }
                    className={`w-full px-3 py-2 font-['Times_New_Roman',Times,Georgia,serif] ${chatFontClass} leading-relaxed bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258] disabled:bg-slate-100`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void runChatTurn(messages, { forceFinalize: true })}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#004258] bg-white hover:bg-slate-100 border border-slate-300 rounded-md cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Gerar tudo agora com os dados disponíveis
                    </button>

                    <button
                      type="button"
                      disabled={loading || !inputText.trim()}
                      onClick={() => void handleSendMessage()}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-[#004258] hover:bg-[#003344] rounded-md cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      {loading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      Enviar resposta
                    </button>
                  </div>
                </div>
              </>
            ) : (
              /* Review & Apply View */
              <div className="flex-1 flex flex-col min-h-0">
                <div className="flex-1 overflow-y-auto p-5 space-y-6">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                      <div>
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                          Itens Editáveis Redigidos ({draftItems.length})
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Revise ou ajuste o texto de cada item antes de salvar no laudo.
                        </p>
                      </div>
                    </div>

                    {draftItems.map((it) => (
                      <div
                        key={it.itemId}
                        className="border border-slate-200 rounded-md p-3.5 space-y-2 bg-white"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={it.selected}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setDraftItems((prev) =>
                                  prev.map((row) =>
                                    row.itemId === it.itemId
                                      ? { ...row, selected: checked }
                                      : row
                                  )
                                );
                              }}
                              className="rounded border-slate-300 text-[#004258] focus:ring-[#004258]"
                            />
                            <span className="font-mono text-[#004258]">{it.numerador}</span>
                            <span>{it.titulo}</span>
                          </label>
                          {it.hadPreviousText && (
                            <span className="text-[11px] text-amber-700">
                              Já possuía texto anterior
                            </span>
                          )}
                        </div>
                        <textarea
                          value={it.descricao}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDraftItems((prev) =>
                              prev.map((row) =>
                                row.itemId === it.itemId
                                  ? { ...row, descricao: val, selected: true }
                                  : row
                              )
                            );
                          }}
                          rows={5}
                          className={`w-full px-3 py-2 font-['Times_New_Roman',Times,Georgia,serif] ${chatFontClass} leading-relaxed bg-slate-50 border border-slate-200 rounded focus:bg-white focus:outline-none focus:border-[#004258]`}
                        />
                      </div>
                    ))}
                  </div>

                  {draftQuesitos.length > 0 && (
                    <div className="space-y-3">
                      <div className="border-b border-slate-200 pb-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                          Respostas aos Quesitos da Requisição ({draftQuesitos.length})
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Respostas fundamentadas nos exames e informações coletadas no chat.
                        </p>
                      </div>

                      {draftQuesitos.map((q) => (
                        <div
                          key={q.perguntaId}
                          className="border border-slate-200 rounded-md p-3.5 space-y-2 bg-white"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <label className="inline-flex items-start gap-2 text-xs font-semibold text-slate-900 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={q.selected}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setDraftQuesitos((prev) =>
                                    prev.map((row) =>
                                      row.perguntaId === q.perguntaId
                                        ? { ...row, selected: checked }
                                        : row
                                    )
                                  );
                                }}
                                className="mt-0.5 rounded border-slate-300 text-[#004258] focus:ring-[#004258]"
                              />
                              <span>
                                {q.ordem}. {q.descpergunta}
                              </span>
                            </label>
                            {q.hadPreviousAnswer && (
                              <span className="text-[11px] text-amber-700 shrink-0">
                                Já possuía resposta
                              </span>
                            )}
                          </div>
                          <textarea
                            value={q.resposta}
                            onChange={(e) => {
                              const val = e.target.value;
                              setDraftQuesitos((prev) =>
                                prev.map((row) =>
                                  row.perguntaId === q.perguntaId
                                    ? { ...row, resposta: val, selected: true }
                                    : row
                                )
                              );
                            }}
                            rows={3}
                            className={`w-full px-3 py-2 font-['Times_New_Roman',Times,Georgia,serif] ${chatFontClass} leading-relaxed bg-slate-50 border border-slate-200 rounded focus:bg-white focus:outline-none focus:border-[#004258]`}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Review Footer */}
                <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setViewMode('chat')}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-md cursor-pointer"
                  >
                    Voltar ao Chat para Ajustes
                  </button>

                  <button
                    type="button"
                    disabled={savingDrafts}
                    onClick={() => void handleApplyAll()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#004258] hover:bg-[#003344] rounded-md cursor-pointer disabled:opacity-50"
                  >
                    {savingDrafts ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    {savingDrafts ? 'Salvando no Laudo...' : 'Aplicar e Salvar Tudo no Laudo'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Sidebar: Live Checklist of Editable Items, Quesitos & Context */}
          <aside className="lg:col-span-4 bg-slate-50 p-4 overflow-y-auto space-y-5">
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Contexto Analisado
              </h3>
              <div className="text-xs text-slate-700 space-y-1">
                <div>
                  Local:{' '}
                  {[demanda.endereco, demanda.numero ? `nº ${demanda.numero}` : '', demanda.bairro]
                    .filter(Boolean)
                    .join(', ') || 'Não informado'}
                </div>
                <div className="text-slate-500 tabular-nums">
                  {veiculosDemanda.length} veículo(s) · {objetosDemanda.length} objeto(s) ·{' '}
                  {fotosDemanda.length} foto(s)
                </div>
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-200 pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600 tabular-nums">
                Itens Editáveis ({editableItems.length})
              </h3>
              {editableItems.length === 0 ? (
                <p className="text-xs text-slate-500">Nenhum item editável nesta demanda.</p>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-md bg-white">
                  {editableItems.map((it) => {
                    const drafted = draftedItemIds.has(it.id);
                    const filled = it.descricao.trim().length > 0;
                    return (
                      <div
                        key={it.id}
                        className="px-3 py-2 text-xs flex items-center justify-between gap-2"
                      >
                        <span className="truncate text-slate-800">
                          <span className="font-mono text-[#004258] mr-1.5">{it.numerador}</span>
                          {getItemTitulo(it)}
                        </span>
                        <span className="text-[11px] shrink-0 text-slate-500 inline-flex items-center gap-1">
                          {drafted ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" />
                              <span className="text-emerald-700 font-medium">Redigido</span>
                            </>
                          ) : filled ? (
                            'Preenchido'
                          ) : (
                            'Pendente'
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-2 border-t border-slate-200 pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600 tabular-nums">
                Questionamento / Quesitos ({quesitosDemanda.length})
              </h3>
              {quesitosDemanda.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Nenhum quesito cadastrado na requisição.
                </p>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-md bg-white">
                  {quesitosDemanda.map((q, idx) => {
                    const drafted = draftedQuesitoIds.has(q.id);
                    const answered = q.resposta.trim().length > 0;
                    return (
                      <div key={q.id} className="px-3 py-2 text-xs space-y-0.5">
                        <div className="text-slate-800 font-medium">
                          {idx + 1}. {q.descpergunta}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {drafted
                            ? 'Respondido pela IA'
                            : answered
                              ? 'Já respondido'
                              : 'Aguardando informações / resposta'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>

      <CroquiParamModal
        isOpen={showCroquiParamModal}
        currentDemandaCode={demanda.demanda}
        onClose={() => setShowCroquiParamModal(false)}
      />
    </div>
  );
};
