import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FolderCog, FolderOpen, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import type {
  Cargo,
  Delegacia,
  Delegado,
  Demanda,
  DemandaItem,
  ForensicDatabase,
  RelTipoItem,
  Tipo,
  TipoItem,
  Usuario,
} from '../types/forensic';
import { compareNumerador, normalizeDemandaCode } from '../lib/forensicUtils';
import {
  getPhotoDirectoryStatus,
  openPhotoFolderPickerImages,
  pickPhotoDirectory,
} from '../lib/storageBackend';

export type CadastrosTabKey =
  | 'tipos'
  | 'tipoItens'
  | 'itensDemanda'
  | 'delegados'
  | 'delegacias'
  | 'usuarios';

interface CadastrosModalProps {
  isOpen: boolean;
  initialTab?: CadastrosTabKey;
  db: ForensicDatabase;
  activeDemanda: Demanda | null;
  currentUsuario: Usuario;
  onNotify?: (text: string, kind?: 'success' | 'error') => void;
  onClose: () => void;
  onCreateTipo: (payload: Partial<Tipo>) => Promise<void>;
  onUpdateTipo: (codTipo: number, payload: Partial<Tipo>) => Promise<void>;
  onCreateRelTipoItem: (payload: Partial<RelTipoItem>) => Promise<void>;
  onUpdateRelTipoItem?: (id: number, payload: Partial<RelTipoItem>) => Promise<void>;
  onDeleteRelTipoItem: (id: number) => Promise<void>;
  onCreateTipoItem: (payload: TipoItem) => Promise<void>;
  onUpdateTipoItem: (codItem: number, payload: Partial<TipoItem>) => Promise<void>;
  onCreateDemandaItem: (demanda: string, payload: Partial<DemandaItem>) => Promise<void>;
  onUpdateDemandaItem?: (
    demanda: string,
    id: number,
    payload: Partial<DemandaItem>
  ) => Promise<void>;
  onDeleteDemandaItem: (demanda: string, id: number) => Promise<void>;
  onCreateDelegado: (payload: Partial<Delegado>) => Promise<void>;
  onUpdateDelegado: (coddelegado: number, payload: Partial<Delegado>) => Promise<void>;
  onCreateCargo: (payload: Partial<Cargo>) => Promise<void>;
  onCreateDelegacia: (payload: Partial<Delegacia>) => Promise<void>;
  onUpdateDelegacia: (coddelegacia: number, payload: Partial<Delegacia>) => Promise<void>;
  onCreateUsuario: (payload: Usuario & { password?: string }) => Promise<void>;
  onUpdateUsuario: (
    codUsuario: string,
    payload: Partial<Usuario> & { password?: string }
  ) => Promise<void>;
  onDeleteUsuario: (codUsuario: string) => Promise<void>;
}

const byAlpha = (a: string, b: string) =>
  a.localeCompare(b, 'pt-BR', { sensitivity: 'base' });

export const CadastrosModal: React.FC<CadastrosModalProps> = ({
  isOpen,
  initialTab = 'tipos',
  db,
  activeDemanda,
  currentUsuario,
  onNotify,
  onClose,
  onCreateTipo,
  onUpdateTipo,
  onCreateRelTipoItem,
  onUpdateRelTipoItem,
  onDeleteRelTipoItem,
  onCreateTipoItem,
  onUpdateTipoItem,
  onCreateDemandaItem,
  onUpdateDemandaItem,
  onDeleteDemandaItem,
  onCreateDelegado,
  onUpdateDelegado,
  onCreateCargo,
  onCreateDelegacia,
  onUpdateDelegacia,
  onCreateUsuario,
  onUpdateUsuario,
  onDeleteUsuario,
}) => {
  const [tab, setTab] = useState<CadastrosTabKey>(initialTab);

  // Sorted alphabetical catalogs
  const sortedTipos = useMemo(
    () => [...db.tipos].sort((a, b) => byAlpha(a.descricao, b.descricao)),
    [db.tipos]
  );
  const sortedSetores = useMemo(
    () => [...db.setores].sort((a, b) => byAlpha(a.descsetor, b.descsetor)),
    [db.setores]
  );
  const sortedTipoItens = useMemo(
    () => [...db.tipoItens].sort((a, b) => byAlpha(a.descitem, b.descitem)),
    [db.tipoItens]
  );
  const sortedDelegados = useMemo(
    () => [...db.delegados].sort((a, b) => byAlpha(a.nomeDelegado, b.nomeDelegado)),
    [db.delegados]
  );
  const sortedCargos = useMemo(
    () => [...db.cargos].sort((a, b) => byAlpha(a.nomeCargo, b.nomeCargo)),
    [db.cargos]
  );
  const sortedDelegacias = useMemo(
    () => [...db.delegacias].sort((a, b) => byAlpha(a.nomedelegacia, b.nomedelegacia)),
    [db.delegacias]
  );
  const sortedUsuarios = useMemo(
    () => [...db.usuarios].sort((a, b) => byAlpha(a.nomeUsuario, b.nomeUsuario)),
    [db.usuarios]
  );

  // Tipos state
  const [selTipoId, setSelTipoId] = useState<number | null>(
    sortedTipos[0]?.codTipo || db.tipos[0]?.codTipo || null
  );
  const [tipoDesc, setTipoDesc] = useState(
    sortedTipos[0]?.descricao || db.tipos[0]?.descricao || ''
  );
  const [tipoHist, setTipoHist] = useState(
    sortedTipos[0]?.historico || db.tipos[0]?.historico || ''
  );
  const [tipoSetor, setTipoSetor] = useState<number>(
    sortedTipos[0]?.setor || db.tipos[0]?.setor || 1
  );
  const [editingRelId, setEditingRelId] = useState<number | null>(null);
  const [relNumerador, setRelNumerador] = useState('');
  const [relNumItem, setRelNumItem] = useState<number>(
    sortedTipoItens[0]?.codItem || db.tipoItens[0]?.codItem || 1
  );
  const [relEditavel, setRelEditavel] = useState(true);

  // TipoItens state
  const [tiCod, setTiCod] = useState('');
  const [tiDesc, setTiDesc] = useState('');
  const [tiTexto, setTiTexto] = useState('');
  const [editingTiCod, setEditingTiCod] = useState<number | null>(null);

  // DemandaItem state (FInserirItem2)
  const [editingDiId, setEditingDiId] = useState<number | null>(null);
  const [diNumerador, setDiNumerador] = useState('');
  const [diNumItem, setDiNumItem] = useState<number>(
    sortedTipoItens[0]?.codItem || db.tipoItens[0]?.codItem || 10
  );
  const [diEditavel, setDiEditavel] = useState(true);

  // Delegados & Cargos
  const [selDelId, setSelDelId] = useState<number | null>(null);
  const [delNome, setDelNome] = useState('');
  const [delDelegacia, setDelDelegacia] = useState<number>(
    sortedDelegacias[0]?.coddelegacia || db.delegacias[0]?.coddelegacia || 1
  );
  const [delCargo, setDelCargo] = useState<number>(
    sortedCargos[0]?.codCargo || db.cargos[0]?.codCargo || 1
  );
  const [delArtigo, setDelArtigo] = useState<'o' | 'a'>('o');
  const [newCargoNome, setNewCargoNome] = useState('');

  // Delegacias
  const [selOrgId, setSelOrgId] = useState<number | null>(null);
  const [orgNome, setOrgNome] = useState('');
  const [orgArtigo, setOrgArtigo] = useState<'o' | 'a'>('a');

  // Usuarios & Photo Directory
  const [editingUserCod, setEditingUserCod] = useState<string | null>(currentUsuario.codUsuario);
  const [uCod, setUCod] = useState(currentUsuario.codUsuario);
  const [uNome, setUNome] = useState(currentUsuario.nomeUsuario);
  const [uCargo, setUCargo] = useState(currentUsuario.cargoUsuario);
  const [uArtigo, setUArtigo] = useState<'o' | 'a'>(currentUsuario.artigoUsuario);
  const [uSetor, setUSetor] = useState(currentUsuario.setorusuario);
  const [uLacre, setULacre] = useState(String(currentUsuario.lacre));
  const [uDiretorioFotos, setUDiretorioFotos] = useState(currentUsuario.diretorioFotos || '');
  const [uChatFontSize, setUChatFontSize] = useState<number>(
    currentUsuario.chatFontSize ?? 10
  );
  const [uIntro, setUIntro] = useState(currentUsuario.introducao);
  const [uHist, setUHist] = useState(currentUsuario.historico);
  const [uConc, setUConc] = useState(currentUsuario.conclusao);
  const [uSenha, setUSenha] = useState('');
  const [confirmDeleteUserCod, setConfirmDeleteUserCod] = useState<string | null>(null);
  const [deletingUser, setDeletingUser] = useState(false);
  const [openFolderAfterSave, setOpenFolderAfterSave] = useState(true);
  const [photoDirLinkedName, setPhotoDirLinkedName] = useState('');
  const folderPickerFallbackRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const syncedUser = db.usuarios.find((u) => u.codUsuario === editingUserCod);
    if (syncedUser) {
      setUChatFontSize(syncedUser.chatFontSize ?? 10);
    }
    getPhotoDirectoryStatus()
      .then((status) => {
        setPhotoDirLinkedName(status.linked ? status.folderName : '');
      })
      .catch(() => {
        setPhotoDirLinkedName('');
      });
  }, [isOpen, db.usuarios, editingUserCod]);

  const loadUserIntoForm = (u?: Usuario | null) => {
    setConfirmDeleteUserCod(null);
    if (!u) {
      setEditingUserCod(null);
      setUCod('');
      setUNome('');
      setUCargo('Perito Criminal Oficial');
      setUArtigo('o');
      setULacre('1');
      setUDiretorioFotos('');
      setUChatFontSize(10);
      setUIntro('');
      setUHist('');
      setUConc('');
      setUSenha('');
      return;
    }
    setEditingUserCod(u.codUsuario);
    setUCod(u.codUsuario);
    setUNome(u.nomeUsuario);
    setUCargo(u.cargoUsuario);
    setUArtigo(u.artigoUsuario);
    setUSetor(u.setorusuario);
    setULacre(String(u.lacre));
    setUDiretorioFotos(u.diretorioFotos || '');
    setUChatFontSize(u.chatFontSize ?? 10);
    setUIntro(u.introducao);
    setUHist(u.historico);
    setUConc(u.conclusao);
    setUSenha('');
  };

  const handleConfirmDeleteUser = async (cod: string) => {
    if (db.usuarios.length <= 1) return;
    setDeletingUser(true);
    try {
      await onDeleteUsuario(cod);
      const remaining = db.usuarios.filter((u) => u.codUsuario !== cod);
      if (editingUserCod === cod) {
        loadUserIntoForm(remaining[0] || null);
      } else {
        setConfirmDeleteUserCod(null);
      }
    } finally {
      setDeletingUser(false);
    }
  };

  const handlePickPhotoFolder = async () => {
    try {
      const { folderName } = await pickPhotoDirectory();
      setPhotoDirLinkedName(folderName);
      setUDiretorioFotos((prev) => prev.trim() || folderName);
      onNotify?.(`Pasta "${folderName}" vinculada para as fotografias.`);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      folderPickerFallbackRef.current?.click();
    }
  };

  const handleOpenPhotoExplorer = async () => {
    try {
      const res = await openPhotoFolderPickerImages();
      if (res.folderName) {
        setPhotoDirLinkedName(res.folderName);
      }
      if (res.files.length > 0) {
        onNotify?.(
          `${res.files.length} imagem(ns) encontrada(s) na pasta. Use "Abrir Pasta de Fotos" na Galeria Fotográfica do caso para importá-las.`
        );
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      folderPickerFallbackRef.current?.click();
    }
  };

  const relItemsForSelectedTipo = useMemo(
    () =>
      db.relTipoItens
        .filter((r) => r.codTipo === selTipoId)
        .sort((a, b) => compareNumerador(a.numerador, b.numerador)),
    [db.relTipoItens, selTipoId]
  );

  const activeDemandaItems = useMemo(() => {
    if (!activeDemanda) return [];
    const norm = normalizeDemandaCode(activeDemanda.demanda);
    return db.demandaItens
      .filter(
        (i) =>
          i.demanda === activeDemanda.demanda ||
          (norm && normalizeDemandaCode(i.demanda) === norm)
      )
      .sort((a, b) => compareNumerador(a.numerador, b.numerador));
  }, [db.demandaItens, activeDemanda]);

  if (!isOpen) return null;

  const tabs: Array<{ key: CadastrosTabKey; label: string }> = [
    { key: 'tipos', label: 'Tipos e Estrutura' },
    { key: 'tipoItens', label: 'Catálogo de Itens' },
    { key: 'itensDemanda', label: 'Itens da Demanda' },
    { key: 'delegados', label: 'Requisitantes / Cargos' },
    { key: 'delegacias', label: 'Órgãos Requisitantes' },
    { key: 'usuarios', label: 'Peritos e Textos Base' },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="w-full max-w-6xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="bg-[#004258] px-5 py-3.5 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderCog className="w-4 h-4 text-sky-200" />
            <h2 className="text-sm font-semibold">Cadastros e Configurações Periciais</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/15 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-3 border-b border-slate-200 flex flex-wrap gap-1 bg-slate-50">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
                tab === t.key
                  ? 'border-[#004258] text-[#004258] bg-white rounded-t-md'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'tipos' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Tipos de Exame (A–Z)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelTipoId(null);
                      setTipoDesc('');
                      setTipoHist('');
                    }}
                    className="text-xs text-[#004258] hover:underline cursor-pointer"
                  >
                    + Novo Tipo
                  </button>
                </div>
                <div className="border border-slate-200 rounded-md divide-y divide-slate-100 max-h-60 overflow-y-auto">
                  {sortedTipos.map((t) => (
                    <button
                      key={t.codTipo}
                      type="button"
                      onClick={() => {
                        setSelTipoId(t.codTipo);
                        setTipoDesc(t.descricao);
                        setTipoHist(t.historico);
                        setTipoSetor(t.setor);
                        setEditingRelId(null);
                        setRelNumerador('');
                      }}
                      className={`w-full text-left px-3 py-2 text-xs cursor-pointer ${
                        selTipoId === t.codTipo ? 'bg-[#004258]/10 font-semibold' : 'hover:bg-slate-50'
                      }`}
                    >
                      {t.descricao} <span className="text-slate-400 font-mono">(#{t.codTipo})</span>
                    </button>
                  ))}
                </div>

                <div className="space-y-2.5 pt-2 border-t border-slate-200">
                  <input
                    type="text"
                    value={tipoDesc}
                    onChange={(e) => setTipoDesc(e.target.value)}
                    placeholder="Descrição do Tipo de Exame"
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                  />
                  <select
                    value={tipoSetor}
                    onChange={(e) => setTipoSetor(Number(e.target.value))}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                  >
                    {sortedSetores.map((s) => (
                      <option key={s.codsetor} value={s.codsetor}>
                        {s.descsetor}
                      </option>
                    ))}
                  </select>
                  <textarea
                    value={tipoHist}
                    onChange={(e) => setTipoHist(e.target.value)}
                    rows={4}
                    placeholder="Histórico padrão com <tags>..."
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!tipoDesc.trim()) return;
                      if (selTipoId) {
                        await onUpdateTipo(selTipoId, {
                          descricao: tipoDesc.trim(),
                          historico: tipoHist,
                          setor: tipoSetor,
                        });
                      } else {
                        await onCreateTipo({
                          descricao: tipoDesc.trim(),
                          historico: tipoHist,
                          setor: tipoSetor,
                        });
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#004258] rounded-md cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" /> Salvar Tipo
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Estrutura Padrão de Itens do Tipo (Ordenada pelo Numerador)
                  </h3>
                  {editingRelId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRelId(null);
                        setRelNumerador('');
                      }}
                      className="text-xs text-[#004258] hover:underline cursor-pointer"
                    >
                      Cancelar edição
                    </button>
                  )}
                </div>
                {selTipoId ? (
                  <>
                    <div className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-3 border border-slate-200 rounded-md">
                      <input
                        type="text"
                        value={relNumerador}
                        onChange={(e) => setRelNumerador(e.target.value)}
                        placeholder="Ex: 3.1."
                        className="col-span-2 px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
                      />
                      <select
                        value={relNumItem}
                        onChange={(e) => setRelNumItem(Number(e.target.value))}
                        className="col-span-6 px-2 py-1.5 text-xs bg-white border border-slate-300 rounded"
                      >
                        {sortedTipoItens.map((ti) => (
                          <option key={ti.codItem} value={ti.codItem}>
                            {ti.descitem} ({ti.codItem})
                          </option>
                        ))}
                      </select>
                      <label className="col-span-2 inline-flex items-center gap-1 text-xs text-slate-700">
                        <input
                          type="checkbox"
                          checked={relEditavel}
                          onChange={(e) => setRelEditavel(e.target.checked)}
                        />
                        Editável
                      </label>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!relNumerador.trim()) return;
                          if (editingRelId && onUpdateRelTipoItem) {
                            await onUpdateRelTipoItem(editingRelId, {
                              numerador: relNumerador.trim(),
                              numitem: relNumItem,
                              editavel: relEditavel,
                            });
                            setEditingRelId(null);
                          } else {
                            await onCreateRelTipoItem({
                              codTipo: selTipoId,
                              numerador: relNumerador.trim(),
                              numitem: relNumItem,
                              editavel: relEditavel,
                            });
                          }
                          setRelNumerador('');
                        }}
                        className="col-span-2 py-1.5 text-xs font-medium text-white bg-[#004258] rounded cursor-pointer"
                      >
                        {editingRelId ? 'Atualizar' : 'Inserir'}
                      </button>
                    </div>

                    <div className="border border-slate-200 rounded-md divide-y divide-slate-100 max-h-80 overflow-y-auto">
                      {relItemsForSelectedTipo.map((r) => {
                        const ti = db.tipoItens.find((item) => item.codItem === r.numitem);
                        const isEditingRow = editingRelId === r.id;
                        return (
                          <div
                            key={r.id}
                            className={`px-3 py-2 text-xs flex items-center justify-between gap-2 ${
                              isEditingRow ? 'bg-[#004258]/10' : ''
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="font-mono font-semibold text-[#004258] mr-2">
                                {r.numerador}
                              </span>
                              <span className="text-slate-800">{ti?.descitem || r.numitem}</span>
                              <span className="ml-2 text-slate-400">
                                ({r.numitem} · {r.editavel ? 'Editável' : 'Automático'})
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {onUpdateRelTipoItem && (
                                <button
                                  type="button"
                                  title="Editar item da estrutura"
                                  onClick={() => {
                                    setEditingRelId(r.id);
                                    setRelNumerador(r.numerador);
                                    setRelNumItem(r.numitem);
                                    setRelEditavel(r.editavel);
                                  }}
                                  className="p-1 text-slate-400 hover:text-[#004258] cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                title="Remover vínculo"
                                onClick={() => onDeleteRelTipoItem(r.id)}
                                className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-slate-500">Selecione um tipo para editar seus itens.</p>
                )}
              </div>
            </div>
          )}

          {tab === 'tipoItens' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-6 space-y-2">
                <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded p-2.5">
                  Catálogo ordenado alfabeticamente (A–Z) · Faixas especiais:{' '}
                  <strong className="font-mono">250–299</strong> Veículos ·{' '}
                  <strong className="font-mono">500–549</strong> Objetos ·{' '}
                  <strong className="font-mono">650–674</strong> Danos
                </div>
                <div className="border border-slate-200 rounded-md divide-y divide-slate-100 max-h-80 overflow-y-auto">
                  {sortedTipoItens.map((ti) => (
                    <button
                      key={ti.codItem}
                      type="button"
                      onClick={() => {
                        setEditingTiCod(ti.codItem);
                        setTiCod(String(ti.codItem));
                        setTiDesc(ti.descitem);
                        setTiTexto(ti.texto);
                      }}
                      className={`w-full text-left px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer ${
                        editingTiCod === ti.codItem ? 'bg-[#004258]/10 font-semibold' : ''
                      }`}
                    >
                      <span>{ti.descitem}</span>{' '}
                      <span className="font-mono text-slate-400 ml-1">(#{ti.codItem})</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-6 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-semibold text-slate-700">
                    {editingTiCod ? `Editar Item #${editingTiCod}` : 'Novo Código de Item'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTiCod(null);
                      setTiCod('');
                      setTiDesc('');
                      setTiTexto('');
                    }}
                    className="text-xs text-[#004258] hover:underline cursor-pointer"
                  >
                    + Novo
                  </button>
                </div>
                <input
                  type="number"
                  disabled={Boolean(editingTiCod)}
                  value={tiCod}
                  onChange={(e) => setTiCod(e.target.value)}
                  placeholder="Código numérico (ex: 310)"
                  className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                />
                <input
                  type="text"
                  value={tiDesc}
                  onChange={(e) => setTiDesc(e.target.value)}
                  placeholder="Título do item (ex: Exame de Local)"
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                />
                <textarea
                  value={tiTexto}
                  onChange={(e) => setTiTexto(e.target.value)}
                  rows={3}
                  placeholder="Descrição / observação técnica do item"
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const num = Number(tiCod);
                    if (!num || !tiDesc.trim()) return;
                    if (editingTiCod) {
                      await onUpdateTipoItem(editingTiCod, {
                        descitem: tiDesc.trim(),
                        texto: tiTexto.trim(),
                      });
                    } else {
                      await onCreateTipoItem({
                        codItem: num,
                        descitem: tiDesc.trim(),
                        texto: tiTexto.trim(),
                      });
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#004258] rounded-md cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" /> Salvar Item de Catálogo
                </button>
              </div>
            </div>
          )}

          {tab === 'itensDemanda' && (
            <div className="space-y-4">
              {!activeDemanda ? (
                <p className="text-xs text-slate-500">
                  Selecione uma demanda ativa na tela principal para gerenciar seus itens avulsos.
                </p>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-semibold text-slate-700">
                      Itens da Demanda Ativa:{' '}
                      <span className="font-mono">{activeDemanda.demanda}</span> (Ordenados pelo Numerador)
                    </div>
                    {editingDiId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingDiId(null);
                          setDiNumerador('');
                        }}
                        className="text-xs text-[#004258] hover:underline cursor-pointer"
                      >
                        Cancelar edição
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-3 border border-slate-200 rounded-md">
                    <input
                      type="text"
                      value={diNumerador}
                      onChange={(e) => setDiNumerador(e.target.value)}
                      placeholder="Numerador (ex: 4.1.)"
                      className="col-span-3 px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
                    />
                    <select
                      value={diNumItem}
                      onChange={(e) => setDiNumItem(Number(e.target.value))}
                      className="col-span-5 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
                    >
                      {sortedTipoItens.map((ti) => (
                        <option key={ti.codItem} value={ti.codItem}>
                          {ti.descitem} ({ti.codItem})
                        </option>
                      ))}
                    </select>
                    <label className="col-span-2 inline-flex items-center gap-1 text-xs">
                      <input
                        type="checkbox"
                        checked={diEditavel}
                        onChange={(e) => setDiEditavel(e.target.checked)}
                      />
                      Editável
                    </label>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!diNumerador.trim()) return;
                        if (editingDiId && onUpdateDemandaItem) {
                          await onUpdateDemandaItem(activeDemanda.demanda, editingDiId, {
                            numerador: diNumerador.trim(),
                            numitem: diNumItem,
                            editavel: diEditavel,
                          });
                          setEditingDiId(null);
                        } else {
                          await onCreateDemandaItem(activeDemanda.demanda, {
                            codTipo: activeDemanda.tipo,
                            numerador: diNumerador.trim(),
                            numitem: diNumItem,
                            editavel: diEditavel,
                          });
                        }
                        setDiNumerador('');
                      }}
                      className="col-span-2 py-1.5 text-xs font-medium text-white bg-[#004258] rounded cursor-pointer"
                    >
                      {editingDiId ? 'Atualizar' : 'Adicionar'}
                    </button>
                  </div>

                  <div className="border border-slate-200 rounded-md divide-y divide-slate-100">
                    {activeDemandaItems.map((item) => {
                      const cat = db.tipoItens.find((ti) => ti.codItem === item.numitem);
                      const isEditingRow = editingDiId === item.id;
                      return (
                        <div
                          key={item.id}
                          className={`px-3 py-2 text-xs flex items-center justify-between gap-2 ${
                            isEditingRow ? 'bg-[#004258]/10' : ''
                          }`}
                        >
                          <div>
                            <span className="font-mono font-semibold text-[#004258] mr-2">
                              {item.numerador}
                            </span>
                            <span>{cat?.descitem || item.numitem}</span>
                            <span className="ml-2 text-slate-400">
                              ({item.editavel ? 'Editável' : 'Automático'})
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {onUpdateDemandaItem && (
                              <button
                                type="button"
                                title="Editar item da demanda"
                                onClick={() => {
                                  setEditingDiId(item.id);
                                  setDiNumerador(item.numerador);
                                  setDiNumItem(item.numitem);
                                  setDiEditavel(item.editavel);
                                }}
                                className="p-1 text-slate-400 hover:text-[#004258] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              title="Remover item"
                              onClick={() => onDeleteDemandaItem(activeDemanda.demanda, item.id)}
                              className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'delegados' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-6 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-semibold uppercase text-slate-600">
                    Autoridades Requisitantes (A–Z)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelDelId(null);
                      setDelNome('');
                    }}
                    className="text-xs text-[#004258] hover:underline cursor-pointer"
                  >
                    + Nova Autoridade
                  </button>
                </div>
                <div className="border border-slate-200 rounded-md divide-y divide-slate-100 max-h-72 overflow-y-auto">
                  {sortedDelegados.map((d) => (
                    <button
                      key={d.coddelegado}
                      type="button"
                      onClick={() => {
                        setSelDelId(d.coddelegado);
                        setDelNome(d.nomeDelegado);
                        setDelDelegacia(d.delegacia);
                        setDelCargo(d.cargodelegado);
                        setDelArtigo(d.artigodelegado);
                      }}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
                    >
                      <div className="font-semibold text-slate-800">{d.nomeDelegado}</div>
                      <div className="text-slate-500">
                        {db.cargos.find((c) => c.codCargo === d.cargodelegado)?.nomeCargo} ·{' '}
                        {db.delegacias.find((o) => o.coddelegacia === d.delegacia)?.nomedelegacia}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-6 space-y-4">
                <div className="space-y-2.5 border border-slate-200 rounded-md p-3.5">
                  <div className="text-xs font-semibold text-slate-700">
                    {selDelId ? 'Editar Autoridade' : 'Nova Autoridade'}
                  </div>
                  <input
                    type="text"
                    value={delNome}
                    onChange={(e) => setDelNome(e.target.value)}
                    placeholder="Nome completo (ex: Dr. Fulano de Tal)"
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={delDelegacia}
                      onChange={(e) => setDelDelegacia(Number(e.target.value))}
                      className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                    >
                      {sortedDelegacias.map((o) => (
                        <option key={o.coddelegacia} value={o.coddelegacia}>
                          {o.nomedelegacia}
                        </option>
                      ))}
                    </select>
                    <select
                      value={delCargo}
                      onChange={(e) => setDelCargo(Number(e.target.value))}
                      className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                    >
                      {sortedCargos.map((c) => (
                        <option key={c.codCargo} value={c.codCargo}>
                          {c.nomeCargo}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3 text-xs">
                      <span>Artigo:</span>
                      <label className="inline-flex items-center gap-1">
                        <input
                          type="radio"
                          checked={delArtigo === 'o'}
                          onChange={() => setDelArtigo('o')}
                        />
                        o (Masculino)
                      </label>
                      <label className="inline-flex items-center gap-1">
                        <input
                          type="radio"
                          checked={delArtigo === 'a'}
                          onChange={() => setDelArtigo('a')}
                        />
                        a (Feminino)
                      </label>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!delNome.trim()) return;
                        const payload = {
                          nomeDelegado: delNome.trim(),
                          delegacia: delDelegacia,
                          cargodelegado: delCargo,
                          artigodelegado: delArtigo,
                        };
                        if (selDelId) {
                          await onUpdateDelegado(selDelId, payload);
                        } else {
                          await onCreateDelegado(payload);
                        }
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-[#004258] rounded cursor-pointer"
                    >
                      Salvar
                    </button>
                  </div>
                </div>

                {/* Cargos (FCargo) */}
                <div className="space-y-2 border border-slate-200 rounded-md p-3.5 bg-slate-50">
                  <div className="text-xs font-semibold text-slate-700">Cadastrar Novo Cargo (FCargo)</div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCargoNome}
                      onChange={(e) => setNewCargoNome(e.target.value)}
                      placeholder="Ex: Delegado Titular"
                      className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!newCargoNome.trim()) return;
                        await onCreateCargo({ nomeCargo: newCargoNome.trim() });
                        setNewCargoNome('');
                      }}
                      className="px-3 py-1.5 text-xs font-medium bg-slate-800 text-white rounded-md cursor-pointer"
                    >
                      Adicionar Cargo
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'delegacias' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-6 border border-slate-200 rounded-md divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {sortedDelegacias.map((o) => (
                  <button
                    key={o.coddelegacia}
                    type="button"
                    onClick={() => {
                      setSelOrgId(o.coddelegacia);
                      setOrgNome(o.nomedelegacia);
                      setOrgArtigo(o.artigo);
                    }}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer flex justify-between"
                  >
                    <span>{o.nomedelegacia}</span>
                    <span className="text-slate-400">artigo ({o.artigo})</span>
                  </button>
                ))}
              </div>
              <div className="lg:col-span-6 space-y-3">
                <div className="flex justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    {selOrgId ? 'Editar Órgão' : 'Novo Órgão / Delegacia (Fdelegacia)'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelOrgId(null);
                      setOrgNome('');
                    }}
                    className="text-xs text-[#004258] hover:underline cursor-pointer"
                  >
                    + Novo
                  </button>
                </div>
                <input
                  type="text"
                  value={orgNome}
                  onChange={(e) => setOrgNome(e.target.value)}
                  placeholder="Nome do órgão requisitante"
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                />
                <div className="flex items-center gap-4 text-xs">
                  <span>Artigo gramatical:</span>
                  <label className="inline-flex items-center gap-1">
                    <input
                      type="radio"
                      checked={orgArtigo === 'a'}
                      onChange={() => setOrgArtigo('a')}
                    />
                    a (ex: a 1ª Delegacia)
                  </label>
                  <label className="inline-flex items-center gap-1">
                    <input
                      type="radio"
                      checked={orgArtigo === 'o'}
                      onChange={() => setOrgArtigo('o')}
                    />
                    o (ex: o Instituto)
                  </label>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    if (!orgNome.trim()) return;
                    if (selOrgId) {
                      await onUpdateDelegacia(selOrgId, {
                        nomedelegacia: orgNome.trim(),
                        artigo: orgArtigo,
                      });
                    } else {
                      await onCreateDelegacia({
                        nomedelegacia: orgNome.trim(),
                        artigo: orgArtigo,
                      });
                    }
                  }}
                  className="px-4 py-1.5 text-xs font-medium text-white bg-[#004258] rounded-md cursor-pointer"
                >
                  Salvar Órgão
                </button>
              </div>
            </div>
          )}

          {tab === 'usuarios' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-4 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-semibold uppercase text-slate-600">
                    Peritos Cadastrados (A–Z)
                  </span>
                  <button
                    type="button"
                    onClick={() => loadUserIntoForm(null)}
                    className="inline-flex items-center gap-1 text-xs text-[#004258] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Novo
                  </button>
                </div>
                <div className="border border-slate-200 rounded-md divide-y divide-slate-100 max-h-96 overflow-y-auto">
                  {sortedUsuarios.map((u) => {
                    const isConfirming = confirmDeleteUserCod === u.codUsuario;
                    const isOnlyUser = db.usuarios.length <= 1;
                    return (
                      <div
                        key={u.codUsuario}
                        className={`px-3 py-2 text-xs transition-colors ${
                          editingUserCod === u.codUsuario
                            ? 'bg-[#004258]/10 font-semibold'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => loadUserIntoForm(u)}
                            className="flex-1 text-left cursor-pointer min-w-0"
                          >
                            <div className="truncate">{u.nomeUsuario}</div>
                            <div className="font-mono text-slate-500 font-normal">
                              Mat. {u.codUsuario}
                            </div>
                          </button>
                          <button
                            type="button"
                            disabled={isOnlyUser || deletingUser}
                            onClick={() =>
                              setConfirmDeleteUserCod(
                                isConfirming ? null : u.codUsuario
                              )
                            }
                            title={
                              isOnlyUser
                                ? 'Não é possível excluir o único perito cadastrado'
                                : `Excluir perito ${u.nomeUsuario}`
                            }
                            className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 disabled:pointer-events-none cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {isConfirming && (
                          <div className="mt-2 pt-2 border-t border-red-200 flex items-center justify-between gap-2 bg-red-50/80 px-2 py-1.5 rounded">
                            <span className="text-[11px] font-medium text-red-800">
                              Confirmar exclusão?
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={deletingUser}
                                onClick={() => void handleConfirmDeleteUser(u.codUsuario)}
                                className="px-2 py-0.5 text-[11px] font-medium bg-red-600 hover:bg-red-700 text-white rounded cursor-pointer disabled:opacity-50"
                              >
                                {deletingUser ? 'Excluindo...' : 'Excluir'}
                              </button>
                              <button
                                type="button"
                                disabled={deletingUser}
                                onClick={() => setConfirmDeleteUserCod(null)}
                                className="px-2 py-0.5 text-[11px] font-medium bg-white border border-slate-300 text-slate-700 rounded hover:bg-slate-50 cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-8 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    disabled={Boolean(editingUserCod)}
                    value={uCod}
                    onChange={(e) => setUCod(e.target.value)}
                    placeholder="Matrícula"
                    className="px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                  />
                  <input
                    type="text"
                    value={uNome}
                    onChange={(e) => setUNome(e.target.value)}
                    placeholder="Nome do Perito"
                    className="sm:col-span-2 px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  <input
                    type="text"
                    value={uCargo}
                    onChange={(e) => setUCargo(e.target.value)}
                    placeholder="Cargo"
                    className="sm:col-span-2 px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                  />
                  <select
                    value={uArtigo}
                    onChange={(e) => setUArtigo(e.target.value as 'o' | 'a')}
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                  >
                    <option value="o">Artigo: o</option>
                    <option value="a">Artigo: a</option>
                  </select>
                  <input
                    type="number"
                    value={uLacre}
                    onChange={(e) => setULacre(e.target.value)}
                    placeholder="Último Lacre"
                    className="px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                  />
                  <select
                    aria-label="Tamanho da fonte do chat"
                    value={uChatFontSize}
                    onChange={(e) => setUChatFontSize(Number(e.target.value))}
                    title="Tamanho da fonte do chat com IA (Times New Roman)"
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                  >
                    {[8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18].map((sz) => (
                      <option key={sz} value={sz}>
                        Chat: {sz} pt
                      </option>
                    ))}
                  </select>
                </div>

                {/* Diretório de Armazenamento de Fotografias */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold text-slate-700">
                      Diretório Padrão das Fotografias
                    </label>
                    {photoDirLinkedName && (
                      <span className="text-[11px] font-mono text-emerald-700">
                        Pasta vinculada: {photoDirLinkedName}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={uDiretorioFotos}
                      onChange={(e) => setUDiretorioFotos(e.target.value)}
                      placeholder="Ex: C:\Pericia\Fotografias (ou vincule a pasta ao lado)"
                      className="flex-1 min-w-[200px] px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                    />
                    <button
                      type="button"
                      onClick={() => void handlePickPhotoFolder()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#004258] bg-white hover:bg-slate-100 border border-slate-300 rounded-md cursor-pointer whitespace-nowrap"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      Selecionar Pasta
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleOpenPhotoExplorer()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-md cursor-pointer whitespace-nowrap"
                    >
                      Abrir Pasta
                    </button>
                    <input
                      ref={folderPickerFallbackRef}
                      type="file"
                      {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
                      multiple
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const first = e.target.files?.[0];
                        if (first) {
                          const rel = (first as File & { webkitRelativePath?: string }).webkitRelativePath || '';
                          const folder = rel.split('/')[0] || first.name;
                          setPhotoDirLinkedName(folder);
                          setUDiretorioFotos((prev) => prev.trim() || folder);
                          onNotify?.(`Pasta "${folder}" selecionada (${e.target.files?.length || 0} arquivo(s)).`);
                        }
                        e.target.value = '';
                      }}
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={openFolderAfterSave}
                      onChange={(e) => setOpenFolderAfterSave(e.target.checked)}
                      className="rounded border-slate-300 text-[#004258]"
                    />
                    Abrir pasta de fotografias no gerenciador de arquivos após salvar cadastro
                  </label>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Preâmbulo Padrão (Introdução)
                  </label>
                  <textarea
                    value={uIntro}
                    onChange={(e) => setUIntro(e.target.value)}
                    rows={3}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Histórico Base (fallback)
                  </label>
                  <textarea
                    value={uHist}
                    onChange={(e) => setUHist(e.target.value)}
                    rows={2}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Conclusão Padrão
                  </label>
                  <textarea
                    value={uConc}
                    onChange={(e) => setUConc(e.target.value)}
                    rows={2}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <input
                    type="password"
                    value={uSenha}
                    onChange={(e) => setUSenha(e.target.value)}
                    placeholder={
                      editingUserCod ? 'Nova senha (opcional)' : 'Senha inicial (padrão 1234)'
                    }
                    className="w-60 px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    {editingUserCod &&
                      (confirmDeleteUserCod === editingUserCod ? (
                        <div className="inline-flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-md px-2.5 py-1">
                          <span className="text-[11px] font-medium text-red-800">
                            Excluir este perito?
                          </span>
                          <button
                            type="button"
                            disabled={deletingUser}
                            onClick={() => void handleConfirmDeleteUser(editingUserCod)}
                            className="px-2 py-0.5 text-[11px] font-medium bg-red-600 hover:bg-red-700 text-white rounded cursor-pointer disabled:opacity-50"
                          >
                            {deletingUser ? 'Excluindo...' : 'Confirmar'}
                          </button>
                          <button
                            type="button"
                            disabled={deletingUser}
                            onClick={() => setConfirmDeleteUserCod(null)}
                            className="px-2 py-0.5 text-[11px] font-medium bg-white border border-slate-300 text-slate-700 rounded hover:bg-slate-50 cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={db.usuarios.length <= 1 || deletingUser}
                          onClick={() => setConfirmDeleteUserCod(editingUserCod)}
                          title={
                            db.usuarios.length <= 1
                              ? 'Não é possível excluir o único perito cadastrado'
                              : 'Excluir perito selecionado'
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-md cursor-pointer disabled:opacity-40 disabled:pointer-events-none"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Excluir Perito
                        </button>
                      ))}
                    <button
                      type="button"
                      onClick={async () => {
                        if (!uCod.trim() || !uNome.trim()) return;
                        const payload: Usuario & { password?: string } = {
                          codUsuario: uCod.trim(),
                          nomeUsuario: uNome.trim(),
                          cargoUsuario: uCargo.trim(),
                          artigoUsuario: uArtigo,
                          setorusuario: uSetor,
                          introducao: uIntro,
                          historico: uHist,
                          conclusao: uConc,
                          lacre: Number(uLacre) || 0,
                          diretorio: 'C:\\pericia\\laudos\\',
                          diretorioFotos: uDiretorioFotos.trim(),
                          chatFontSize: uChatFontSize,
                          ...(uSenha.trim() ? { password: uSenha.trim() } : {}),
                        };
                        if (editingUserCod) {
                          await onUpdateUsuario(editingUserCod, payload);
                        } else {
                          await onCreateUsuario(payload);
                        }
                        setUSenha('');
                        if (openFolderAfterSave) {
                          await handleOpenPhotoExplorer();
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-[#004258] rounded-md cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" /> Salvar Perfil
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
