import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  FileCode2,
  FileJson,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import type { ForensicDatabase, HsqldbImportSummary } from '../types/forensic';
import { api } from '../lib/api';

interface ImportarBancoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onHsqldbImported: (summary: HsqldbImportSummary) => void;
  onImportJsonBackup: (file: File) => Promise<void>;
}

export const ImportarBancoModal: React.FC<ImportarBancoModalProps> = ({
  isOpen,
  onClose,
  onHsqldbImported,
  onImportJsonBackup,
}) => {
  const [tab, setTab] = useState<'hsqldb' | 'json'>('hsqldb');
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<HsqldbImportSummary | null>(null);
  const hsqldbInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleHsqldbFile = async (file: File | null | undefined) => {
    if (!file) return;
    setImporting(true);
    setError(null);
    setSummary(null);
    try {
      const res = await api.importHsqldb(file, mode);
      setSummary(res);
      onHsqldbImported(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Falha ao importar arquivo HSQLDB.'
      );
    } finally {
      setImporting(false);
      if (hsqldbInputRef.current) hsqldbInputRef.current.value = '';
    }
  };

  const handleJsonFile = async (file: File | null | undefined) => {
    if (!file) return;
    setImporting(true);
    setError(null);
    try {
      await onImportJsonBackup(file);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Falha ao importar backup JSON.'
      );
    } finally {
      setImporting(false);
      if (jsonInputRef.current) jsonInputRef.current.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden flex flex-col">
        <div className="bg-[#004258] px-5 py-3.5 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-sky-200" />
            <h2 className="text-sm font-semibold">
              Importar Banco de Dados (Fragmentado por Ano da Dt. Perícia)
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

        <div className="border-b border-slate-200 bg-slate-50 px-5 pt-3 flex gap-2">
          <button
            type="button"
            onClick={() => {
              setTab('hsqldb');
              setError(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
              tab === 'hsqldb'
                ? 'border-[#004258] text-[#004258] bg-white rounded-t-md'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            HSQLDB (.script / .sql)
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('json');
              setError(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
              tab === 'json'
                ? 'border-[#004258] text-[#004258] bg-white rounded-t-md'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileJson className="w-3.5 h-3.5" />
            Backup Completo (.json)
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs text-slate-700">
          {tab === 'hsqldb' ? (
            <>
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-1.5">
                <p className="font-medium text-slate-900">
                  Importação em streaming direto para o Banco Local Permanente (IndexedDB)
                </p>
                <p className="text-slate-600 leading-relaxed">
                  Selecione o arquivo <code className="font-mono bg-white px-1 rounded border border-slate-200">.script</code> do seu HSQLDB. O navegador lê o arquivo localmente, separa os cadastros compartilhados e grava cada demanda individualmente no banco local permanente organizado por ano da <strong>Dt. Perícia</strong> (<code className="font-mono">dtatendimento</code>).
                </p>
              </div>

              <div className="space-y-2">
                <label className="block font-medium text-slate-700">
                  Modo de importação
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setMode('merge')}
                    className={`p-3 text-left border rounded-md cursor-pointer ${
                      mode === 'merge'
                        ? 'border-[#004258] bg-[#004258]/5'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-semibold text-slate-900">
                      Mesclar e Atualizar
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Mantém modelos estruturados e fotos já existentes e adiciona/atualiza registros do HSQLDB.
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('replace')}
                    className={`p-3 text-left border rounded-md cursor-pointer ${
                      mode === 'replace'
                        ? 'border-[#004258] bg-[#004258]/5'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-semibold text-slate-900">
                      Substituir Dados
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Limpa demandas e tabelas auxiliares antes de gravar os dados do arquivo .script.
                    </div>
                  </button>
                </div>
              </div>

              <input
                ref={hsqldbInputRef}
                type="file"
                accept=".script,.sql,text/plain"
                className="hidden"
                onChange={(e) => void handleHsqldbFile(e.target.files?.[0])}
              />

              <button
                type="button"
                disabled={importing}
                onClick={() => hsqldbInputRef.current?.click()}
                className="w-full py-3 px-4 border-2 border-dashed border-slate-300 hover:border-[#004258] rounded-md bg-slate-50 hover:bg-sky-50/40 flex items-center justify-center gap-2 font-medium text-[#004258] disabled:opacity-60 cursor-pointer"
              >
                {importing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Processando e fragmentando por ano de Dt. Perícia...
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    Selecionar arquivo .script / .sql do HSQLDB
                  </>
                )}
              </button>

              {summary && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-md space-y-2 text-emerald-900">
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    Importação concluída: {summary.totalDemandas} demanda(s) distribuída(s)
                  </div>
                  <div className="flex flex-wrap gap-2 text-[11px]">
                    {Object.entries(summary.years)
                      .sort(([a], [b]) => b.localeCompare(a))
                      .map(([yr, count]) => (
                        <span
                          key={yr}
                          className="px-2 py-0.5 bg-white border border-emerald-200 rounded font-mono"
                        >
                          {yr}: {count} demanda(s)
                        </span>
                      ))}
                  </div>
                  {Object.keys(summary.cadastros).length > 0 && (
                    <div className="text-[11px] text-emerald-800">
                      Cadastros importados:{' '}
                      {Object.entries(summary.cadastros)
                        .map(([k, v]) => `${k} (${v})`)
                        .join(', ')}
                    </div>
                  )}
                  {summary.warnings.length > 0 && (
                    <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded p-2">
                      {summary.warnings.join(' ')}
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              <p className="text-slate-600 leading-relaxed">
                Importe um backup completo <code className="font-mono">.json</code> exportado anteriormente pelo PeríciaCrim. O sistema fragmentará automaticamente as demandas por ano da <strong>Dt. Perícia</strong>.
              </p>

              <input
                ref={jsonInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => void handleJsonFile(e.target.files?.[0])}
              />

              <button
                type="button"
                disabled={importing}
                onClick={() => jsonInputRef.current?.click()}
                className="w-full py-3 px-4 border-2 border-dashed border-slate-300 hover:border-[#004258] rounded-md bg-slate-50 hover:bg-sky-50/40 flex items-center justify-center gap-2 font-medium text-[#004258] disabled:opacity-60 cursor-pointer"
              >
                {importing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Importando e fragmentando backup...
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    Selecionar arquivo .json de backup
                  </>
                )}
              </button>
            </>
          )}

          {error && (
            <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-md text-red-800">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
