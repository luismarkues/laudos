import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { normalizeSearchText } from '../lib/forensicUtils';

export interface SearchableSelectOption {
  value: number | string;
  label: string;
  sublabel?: string;
}

interface SearchableSelectProps {
  value: number | string;
  options: SearchableSelectOption[];
  onChange: (value: number | string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  value,
  options,
  onChange,
  placeholder = 'Selecionar...',
  searchPlaceholder = 'Buscar...',
  emptyText = 'Nenhum resultado encontrado.',
  disabled = false,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => String(opt.value) === String(value)) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = normalizeSearchText(query);
    if (!q) return options;
    return options.filter((opt) => {
      const haystack = normalizeSearchText(`${opt.label} ${opt.sublabel || ''}`);
      return haystack.includes(q);
    });
  }, [options, query]);

  useEffect(() => {
    setHighlightIdx(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  useEffect(() => {
    if (open) {
      setTimeout(() => searchInputRef.current?.focus(), 0);
    } else {
      setQuery('');
    }
  }, [open]);

  const handleSelect = (opt: SearchableSelectOption) => {
    onChange(opt.value);
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 text-sm text-left bg-white border rounded-md transition-colors ${
          disabled
            ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
            : open
            ? 'border-[#004258] ring-1 ring-[#004258]/20 cursor-pointer'
            : 'border-slate-300 hover:border-slate-400 cursor-pointer'
        }`}
      >
        <span className={`truncate ${selectedOption ? 'text-slate-900' : 'text-slate-400'}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
            open ? 'rotate-180 text-[#004258]' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-40 mt-1 bg-white border border-slate-300 rounded-md shadow-lg overflow-hidden">
          <div className="p-1.5 border-b border-slate-200 bg-slate-50 flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  setOpen(false);
                } else if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setHighlightIdx((idx) =>
                    Math.min(Math.max(0, filteredOptions.length - 1), idx + 1)
                  );
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setHighlightIdx((idx) => Math.max(0, idx - 1));
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  const picked = filteredOptions[highlightIdx];
                  if (picked) handleSelect(picked);
                }
              }}
              placeholder={searchPlaceholder}
              className="w-full py-1 px-1 text-xs bg-transparent text-slate-900 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  searchInputRef.current?.focus();
                }}
                className="p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                title="Limpar busca"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <ul className="max-h-56 overflow-y-auto divide-y divide-slate-100 text-xs">
            {filteredOptions.length === 0 ? (
              <li className="px-3 py-3 text-slate-500 text-center">{emptyText}</li>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected = String(opt.value) === String(value);
                const isHighlighted = idx === highlightIdx;
                return (
                  <li key={`${opt.value}-${idx}`}>
                    <button
                      type="button"
                      onMouseEnter={() => setHighlightIdx(idx)}
                      onClick={() => handleSelect(opt)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#004258]/10 text-[#004258] font-medium'
                          : isHighlighted
                          ? 'bg-slate-100 text-slate-900'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate">{opt.label}</div>
                        {opt.sublabel && (
                          <div className="text-[11px] text-slate-500 truncate">{opt.sublabel}</div>
                        )}
                      </div>
                      {isSelected && <Check className="w-3.5 h-3.5 text-[#004258] shrink-0" />}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
};
