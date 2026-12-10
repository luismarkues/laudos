import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileJson,
  FolderOpen,
  HardDrive,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  Unlink,
  Upload,
  X,
} from 'lucide-react';
import type { YearShardInfo } from '../types/forensic';
import {
  getLinkedFileStatus,
  linkLocalDatabaseFile,
  reconnectAndSyncLinkedFile,
  unlinkLocalDatabaseFile,
} from '../lib/localIndexedDb';

interface RestaurarBancoModalProps {
  isOpen: boolean;
  activeYear: string;
  availableYears: YearShardInfo[];
  onClose: () => void;
  onRestoreDatabase: () => Promise<void>;
  onRestoreFromJsonFile: (file: File) => Promise<void>;
  onOpenFullImport: () => void;
  onDiskFileChanged: (message: string) => Promise<void>;
}

export const RestaurarBancoModal: React.FC<RestaurarBancoModalProps> = ({
  isOpen,
  activeYear,
  availableYears,
  onClose,
  onRestoreDatabase,
  onRestoreFromJsonFile,
  onOpenFullImport,
  onDiskFileChanged,
}) => {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [linkedInfo, setLinkedInfo] = useState<{
    supported: boolean;
    linked: boolean;
    fileName: string;
    permissionGranted: boolean;
  }>({ supported: false, linked: false, fileName: '', permissionGranted: false });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshLinkedInfo = async () => {
    const info = await getLinkedFileStatus();
    setLinkedInfo(info);
  };

  useEffect(() => {
    if (isOpen) {
      void refreshLinkedInfo();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const totalDemandas = availableYears.reduce((sum, y) => sum + y.count, 0);

  const handleRestoreNow = async () => {
    setBusy('restore');
    setError(null);
    try {
      await onRestoreDatabase();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível restaurar o banco de dados local.'
      );
    } finally {
      setBusy(null);
    }
  };

  const handleJsonSelected = async (file: File | null | undefined) => {
    if (!file) return;
    setBusy('json');
    setError(null);
    try {
      await onRestoreFromJsonFile(file);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Arquivo de backup inválido ou corrompido.'
      );
    } finally {
      setBusy(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleLinkDiskFile = async (mode: 'save' | 'open') => {
    setBusy(`link-${mode}`);
    setError(null);
    try {
      const res = await linkLocalDatabaseFile(mode);
      await refreshLinkedInfo();
      await onDiskFileChanged(
        res.loadedFromDisk
          ? `Arquivo local "${res.fileName}" carregado e vinculado para salvamento automático.`
          : `Arquivo local "${res.fileName}" vinculado no computador. Toda alteração será salva nele automaticamente.`
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setError(
        err instanceof Error ? err.message : 'Não foi possível vincular o arquivo local.'
      );
    } finally {
      setBusy(null);
    }
  };

  const handleReconnect = async (direction: 'load' | 'save') => {
    setBusy(`reconnect-${direction}`);
    setError(null);
    try {
      const fileName = await reconnectAndSyncLinkedFile(direction);
      await refreshLinkedInfo();
      await onDiskFileChanged(
        direction === 'load'
          ? `Dados restaurados do arquivo local "${fileName}".`
          : `Arquivo local "${fileName}" atualizado com os dados do navegador.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Falha ao reconectar arquivo local.'
      );
    } finally {
      setBusy(null);
    }
  };

  const handleUnlink = async () => {
    setBusy('unlink');
    try {
      await unlinkLocalDatabaseFile();
      await refreshLinkedInfo();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="bg-[#004258] px-5 py-3.5 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-sky-200" />
            <h2 className="text-sm font-semibold">
              Banco de Dados Local Permanente & Restauração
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

        <div className="p-5 space-y-4 text-xs text-slate-700 overflow-y-auto">
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                <HardDrive className="w-4 h-4 text-emerald-700" />
                Banco Local Permanente (IndexedDB neste PC)
              </span>
              <span className="font-mono font-semibold text-[#004258]">
                {totalDemandas} demanda(s)
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {availableYears.map((y) => (
                <span
                  key={y.year}
                  className={`px-2 py-0.5 rounded border font-mono text-[11px] ${
                    y.year === activeYear
                      ? 'bg-[#004258] text-white border-[#004258]'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {y.year === 'sem-data' ? 'Sem data' : y.year}: {y.count}
                </span>
              ))}
            </div>

            <p className="text-[11px] text-slate-600 leading-relaxed">
              Cada demanda gravada fica salva individualmente no banco local permanente (IndexedDB) do navegador e é restaurada automaticamente ao reabrir o app, mesmo sem internet.
            </p>
          </div>

          {/* Direct Local Disk File Auto-Sync */}
          <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-md space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-emerald-950 flex items-center gap-1.5">
                <Save className="w-4 h-4 text-emerald-700" />
                Arquivo Espelho em Pasta do Computador (.json)
              </span>
              {linkedInfo.linked && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium ${
                    linkedInfo.permissionGranted
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  <CheckCircle2 className="w-3 h-3" />
                  {linkedInfo.permissionGranted ? 'Sincronizando' : 'Aguardando permissão'}
                </span>
              )}
            </div>

            {linkedInfo.linked ? (
              <div className="space-y-2">
                <div className="text-[11px] text-emerald-900 bg-white border border-emerald-200 rounded px-2.5 py-1.5 flex items-center justify-between gap-2">
                  <span className="font-mono truncate">{linkedInfo.fileName}</span>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void handleUnlink()}
                    className="text-red-700 hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Unlink className="w-3 h-3" />
                    Desvincular
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void handleReconnect('save')}
                    className="py-1.5 px-3 bg-emerald-700 hover:bg-emerald-800 text-white rounded font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Gravar Agora no Arquivo
                  </button>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void handleReconnect('load')}
                    className="py-1.5 px-3 bg-white hover:bg-emerald-50 border border-emerald-300 text-emerald-900 rounded font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Carregar do Arquivo no Disco
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-[11px] text-emerald-800 leading-relaxed">
                  Para garantir uma cópia física automática fora do navegador (em Documentos ou pasta local), vincule um arquivo <span className="font-mono">.json</span> no seu computador:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void handleLinkDiskFile('save')}
                    className="py-2 px-3 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white rounded font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Criar/Salvar em Pasta Local
                  </button>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void handleLinkDiskFile('open')}
                    className="py-2 px-3 bg-white hover:bg-emerald-50 border border-emerald-300 text-emerald-900 rounded font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Abrir Arquivo Local Existente
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void handleRestoreNow()}
              className="w-full py-2.5 px-4 bg-[#004258] hover:bg-[#003344] disabled:opacity-60 text-white rounded-md font-medium flex items-center justify-center gap-2 cursor-pointer"
            >
              {busy === 'restore' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Recarregando demandas salvas...
                </>
              ) : (
                <>
                  <HardDrive className="w-4 h-4" />
                  Recarregar Banco Local Permanente (IndexedDB)
                </>
              )}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => void handleJsonSelected(e.target.files?.[0])}
            />

            <button
              type="button"
              disabled={busy !== null}
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-2.5 px-4 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 rounded-md font-medium flex items-center justify-center gap-2 cursor-pointer"
            >
              {busy === 'json' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Restaurando arquivo JSON...
                </>
              ) : (
                <>
                  <FileJson className="w-4 h-4 text-[#004258]" />
                  Restaurar de Arquivo Backup (.json)
                </>
              )}
            </button>

            <button
              type="button"
              disabled={busy !== null}
              onClick={() => {
                onClose();
                onOpenFullImport();
              }}
              className="w-full py-2 px-4 text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-slate-200 rounded-md font-medium flex items-center justify-center gap-2 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Importar Banco Legado HSQLDB (.script / .sql)
            </button>
          </div>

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
