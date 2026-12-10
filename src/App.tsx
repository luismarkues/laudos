import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import type {
  AiUsageSummary,
  DemandaItem,
  FichaLocalPdfAttachment,
  ForensicDatabase,
  Usuario,
} from './types/forensic';
import {
  api,
  setApiActiveYear,
  setApiSelectedDemandaHint,
} from './lib/api';
import { formatTodayBR, normalizeDemandaCode } from './lib/forensicUtils';
import { buildForensicReport, type BuiltForensicReport } from './lib/docxReport';
import { LoginModal } from './components/LoginModal';
import { TopBar, type MainWorkspaceTab } from './components/TopBar';
import { DemandaTab } from './components/DemandaTab';
import { ItemLaudoTab } from './components/ItemLaudoTab';
import { CroquiTab } from './components/CroquiTab';
import { TelaSubstituirModal } from './components/TelaSubstituirModal';
import { ModItemModal } from './components/ModItemModal';
import { PerguntasModal } from './components/PerguntasModal';
import { ObjetosModal } from './components/ObjetosModal';
import { VeiculosModal } from './components/VeiculosModal';
import { CadastrosModal, type CadastrosTabKey } from './components/CadastrosModal';
import { LocalizarModal } from './components/LocalizarModal';
import { LaudoPreviewModal } from './components/LaudoPreviewModal';
import { GaleriaModal } from './components/GaleriaModal';
import { ModelosDocumentoModal } from './components/ModelosDocumentoModal';
import { ImportarBancoModal } from './components/ImportarBancoModal';
import { RestaurarBancoModal } from './components/RestaurarBancoModal';
import { AiUsageModal } from './components/AiUsageModal';

interface ToastMessage {
  id: number;
  kind: 'success' | 'error';
  text: string;
}

interface SubstituirTask {
  rawText: string;
  onResolved: (resolved: string) => void;
}

function formatAppError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (!raw) return fallback;
  return raw;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: string | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error: formatAppError(error, 'Erro inesperado na aplicação.') };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-[#F4F6F8] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-red-200 rounded-lg p-6 space-y-3 shadow-sm">
            <div className="flex items-center gap-2 text-red-700 font-semibold text-sm">
              <AlertCircle className="w-5 h-5 shrink-0" />
              Ocorreu um erro ao carregar o PeríciaCrim
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{this.state.error}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-[#004258] text-white text-xs font-medium rounded-md cursor-pointer"
            >
              Recarregar Sistema
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function lastDemandaKey(ownerId: string): string {
  return `periciacrim:lastDemanda:${ownerId}`;
}

function readSavedDemandaHint(ownerId: string): string | null {
  try {
    return localStorage.getItem(lastDemandaKey(ownerId));
  } catch {
    return null;
  }
}

function writeSavedDemandaHint(ownerId: string | undefined, code: string | null): void {
  if (!ownerId) return;
  try {
    if (code) {
      localStorage.setItem(lastDemandaKey(ownerId), code);
    } else {
      localStorage.removeItem(lastDemandaKey(ownerId));
    }
  } catch {
    // ignore storage quota errors
  }
}

function rememberedPeritoKey(ownerId: string): string {
  return `periciacrim:rememberedPerito:${ownerId}`;
}

function readRememberedPerito(ownerId: string): string | null {
  try {
    return localStorage.getItem(rememberedPeritoKey(ownerId));
  } catch {
    return null;
  }
}

function writeRememberedPerito(ownerId: string, codUsuario: string | null): void {
  try {
    if (codUsuario) {
      localStorage.setItem(rememberedPeritoKey(ownerId), codUsuario);
    } else {
      localStorage.removeItem(rememberedPeritoKey(ownerId));
    }
  } catch {
    // ignore
  }
}

function PericiaCrimWorkspace() {
  const [db, setDb] = useState<ForensicDatabase | null>(null);
  const [loading, setLoading] = useState(true);
  const [restoring, setRestoring] = useState(false);
  const [defaultPeritoCod, setDefaultPeritoCod] = useState<string>('');
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [activeTab, setActiveTab] = useState<MainWorkspaceTab>('demanda');
  const [selectedDemandaCode, setSelectedDemandaCode] = useState<string | null>(null);

  // Modals
  const [modItemTarget, setModItemTarget] = useState<DemandaItem | null>(null);
  const [substituirTask, setSubstituirTask] = useState<SubstituirTask | null>(null);
  const [showPerguntas, setShowPerguntas] = useState(false);
  const [showObjetos, setShowObjetos] = useState(false);
  const [showVeiculos, setShowVeiculos] = useState(false);
  const [cadastrosTab, setCadastrosTab] = useState<CadastrosTabKey | null>(null);
  const [showLocalizar, setShowLocalizar] = useState(false);
  const [showGaleria, setShowGaleria] = useState(false);
  const [galeriaActiveItem, setGaleriaActiveItem] = useState<DemandaItem | null>(null);
  const [galeriaInsertCb, setGaleriaInsertCb] = useState<((snippet: string) => void) | null>(null);
  const [showModelosDocumento, setShowModelosDocumento] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showRestoreModal, setShowRestoreModal] = useState(false);
  const [showAiUsage, setShowAiUsage] = useState(false);
  const [aiUsageSummary, setAiUsageSummary] = useState<AiUsageSummary | null>(null);
  const [aiUsageLoading, setAiUsageLoading] = useState(false);
  const [previewReport, setPreviewReport] = useState<BuiltForensicReport | null>(null);
  const [fichaLocalPdfByDemanda, setFichaLocalPdfByDemanda] = useState<
    Record<string, FichaLocalPdfAttachment>
  >({});

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const ownerId = 'local';

  const notify = useCallback((text: string, kind: 'success' | 'error' = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, kind, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const refreshAiUsage = useCallback(async () => {
    setAiUsageLoading(true);
    try {
      const summary = await api.getAiUsage();
      setAiUsageSummary(summary);
    } catch {
      // ignore silent fetch failure for usage badge
    } finally {
      setAiUsageLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAiUsage();
    const handleAiUsageUpdated = () => {
      void refreshAiUsage();
    };
    window.addEventListener('periciacrim:ai-usage-updated', handleAiUsageUpdated);
    return () => {
      window.removeEventListener('periciacrim:ai-usage-updated', handleAiUsageUpdated);
    };
  }, [refreshAiUsage]);

  const updateSelectedDemanda = useCallback((code: string | null) => {
    setSelectedDemandaCode(code);
    setApiSelectedDemandaHint(code);
    writeSavedDemandaHint(ownerId, code);
  }, []);

  // Load permanent local IndexedDB workspace on startup
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const savedHint = readSavedDemandaHint(ownerId);
    if (savedHint) {
      setApiSelectedDemandaHint(savedHint);
    }

    api
      .bootstrap()
      .then(async (data) => {
        if (cancelled) return;
        setApiActiveYear(data.activeYear);
        setDb(data);

        const savedPerito = await api.getSelectedPeritoCod().catch(() => '');
        if (!cancelled && savedPerito) {
          setDefaultPeritoCod(savedPerito);
        }

        const rememberedCod = readRememberedPerito(ownerId);
        if (!cancelled && rememberedCod) {
          const foundUser = data.usuarios.find((u) => u.codUsuario === rememberedCod);
          if (foundUser) {
            setUsuario(foundUser);
          }
        }

        const matchedHint =
          savedHint && data.demandas.some((d) => d.demanda === savedHint) ? savedHint : null;
        const initialCode = matchedHint || data.demandas[0]?.demanda || null;
        if (!cancelled) {
          setSelectedDemandaCode(initialCode);
          setApiSelectedDemandaHint(initialCode);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          notify(formatAppError(err, 'Erro ao carregar banco local permanente.'), 'error');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [notify]);

  const syncedUsuario = useMemo(() => {
    if (!usuario || !db) return usuario;
    return db.usuarios.find((u) => u.codUsuario === usuario.codUsuario) || usuario;
  }, [db, usuario]);

  const activeDemanda = useMemo(() => {
    if (!db || !selectedDemandaCode) return null;
    return db.demandas.find((d) => d.demanda === selectedDemandaCode) || null;
  }, [db, selectedDemandaCode]);

  const activeDemandaKey = activeDemanda
    ? normalizeDemandaCode(activeDemanda.demanda) || activeDemanda.demanda
    : '';

  const activeFichaLocalPdf = activeDemandaKey
    ? fichaLocalPdfByDemanda[activeDemandaKey] || null
    : null;

  const setFichaForDemanda = useCallback(
    (code: string, attachment: FichaLocalPdfAttachment | null) => {
      const key = normalizeDemandaCode(code) || code;
      if (!key) return;
      setFichaLocalPdfByDemanda((prev) => {
        if (!attachment) {
          const next = { ...prev };
          delete next[key];
          return next;
        }
        return { ...prev, [key]: attachment };
      });
    },
    []
  );

  const runMutation = async <T extends ForensicDatabase>(
    fn: () => Promise<T>,
    successMsg?: string
  ) => {
    try {
      const updated = await fn();
      if (updated.activeYear) {
        setApiActiveYear(updated.activeYear);
      }
      setDb(updated);
      if (successMsg) notify(successMsg, 'success');
      return updated;
    } catch (err) {
      notify(formatAppError(err, 'Erro ao executar operação.'), 'error');
      return null;
    }
  };

  const handleChangeYear = async (year: string, preferredDemandaCode?: string) => {
    try {
      setApiActiveYear(year);
      const updated = await api.bootstrap(year);
      setApiActiveYear(updated.activeYear);
      setDb(updated);
      if (preferredDemandaCode) {
        updateSelectedDemanda(preferredDemandaCode);
      } else {
        const firstOpen = updated.demandas.find(
          (d) => syncedUsuario && d.matricula === syncedUsuario.codUsuario && !d.dtEntrega
        );
        updateSelectedDemanda(
          firstOpen?.demanda || updated.demandas[0]?.demanda || null
        );
      }
    } catch (err) {
      notify(formatAppError(err, 'Erro ao trocar de ano.'), 'error');
    }
  };

  const handleRestoreDatabase = async () => {
    setRestoring(true);
    try {
      const restored = await api.restoreLocalDatabase(db?.activeYear);
      if (restored.activeYear) {
        setApiActiveYear(restored.activeYear);
      }
      setDb(restored);
      const keepCurrent =
        selectedDemandaCode &&
        restored.demandas.some((d) => d.demanda === selectedDemandaCode);
      if (!keepCurrent) {
        updateSelectedDemanda(restored.demandas[0]?.demanda || null);
      }
      notify(
        `Banco local permanente recarregado (${restored.demandas.length} demanda(s) neste ano).`
      );
    } finally {
      setRestoring(false);
    }
  };

  if (loading && !db) {
    return (
      <div className="min-h-screen bg-[#F4F6F8] flex items-center justify-center text-sm text-slate-600">
        Carregando banco local permanente...
      </div>
    );
  }

  const handleExportBackupForLogin = async () => {
    try {
      const full = await api.exportBackup();
      const blob = new Blob([JSON.stringify(full, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'periciacrim-backup.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify('Backup completo JSON exportado.');
    } catch (err) {
      notify(formatAppError(err, 'Falha ao exportar backup.'), 'error');
    }
  };

  const handleImportBackupGlobal = async (file: File) => {
    const text = await file.text();
    const parsed = JSON.parse(text) as ForensicDatabase;
    const updated = await api.importBackup(parsed);
    if (updated.activeYear) {
      setApiActiveYear(updated.activeYear);
    }
    setDb(updated);
    updateSelectedDemanda(updated.demandas[0]?.demanda || null);
    notify('Backup restaurado no banco permanente com sucesso.');
  };

  if (!syncedUsuario) {
    return (
      <>
        <LoginModal
          usuarios={db?.usuarios || []}
          setores={db?.setores || []}
          totalDemandas={db?.demandas.length}
          defaultSelectedCod={defaultPeritoCod}
          loadingWorkspace={loading || !db}
          onOpenRestoreModal={() => setShowRestoreModal(true)}
          onAuthenticated={(user, rememberSession) => {
            writeRememberedPerito(ownerId, rememberSession ? user.codUsuario : null);
            setUsuario(user);
            if (db) {
              const savedHint = readSavedDemandaHint(ownerId);
              const restoredFromHint = savedHint
                ? db.demandas.find((d) => d.demanda === savedHint)
                : undefined;
              const firstOpen = db.demandas.find(
                (d) => d.matricula === user.codUsuario && !d.dtEntrega
              );
              const nextCode =
                restoredFromHint?.demanda ||
                firstOpen?.demanda ||
                db.demandas[0]?.demanda ||
                null;
              updateSelectedDemanda(nextCode);
            }
          }}
        />
        {showImportModal && (
          <ImportarBancoModal
            isOpen={true}
            onClose={() => setShowImportModal(false)}
            onHsqldbImported={(summary) => {
              if (summary.db.activeYear) {
                setApiActiveYear(summary.db.activeYear);
              }
              setDb(summary.db);
              updateSelectedDemanda(summary.db.demandas[0]?.demanda || null);
              notify(
                `HSQLDB importado para o banco permanente: ${summary.totalDemandas} demanda(s) separada(s) por ano.`
              );
            }}
            onImportJsonBackup={handleImportBackupGlobal}
          />
        )}
        {showRestoreModal && (
          <RestaurarBancoModal
            isOpen={true}
            activeYear={db?.activeYear || String(new Date().getFullYear())}
            availableYears={
              db?.availableYears || [
                {
                  year: db?.activeYear || String(new Date().getFullYear()),
                  count: db?.demandas.length || 0,
                },
              ]
            }
            onClose={() => setShowRestoreModal(false)}
            onRestoreDatabase={handleRestoreDatabase}
            onRestoreFromJsonFile={handleImportBackupGlobal}
            onOpenFullImport={() => setShowImportModal(true)}
            onDiskFileChanged={async (msg) => {
              const refreshed = await api.bootstrap(undefined, true);
              if (refreshed.activeYear) {
                setApiActiveYear(refreshed.activeYear);
              }
              setDb(refreshed);
              updateSelectedDemanda(refreshed.demandas[0]?.demanda || null);
              notify(msg);
            }}
          />
        )}
      </>
    );
  }
  void handleExportBackupForLogin;

  if (!db) {
    return (
      <div className="min-h-screen bg-[#F4F6F8] flex items-center justify-center text-sm text-slate-600">
        Carregando base pericial...
      </div>
    );
  }

  const handleGerarLaudo = () => {
    if (!activeDemanda) {
      notify('Selecione uma demanda para gerar o documento.', 'error');
      return;
    }
    const built = buildForensicReport({
      demanda: activeDemanda,
      usuario: syncedUsuario,
      db,
    });
    setPreviewReport(built);
  };

  const handleRequestSubstitution = (
    rawText: string,
    onResolved: (resolved: string) => void
  ) => {
    setSubstituirTask({ rawText, onResolved });
  };

  const handleExportBackup = async () => {
    try {
      const full = await api.exportBackup();
      const blob = new Blob([JSON.stringify(full, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'periciacrim-backup.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify('Backup completo JSON exportado.');
    } catch (err) {
      notify(formatAppError(err, 'Falha ao exportar backup.'), 'error');
    }
  };

  const handleImportBackup = async (file: File) => {
    const text = await file.text();
    const parsed = JSON.parse(text) as ForensicDatabase;
    const updated = await api.importBackup(parsed);
    if (updated.activeYear) {
      setApiActiveYear(updated.activeYear);
    }
    setDb(updated);
    updateSelectedDemanda(updated.demandas[0]?.demanda || null);
    notify('Backup restaurado no banco permanente com sucesso.');
  };

  return (
    <div className="min-h-screen h-screen flex flex-col bg-[#F4F6F8] text-slate-900 overflow-hidden">
      <TopBar
        usuario={syncedUsuario}
        activeTab={activeTab}
        hasActiveDemanda={Boolean(activeDemanda)}
        activeYear={db.activeYear || String(new Date().getFullYear())}
        availableYears={
          db.availableYears || [
            { year: db.activeYear || String(new Date().getFullYear()), count: db.demandas.length },
          ]
        }
        restoring={restoring}
        aiUsage={aiUsageSummary}
        onChangeYear={(yr) => void handleChangeYear(yr)}
        onChangeTab={setActiveTab}
        onOpenLocalizar={() => setShowLocalizar(true)}
        onOpenCadastros={() => setCadastrosTab('tipos')}
        onOpenGaleria={() => {
          setGaleriaActiveItem(null);
          setGaleriaInsertCb(null);
          setShowGaleria(true);
        }}
        onOpenModelosDocumento={() => setShowModelosDocumento(true)}
        onGerarLaudo={handleGerarLaudo}
        onExportBackup={handleExportBackup}
        onOpenImportModal={() => setShowImportModal(true)}
        onOpenRestoreModal={() => setShowRestoreModal(true)}
        onOpenAiUsage={() => {
          setShowAiUsage(true);
          void refreshAiUsage();
        }}
        onLogout={() => {
          if (ownerId) {
            writeRememberedPerito(ownerId, null);
          }
          setUsuario(null);
        }}
      />

      {activeTab === 'demanda' ? (
        <DemandaTab
          db={db}
          usuario={syncedUsuario}
          selectedDemandaCode={selectedDemandaCode}
          onSelectDemanda={(code) => updateSelectedDemanda(code)}
          onCreateDemanda={async (payload) => {
            const created = await runMutation(
              () => api.createDemanda(payload),
              `Demanda ${payload.demanda} salva individualmente no banco permanente.`
            );
            if (created) {
              updateSelectedDemanda(payload.demanda);
            }
          }}
          onUpdateDemanda={async (code, payload) => {
            const updated = await runMutation(
              () => api.updateDemanda(code, payload),
              `Demanda ${code} atualizada e salva no banco permanente.`
            );
            if (updated) {
              updateSelectedDemanda(code);
            }
          }}
          onDeleteDemanda={async (code) => {
            const updated = await runMutation(
              () => api.deleteDemanda(code),
              'Demanda removida do banco permanente.'
            );
            if (updated) {
              updateSelectedDemanda(updated.demandas[0]?.demanda || null);
            }
          }}
          onImportQuesitos={async (demandaCode, perguntas) => {
            let latest: ForensicDatabase | null = null;
            for (const descpergunta of perguntas) {
              latest = await api.createDemandaPergunta(demandaCode, {
                codpergunta: 0,
                descpergunta,
                resposta: '',
              });
            }
            if (latest) {
              setDb(latest);
              notify(`${perguntas.length} quesito(s) extraído(s) importado(s).`);
            }
          }}
          onImportVeiculos={async (demandaCode, veiculos) => {
            await runMutation(
              () => api.importVeiculosComDanos(demandaCode, veiculos),
              `${veiculos.length} veículo(s) e condutor(es) vinculados à Demanda ${demandaCode}.`
            );
          }}
          onSaveFichaLocalItems={async (demandaCode, payload) => {
            try {
              const res = await api.saveFichaLocalDinamicaConclusao(demandaCode, payload);
              setDb(res.db);
              return { savedNames: res.savedNames, skippedNames: res.skippedNames };
            } catch (err) {
              const msg =
                err instanceof Error
                  ? err.message
                  : 'Falha ao salvar Dinâmica/Conclusão da Ficha de Local.';
              notify(msg, 'error');
              throw err;
            }
          }}
          onNotify={notify}
          onOpenObjetos={() => setShowObjetos(true)}
          onOpenVeiculos={() => setShowVeiculos(true)}
          onOpenGaleria={() => {
            setGaleriaActiveItem(null);
            setGaleriaInsertCb(null);
            setShowGaleria(true);
          }}
          onOpenModelosDocumento={() => setShowModelosDocumento(true)}
          onOpenItensDemanda={() => setCadastrosTab('itensDemanda')}
          onOpenLocalizar={() => setShowLocalizar(true)}
          onGerarLaudo={handleGerarLaudo}
          onGoToEditor={() => setActiveTab('item')}
          onFichaLocalLoaded={(code, attachment) => setFichaForDemanda(code, attachment)}
        />
      ) : activeTab === 'item' ? (
        <ItemLaudoTab
          db={db}
          usuario={syncedUsuario}
          demanda={activeDemanda}
          fichaLocalPdf={activeFichaLocalPdf}
          onChangeFichaLocalPdf={(attachment) => {
            if (activeDemanda) {
              setFichaForDemanda(activeDemanda.demanda, attachment);
            }
          }}
          onSaveItem={async (demandaCode, itemId, descricao) => {
            await runMutation(
              () => api.updateDemandaItem(demandaCode, itemId, { descricao }),
              'Item do laudo salvo no banco permanente.'
            );
          }}
          onSaveChatLaudoDrafts={async (demandaCode, payload) => {
            await runMutation(
              () => api.saveChatLaudoDrafts(demandaCode, payload),
              `Salvos ${payload.itens.length} item(ns) editável(is) e ${payload.quesitos.length} resposta(s) aos quesitos no laudo.`
            );
          }}
          onEnsureDemandaItems={async (demandaCode) => {
            try {
              const updated = await api.ensureDemandaItems(demandaCode);
              setDb(updated);
            } catch {
              // ignore silent ensure error
            }
          }}
          onUpdateDemandaFields={async (demandaCode, patch) => {
            await runMutation(() => api.updateDemanda(demandaCode, patch));
          }}
          onSaveFichaLocalItems={async (demandaCode, payload) => {
            try {
              const res = await api.saveFichaLocalDinamicaConclusao(demandaCode, payload);
              setDb(res.db);
              return { savedNames: res.savedNames, skippedNames: res.skippedNames };
            } catch (err) {
              const msg =
                err instanceof Error
                  ? err.message
                  : 'Falha ao salvar Dinâmica/Conclusão da Ficha de Local.';
              notify(msg, 'error');
              throw err;
            }
          }}
          onImportVeiculos={async (demandaCode, veiculos) => {
            await runMutation(
              () => api.importVeiculosComDanos(demandaCode, veiculos),
              `${veiculos.length} veículo(s) e condutor(es) vinculados à Demanda ${demandaCode}.`
            );
          }}
          onNotify={notify}
          onOpenModItem={(item) => setModItemTarget(item)}
          onOpenSubstituir={(rawText, onResolved) =>
            setSubstituirTask({
              rawText,
              onResolved,
            })
          }
          onOpenPerguntas={() => setShowPerguntas(true)}
          onOpenVeiculos={() => setShowVeiculos(true)}
          onOpenObjetos={() => setShowObjetos(true)}
          onOpenGaleriaForInsert={(item, onInsert) => {
            setGaleriaActiveItem(item);
            setGaleriaInsertCb(() => onInsert);
            setShowGaleria(true);
          }}
          onOpenItensDemanda={() => setCadastrosTab('itensDemanda')}
          onGerarLaudo={handleGerarLaudo}
          onGoToDemanda={() => setActiveTab('demanda')}
          onUpdateChatFontSize={async (chatFontSize) => {
            await runMutation(() =>
              api.updateUsuario(syncedUsuario.codUsuario, { chatFontSize })
            );
          }}
        />
      ) : (
        <CroquiTab
          db={db}
          usuario={syncedUsuario}
          demanda={activeDemanda}
          fichaLocalPdf={activeFichaLocalPdf}
          onChangeFichaLocalPdf={(attachment) => {
            if (activeDemanda) {
              setFichaForDemanda(activeDemanda.demanda, attachment);
            }
          }}
          onSaveCroquiToGaleria={async ({ demandaCode, dataUrl, nomeArquivo, legenda }) => {
            await runMutation(
              () =>
                api.uploadGaleriaFoto({
                  demanda: demandaCode,
                  pasta: 'Croqui',
                  nomeArquivo,
                  dataUrl,
                  legenda,
                }),
              `Croqui em paisagem salvo na Galeria do Laudo (${nomeArquivo}).`
            );
          }}
          onOpenVeiculos={() => setShowVeiculos(true)}
          onGoToDemanda={() => setActiveTab('demanda')}
          onNotify={notify}
        />
      )}

      {/* Modals */}
      {modItemTarget && activeDemanda && (
        <ModItemModal
          isOpen={true}
          db={db}
          demanda={activeDemanda}
          activeItem={modItemTarget}
          onClose={() => setModItemTarget(null)}
          onTransportText={(rawText) => {
            const targetItem = modItemTarget;
            setModItemTarget(null);
            handleRequestSubstitution(rawText, async (resolved) => {
              await runMutation(
                () =>
                  api.updateDemandaItem(activeDemanda.demanda, targetItem.id, {
                    descricao: resolved,
                  }),
                'Modelo aplicado ao item do laudo.'
              );
            });
          }}
          onCreateModItem={async (payload) => {
            await runMutation(() => api.createModItem(payload), 'Modelo cadastrado.');
          }}
          onUpdateModItem={async (ordem, payload) => {
            await runMutation(() => api.updateModItem(ordem, payload), 'Modelo atualizado.');
          }}
          onDeleteModItem={async (ordem) => {
            await runMutation(() => api.deleteModItem(ordem), 'Modelo excluído.');
          }}
        />
      )}

      {substituirTask && activeDemanda && (
        <TelaSubstituirModal
          isOpen={true}
          initialText={substituirTask.rawText}
          demanda={activeDemanda}
          usuario={syncedUsuario}
          db={db}
          onClose={() => setSubstituirTask(null)}
          onApply={async (resolvedText, updatedLacre) => {
            if (updatedLacre !== undefined) {
              await runMutation(() =>
                api.updateUsuarioLacre(syncedUsuario.codUsuario, updatedLacre)
              );
            }
            const cb = substituirTask.onResolved;
            setSubstituirTask(null);
            cb(resolvedText);
          }}
        />
      )}

      {showPerguntas && activeDemanda && (
        <PerguntasModal
          isOpen={true}
          db={db}
          demanda={activeDemanda}
          usuario={syncedUsuario}
          onClose={() => setShowPerguntas(false)}
          onRequestSubstitution={handleRequestSubstitution}
          onCreateDemandaPergunta={async (code, payload) => {
            await runMutation(() => api.createDemandaPergunta(code, payload), 'Quesito inserido.');
          }}
          onUpdateDemandaPergunta={async (code, id, payload) => {
            await runMutation(() => api.updateDemandaPergunta(code, id, payload), 'Quesito atualizado.');
          }}
          onDeleteDemandaPergunta={async (code, id) => {
            await runMutation(() => api.deleteDemandaPergunta(code, id), 'Quesito removido.');
          }}
          onCreateModPergunta={async (payload) => {
            await runMutation(() => api.createModPergunta(payload), 'Quesito padrão salvo.');
          }}
          onUpdateModPergunta={async (id, payload) => {
            await runMutation(() => api.updateModPergunta(id, payload), 'Quesito padrão atualizado.');
          }}
          onCreateResposta={async (payload) => {
            await runMutation(() => api.createResposta(payload), 'Resposta padrão vinculada.');
          }}
          onLinkPerguntaResposta={async (codp, codr) => {
            await runMutation(() => api.linkPerguntaResposta(codp, codr), 'Resposta vinculada.');
          }}
          onUnlinkPerguntaResposta={async (codp, codr) => {
            await runMutation(() => api.unlinkPerguntaResposta(codp, codr), 'Vínculo removido.');
          }}
        />
      )}

      {showObjetos && activeDemanda && (
        <ObjetosModal
          isOpen={true}
          db={db}
          demanda={activeDemanda}
          onClose={() => setShowObjetos(false)}
          onRequestSubstitution={handleRequestSubstitution}
          onCreateObjeto={async (payload) => {
            await runMutation(() => api.createObjeto(payload), 'Objeto adicionado.');
          }}
          onUpdateObjeto={async (id, payload) => {
            await runMutation(() => api.updateObjeto(id, payload), 'Objeto atualizado.');
          }}
          onDeleteObjeto={async (id) => {
            await runMutation(() => api.deleteObjeto(id), 'Objeto removido.');
          }}
          onCreateModObjeto={async (payload) => {
            await runMutation(() => api.createModObjeto(payload), 'Modelo de objeto criado.');
          }}
          onUpdateModObjeto={async (key, payload) => {
            await runMutation(() => api.updateModObjeto(key, payload), 'Modelo de objeto salvo.');
          }}
        />
      )}

      {showVeiculos && activeDemanda && (
        <VeiculosModal
          isOpen={true}
          db={db}
          demanda={activeDemanda}
          onClose={() => setShowVeiculos(false)}
          onCreateVeiculo={async (payload) => {
            await runMutation(() => api.createVeiculo(payload), 'Veículo cadastrado.');
          }}
          onUpdateVeiculo={async (id, payload) => {
            await runMutation(() => api.updateVeiculo(id, payload), 'Veículo atualizado.');
          }}
          onDeleteVeiculo={async (id) => {
            await runMutation(() => api.deleteVeiculo(id), 'Veículo removido.');
          }}
          onCreateDano={async (payload) => {
            await runMutation(() => api.createDano(payload), 'Dano registrado.');
          }}
          onDeleteDano={async (id) => {
            await runMutation(() => api.deleteDano(id), 'Dano removido.');
          }}
          onImportVeiculosFicha={async (veiculos) => {
            await runMutation(
              () => api.importVeiculosComDanos(activeDemanda.demanda, veiculos),
              `${veiculos.length} veículo(s) e condutor(es) importados para a Demanda ${activeDemanda.demanda}.`
            );
          }}
          onNotify={notify}
        />
      )}

      {cadastrosTab && (
        <CadastrosModal
          isOpen={true}
          initialTab={cadastrosTab}
          db={db}
          activeDemanda={activeDemanda}
          currentUsuario={syncedUsuario}
          onNotify={notify}
          onClose={() => setCadastrosTab(null)}
          onCreateTipo={async (payload) => {
            await runMutation(() => api.createTipo(payload), 'Tipo de exame criado.');
          }}
          onUpdateTipo={async (id, payload) => {
            await runMutation(() => api.updateTipo(id, payload), 'Tipo de exame atualizado.');
          }}
          onCreateRelTipoItem={async (payload) => {
            await runMutation(() => api.createRelTipoItem(payload), 'Item vinculado ao tipo.');
          }}
          onUpdateRelTipoItem={async (id, payload) => {
            await runMutation(() => api.updateRelTipoItem(id, payload), 'Vínculo atualizado.');
          }}
          onDeleteRelTipoItem={async (id) => {
            await runMutation(() => api.deleteRelTipoItem(id), 'Vínculo removido.');
          }}
          onCreateTipoItem={async (payload) => {
            await runMutation(() => api.createTipoItem(payload), 'Item criado no catálogo.');
          }}
          onUpdateTipoItem={async (cod, payload) => {
            await runMutation(() => api.updateTipoItem(cod, payload), 'Item atualizado.');
          }}
          onCreateDemandaItem={async (code, payload) => {
            await runMutation(() => api.createDemandaItem(code, payload), 'Item adicionado à demanda.');
          }}
          onUpdateDemandaItem={async (code, id, payload) => {
            await runMutation(
              () => api.updateDemandaItem(code, id, payload),
              'Item da demanda atualizado.'
            );
          }}
          onDeleteDemandaItem={async (code, id) => {
            await runMutation(() => api.deleteDemandaItem(code, id), 'Item removido da demanda.');
          }}
          onCreateDelegado={async (payload) => {
            await runMutation(() => api.createDelegado(payload), 'Autoridade cadastrada.');
          }}
          onUpdateDelegado={async (id, payload) => {
            await runMutation(() => api.updateDelegado(id, payload), 'Autoridade atualizada.');
          }}
          onCreateCargo={async (payload) => {
            await runMutation(() => api.createCargo(payload), 'Cargo cadastrado.');
          }}
          onCreateDelegacia={async (payload) => {
            await runMutation(() => api.createDelegacia(payload), 'Órgão cadastrado.');
          }}
          onUpdateDelegacia={async (id, payload) => {
            await runMutation(() => api.updateDelegacia(id, payload), 'Órgão atualizado.');
          }}
          onCreateUsuario={async (payload) => {
            await runMutation(() => api.createUsuario(payload), 'Perito cadastrado.');
          }}
          onUpdateUsuario={async (cod, payload) => {
            await runMutation(() => api.updateUsuario(cod, payload), 'Perfil atualizado.');
          }}
          onDeleteUsuario={async (cod) => {
            const updated = await runMutation(
              () => api.deleteUsuario(cod),
              'Perito excluído do cadastro.'
            );
            if (updated && syncedUsuario.codUsuario === cod) {
              const nextUser = updated.usuarios[0] || null;
              setUsuario(nextUser);
              writeRememberedPerito(ownerId, nextUser?.codUsuario || null);
            }
          }}
        />
      )}

      {showLocalizar && (
        <LocalizarModal
          isOpen={true}
          db={db}
          onClose={() => setShowLocalizar(false)}
          onSelectDemanda={(code, ano) => {
            if (ano && ano !== db.activeYear) {
              void handleChangeYear(ano, code);
            } else {
              updateSelectedDemanda(code);
            }
            setActiveTab('demanda');
          }}
        />
      )}

      {showImportModal && (
        <ImportarBancoModal
          isOpen={true}
          onClose={() => setShowImportModal(false)}
          onHsqldbImported={(summary) => {
            if (summary.db.activeYear) {
              setApiActiveYear(summary.db.activeYear);
            }
            setDb(summary.db);
            updateSelectedDemanda(summary.db.demandas[0]?.demanda || null);
            notify(
              `HSQLDB importado para o banco permanente: ${summary.totalDemandas} demanda(s) separada(s) por ano.`
            );
          }}
          onImportJsonBackup={handleImportBackup}
        />
      )}

      {showRestoreModal && (
        <RestaurarBancoModal
          isOpen={true}
          activeYear={db.activeYear || String(new Date().getFullYear())}
          availableYears={
            db.availableYears || [
              { year: db.activeYear || String(new Date().getFullYear()), count: db.demandas.length },
            ]
          }
          onClose={() => setShowRestoreModal(false)}
          onRestoreDatabase={handleRestoreDatabase}
          onRestoreFromJsonFile={handleImportBackup}
          onOpenFullImport={() => setShowImportModal(true)}
          onDiskFileChanged={async (msg) => {
            const refreshed = await api.bootstrap(undefined, true);
            if (refreshed.activeYear) {
              setApiActiveYear(refreshed.activeYear);
            }
            setDb(refreshed);
            if (
              !selectedDemandaCode ||
              !refreshed.demandas.some((d) => d.demanda === selectedDemandaCode)
            ) {
              updateSelectedDemanda(refreshed.demandas[0]?.demanda || null);
            }
            notify(msg);
          }}
        />
      )}

      {showGaleria && activeDemanda && (
        <GaleriaModal
          isOpen={true}
          db={db}
          demanda={activeDemanda}
          usuario={syncedUsuario}
          activeItem={galeriaActiveItem}
          canInsertIntoItem={Boolean(galeriaInsertCb)}
          onNotify={notify}
          onClose={() => {
            setShowGaleria(false);
            setGaleriaActiveItem(null);
            setGaleriaInsertCb(null);
          }}
          onCreatePasta={async (payload) => {
            await runMutation(() => api.createGaleriaPasta(payload), 'Pasta criada no caso.');
          }}
          onUpdatePasta={async (id, payload) => {
            await runMutation(() => api.updateGaleriaPasta(id, payload), 'Pasta renomeada.');
          }}
          onDeletePasta={async (id) => {
            await runMutation(() => api.deleteGaleriaPasta(id), 'Pasta removida.');
          }}
          onUploadFoto={async (payload) => {
            await runMutation(() => api.uploadGaleriaFoto(payload), 'Foto enviada para o caso.');
          }}
          onUpdateFoto={async (id, payload) => {
            await runMutation(() => api.updateGaleriaFoto(id, payload), 'Foto atualizada.');
          }}
          onDeleteFoto={async (id) => {
            await runMutation(() => api.deleteGaleriaFoto(id), 'Foto removida.');
          }}
          onInsertFotosInEditor={
            galeriaInsertCb
              ? (snippet) => {
                  galeriaInsertCb(snippet);
                  notify('Referência fotográfica inserida no item.');
                }
              : undefined
          }
        />
      )}

      {showModelosDocumento && (
        <ModelosDocumentoModal
          isOpen={true}
          db={db}
          usuario={syncedUsuario}
          activeDemanda={activeDemanda}
          onClose={() => setShowModelosDocumento(false)}
          onCreateModelo={async (payload) => {
            await runMutation(
              () => api.createModeloDocumento(payload),
              'Modelo de documento salvo.'
            );
          }}
          onUpdateModelo={async (id, payload) => {
            await runMutation(
              () => api.updateModeloDocumento(id, payload),
              'Modelo de documento atualizado.'
            );
          }}
          onDeleteModelo={async (id) => {
            await runMutation(
              () => api.deleteModeloDocumento(id),
              'Modelo de documento excluído.'
            );
          }}
          onApplyToExistingDemanda={async (demandaCode, payload) => {
            await runMutation(
              () => api.aplicarModeloDocumento(demandaCode, payload),
              'Modelo estruturado aplicado à demanda ativa.'
            );
            setActiveTab('item');
          }}
          onCreateNewDemandaFromModelo={async (newDemanda, itens, quesitos) => {
            const created = await runMutation(() => api.createDemanda(newDemanda));
            if (!created) return;
            await runMutation(
              () =>
                api.aplicarModeloDocumento(newDemanda.demanda, {
                  tipo: newDemanda.tipo,
                  modalidade: newDemanda.modalidade,
                  endereco: newDemanda.endereco,
                  dtatendimento: newDemanda.dtatendimento,
                  observacao: newDemanda.observacao,
                  itens,
                  quesitos,
                }),
              `Demanda ${newDemanda.demanda} criada a partir do modelo.`
            );
            updateSelectedDemanda(newDemanda.demanda);
            setActiveTab('item');
          }}
        />
      )}

      {previewReport && (
        <LaudoPreviewModal
          isOpen={true}
          report={previewReport}
          demanda={activeDemanda}
          usuario={syncedUsuario}
          db={db}
          onClose={() => setPreviewReport(null)}
          onMarkDelivered={async () => {
            if (activeDemanda && !activeDemanda.dtEntrega) {
              await runMutation(
                () =>
                  api.updateDemanda(activeDemanda.demanda, {
                    dtEntrega: formatTodayBR(),
                  }),
                'Laudo exportado e data de entrega registrada.'
              );
            } else {
              notify('Arquivo .DOCX gerado com sucesso.');
            }
          }}
        />
      )}

      {showAiUsage && (
        <AiUsageModal
          isOpen={true}
          onClose={() => setShowAiUsage(false)}
          summary={aiUsageSummary}
          loading={aiUsageLoading}
          onRefresh={refreshAiUsage}
          onSaveLimits={async (limits) => {
            const updated = await api.updateAiUsageLimits(limits);
            setAiUsageSummary(updated);
          }}
          onChangeProvider={async (provider) => {
            await api.updateAiProvider(provider);
            await refreshAiUsage();
          }}
          onReset={async () => {
            const updated = await api.resetAiUsage();
            setAiUsageSummary(updated);
          }}
          onNotify={notify}
        />
      )}

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-[60] space-y-2 no-print">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-md shadow-lg text-xs font-medium border ${
                t.kind === 'error'
                  ? 'bg-red-50 text-red-800 border-red-200'
                  : 'bg-slate-900 text-white border-slate-800'
              }`}
            >
              {t.kind === 'error' ? (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span>{t.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <PericiaCrimWorkspace />
    </AppErrorBoundary>
  );
}
