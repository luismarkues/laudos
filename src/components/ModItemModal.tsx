import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRightFromLine, BookOpen, Loader2, Plus, Save, Search, Trash2, X } from 'lucide-react';
import type { CrossTextHit, Demanda, DemandaItem, ForensicDatabase, ModItem } from '../types/forensic';
import { api } from '../lib/api';
import { PLACEHOLDER_TAGS } from '../lib/forensicUtils';

interface ModItemModalProps {
  isOpen: boolean;
  db: ForensicDatabase;
  demanda: Demanda;
  activeItem: DemandaItem;
  onClose: () => void;
  onTransportText: (text: string) => void;
  onCreateModItem: (payload: Partial<ModItem>) => Promise<void>;
  onUpdateModItem: (ordem: number, payload: Partial<ModItem>) => Promise<void>;
  onDeleteModItem: (ordem: number) => Promise<void>;
}

function highlightMatches(text: string, query: string): React.ReactNode {
  if (!query.trim()) return text;
  const terms = query
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  if (terms.length === 0) return text;
  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, idx) =>
    regex.test(part) ? (
      <strong key={idx} className="bg-amber-200 text-slate-900 font-semibold px-0.5 rounded">
        {part}
      </strong>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

export const ModItemModal: React.FC<ModItemModalProps> = ({
  isOpen,
  db,
  demanda,
  activeItem,
  onClose,
  onTransportText,
  onCreateModItem,
  onUpdateModItem,
  onDeleteModItem,
}) => {
  const [mode, setMode] = useState<'modelos' | 'busca'>('modelos');
  const [filterTipo, setFilterTipo] = useState<number>(demanda.tipo);
  const [filterItem, setFilterItem] = useState<number>(activeItem.numitem);
  const [selectedOrdem, setSelectedOrdem] = useState<number | null>(null);
  const [draftText, setDraftText] = useState('');
  const [selectedTag, setSelectedTag] = useState(PLACEHOLDER_TAGS[0].tag);
  const [buscaQuery, setBuscaQuery] = useState('');
  const [buscaAno, setBuscaAno] = useState<string>('todos');
  const [crossSearchResults, setCrossSearchResults] = useState<CrossTextHit[]>([]);
  const [searchingTexts, setSearchingTexts] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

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

  const filteredModels = useMemo(() => {
    return db.modItens
      .filter((m) => {
        if (filterTipo && m.codtipo !== filterTipo) return false;
        if (filterItem && m.coditem !== filterItem) return false;
        return true;
      })
      .sort((a, b) => a.textmod.localeCompare(b.textmod, 'pt-BR', { sensitivity: 'base' }));
  }, [db.modItens, filterTipo, filterItem]);

  useEffect(() => {
    if (!isOpen || mode !== 'busca') return;
    const q = buscaQuery.trim();
    if (!q) {
      setCrossSearchResults([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      setSearchingTexts(true);
      api
        .buscarTextosGlobal(q, buscaAno)
        .then((res) => {
          if (!cancelled) setCrossSearchResults(res);
        })
        .catch(() => {
          if (!cancelled) setCrossSearchResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearchingTexts(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, mode, buscaQuery, buscaAno]);

  if (!isOpen) return null;

  const handleSelectModel = (m: ModItem) => {
    setSelectedOrdem(m.ordem);
    setDraftText(m.textmod);
  };

  const handleInsertTag = () => {
    const el = textareaRef.current;
    if (!el) {
      setDraftText((prev) => `${prev}${selectedTag}`);
      return;
    }
    const start = el.selectionStart ?? draftText.length;
    const end = el.selectionEnd ?? draftText.length;
    const updated = draftText.slice(0, start) + selectedTag + draftText.slice(end);
    setDraftText(updated);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + selectedTag.length, start + selectedTag.length);
    }, 0);
  };

  const handleSaveModel = async () => {
    if (!draftText.trim()) return;
    if (selectedOrdem) {
      await onUpdateModItem(selectedOrdem, {
        codtipo: filterTipo || demanda.tipo,
        coditem: filterItem || activeItem.numitem,
        textmod: draftText,
      });
    } else {
      await onCreateModItem({
        codtipo: filterTipo || demanda.tipo,
        coditem: filterItem || activeItem.numitem,
        textmod: draftText,
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-[#004258] px-5 py-3.5 text-white flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-sky-200" />
              <h2 className="text-sm font-semibold">
                Modelos de Texto e Busca Cruzada (FModItem / BuscaItem)
              </h2>
            </div>
            <div className="flex items-center bg-white/10 rounded-md p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setMode('modelos')}
                className={`px-3 py-1 rounded cursor-pointer ${
                  mode === 'modelos' ? 'bg-white text-[#004258] font-semibold' : 'text-white/90 hover:bg-white/10'
                }`}
              >
                Modelos por Item
              </button>
              <button
                type="button"
                onClick={() => setMode('busca')}
                className={`px-3 py-1 rounded cursor-pointer ${
                  mode === 'busca' ? 'bg-white text-[#004258] font-semibold' : 'text-white/90 hover:bg-white/10'
                }`}
              >
                BuscaItem (Modelos + Laudos)
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {mode === 'modelos' ? (
          <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left List */}
            <div className="lg:col-span-5 space-y-3 flex flex-col">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Tipo de Exame
                  </label>
                  <select
                    value={filterTipo}
                    onChange={(e) => {
                      setFilterTipo(Number(e.target.value));
                      setSelectedOrdem(null);
                    }}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                  >
                    <option value={0}>Todos os Tipos</option>
                    {sortedTipos.map((t) => (
                      <option key={t.codTipo} value={t.codTipo}>
                        {t.descricao}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Item do Laudo
                  </label>
                  <select
                    value={filterItem}
                    onChange={(e) => {
                      setFilterItem(Number(e.target.value));
                      setSelectedOrdem(null);
                    }}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                  >
                    <option value={0}>Todos os Itens</option>
                    {sortedTipoItens.map((ti) => (
                      <option key={ti.codItem} value={ti.codItem}>
                        {ti.descitem} ({ti.codItem})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex-1 min-h-[260px] max-h-[420px] overflow-y-auto border border-slate-200 rounded-md divide-y divide-slate-100">
                {filteredModels.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    Nenhum modelo cadastrado para este filtro. Crie um novo modelo ao lado.
                  </div>
                ) : (
                  filteredModels.map((m) => (
                    <button
                      key={m.ordem}
                      type="button"
                      onClick={() => handleSelectModel(m)}
                      onDoubleClick={() => onTransportText(m.textmod)}
                      className={`w-full text-left p-3 text-xs leading-relaxed transition-colors cursor-pointer ${
                        selectedOrdem === m.ordem
                          ? 'bg-[#004258]/10 text-slate-900'
                          : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                        <span className="font-mono">Modelo #{m.ordem}</span>
                        <span>
                          Item {m.coditem} · Tipo {m.codtipo}
                        </span>
                      </div>
                      <p className="line-clamp-3">{m.textmod}</p>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Right Editor */}
            <div className="lg:col-span-7 flex flex-col space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">
                  {selectedOrdem ? `Editando Modelo #${selectedOrdem}` : 'Novo Modelo de Texto'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOrdem(null);
                    setDraftText('');
                  }}
                  className="inline-flex items-center gap-1 text-xs text-[#004258] hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Novo em branco
                </button>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={selectedTag}
                  onChange={(e) => setSelectedTag(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-md"
                >
                  {PLACEHOLDER_TAGS.map((t) => (
                    <option key={t.tag} value={t.tag}>
                      {t.tag} — {t.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleInsertTag}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  Inserir Marcador
                </button>
              </div>

              <textarea
                ref={textareaRef}
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                rows={12}
                placeholder="Redija o texto padrão usando <marcadores> ou opções <opção1§opção2>..."
                className="w-full flex-1 px-3 py-2.5 text-sm leading-relaxed bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveModel}
                    disabled={!draftText.trim()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {selectedOrdem ? 'Atualizar Modelo' : 'Salvar como Modelo'}
                  </button>
                  {selectedOrdem && (
                    <button
                      type="button"
                      onClick={async () => {
                        await onDeleteModItem(selectedOrdem);
                        setSelectedOrdem(null);
                        setDraftText('');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Excluir
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  disabled={!draftText.trim()}
                  onClick={() => onTransportText(draftText)}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-[#004258] hover:bg-[#003344] disabled:opacity-40 rounded-md cursor-pointer"
                >
                  <ArrowRightFromLine className="w-3.5 h-3.5" />
                  Transportar para o Item
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[240px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={buscaQuery}
                  onChange={(e) => setBuscaQuery(e.target.value)}
                  placeholder="Pesquisar termo em todos os modelos e laudos de todos os anos..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
                />
              </div>
              <select
                value={buscaAno}
                onChange={(e) => setBuscaAno(e.target.value)}
                className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
              >
                <option value="todos">Todos os anos</option>
                {(db.availableYears || []).map((y) => (
                  <option key={y.year} value={y.year}>
                    {y.year === 'sem-data' ? 'Sem data' : `Ano ${y.year}`} ({y.count})
                  </option>
                ))}
              </select>
            </div>

            <div className="border border-slate-200 rounded-md divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
              {!buscaQuery.trim() ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Digite uma palavra-chave para buscar em todo o acervo de modelos e textos já elaborados.
                </div>
              ) : searchingTexts ? (
                <div className="p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin text-[#004258]" />
                  Pesquisando textos nos arquivos anuais...
                </div>
              ) : crossSearchResults.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Nenhum texto encontrado para &ldquo;{buscaQuery}&rdquo;.
                </div>
              ) : (
                crossSearchResults.map((res, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 hover:bg-slate-50 flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1 text-xs">
                      <div className="font-semibold text-slate-700">
                        {res.source} · <span className="font-normal text-slate-500">{res.ref}</span>
                      </div>
                      <p className="text-slate-700 leading-relaxed">
                        {highlightMatches(res.text, buscaQuery)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onTransportText(res.text)}
                      className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-[#004258] hover:bg-[#003344] rounded-md cursor-pointer"
                    >
                      Transportar
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
