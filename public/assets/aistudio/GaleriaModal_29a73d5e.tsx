import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Folder,
  FolderPlus,
  ImagePlus,
  Images,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Demanda, ForensicDatabase, GaleriaFoto, GaleriaPasta } from '../types/forensic';

interface GaleriaModalProps {
  isOpen: boolean;
  db: ForensicDatabase;
  demanda: Demanda;
  canInsertIntoItem: boolean;
  onClose: () => void;
  onCreatePasta: (payload: Partial<GaleriaPasta>) => Promise<void>;
  onUpdatePasta: (id: number, payload: Partial<GaleriaPasta>) => Promise<void>;
  onDeletePasta: (id: number) => Promise<void>;
  onUploadFoto: (payload: {
    demanda: string;
    pasta?: string;
    nomeArquivo: string;
    dataUrl: string;
    legenda?: string;
  }) => Promise<void>;
  onUpdateFoto: (id: number, payload: Partial<GaleriaFoto>) => Promise<void>;
  onDeleteFoto: (id: number) => Promise<void>;
  onInsertFotosInEditor?: (snippet: string) => void;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Falha ao ler ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export const GaleriaModal: React.FC<GaleriaModalProps> = ({
  isOpen,
  db,
  demanda,
  canInsertIntoItem,
  onClose,
  onCreatePasta,
  onUpdatePasta,
  onDeletePasta,
  onUploadFoto,
  onUpdateFoto,
  onDeleteFoto,
  onInsertFotosInEditor,
}) => {
  const [selectedPasta, setSelectedPasta] = useState<string>('__ALL__');
  const [newPastaName, setNewPastaName] = useState('');
  const [editingPastaId, setEditingPastaId] = useState<number | null>(null);
  const [editingPastaName, setEditingPastaName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [legendaDrafts, setLegendaDrafts] = useState<Record<number, string>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const pastasCaso = useMemo(
    () =>
      db.galeriaPastas
        .filter((p) => p.demanda === demanda.demanda)
        .sort((a, b) => a.ordem - b.ordem),
    [db.galeriaPastas, demanda.demanda]
  );

  const fotosCaso = useMemo(
    () =>
      db.galeriaFotos
        .filter((f) => f.demanda === demanda.demanda)
        .sort((a, b) => a.ordem - b.ordem || a.id - b.id),
    [db.galeriaFotos, demanda.demanda]
  );

  const figureNumberById = useMemo(() => {
    const map = new Map<number, number>();
    fotosCaso.forEach((f, idx) => map.set(f.id, idx + 1));
    return map;
  }, [fotosCaso]);

  const folderNames = useMemo(() => {
    const set = new Set<string>(pastasCaso.map((p) => p.nome));
    fotosCaso.forEach((f) => {
      if (f.pasta) set.add(f.pasta);
    });
    set.add('Geral');
    return Array.from(set);
  }, [pastasCaso, fotosCaso]);

  const visibleFotos = useMemo(() => {
    if (selectedPasta === '__ALL__') return fotosCaso;
    return fotosCaso.filter((f) => (f.pasta || 'Geral') === selectedPasta);
  }, [fotosCaso, selectedPasta]);

  if (!isOpen) return null;

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const targetPasta = selectedPasta === '__ALL__' ? folderNames[0] || 'Geral' : selectedPasta;
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue;
        const dataUrl = await readFileAsDataUrl(file);
        await onUploadFoto({
          demanda: demanda.demanda,
          pasta: targetPasta,
          nomeArquivo: file.name,
          dataUrl,
          legenda: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '),
        });
      }
    } finally {
      setUploading(false);
    }
  };

  const handleMoveOrder = async (foto: GaleriaFoto, delta: -1 | 1) => {
    const idx = fotosCaso.findIndex((f) => f.id === foto.id);
    const swapIdx = idx + delta;
    if (idx < 0 || swapIdx < 0 || swapIdx >= fotosCaso.length) return;
    const other = fotosCaso[swapIdx];
    await onUpdateFoto(foto.id, { ordem: other.ordem });
    await onUpdateFoto(other.id, { ordem: foto.ordem });
  };

  const handleInsertSingle = (foto: GaleriaFoto) => {
    if (!onInsertFotosInEditor) return;
    const figNum = figureNumberById.get(foto.id) || 1;
    onInsertFotosInEditor(` (conforme registrado na Figura ${figNum})\n[FIGURA:${foto.id}]`);
    onClose();
  };

  const handleInsertFolderAll = () => {
    if (!onInsertFotosInEditor || visibleFotos.length === 0) return;
    const figNums = visibleFotos.map((f) => figureNumberById.get(f.id) || 1);
    const rangeText =
      figNums.length === 1
        ? `na Figura ${figNums[0]}`
        : `nas Figuras ${figNums[0]} a ${figNums[figNums.length - 1]}`;
    const tags = visibleFotos.map((f) => `[FIGURA:${f.id}]`).join('\n');
    onInsertFotosInEditor(` (conforme ilustrado ${rangeText}):\n${tags}`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="w-full max-w-6xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-[#004258] px-5 py-3.5 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Images className="w-4 h-4 text-sky-200" />
            <div>
              <h2 className="text-sm font-semibold">
                Galeria Fotográfica Pericial — Caso {demanda.demanda}
              </h2>
              <p className="text-[11px] text-sky-100/80">
                Organize por pastas do caso, edite legendas e insira com numeração automática de Figuras
              </p>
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

        <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[480px]">
          {/* Left Sidebar: Pastas do Caso */}
          <aside className="lg:col-span-3 border-r border-slate-200 bg-slate-50 p-4 flex flex-col gap-3 overflow-y-auto">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Pastas do Caso
            </div>

            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setSelectedPasta('__ALL__')}
                className={`w-full flex items-center justify-between px-3 py-2 text-xs rounded-md transition-colors cursor-pointer ${
                  selectedPasta === '__ALL__'
                    ? 'bg-[#004258] text-white font-medium'
                    : 'text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Images className="w-3.5 h-3.5 shrink-0" />
                  Todas as Fotos
                </span>
                <span className="font-mono tabular-nums text-[11px] opacity-80">
                  {fotosCaso.length}
                </span>
              </button>

              {folderNames.map((nome) => {
                const count = fotosCaso.filter((f) => (f.pasta || 'Geral') === nome).length;
                const pastaObj = pastasCaso.find((p) => p.nome === nome);
                const isSelected = selectedPasta === nome;

                return (
                  <div key={nome} className="group flex items-center gap-1">
                    {editingPastaId && pastaObj?.id === editingPastaId ? (
                      <div className="flex-1 flex items-center gap-1 bg-white border border-[#004258] rounded-md px-2 py-1">
                        <input
                          type="text"
                          value={editingPastaName}
                          autoFocus
                          onChange={(e) => setEditingPastaName(e.target.value)}
                          onKeyDown={async (e) => {
                            if (e.key === 'Enter' && editingPastaName.trim()) {
                              await onUpdatePasta(pastaObj.id, { nome: editingPastaName.trim() });
                              if (selectedPasta === nome) setSelectedPasta(editingPastaName.trim());
                              setEditingPastaId(null);
                            }
                          }}
                          className="flex-1 text-xs focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            if (!editingPastaName.trim()) return;
                            await onUpdatePasta(pastaObj.id, { nome: editingPastaName.trim() });
                            if (selectedPasta === nome) setSelectedPasta(editingPastaName.trim());
                            setEditingPastaId(null);
                          }}
                          className="text-emerald-700 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setSelectedPasta(nome)}
                          className={`flex-1 flex items-center justify-between px-3 py-2 text-xs rounded-md transition-colors cursor-pointer min-w-0 ${
                            isSelected
                              ? 'bg-[#004258] text-white font-medium'
                              : 'text-slate-700 hover:bg-slate-200/70'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2 truncate">
                            <Folder className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{nome}</span>
                          </span>
                          <span className="font-mono tabular-nums text-[11px] opacity-80 ml-1">
                            {count}
                          </span>
                        </button>
                        {pastaObj && (
                          <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              title="Renomear pasta"
                              onClick={() => {
                                setEditingPastaId(pastaObj.id);
                                setEditingPastaName(pastaObj.nome);
                              }}
                              className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              title="Remover pasta"
                              onClick={() => {
                                if (selectedPasta === pastaObj.nome) setSelectedPasta('__ALL__');
                                onDeletePasta(pastaObj.id);
                              }}
                              className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newPastaName.trim()) return;
                await onCreatePasta({
                  demanda: demanda.demanda,
                  nome: newPastaName.trim(),
                });
                setSelectedPasta(newPastaName.trim());
                setNewPastaName('');
              }}
              className="pt-3 border-t border-slate-200 space-y-2 mt-auto"
            >
              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                <FolderPlus className="w-3.5 h-3.5 text-[#004258]" />
                Nova Pasta do Caso
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newPastaName}
                  onChange={(e) => setNewPastaName(e.target.value)}
                  placeholder="Ex: Vestígios Hemáticos"
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1.5 bg-[#004258] text-white rounded-md hover:bg-[#003344] cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </aside>

          {/* Main Area: Upload + Photo Cards */}
          <div className="lg:col-span-9 p-5 overflow-y-auto space-y-4">
            {/* Upload Bar & Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                handleFilesSelected(e.dataTransfer.files);
              }}
              className={`border-2 border-dashed rounded-lg p-4 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                dragOver
                  ? 'border-[#004258] bg-[#004258]/5'
                  : 'border-slate-300 bg-slate-50/60'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-md bg-[#004258]/10 text-[#004258] flex items-center justify-center shrink-0">
                  <Upload className="w-4 h-4" />
                </div>
                <div className="text-xs">
                  <div className="font-semibold text-slate-800">
                    {uploading
                      ? 'Enviando imagens para a pasta do caso...'
                      : 'Arraste imagens JPG, PNG ou WEBP para cá'}
                  </div>
                  <div className="text-slate-500">
                    Destino atual:{' '}
                    <strong className="text-slate-700">
                      {selectedPasta === '__ALL__' ? folderNames[0] || 'Geral' : selectedPasta}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {canInsertIntoItem && visibleFotos.length > 0 && (
                  <button
                    type="button"
                    onClick={handleInsertFolderAll}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#004258] bg-[#004258]/10 hover:bg-[#004258]/15 rounded-md cursor-pointer whitespace-nowrap"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    Inserir Todas ({visibleFotos.length}) no Item
                  </button>
                )}

                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#004258] hover:bg-[#003344] disabled:opacity-50 rounded-md cursor-pointer whitespace-nowrap"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  Selecionar Imagens
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    handleFilesSelected(e.target.files);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>

            {/* Photos Grid */}
            {visibleFotos.length === 0 ? (
              <div className="border border-slate-200 rounded-lg py-12 text-center text-xs text-slate-500">
                Nenhuma fotografia cadastrada nesta pasta. Envie imagens acima para organizar o acervo do caso.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {visibleFotos.map((foto) => {
                  const figNum = figureNumberById.get(foto.id) || 1;
                  const draftLegenda = legendaDrafts[foto.id] ?? foto.legenda;
                  const dirtyLegenda =
                    legendaDrafts[foto.id] !== undefined &&
                    legendaDrafts[foto.id] !== foto.legenda;

                  return (
                    <div
                      key={foto.id}
                      className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col"
                    >
                      <div className="relative h-44 bg-slate-100 border-b border-slate-200">
                        <img
                          src={foto.url}
                          alt={foto.legenda}
                          className="w-full h-full object-contain bg-slate-900/5"
                        />
                        <div className="absolute top-2 left-2 bg-slate-900/85 text-white text-[11px] font-mono px-2 py-0.5 rounded">
                          Figura {figNum}
                        </div>
                        <div className="absolute top-2 right-2 flex items-center gap-1">
                          <button
                            type="button"
                            title="Mover para cima na numeração"
                            onClick={() => handleMoveOrder(foto, -1)}
                            className="p-1 bg-white/90 hover:bg-white text-slate-700 rounded border border-slate-200 cursor-pointer"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            title="Mover para baixo na numeração"
                            onClick={() => handleMoveOrder(foto, 1)}
                            className="p-1 bg-white/90 hover:bg-white text-slate-700 rounded border border-slate-200 cursor-pointer"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            title="Excluir imagem"
                            onClick={() => onDeleteFoto(foto.id)}
                            className="p-1 bg-white/90 hover:bg-red-50 text-red-600 rounded border border-slate-200 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="p-3 space-y-2.5 flex-1 flex flex-col justify-between">
                        <div className="space-y-2">
                          <div>
                            <label className="block text-[11px] font-medium text-slate-500 mb-1">
                              Legenda (Figura {figNum})
                            </label>
                            <div className="flex gap-1">
                              <input
                                type="text"
                                value={draftLegenda}
                                onChange={(e) =>
                                  setLegendaDrafts((prev) => ({
                                    ...prev,
                                    [foto.id]: e.target.value,
                                  }))
                                }
                                onBlur={async () => {
                                  if (dirtyLegenda) {
                                    await onUpdateFoto(foto.id, { legenda: draftLegenda.trim() });
                                  }
                                }}
                                className="flex-1 min-w-0 px-2 py-1 text-xs border border-slate-300 rounded focus:outline-none focus:border-[#004258]"
                              />
                              {dirtyLegenda && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateFoto(foto.id, { legenda: draftLegenda.trim() })
                                  }
                                  className="px-2 py-1 text-xs bg-emerald-700 text-white rounded cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div>
                            <label className="block text-[11px] font-medium text-slate-500 mb-1">
                              Pasta do Caso
                            </label>
                            <select
                              value={foto.pasta || 'Geral'}
                              onChange={(e) =>
                                onUpdateFoto(foto.id, { pasta: e.target.value })
                              }
                              className="w-full px-2 py-1 text-xs bg-white border border-slate-300 rounded"
                            >
                              {folderNames.map((fn) => (
                                <option key={fn} value={fn}>
                                  {fn}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {canInsertIntoItem && onInsertFotosInEditor && (
                          <button
                            type="button"
                            onClick={() => handleInsertSingle(foto)}
                            className="w-full py-1.5 px-3 text-xs font-medium text-white bg-[#004258] hover:bg-[#003344] rounded-md cursor-pointer"
                          >
                            Inserir Figura {figNum} no Texto
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
