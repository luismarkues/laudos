import React, { useEffect, useState } from 'react';
import { ExternalLink, Loader2, Search, X } from 'lucide-react';
import type { ForensicDatabase, SearchHit } from '../types/forensic';
import { api } from '../lib/api';

interface LocalizarModalProps {
  isOpen: boolean;
  db: ForensicDatabase;
  onClose: () => void;
  onSelectDemanda: (code: string, ano?: string) => void;
}

export const LocalizarModal: React.FC<LocalizarModalProps> = ({
  isOpen,
  db,
  onClose,
  onSelectDemanda,
}) => {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<'todos' | 'demandas' | 'objetos' | 'veiculos'>('todos');
  const [yearFilter, setYearFilter] = useState<string>('todos');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedHitIdx, setSelectedHitIdx] = useState<number>(0);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      api
        .localizarGlobal(query, scope, yearFilter)
        .then((res) => {
          if (!cancelled) {
            setHits(res);
            setSelectedHitIdx(0);
          }
        })
        .catch(() => {
          if (!cancelled) setHits([]);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, query, scope, yearFilter]);

  if (!isOpen) return null;

  const activeHit = hits[selectedHitIdx] || hits[0] || null;
  const yearsList = db.availableYears || [];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="bg-[#004258] px-5 py-3.5 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-sky-200" />
            <h2 className="text-sm font-semibold">
              Pesquisa Global entre Anos (Flocalizar)
            </h2>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/15 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por demanda, placa, endereço, vítima, objeto, texto..."
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
            />
          </div>

          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
          >
            <option value="todos">Todos os anos</option>
            {yearsList.map((y) => (
              <option key={y.year} value={y.year}>
                {y.year === 'sem-data' ? 'Sem data' : `Ano ${y.year}`} ({y.count})
              </option>
            ))}
          </select>

          <div className="flex items-center border border-slate-300 rounded-md overflow-hidden bg-white text-xs">
            {(
              [
                ['todos', 'Todos'],
                ['demandas', 'Demandas'],
                ['objetos', 'Objetos'],
                ['veiculos', 'Veículos'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setScope(key)}
                className={`px-3 py-1.5 font-medium cursor-pointer ${
                  scope === key ? 'bg-[#004258] text-white' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[380px]">
          <div className="lg:col-span-7 border-r border-slate-200 overflow-y-auto divide-y divide-slate-100">
            {loading ? (
              <div className="p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-[#004258]" />
                Pesquisando nos arquivos anuais...
              </div>
            ) : hits.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Nenhum registro localizado para a consulta atual.
              </div>
            ) : (
              hits.map((hit, idx) => (
                <button
                  key={`${hit.ano}-${hit.demanda}-${hit.categoria}-${idx}`}
                  type="button"
                  onClick={() => setSelectedHitIdx(idx)}
                  onDoubleClick={() => {
                    onSelectDemanda(hit.demanda, hit.ano);
                    onClose();
                  }}
                  className={`w-full text-left px-4 py-2.5 text-xs transition-colors cursor-pointer ${
                    selectedHitIdx === idx ? 'bg-[#004258]/10' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 truncate">{hit.resumo}</span>
                    <span className="text-[11px] font-medium text-slate-500 shrink-0">
                      {hit.ano === 'sem-data' ? 'Sem data' : hit.ano} · {hit.categoria}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="lg:col-span-5 p-4 flex flex-col justify-between bg-slate-50/50">
            {activeHit ? (
              <>
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Pré-visualização · {activeHit.categoria} ·{' '}
                    {activeHit.ano === 'sem-data' ? 'Sem data' : `Ano ${activeHit.ano}`}
                  </div>
                  <div className="text-sm font-semibold text-slate-900">{activeHit.resumo}</div>
                  <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700 bg-white border border-slate-200 rounded-md p-3">
                    {activeHit.detalhe}
                  </pre>
                </div>

                <div className="pt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectDemanda(activeHit.demanda, activeHit.ano);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#004258] hover:bg-[#003344] rounded-md cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Abrir Demanda {activeHit.demanda}
                  </button>
                </div>
              </>
            ) : (
              <div className="text-xs text-slate-500">Selecione um resultado ao lado.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

