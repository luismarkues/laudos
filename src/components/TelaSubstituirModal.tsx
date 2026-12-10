import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Tag, X } from 'lucide-react';
import type { Demanda, ForensicDatabase, Usuario } from '../types/forensic';
import { resolveKnownTags } from '../lib/forensicUtils';

interface TelaSubstituirModalProps {
  isOpen: boolean;
  initialText: string;
  demanda: Demanda;
  usuario: Usuario;
  db: ForensicDatabase;
  onClose: () => void;
  onApply: (resolvedText: string, updatedLacre?: number) => void;
}

interface ParsedPlaceholder {
  rawToken: string;
  inner: string;
  index: number;
  isLacre: boolean;
  options: string[] | null;
}

function findNextPlaceholder(text: string): ParsedPlaceholder | null {
  const match = /<([^<>\n]+)>/.exec(text);
  if (!match || match.index === undefined) return null;
  const rawToken = match[0];
  const inner = match[1];
  const isLacre = inner.trim().toUpperCase() === 'LACRE';
  const options = inner.includes('§')
    ? inner
        .split('§')
        .map((o) => o.trim())
        .filter(Boolean)
    : null;
  return {
    rawToken,
    inner,
    index: match.index,
    isLacre,
    options,
  };
}

export const TelaSubstituirModal: React.FC<TelaSubstituirModalProps> = ({
  isOpen,
  initialText,
  demanda,
  usuario,
  db,
  onClose,
  onApply,
}) => {
  const [workingText, setWorkingText] = useState('');
  const [customValue, setCustomValue] = useState('');
  const [selectedOption, setSelectedOption] = useState('');
  const [newLacreUsed, setNewLacreUsed] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (!isOpen) return;
    const { resolvedText } = resolveKnownTags(initialText, { demanda, usuario, db });
    setWorkingText(resolvedText);
    setNewLacreUsed(undefined);
  }, [isOpen, initialText, demanda, usuario, db]);

  const nextPlaceholder = useMemo(() => findNextPlaceholder(workingText), [workingText]);

  useEffect(() => {
    if (!nextPlaceholder) return;
    if (nextPlaceholder.isLacre) {
      const nextNum = (newLacreUsed ?? usuario.lacre) + 1;
      setCustomValue(String(nextNum));
      setSelectedOption('');
    } else if (nextPlaceholder.options && nextPlaceholder.options.length > 0) {
      setSelectedOption(nextPlaceholder.options[0]);
      setCustomValue('');
    } else {
      setCustomValue('');
      setSelectedOption('');
    }
  }, [nextPlaceholder, newLacreUsed, usuario.lacre]);

  if (!isOpen) return null;

  const tipoDesc = db.tipos.find((t) => t.codTipo === demanda.tipo)?.descricao || '';

  const handleStepApply = () => {
    if (!nextPlaceholder) {
      onApply(workingText, newLacreUsed);
      return;
    }

    const replacement = nextPlaceholder.options
      ? selectedOption
      : customValue;

    const updated =
      workingText.slice(0, nextPlaceholder.index) +
      replacement +
      workingText.slice(nextPlaceholder.index + nextPlaceholder.rawToken.length);

    let nextLacre = newLacreUsed;
    if (nextPlaceholder.isLacre) {
      const parsedLacre = Number(replacement);
      if (!Number.isNaN(parsedLacre) && parsedLacre > 0) {
        nextLacre = parsedLacre;
        setNewLacreUsed(parsedLacre);
      }
    }

    const remaining = findNextPlaceholder(updated);
    if (!remaining) {
      onApply(updated, nextLacre);
    } else {
      setWorkingText(updated);
    }
  };

  const handleSkipCurrent = () => {
    if (!nextPlaceholder) return;
    // Leave placeholder text without brackets so loop advances cleanly
    const updated =
      workingText.slice(0, nextPlaceholder.index) +
      nextPlaceholder.inner +
      workingText.slice(nextPlaceholder.index + nextPlaceholder.rawToken.length);
    const remaining = findNextPlaceholder(updated);
    if (!remaining) {
      onApply(updated, newLacreUsed);
    } else {
      setWorkingText(updated);
    }
  };

  const contextBefore = nextPlaceholder
    ? workingText.slice(Math.max(0, nextPlaceholder.index - 140), nextPlaceholder.index)
    : workingText;
  const contextAfter = nextPlaceholder
    ? workingText.slice(
        nextPlaceholder.index + nextPlaceholder.rawToken.length,
        nextPlaceholder.index + nextPlaceholder.rawToken.length + 140
      )
    : '';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="bg-[#004258] px-5 py-3.5 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-sky-200" />
            <h2 className="text-sm font-semibold">
              Substituição de Marcadores do Modelo (TelaSubstituir)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Demand Context Bar */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 text-xs text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>
            Demanda: <strong className="font-mono text-slate-900">{demanda.demanda}</strong>
          </span>
          <span>Tipo: {tipoDesc}</span>
          {demanda.endereco && <span>Local: {demanda.endereco}</span>}
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {nextPlaceholder ? (
            <>
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Contexto no Texto do Laudo
                </div>
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md text-sm leading-relaxed text-slate-700 font-serif">
                  {nextPlaceholder.index > 140 && '...'}
                  <span>{contextBefore}</span>
                  <mark className="px-1.5 py-0.5 mx-0.5 bg-amber-200 text-slate-900 font-semibold rounded">
                    {nextPlaceholder.rawToken}
                  </mark>
                  <span>{contextAfter}</span>
                  {nextPlaceholder.index + nextPlaceholder.rawToken.length + 140 < workingText.length && '...'}
                </div>
              </div>

              {nextPlaceholder.options ? (
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Selecione uma das opções disponíveis:
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {nextPlaceholder.options.map((opt) => (
                      <label
                        key={opt}
                        className={`flex items-center gap-2.5 px-3 py-2.5 border rounded-md text-sm cursor-pointer transition-colors ${
                          selectedOption === opt
                            ? 'border-[#004258] bg-[#004258]/8 text-slate-900 font-medium'
                            : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <input
                          type="radio"
                          name="substituir-option"
                          checked={selectedOption === opt}
                          onChange={() => setSelectedOption(opt)}
                          className="text-[#004258] focus:ring-[#004258]"
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    {nextPlaceholder.isLacre
                      ? `Número de Lacre Sequencial (Atual do Perito: ${usuario.lacre})`
                      : `Valor para substituir <${nextPlaceholder.inner}>:`}
                  </label>
                  <input
                    type="text"
                    value={customValue}
                    autoFocus
                    onChange={(e) => setCustomValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleStepApply();
                      }
                    }}
                    placeholder={`Digite ${nextPlaceholder.inner}...`}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
                  />
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                Todos os marcadores automáticos foram resolvidos.
              </div>
              <textarea
                value={workingText}
                onChange={(e) => setWorkingText(e.target.value)}
                rows={7}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
              />
            </div>
          )}
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          <div>
            {nextPlaceholder && (
              <button
                type="button"
                onClick={handleSkipCurrent}
                className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Remover colchetes e manter texto
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleStepApply}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-[#004258] hover:bg-[#003344] rounded-md cursor-pointer"
            >
              {nextPlaceholder ? 'Aplicar e Avançar' : 'Inserir no Laudo'}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
