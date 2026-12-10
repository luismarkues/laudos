import type {
  CroquiAssetsBundle,
  CroquiCustomSymbol,
  CroquiProjectState,
  CrossTextHit,
  Dano,
  Demanda,
  DemandaItem,
  DemandaPergunta,
  ForensicDatabase,
  GaleriaFoto,
  GaleriaPasta,
  Objeto,
  SearchHit,
  VehicleCustomImageMap,
  Veiculo,
  YearShardInfo,
} from '../types/forensic';
import {
  buildDefaultItemsForDemanda,
  compareDemandasPriority,
  compareNumerador,
  normalizeDemandaCode,
} from './forensicUtils';
import { createInitialModelosDocumento, createInitialSeed, sha256Hex } from './seedData';

export interface NextIds {
  demandaItem: number;
  demandaPergunta: number;
  objeto: number;
  veiculo: number;
  dano: number;
  galeriaPasta: number;
  galeriaFoto: number;
}

export interface SharedCatalogs {
  setores: ForensicDatabase['setores'];
  cargos: ForensicDatabase['cargos'];
  delegacias: ForensicDatabase['delegacias'];
  delegados: ForensicDatabase['delegados'];
  documentos: ForensicDatabase['documentos'];
  procedimentos: ForensicDatabase['procedimentos'];
  usuarios: ForensicDatabase['usuarios'];
  tipos: ForensicDatabase['tipos'];
  tipoItens: ForensicDatabase['tipoItens'];
  relTipoItens: ForensicDatabase['relTipoItens'];
  modItens: ForensicDatabase['modItens'];
  modPerguntas: ForensicDatabase['modPerguntas'];
  respostas: ForensicDatabase['respostas'];
  perguntaRespostas: ForensicDatabase['perguntaRespostas'];
  modObjetos: ForensicDatabase['modObjetos'];
  modelosDocumento: ForensicDatabase['modelosDocumento'];
}

export interface StoredDemandaDoc extends Demanda {
  ownerUid: string;
  year: string;
  itens: DemandaItem[];
  perguntas: DemandaPergunta[];
  objetos: Objeto[];
  veiculos: Veiculo[];
  danos: Dano[];
  galeriaPastas: GaleriaPasta[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserWorkspaceMeta {
  uid: string;
  email: string;
  displayName: string;
  activeYear: string;
  selectedPeritoCod: string;
  seeded: boolean;
  nextIds: NextIds;
  yearCounts: Record<string, number>;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CatalogKey = 'core' | 'delegados' | 'tipos' | 'modelos' | 'usuarios';

export function hashPasswordClient(password: string): string {
  return sha256Hex(password);
}

const sortPt = (a: string, b: string) =>
  String(a || '').localeCompare(String(b || ''), 'pt-BR', { sensitivity: 'base' });

export function sanitizeDb(data: ForensicDatabase): ForensicDatabase {
  return {
    ...data,
    setores: [...data.setores].sort((a, b) => sortPt(a.descsetor, b.descsetor)),
    cargos: [...data.cargos].sort((a, b) => sortPt(a.nomeCargo, b.nomeCargo)),
    delegacias: [...data.delegacias].sort((a, b) => sortPt(a.nomedelegacia, b.nomedelegacia)),
    delegados: [...data.delegados].sort((a, b) => sortPt(a.nomeDelegado, b.nomeDelegado)),
    documentos: [...data.documentos].sort((a, b) => sortPt(a.nomedocumento, b.nomedocumento)),
    procedimentos: [...data.procedimentos].sort((a, b) =>
      sortPt(a.nomeprocedimento, b.nomeprocedimento)
    ),
    usuarios: [...data.usuarios]
      .sort((a, b) => sortPt(a.nomeUsuario, b.nomeUsuario))
      .map(({ senhausuario: _removed, ...rest }) => rest),
    tipos: [...data.tipos].sort((a, b) => sortPt(a.descricao, b.descricao)),
    tipoItens: [...data.tipoItens].sort((a, b) => sortPt(a.descitem, b.descitem)),
    relTipoItens: [...data.relTipoItens].sort((a, b) =>
      compareNumerador(a.numerador, b.numerador)
    ),
    modItens: [...data.modItens].sort((a, b) => sortPt(a.textmod, b.textmod)),
    modPerguntas: [...data.modPerguntas].sort((a, b) => sortPt(a.tpergunta, b.tpergunta)),
    respostas: [...data.respostas].sort((a, b) => sortPt(a.descresposta, b.descresposta)),
    modObjetos: [...data.modObjetos].sort((a, b) => sortPt(a.descricao, b.descricao)),
    modelosDocumento: [...data.modelosDocumento].sort((a, b) => sortPt(a.nome, b.nome)),
    demandas: [...data.demandas].sort(compareDemandasPriority),
    demandaItens: [...data.demandaItens].sort((a, b) =>
      compareNumerador(a.numerador, b.numerador)
    ),
  };
}

export function allocateIdInMeta(meta: UserWorkspaceMeta, key: keyof NextIds): number {
  const id = meta.nextIds[key] || 1;
  meta.nextIds[key] = id + 1;
  return id;
}

function parseFourDigitYear(value?: string): string | null {
  if (!value) return null;
  const match = /(?:19|20)\d{2}/.exec(value);
  return match ? match[0] : null;
}

export function extractYearFromDtPericia(
  dtatendimento?: string,
  fallback?: { dtrecebimento?: string; dtdocumento?: string }
): string {
  return (
    parseFourDigitYear(dtatendimento) ||
    parseFourDigitYear(fallback?.dtrecebimento) ||
    parseFourDigitYear(fallback?.dtdocumento) ||
    'sem-data'
  );
}

export function sanitizeYearKey(year: string): string {
  const clean = year.trim();
  if (/^\d{4}$/.test(clean)) return clean;
  if (clean === 'sem-data') return 'sem-data';
  return String(new Date().getFullYear());
}

function trunc(val: unknown, maxLen: number): string {
  return String(val ?? '').slice(0, maxLen);
}

export async function compressImageIfNeeded(dataUrl: string): Promise<string> {
  if (dataUrl.length <= 650000 || typeof Image === 'undefined' || typeof document === 'undefined') {
    return trunc(dataUrl, 850000);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1400;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(trunc(dataUrl, 850000));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      let compressed = canvas.toDataURL('image/jpeg', 0.8);
      if (compressed.length > 780000) {
        compressed = canvas.toDataURL('image/jpeg', 0.62);
      }
      resolve(trunc(compressed, 850000));
    };
    img.onerror = () => resolve(trunc(dataUrl, 850000));
    img.src = dataUrl;
  });
}

const IDB_NAME = 'PericiaCrimLocalPermanentDB';
const IDB_VERSION = 2;

const STORE_META = 'meta';
const STORE_CATALOGS = 'catalogs';
const STORE_DEMANDAS = 'demandas';
const STORE_FOTOS = 'fotos';
const STORE_HANDLES = 'handles';
const STORE_CROQUI_PROJECTS = 'croquiProjects';
const STORE_CROQUI_ASSETS = 'croquiAssets';

const META_KEY = 'workspace';
const CROQUI_ASSETS_KEY = 'bundle';
const HANDLE_KEY = 'localBackupFile';
const PHOTO_DIR_HANDLE_KEY = 'photoStorageDirectory';

interface FileSystemWritableLike {
  write: (data: string) => Promise<void>;
  close: () => Promise<void>;
}

interface FileSystemFileHandleLike {
  kind?: 'file' | 'directory';
  name: string;
  getFile: () => Promise<File>;
  createWritable: () => Promise<FileSystemWritableLike>;
  queryPermission?: (opts: { mode: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (opts: { mode: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
}

interface FileSystemDirectoryHandleLike {
  kind: 'directory';
  name: string;
  values: () => AsyncIterable<FileSystemFileHandleLike | FileSystemDirectoryHandleLike>;
  queryPermission?: (opts: { mode: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (opts: { mode: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
}

interface WindowWithFilePicker extends Window {
  showSaveFilePicker?: (opts?: {
    suggestedName?: string;
    types?: Array<{ description: string; accept: Record<string, string[]> }>;
  }) => Promise<FileSystemFileHandleLike>;
  showOpenFilePicker?: (opts?: {
    multiple?: boolean;
    types?: Array<{ description: string; accept: Record<string, string[]> }>;
  }) => Promise<FileSystemFileHandleLike[]>;
  showDirectoryPicker?: (opts?: {
    mode?: 'read' | 'readwrite';
    startIn?: FileSystemDirectoryHandleLike | string;
  }) => Promise<FileSystemDirectoryHandleLike>;
}

let dbPromise: Promise<IDBDatabase> | null = null;
let persistenceRequested = false;

let localMetaCache: UserWorkspaceMeta | null = null;
let localCatalogsCache: SharedCatalogs | null = null;
let localDemandasCache = new Map<string, StoredDemandaDoc>();
let localFotosCache = new Map<string, GaleriaFoto[]>();
let localLoadedAll = false;

export function resetLocalSessionCache(): void {
  localMetaCache = null;
  localCatalogsCache = null;
  localDemandasCache.clear();
  localFotosCache.clear();
  localLoadedAll = false;
}

function requestPersistentStorageOnce(): void {
  if (persistenceRequested) return;
  persistenceRequested = true;
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => {
        // Ignore browsers that decline without prompt
      });
    }
  } catch {
    // ignore
  }
}

function openLocalIdb(): Promise<IDBDatabase> {
  requestPersistentStorageOnce();
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB não disponível neste navegador.'));
      return;
    }

    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const idb = req.result;
      if (!idb.objectStoreNames.contains(STORE_META)) {
        idb.createObjectStore(STORE_META);
      }
      if (!idb.objectStoreNames.contains(STORE_CATALOGS)) {
        idb.createObjectStore(STORE_CATALOGS);
      }
      if (!idb.objectStoreNames.contains(STORE_DEMANDAS)) {
        idb.createObjectStore(STORE_DEMANDAS, { keyPath: 'demanda' });
      }
      if (!idb.objectStoreNames.contains(STORE_FOTOS)) {
        idb.createObjectStore(STORE_FOTOS, { keyPath: 'demanda' });
      }
      if (!idb.objectStoreNames.contains(STORE_HANDLES)) {
        idb.createObjectStore(STORE_HANDLES);
      }
      if (!idb.objectStoreNames.contains(STORE_CROQUI_PROJECTS)) {
        idb.createObjectStore(STORE_CROQUI_PROJECTS, { keyPath: 'demanda' });
      }
      if (!idb.objectStoreNames.contains(STORE_CROQUI_ASSETS)) {
        idb.createObjectStore(STORE_CROQUI_ASSETS);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Falha ao abrir banco local IndexedDB.'));
  });

  return dbPromise;
}

function idbGet<T>(storeName: string, key: IDBValidKey): Promise<T | undefined> {
  return openLocalIdb().then(
    (idb) =>
      new Promise<T | undefined>((resolve, reject) => {
        const tx = idb.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result as T | undefined);
        req.onerror = () => reject(req.error);
      })
  );
}

function idbGetAll<T>(storeName: string): Promise<T[]> {
  return openLocalIdb().then(
    (idb) =>
      new Promise<T[]>((resolve, reject) => {
        const tx = idb.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const req = store.getAll();
        req.onsuccess = () => resolve((req.result as T[]) || []);
        req.onerror = () => reject(req.error);
      })
  );
}

function idbPut(storeName: string, value: unknown, key?: IDBValidKey): Promise<void> {
  return openLocalIdb().then(
    (idb) =>
      new Promise<void>((resolve, reject) => {
        const tx = idb.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        if (key !== undefined) store.put(value, key);
        else store.put(value);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      })
  );
}

function idbDelete(storeName: string, key: IDBValidKey): Promise<void> {
  return openLocalIdb().then(
    (idb) =>
      new Promise<void>((resolve, reject) => {
        const tx = idb.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      })
  );
}

function idbClear(storeName: string): Promise<void> {
  return openLocalIdb().then(
    (idb) =>
      new Promise<void>((resolve, reject) => {
        const tx = idb.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      })
  );
}

function sortYearsDesc(years: string[]): string[] {
  return [...years].sort((a, b) => {
    if (a === 'sem-data') return 1;
    if (b === 'sem-data') return -1;
    return Number(b) - Number(a);
  });
}

function resolveDefaultYearFromCounts(yearCounts: Record<string, number>): string {
  const currentYear = String(new Date().getFullYear());
  const numericYears = sortYearsDesc(
    Object.keys(yearCounts).filter((y) => y !== 'sem-data')
  );
  if (numericYears.includes(currentYear) && (yearCounts[currentYear] || 0) > 0) {
    return currentYear;
  }
  if (numericYears.length > 0) return numericYears[0];
  if (yearCounts['sem-data'] !== undefined) return 'sem-data';
  return currentYear;
}

export function computeLocalYearCountsFromDemandas(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const d of localDemandasCache.values()) {
    const y = sanitizeYearKey(d.year);
    counts[y] = (counts[y] || 0) + 1;
  }
  return counts;
}

function buildCatalogPartitionData(key: CatalogKey, cad: SharedCatalogs): Record<string, unknown> {
  if (key === 'core') {
    return {
      setores: cad.setores,
      cargos: cad.cargos,
      documentos: cad.documentos,
      procedimentos: cad.procedimentos,
    };
  }
  if (key === 'delegados') {
    return {
      delegacias: cad.delegacias,
      delegados: cad.delegados,
    };
  }
  if (key === 'tipos') {
    return {
      tipos: cad.tipos,
      tipoItens: cad.tipoItens,
      relTipoItens: cad.relTipoItens,
    };
  }
  if (key === 'modelos') {
    return {
      modItens: cad.modItens,
      modPerguntas: cad.modPerguntas,
      respostas: cad.respostas,
      perguntaRespostas: cad.perguntaRespostas,
      modObjetos: cad.modObjetos,
      modelosDocumento: cad.modelosDocumento,
    };
  }
  return {
    usuarios: cad.usuarios,
  };
}

function defaultCatalogsFromSeed(): SharedCatalogs {
  const seed = createInitialSeed();
  return {
    setores: seed.setores,
    cargos: seed.cargos,
    delegacias: seed.delegacias,
    delegados: seed.delegados,
    documentos: seed.documentos,
    procedimentos: seed.procedimentos,
    usuarios: seed.usuarios,
    tipos: seed.tipos,
    tipoItens: seed.tipoItens,
    relTipoItens: seed.relTipoItens,
    modItens: seed.modItens,
    modPerguntas: seed.modPerguntas,
    respostas: seed.respostas,
    perguntaRespostas: seed.perguntaRespostas,
    modObjetos: seed.modObjetos,
    modelosDocumento: seed.modelosDocumento,
  };
}

function splitFullDbToLocalDocs(full: ForensicDatabase): {
  catalogs: SharedCatalogs;
  demandas: StoredDemandaDoc[];
  fotosByDemanda: Map<string, GaleriaFoto[]>;
  nextIds: NextIds;
  yearCounts: Record<string, number>;
} {
  const catalogs: SharedCatalogs = {
    setores: full.setores || [],
    cargos: full.cargos || [],
    delegacias: full.delegacias || [],
    delegados: full.delegados || [],
    documentos: full.documentos || [],
    procedimentos: full.procedimentos || [],
    usuarios: full.usuarios || [],
    tipos: full.tipos || [],
    tipoItens: full.tipoItens || [],
    relTipoItens: full.relTipoItens || [],
    modItens: full.modItens || [],
    modPerguntas: full.modPerguntas || [],
    respostas: full.respostas || [],
    perguntaRespostas: full.perguntaRespostas || [],
    modObjetos: full.modObjetos || [],
    modelosDocumento: Array.isArray(full.modelosDocumento)
      ? full.modelosDocumento
      : createInitialModelosDocumento(),
  };

  const nextIds: NextIds = {
    demandaItem: 1,
    demandaPergunta: 1,
    objeto: 1,
    veiculo: 1,
    dano: 1,
    galeriaPasta: 1,
    galeriaFoto: 1,
  };

  for (const i of full.demandaItens || []) nextIds.demandaItem = Math.max(nextIds.demandaItem, i.id + 1);
  for (const p of full.demandaPerguntas || [])
    nextIds.demandaPergunta = Math.max(nextIds.demandaPergunta, p.id + 1);
  for (const o of full.objetos || []) nextIds.objeto = Math.max(nextIds.objeto, o.codobjeto + 1);
  for (const v of full.veiculos || []) nextIds.veiculo = Math.max(nextIds.veiculo, v.ordemveiculo + 1);
  for (const d of full.danos || []) nextIds.dano = Math.max(nextIds.dano, d.ordDanos + 1);
  for (const gp of full.galeriaPastas || [])
    nextIds.galeriaPasta = Math.max(nextIds.galeriaPasta, gp.id + 1);
  for (const gf of full.galeriaFotos || [])
    nextIds.galeriaFoto = Math.max(nextIds.galeriaFoto, gf.id + 1);

  const itemsByDemanda = new Map<string, DemandaItem[]>();
  for (const item of full.demandaItens || []) {
    const normCode = normalizeDemandaCode(item.demanda) || item.demanda;
    const arr = itemsByDemanda.get(normCode) || [];
    arr.push({ ...item, demanda: normCode });
    itemsByDemanda.set(normCode, arr);
  }

  const pergByDemanda = new Map<string, DemandaPergunta[]>();
  for (const p of full.demandaPerguntas || []) {
    const arr = pergByDemanda.get(p.demanda) || [];
    arr.push(p);
    pergByDemanda.set(p.demanda, arr);
  }

  const objByDemanda = new Map<string, Objeto[]>();
  for (const o of full.objetos || []) {
    const arr = objByDemanda.get(o.demanda) || [];
    arr.push(o);
    objByDemanda.set(o.demanda, arr);
  }

  const veicByDemanda = new Map<string, Veiculo[]>();
  const veicToDemanda = new Map<number, string>();
  for (const v of full.veiculos || []) {
    veicToDemanda.set(v.ordemveiculo, v.demandaveiculo);
    const arr = veicByDemanda.get(v.demandaveiculo) || [];
    arr.push(v);
    veicByDemanda.set(v.demandaveiculo, arr);
  }

  const danosByDemanda = new Map<string, Dano[]>();
  for (const dn of full.danos || []) {
    const demCode = veicToDemanda.get(dn.codVeiculo);
    if (!demCode) continue;
    const arr = danosByDemanda.get(demCode) || [];
    arr.push(dn);
    danosByDemanda.set(demCode, arr);
  }

  const pastasByDemanda = new Map<string, GaleriaPasta[]>();
  for (const gp of full.galeriaPastas || []) {
    const arr = pastasByDemanda.get(gp.demanda) || [];
    arr.push(gp);
    pastasByDemanda.set(gp.demanda, arr);
  }

  const fotosByDemanda = new Map<string, GaleriaFoto[]>();
  for (const gf of full.galeriaFotos || []) {
    const arr = fotosByDemanda.get(gf.demanda) || [];
    arr.push(gf);
    fotosByDemanda.set(gf.demanda, arr);
  }

  const yearCounts: Record<string, number> = {};
  const demandas: StoredDemandaDoc[] = (full.demandas || []).map((d) => {
    const y = extractYearFromDtPericia(d.dtatendimento, {
      dtrecebimento: d.dtrecebimento,
      dtdocumento: d.dtdocumento,
    });
    yearCounts[y] = (yearCounts[y] || 0) + 1;
    const normCode = normalizeDemandaCode(d.demanda) || d.demanda;
    const existingItens =
      itemsByDemanda.get(normCode) || itemsByDemanda.get(d.demanda) || [];
    const resolvedItens =
      existingItens.length > 0
        ? existingItens.map((it) => ({ ...it, demanda: d.demanda }))
        : buildDefaultItemsForDemanda({
            demandaCode: d.demanda,
            tipoId: d.tipo,
            modalidade: d.modalidade,
            relTipoItens: catalogs.relTipoItens,
            tipoItens: catalogs.tipoItens,
            allocateId: () => nextIds.demandaItem++,
          });
    return {
      ...d,
      ownerUid: 'local',
      year: y,
      itens: resolvedItens,
      perguntas: pergByDemanda.get(d.demanda) || [],
      objetos: objByDemanda.get(d.demanda) || [],
      veiculos: veicByDemanda.get(d.demanda) || [],
      danos: danosByDemanda.get(d.demanda) || [],
      galeriaPastas: pastasByDemanda.get(d.demanda) || [],
    };
  });

  return { catalogs, demandas, fotosByDemanda, nextIds, yearCounts };
}

export async function ensureLocalWorkspace(forceReload = false): Promise<{
  meta: UserWorkspaceMeta;
  catalogs: SharedCatalogs;
}> {
  if (!forceReload && localMetaCache && localCatalogsCache) {
    return { meta: localMetaCache, catalogs: localCatalogsCache };
  }

  const existingMeta = await idbGet<UserWorkspaceMeta>(STORE_META, META_KEY);
  if (!existingMeta || !existingMeta.seeded) {
    const initial = createInitialSeed();
    const parsed = splitFullDbToLocalDocs(initial);
    const defaultYear = resolveDefaultYearFromCounts(parsed.yearCounts);

    const newMeta: UserWorkspaceMeta = {
      uid: 'local',
      email: 'local@computador',
      displayName: 'Banco Local Permanente',
      activeYear: defaultYear,
      selectedPeritoCod: initial.usuarios[0]?.codUsuario || '',
      seeded: true,
      nextIds: parsed.nextIds,
      yearCounts: parsed.yearCounts,
    };

    const catalogKeys: CatalogKey[] = ['core', 'delegados', 'tipos', 'modelos', 'usuarios'];
    await Promise.all([
      idbPut(STORE_META, newMeta, META_KEY),
      ...catalogKeys.map((key) =>
        idbPut(STORE_CATALOGS, buildCatalogPartitionData(key, parsed.catalogs), key)
      ),
      ...parsed.demandas.map((d) => idbPut(STORE_DEMANDAS, d)),
    ]);

    localMetaCache = newMeta;
    localCatalogsCache = parsed.catalogs;
    localDemandasCache = new Map(parsed.demandas.map((d) => [d.demanda, d]));
    localLoadedAll = true;
    return { meta: newMeta, catalogs: parsed.catalogs };
  }

  const merged = defaultCatalogsFromSeed();
  const catalogKeys: CatalogKey[] = ['core', 'delegados', 'tipos', 'modelos', 'usuarios'];
  const catPayloads = await Promise.all(
    catalogKeys.map((key) => idbGet<Record<string, unknown>>(STORE_CATALOGS, key))
  );

  catPayloads.forEach((payload, i) => {
    if (!payload) return;
    const key = catalogKeys[i];
    if (key === 'core') {
      if (Array.isArray(payload.setores)) merged.setores = payload.setores as SharedCatalogs['setores'];
      if (Array.isArray(payload.cargos)) merged.cargos = payload.cargos as SharedCatalogs['cargos'];
      if (Array.isArray(payload.documentos))
        merged.documentos = payload.documentos as SharedCatalogs['documentos'];
      if (Array.isArray(payload.procedimentos))
        merged.procedimentos = payload.procedimentos as SharedCatalogs['procedimentos'];
    } else if (key === 'delegados') {
      if (Array.isArray(payload.delegacias))
        merged.delegacias = payload.delegacias as SharedCatalogs['delegacias'];
      if (Array.isArray(payload.delegados))
        merged.delegados = payload.delegados as SharedCatalogs['delegados'];
    } else if (key === 'tipos') {
      if (Array.isArray(payload.tipos)) merged.tipos = payload.tipos as SharedCatalogs['tipos'];
      if (Array.isArray(payload.tipoItens))
        merged.tipoItens = payload.tipoItens as SharedCatalogs['tipoItens'];
      if (Array.isArray(payload.relTipoItens))
        merged.relTipoItens = payload.relTipoItens as SharedCatalogs['relTipoItens'];
    } else if (key === 'modelos') {
      if (Array.isArray(payload.modItens))
        merged.modItens = payload.modItens as SharedCatalogs['modItens'];
      if (Array.isArray(payload.modPerguntas))
        merged.modPerguntas = payload.modPerguntas as SharedCatalogs['modPerguntas'];
      if (Array.isArray(payload.respostas))
        merged.respostas = payload.respostas as SharedCatalogs['respostas'];
      if (Array.isArray(payload.perguntaRespostas))
        merged.perguntaRespostas = payload.perguntaRespostas as SharedCatalogs['perguntaRespostas'];
      if (Array.isArray(payload.modObjetos))
        merged.modObjetos = payload.modObjetos as SharedCatalogs['modObjetos'];
      if (Array.isArray(payload.modelosDocumento))
        merged.modelosDocumento = payload.modelosDocumento as SharedCatalogs['modelosDocumento'];
    } else if (key === 'usuarios') {
      if (Array.isArray(payload.usuarios))
        merged.usuarios = payload.usuarios as SharedCatalogs['usuarios'];
    }
  });

  localMetaCache = existingMeta;
  localCatalogsCache = merged;
  return { meta: existingMeta, catalogs: merged };
}

export async function loadAllLocalDemandas(
  forceReload = false
): Promise<Map<string, StoredDemandaDoc>> {
  if (!forceReload && localLoadedAll) {
    return localDemandasCache;
  }
  const rows = await idbGetAll<StoredDemandaDoc>(STORE_DEMANDAS);
  const nextMap = new Map<string, StoredDemandaDoc>();
  for (const d of rows) {
    if (!d.demanda) continue;
    nextMap.set(d.demanda, {
      ...d,
      itens: Array.isArray(d.itens) ? d.itens : [],
      perguntas: Array.isArray(d.perguntas) ? d.perguntas : [],
      objetos: Array.isArray(d.objetos) ? d.objetos : [],
      veiculos: Array.isArray(d.veiculos) ? d.veiculos : [],
      danos: Array.isArray(d.danos) ? d.danos : [],
      galeriaPastas: Array.isArray(d.galeriaPastas) ? d.galeriaPastas : [],
    });
  }
  localDemandasCache = nextMap;
  localLoadedAll = true;
  return localDemandasCache;
}

export async function loadLocalFotosForDemanda(
  demandaCode: string,
  forceReload = false
): Promise<GaleriaFoto[]> {
  const normCode = normalizeDemandaCode(demandaCode);
  if (!forceReload) {
    if (localFotosCache.has(demandaCode)) {
      return localFotosCache.get(demandaCode) || [];
    }
    if (normCode && localFotosCache.has(normCode)) {
      return localFotosCache.get(normCode) || [];
    }
  }
  let rec = await idbGet<{ demanda: string; items: GaleriaFoto[] }>(STORE_FOTOS, demandaCode);
  if ((!rec || !Array.isArray(rec.items) || rec.items.length === 0) && normCode && normCode !== demandaCode) {
    const normRec = await idbGet<{ demanda: string; items: GaleriaFoto[] }>(STORE_FOTOS, normCode);
    if (normRec && Array.isArray(normRec.items) && normRec.items.length > 0) {
      rec = normRec;
    }
  }
  if ((!rec || !Array.isArray(rec.items) || rec.items.length === 0) && normCode) {
    const allFotoGroups = await idbGetAll<{ demanda: string; items: GaleriaFoto[] }>(STORE_FOTOS);
    const matchedGroup = allFotoGroups.find(
      (g) => normalizeDemandaCode(g.demanda) === normCode && Array.isArray(g.items) && g.items.length > 0
    );
    if (matchedGroup) {
      rec = matchedGroup;
    }
  }
  const list = Array.isArray(rec?.items)
    ? [...rec.items].sort((a, b) => a.ordem - b.ordem)
    : [];
  localFotosCache.set(demandaCode, list);
  if (normCode) {
    localFotosCache.set(normCode, list);
  }
  return list;
}

export async function updateLocalWorkspaceMeta(
  patch: Partial<UserWorkspaceMeta>
): Promise<void> {
  const { meta } = await ensureLocalWorkspace();
  const nextMeta: UserWorkspaceMeta = {
    ...meta,
    ...patch,
    uid: 'local',
  };
  await idbPut(STORE_META, nextMeta, META_KEY);
  localMetaCache = nextMeta;
}

export async function saveLocalCatalogPartition(
  key: CatalogKey,
  cad: SharedCatalogs
): Promise<void> {
  await idbPut(STORE_CATALOGS, buildCatalogPartitionData(key, cad), key);
  localCatalogsCache = cad;
  void syncToLinkedLocalFileIfPermitted();
}

export async function saveLocalCatalogPartitions(
  keys: CatalogKey[],
  cad: SharedCatalogs
): Promise<void> {
  await Promise.all(
    keys.map((key) => idbPut(STORE_CATALOGS, buildCatalogPartitionData(key, cad), key))
  );
  localCatalogsCache = cad;
  void syncToLinkedLocalFileIfPermitted();
}

export async function saveLocalIndividualDemanda(
  demDoc: StoredDemandaDoc,
  _isNew: boolean
): Promise<void> {
  const record: StoredDemandaDoc = {
    ...demDoc,
    ownerUid: 'local',
    year: sanitizeYearKey(demDoc.year),
  };
  await idbPut(STORE_DEMANDAS, record);
  localDemandasCache.set(record.demanda, record);
  void syncToLinkedLocalFileIfPermitted();
}

export async function deleteLocalIndividualDemanda(demandaCode: string): Promise<void> {
  const norm = normalizeDemandaCode(demandaCode);
  await idbDelete(STORE_DEMANDAS, demandaCode);
  await idbDelete(STORE_FOTOS, demandaCode);
  await idbDelete(STORE_CROQUI_PROJECTS, demandaCode).catch(() => {});
  if (norm && norm !== demandaCode) {
    await idbDelete(STORE_CROQUI_PROJECTS, norm).catch(() => {});
  }
  localDemandasCache.delete(demandaCode);
  localFotosCache.delete(demandaCode);
  void syncToLinkedLocalFileIfPermitted();
}

export async function loadLocalCroquiAssets(): Promise<CroquiAssetsBundle> {
  const raw = await idbGet<Partial<CroquiAssetsBundle>>(STORE_CROQUI_ASSETS, CROQUI_ASSETS_KEY);
  return {
    vehicleImages:
      raw?.vehicleImages && typeof raw.vehicleImages === 'object'
        ? (raw.vehicleImages as VehicleCustomImageMap)
        : {},
    customSymbols: Array.isArray(raw?.customSymbols)
      ? (raw.customSymbols as CroquiCustomSymbol[])
      : [],
    updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

export async function saveLocalCroquiAssets(bundle: CroquiAssetsBundle): Promise<void> {
  const record: CroquiAssetsBundle = {
    vehicleImages: bundle.vehicleImages || {},
    customSymbols: Array.isArray(bundle.customSymbols) ? bundle.customSymbols : [],
    updatedAt: bundle.updatedAt || new Date().toISOString(),
  };
  await idbPut(STORE_CROQUI_ASSETS, record, CROQUI_ASSETS_KEY);
  void syncToLinkedLocalFileIfPermitted();
}

export async function loadLocalCroquiProject(
  demandaCode: string
): Promise<CroquiProjectState | null> {
  const norm = normalizeDemandaCode(demandaCode) || demandaCode;
  if (!norm) return null;
  let rec = await idbGet<{ demanda: string; project: CroquiProjectState }>(
    STORE_CROQUI_PROJECTS,
    norm
  );
  if (!rec && demandaCode !== norm) {
    rec = await idbGet<{ demanda: string; project: CroquiProjectState }>(
      STORE_CROQUI_PROJECTS,
      demandaCode
    );
  }
  if (!rec?.project || !Array.isArray(rec.project.objects)) {
    return null;
  }
  return rec.project;
}

export async function saveLocalCroquiProject(
  demandaCode: string,
  project: CroquiProjectState
): Promise<void> {
  const norm = normalizeDemandaCode(demandaCode) || demandaCode;
  if (!norm) return;
  const record = {
    demanda: norm,
    project: {
      ...project,
      demandaCode: norm,
      updatedAt: project.updatedAt || new Date().toISOString(),
    },
  };
  await idbPut(STORE_CROQUI_PROJECTS, record);
  void syncToLinkedLocalFileIfPermitted();
}

export async function deleteLocalCroquiProject(demandaCode: string): Promise<void> {
  const norm = normalizeDemandaCode(demandaCode) || demandaCode;
  if (!norm) return;
  await idbDelete(STORE_CROQUI_PROJECTS, norm);
  if (demandaCode !== norm) {
    await idbDelete(STORE_CROQUI_PROJECTS, demandaCode);
  }
  void syncToLinkedLocalFileIfPermitted();
}

export async function saveLocalDemandaFotoDoc(foto: GaleriaFoto): Promise<void> {
  const compressedUrl = await compressImageIfNeeded(foto.url);
  const safeFoto: GaleriaFoto = {
    ...foto,
    url: compressedUrl,
  };
  const existing = await loadLocalFotosForDemanda(foto.demanda);
  const next = [...existing.filter((f) => f.id !== foto.id), safeFoto].sort(
    (a, b) => a.ordem - b.ordem
  );
  await idbPut(STORE_FOTOS, { demanda: foto.demanda, items: next });
  localFotosCache.set(foto.demanda, next);
  void syncToLinkedLocalFileIfPermitted();
}

export async function updateLocalDemandaFotoDoc(foto: GaleriaFoto): Promise<void> {
  const existing = await loadLocalFotosForDemanda(foto.demanda);
  const next = existing
    .map((f) => (f.id === foto.id ? foto : f))
    .sort((a, b) => a.ordem - b.ordem);
  await idbPut(STORE_FOTOS, { demanda: foto.demanda, items: next });
  localFotosCache.set(foto.demanda, next);
  void syncToLinkedLocalFileIfPermitted();
}

export async function deleteLocalDemandaFotoDoc(
  demandaCode: string,
  fotoId: number
): Promise<void> {
  const existing = await loadLocalFotosForDemanda(demandaCode);
  const next = existing.filter((f) => f.id !== fotoId);
  await idbPut(STORE_FOTOS, { demanda: demandaCode, items: next });
  localFotosCache.set(demandaCode, next);
  void syncToLinkedLocalFileIfPermitted();
}

export function listLocalYearInfosFromDemandas(): YearShardInfo[] {
  const counts = computeLocalYearCountsFromDemandas();
  const keys = new Set(Object.keys(counts));
  keys.add(String(new Date().getFullYear()));
  return sortYearsDesc(Array.from(keys)).map((year) => ({
    year,
    count: counts[year] || 0,
  }));
}

export async function loadLocalDbForYear(
  requestedYear?: string,
  options?: { forceServer?: boolean; selectedDemandaHint?: string }
): Promise<ForensicDatabase> {
  const forceReload = Boolean(options?.forceServer);
  const { meta, catalogs } = await ensureLocalWorkspace(forceReload);
  await loadAllLocalDemandas(forceReload);

  const counts = computeLocalYearCountsFromDemandas();
  let targetYear: string;
  if (requestedYear) {
    targetYear = sanitizeYearKey(requestedYear);
  } else if (
    meta.activeYear &&
    counts[meta.activeYear] !== undefined &&
    (counts[meta.activeYear] > 0 || Object.values(counts).every((c) => c === 0))
  ) {
    targetYear = sanitizeYearKey(meta.activeYear);
  } else {
    targetYear = resolveDefaultYearFromCounts(counts);
  }

  const yearDemandas = Array.from(localDemandasCache.values()).filter(
    (d) => sanitizeYearKey(d.year) === targetYear
  );

  await Promise.all(
    yearDemandas.map((d) => loadLocalFotosForDemanda(d.demanda, forceReload).catch(() => []))
  );

  const demandaItens: DemandaItem[] = [];
  const demandaPerguntas: DemandaPergunta[] = [];
  const objetos: Objeto[] = [];
  const veiculos: Veiculo[] = [];
  const danos: Dano[] = [];
  const galeriaPastas: GaleriaPasta[] = [];
  const galeriaFotos: GaleriaFoto[] = [];
  const demandas: Demanda[] = [];

  const backfilledDocs: StoredDemandaDoc[] = [];

  for (const d of yearDemandas) {
    let resolvedItens = Array.isArray(d.itens) ? d.itens : [];
    if (resolvedItens.length === 0) {
      resolvedItens = buildDefaultItemsForDemanda({
        demandaCode: d.demanda,
        tipoId: d.tipo,
        modalidade: d.modalidade,
        relTipoItens: catalogs.relTipoItens,
        tipoItens: catalogs.tipoItens,
        allocateId: () => allocateIdInMeta(meta, 'demandaItem'),
      });
      const updatedDoc: StoredDemandaDoc = {
        ...d,
        itens: resolvedItens,
      };
      localDemandasCache.set(d.demanda, updatedDoc);
      backfilledDocs.push(updatedDoc);
    }

    const {
      ownerUid: _o,
      year: _y,
      itens: _it,
      perguntas,
      objetos: objs,
      veiculos: veics,
      danos: dns,
      galeriaPastas: gps,
      createdAt: _c,
      updatedAt: _u,
      ...demandaOnly
    } = d;
    demandas.push(demandaOnly);
    demandaItens.push(
      ...resolvedItens.map((it) => ({
        ...it,
        demanda: it.demanda || d.demanda,
      }))
    );
    demandaPerguntas.push(...perguntas);
    objetos.push(...objs);
    veiculos.push(...veics);
    danos.push(...dns);
    galeriaPastas.push(...gps);
    const fotos = localFotosCache.get(d.demanda) || [];
    galeriaFotos.push(...fotos);
  }

  if (backfilledDocs.length > 0) {
    void Promise.all([
      ...backfilledDocs.map((doc) => idbPut(STORE_DEMANDAS, doc)),
      updateLocalWorkspaceMeta({ nextIds: meta.nextIds }),
    ]).catch(() => {
      // ignore background persistence failure
    });
  }

  return sanitizeDb({
    ...catalogs,
    demandas,
    demandaItens,
    demandaPerguntas,
    objetos,
    veiculos,
    danos,
    galeriaPastas,
    galeriaFotos,
    activeYear: targetYear,
    availableYears: listLocalYearInfosFromDemandas(),
  });
}

export function findLocalCachedDemanda(demandaCode: string): StoredDemandaDoc | undefined {
  const exact = localDemandasCache.get(demandaCode);
  if (exact) return exact;
  const norm = normalizeDemandaCode(demandaCode);
  if (!norm) return undefined;
  const byNormKey = localDemandasCache.get(norm);
  if (byNormKey) return byNormKey;
  for (const d of localDemandasCache.values()) {
    if (normalizeDemandaCode(d.demanda) === norm) {
      return d;
    }
  }
  return undefined;
}

export function findLocalCachedDemandaByChildId(
  kind: 'objeto' | 'veiculo' | 'dano' | 'galeriaPasta' | 'galeriaFoto',
  id: number
): StoredDemandaDoc | undefined {
  if (kind === 'galeriaFoto') {
    for (const [demCode, fotos] of localFotosCache.entries()) {
      if (fotos.some((f) => f.id === id)) {
        return findLocalCachedDemanda(demCode);
      }
    }
    return undefined;
  }
  for (const d of localDemandasCache.values()) {
    if (kind === 'objeto' && d.objetos.some((o) => o.codobjeto === id)) return d;
    if (kind === 'veiculo' && d.veiculos.some((v) => v.ordemveiculo === id)) return d;
    if (kind === 'dano' && d.danos.some((dn) => dn.ordDanos === id)) return d;
    if (kind === 'galeriaPasta' && d.galeriaPastas.some((gp) => gp.id === id)) return d;
  }
  return undefined;
}

export async function searchLocalAllYears(params: {
  q: string;
  scope: 'todos' | 'demandas' | 'objetos' | 'veiculos';
  ano?: string;
}): Promise<SearchHit[]> {
  const { catalogs } = await ensureLocalWorkspace();
  await loadAllLocalDemandas();
  const q = params.q.trim().toLowerCase();
  const filterYear =
    params.ano && params.ano !== 'todos' ? sanitizeYearKey(params.ano) : null;

  const hits: SearchHit[] = [];
  for (const d of localDemandasCache.values()) {
    const year = sanitizeYearKey(d.year);
    if (filterYear && year !== filterYear) continue;

    if (params.scope === 'todos' || params.scope === 'demandas') {
      const tipo = catalogs.tipos.find((t) => t.codTipo === d.tipo)?.descricao || '';
      const text = `${d.demanda} ${tipo} ${d.endereco} ${d.observacao} ${d.documento} ${d.procedimento}`.toLowerCase();
      if (!q || text.includes(q)) {
        hits.push({
          demanda: d.demanda,
          ano: year,
          categoria: 'Demanda',
          resumo: `${d.demanda} — ${tipo}`,
          detalhe: `Ano (Dt. Perícia): ${year}\nEndereço: ${d.endereco || '-'}\nDocumento: ${
            d.documento || '-'
          } | Procedimento: ${d.procedimento || '-'}\nObservação: ${
            d.observacao || '-'
          }\nDt. Perícia: ${d.dtatendimento || '-'} | Entrega: ${d.dtEntrega || 'Em aberto'}`,
        });
        if (hits.length >= 120) return hits;
      }
    }

    if (params.scope === 'todos' || params.scope === 'objetos') {
      for (const o of d.objetos) {
        const text = `${o.demanda} ${o.objeto} ${o.fonte}`.toLowerCase();
        if (!q || text.includes(q)) {
          hits.push({
            demanda: o.demanda,
            ano: year,
            categoria: 'Objeto',
            resumo: `${o.demanda} — ${o.objeto}`,
            detalhe: `Ano: ${year}\nObjeto: ${o.objeto}\nQuantidade: ${
              o.quantidade
            } | Valor unit.: R$ ${o.valor.toFixed(2)} | Depreciação: ${o.depreciacao}%\nFonte: ${
              o.fonte || '-'
            }`,
          });
          if (hits.length >= 120) return hits;
        }
      }
    }

    if (params.scope === 'todos' || params.scope === 'veiculos') {
      for (const v of d.veiculos) {
        const text = `${v.demandaveiculo} ${v.placa} ${v.tipo} ${v.descricao} ${v.condutor} ${v.proprietario} ${v.niv}`.toLowerCase();
        if (!q || text.includes(q)) {
          hits.push({
            demanda: v.demandaveiculo,
            ano: year,
            categoria: 'Veículo',
            resumo: `${v.demandaveiculo} — ${v.tipo} ${v.descricao} (${v.placa || 'S/P'})`,
            detalhe: `Ano: ${year}\nPlaca: ${v.placa || '-'} (${v.cidadeplaca || '-'}/${
              v.estadoplaca || '-'
            })\nChassi/NIV: ${v.niv || '-'}\nProprietário: ${v.proprietario || '-'} | Condutor: ${
              v.condutor || '-'
            }\nObservações: ${v.observacoes || '-'}`,
          });
          if (hits.length >= 120) return hits;
        }
      }
    }

    if (params.scope === 'todos' && q.length >= 2) {
      for (const item of d.itens) {
        if (item.descricao && item.descricao.toLowerCase().includes(q)) {
          hits.push({
            demanda: item.demanda,
            ano: year,
            categoria: 'Item/Texto',
            resumo: `${item.demanda} — Item ${item.numerador}`,
            detalhe: item.descricao,
          });
          if (hits.length >= 120) return hits;
        }
      }
    }
  }

  return hits;
}

export async function searchLocalTextsAllYears(params: {
  q: string;
  ano?: string;
}): Promise<CrossTextHit[]> {
  const { catalogs } = await ensureLocalWorkspace();
  await loadAllLocalDemandas();
  const q = params.q.trim().toLowerCase();
  if (!q) return [];

  const results: CrossTextHit[] = [];
  for (const m of catalogs.modItens) {
    if (m.textmod.toLowerCase().includes(q)) {
      const tipoName =
        catalogs.tipos.find((t) => t.codTipo === m.codtipo)?.descricao || `Tipo ${m.codtipo}`;
      const itemName =
        catalogs.tipoItens.find((ti) => ti.codItem === m.coditem)?.descitem || `Item ${m.coditem}`;
      results.push({
        source: 'Modelo Padrão',
        ref: `${tipoName} · ${itemName}`,
        text: m.textmod,
      });
    }
  }

  const filterYear =
    params.ano && params.ano !== 'todos' ? sanitizeYearKey(params.ano) : null;

  for (const d of localDemandasCache.values()) {
    const year = sanitizeYearKey(d.year);
    if (filterYear && year !== filterYear) continue;
    for (const di of d.itens) {
      if (di.descricao && di.descricao.toLowerCase().includes(q)) {
        results.push({
          source: 'Laudo Anterior',
          ano: year,
          demanda: di.demanda,
          ref: `Demanda ${di.demanda} (${year}) · ${di.numerador}`,
          text: di.descricao,
        });
        if (results.length >= 80) return results;
      }
    }
  }

  return results;
}

export async function exportLocalFullDatabase(): Promise<ForensicDatabase> {
  const { catalogs } = await ensureLocalWorkspace();
  await loadAllLocalDemandas();

  const full: ForensicDatabase = {
    ...catalogs,
    demandas: [],
    demandaItens: [],
    demandaPerguntas: [],
    objetos: [],
    veiculos: [],
    danos: [],
    galeriaPastas: [],
    galeriaFotos: [],
  };

  for (const d of localDemandasCache.values()) {
    const {
      ownerUid: _o,
      year: _y,
      itens,
      perguntas,
      objetos,
      veiculos,
      danos,
      galeriaPastas,
      createdAt: _c,
      updatedAt: _u,
      ...demandaOnly
    } = d;
    full.demandas.push(demandaOnly);
    full.demandaItens.push(...itens);
    full.demandaPerguntas.push(...perguntas);
    full.objetos.push(...objetos);
    full.veiculos.push(...veiculos);
    full.danos.push(...danos);
    full.galeriaPastas.push(...galeriaPastas);
    const fotos = await loadLocalFotosForDemanda(d.demanda).catch(() => []);
    full.galeriaFotos.push(...fotos);
  }

  const assets = await loadLocalCroquiAssets().catch(() => null);
  if (
    assets &&
    (Object.keys(assets.vehicleImages).length > 0 || assets.customSymbols.length > 0)
  ) {
    full.croquiAssets = assets;
  }

  const allCroquis = await idbGetAll<{ demanda: string; project: CroquiProjectState }>(
    STORE_CROQUI_PROJECTS
  ).catch(() => []);
  if (allCroquis.length > 0) {
    full.croquiProjects = {};
    for (const row of allCroquis) {
      if (row?.demanda && row?.project) {
        full.croquiProjects[row.demanda] = row.project;
      }
    }
  }

  return full;
}

export async function importFullDatabaseToLocal(
  incoming: ForensicDatabase,
  replaceExisting = true
): Promise<{ activeYear: string; years: Record<string, number> }> {
  await ensureLocalWorkspace();
  await loadAllLocalDemandas();

  const parsed = splitFullDbToLocalDocs(incoming);

  if (replaceExisting) {
    await Promise.all([
      idbClear(STORE_DEMANDAS),
      idbClear(STORE_FOTOS),
      idbClear(STORE_CROQUI_PROJECTS),
    ]);
    localDemandasCache.clear();
    localFotosCache.clear();
  }

  const catalogKeys: CatalogKey[] = ['core', 'delegados', 'tipos', 'modelos', 'usuarios'];
  const croquiWrites: Promise<void>[] = [];
  if (incoming.croquiAssets) {
    croquiWrites.push(saveLocalCroquiAssets(incoming.croquiAssets));
  }
  if (incoming.croquiProjects && typeof incoming.croquiProjects === 'object') {
    for (const [demCode, project] of Object.entries(incoming.croquiProjects)) {
      if (project && Array.isArray(project.objects)) {
        croquiWrites.push(saveLocalCroquiProject(demCode, project));
      }
    }
  }

  await Promise.all([
    ...catalogKeys.map((key) =>
      idbPut(STORE_CATALOGS, buildCatalogPartitionData(key, parsed.catalogs), key)
    ),
    ...parsed.demandas.map((d) => idbPut(STORE_DEMANDAS, d)),
    ...Array.from(parsed.fotosByDemanda.entries()).map(([demanda, items]) =>
      idbPut(STORE_FOTOS, { demanda, items })
    ),
    ...croquiWrites,
  ]);

  localCatalogsCache = parsed.catalogs;
  for (const d of parsed.demandas) {
    localDemandasCache.set(d.demanda, d);
  }
  for (const [demCode, fotos] of parsed.fotosByDemanda.entries()) {
    localFotosCache.set(demCode, fotos);
  }

  const counts = computeLocalYearCountsFromDemandas();
  const activeYear = resolveDefaultYearFromCounts(counts);
  await updateLocalWorkspaceMeta({
    activeYear,
    nextIds: parsed.nextIds,
    yearCounts: counts,
    seeded: true,
  });

  void syncToLinkedLocalFileIfPermitted();
  return { activeYear, years: counts };
}

export async function applyHsqldbBatchToLocal(params: {
  catalogs: SharedCatalogs;
  demandas: StoredDemandaDoc[];
  nextIds: NextIds;
  replaceExisting: boolean;
}): Promise<{ activeYear: string; years: Record<string, number> }> {
  await ensureLocalWorkspace();
  await loadAllLocalDemandas();

  if (params.replaceExisting) {
    await Promise.all([idbClear(STORE_DEMANDAS), idbClear(STORE_FOTOS)]);
    localDemandasCache.clear();
    localFotosCache.clear();
  }

  const normalizedDocs = params.demandas.map((d) => ({
    ...d,
    ownerUid: 'local',
    year: sanitizeYearKey(d.year),
  }));

  await saveLocalCatalogPartitions(
    ['core', 'delegados', 'tipos', 'modelos', 'usuarios'],
    params.catalogs
  );
  await Promise.all(normalizedDocs.map((d) => idbPut(STORE_DEMANDAS, d)));
  for (const d of normalizedDocs) {
    localDemandasCache.set(d.demanda, d);
  }

  const allCounts = computeLocalYearCountsFromDemandas();
  const importedCounts: Record<string, number> = {};
  for (const d of normalizedDocs) {
    const y = sanitizeYearKey(d.year);
    importedCounts[y] = (importedCounts[y] || 0) + 1;
  }
  const activeYear = resolveDefaultYearFromCounts(
    Object.keys(importedCounts).length > 0 ? importedCounts : allCounts
  );

  await updateLocalWorkspaceMeta({
    activeYear,
    nextIds: params.nextIds,
    yearCounts: allCounts,
    seeded: true,
  });

  void syncToLinkedLocalFileIfPermitted();
  return {
    activeYear,
    years: Object.keys(importedCounts).length > 0 ? importedCounts : allCounts,
  };
}

// ---------- Direct Local Computer File Auto-Sync (File System Access API) ----------

export function isFileSystemAccessSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as WindowWithFilePicker;
  return typeof w.showSaveFilePicker === 'function' && typeof w.showOpenFilePicker === 'function';
}

export async function getLinkedFileStatus(): Promise<{
  supported: boolean;
  linked: boolean;
  fileName: string;
  permissionGranted: boolean;
}> {
  const supported = isFileSystemAccessSupported();
  try {
    const handle = await idbGet<FileSystemFileHandleLike>(STORE_HANDLES, HANDLE_KEY);
    if (!handle) {
      return { supported, linked: false, fileName: '', permissionGranted: false };
    }
    let permissionGranted = false;
    if (handle.queryPermission) {
      permissionGranted = (await handle.queryPermission({ mode: 'readwrite' })) === 'granted';
    }
    return {
      supported,
      linked: true,
      fileName: handle.name || 'periciacrim-banco-local.json',
      permissionGranted,
    };
  } catch {
    return { supported, linked: false, fileName: '', permissionGranted: false };
  }
}

async function writeFullDbToHandle(handle: FileSystemFileHandleLike): Promise<void> {
  const full = await exportLocalFullDatabase();
  const writable = await handle.createWritable();
  await writable.write(JSON.stringify(full, null, 2));
  await writable.close();
}

export async function syncToLinkedLocalFileIfPermitted(): Promise<boolean> {
  try {
    const handle = await idbGet<FileSystemFileHandleLike>(STORE_HANDLES, HANDLE_KEY);
    if (!handle || !handle.queryPermission) return false;
    const perm = await handle.queryPermission({ mode: 'readwrite' });
    if (perm !== 'granted') return false;
    await writeFullDbToHandle(handle);
    return true;
  } catch {
    return false;
  }
}

export async function linkLocalDatabaseFile(
  mode: 'save' | 'open'
): Promise<{ fileName: string; loadedFromDisk: boolean }> {
  const w = window as WindowWithFilePicker;
  if (!w.showSaveFilePicker || !w.showOpenFilePicker) {
    throw new Error(
      'Este navegador não permite vincular pasta direta (use Chrome/Edge em aba própria ou use Exportar/Restaurar Backup .json).'
    );
  }

  try {
    if (mode === 'save') {
      const handle = await w.showSaveFilePicker({
        suggestedName: 'periciacrim-banco-local.json',
        types: [
          {
            description: 'Banco Local PeríciaCrim (.json)',
            accept: { 'application/json': ['.json'] },
          },
        ],
      });
      await idbPut(STORE_HANDLES, handle, HANDLE_KEY);
      await writeFullDbToHandle(handle);
      return { fileName: handle.name, loadedFromDisk: false };
    }

    const handles = await w.showOpenFilePicker({
      multiple: false,
      types: [
        {
          description: 'Banco Local PeríciaCrim (.json)',
          accept: { 'application/json': ['.json'] },
        },
      ],
    });
    const handle = handles[0];
    if (!handle) {
      throw new Error('Nenhum arquivo selecionado.');
    }
    const file = await handle.getFile();
    const parsed = JSON.parse(await file.text()) as ForensicDatabase;
    if (!parsed || !Array.isArray(parsed.demandas) || !Array.isArray(parsed.usuarios)) {
      throw new Error('Arquivo JSON selecionado não é um banco válido do PeríciaCrim.');
    }
    await idbPut(STORE_HANDLES, handle, HANDLE_KEY);
    await importFullDatabaseToLocal(parsed, true);
    return { fileName: handle.name, loadedFromDisk: true };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'SecurityError') {
      throw new Error(
        'O acesso direto a pastas do computador é bloqueado dentro de iframe. Abra o app em uma aba própria ou use o botão Restaurar BD / Exportar Backup (.json).'
      );
    }
    throw err;
  }
}

export async function reconnectAndSyncLinkedFile(
  direction: 'load' | 'save'
): Promise<string> {
  const handle = await idbGet<FileSystemFileHandleLike>(STORE_HANDLES, HANDLE_KEY);
  if (!handle) {
    throw new Error('Nenhum arquivo local vinculado.');
  }
  if (handle.requestPermission) {
    const status = await handle.requestPermission({ mode: 'readwrite' });
    if (status !== 'granted') {
      throw new Error('Permissão de acesso ao arquivo local não concedida.');
    }
  }
  if (direction === 'load') {
    const file = await handle.getFile();
    const parsed = JSON.parse(await file.text()) as ForensicDatabase;
    if (!parsed || !Array.isArray(parsed.demandas) || !Array.isArray(parsed.usuarios)) {
      throw new Error('Arquivo local vinculado inválido.');
    }
    await importFullDatabaseToLocal(parsed, true);
  } else {
    await writeFullDbToHandle(handle);
  }
  return handle.name;
}

export async function unlinkLocalDatabaseFile(): Promise<void> {
  await idbDelete(STORE_HANDLES, HANDLE_KEY);
}

// ---------- Photo Directory Picker / Explorer Integration ----------

export function isDirectoryPickerSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return typeof (window as WindowWithFilePicker).showDirectoryPicker === 'function';
}

export async function getPhotoDirectoryStatus(): Promise<{
  supported: boolean;
  linked: boolean;
  folderName: string;
  permissionGranted: boolean;
}> {
  const supported = isDirectoryPickerSupported();
  try {
    const handle = await idbGet<FileSystemDirectoryHandleLike>(
      STORE_HANDLES,
      PHOTO_DIR_HANDLE_KEY
    );
    if (!handle) {
      return { supported, linked: false, folderName: '', permissionGranted: false };
    }
    let permissionGranted = false;
    if (handle.queryPermission) {
      permissionGranted = (await handle.queryPermission({ mode: 'read' })) === 'granted';
    }
    return {
      supported,
      linked: true,
      folderName: handle.name || 'Pasta de Fotos',
      permissionGranted,
    };
  } catch {
    return { supported, linked: false, folderName: '', permissionGranted: false };
  }
}

export async function pickPhotoDirectory(): Promise<{
  folderName: string;
}> {
  const w = window as WindowWithFilePicker;
  if (!w.showDirectoryPicker) {
    throw new Error('UNSUPPORTED_DIRECTORY_PICKER');
  }
  const existing = await idbGet<FileSystemDirectoryHandleLike>(
    STORE_HANDLES,
    PHOTO_DIR_HANDLE_KEY
  ).catch(() => undefined);
  const handle = await w.showDirectoryPicker({
    mode: 'read',
    ...(existing ? { startIn: existing } : {}),
  });
  await idbPut(STORE_HANDLES, handle, PHOTO_DIR_HANDLE_KEY);
  return { folderName: handle.name || 'Pasta selecionada' };
}

export async function openPhotoFolderPickerImages(): Promise<{
  files: File[];
  folderName?: string;
  usedNativeOpenFilePicker: boolean;
}> {
  const w = window as WindowWithFilePicker;
  const savedDir = await idbGet<FileSystemDirectoryHandleLike>(
    STORE_HANDLES,
    PHOTO_DIR_HANDLE_KEY
  ).catch(() => undefined);

  if (w.showOpenFilePicker) {
    const opts: Record<string, unknown> = {
      multiple: true,
      types: [
        {
          description: 'Imagens da Perícia',
          accept: { 'image/*': ['.jpg', '.jpeg', '.png', '.webp'] },
        },
      ],
    };
    if (savedDir) {
      opts.startIn = savedDir;
    }
    const handles = await (
      w.showOpenFilePicker as (o: Record<string, unknown>) => Promise<FileSystemFileHandleLike[]>
    )(opts);
    const files = await Promise.all(handles.map((h) => h.getFile()));
    return {
      files: files.filter((f) => /\.(jpe?g|png|webp)$/i.test(f.name) || f.type.startsWith('image/')),
      folderName: savedDir?.name,
      usedNativeOpenFilePicker: true,
    };
  }

  throw new Error('UNSUPPORTED_OPEN_FILE_PICKER');
}

