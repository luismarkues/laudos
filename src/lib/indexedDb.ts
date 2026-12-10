import type {
  CrossTextHit,
  ForensicDatabase,
  SearchHit,
  YearShardInfo,
} from '../types/forensic';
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
  nextIds: NextIds;
}

export interface YearShardData {
  year: string;
  demandas: ForensicDatabase['demandas'];
  demandaItens: ForensicDatabase['demandaItens'];
  demandaPerguntas: ForensicDatabase['demandaPerguntas'];
  objetos: ForensicDatabase['objetos'];
  veiculos: ForensicDatabase['veiculos'];
  danos: ForensicDatabase['danos'];
  galeriaPastas: ForensicDatabase['galeriaPastas'];
  galeriaFotos: ForensicDatabase['galeriaFotos'];
}

export interface YearIndex {
  demandaToYear: Record<string, string>;
  yearCounts: Record<string, number>;
}

const IDB_NAME = 'periciacrim_idb';
const IDB_VERSION = 1;
const STORE_CADASTROS = 'cadastros';
const STORE_SHARDS = 'yearShards';
const STORE_META = 'meta';
const LOCAL_LAST_YEAR_KEY = 'periciacrim_last_year';

let dbPromise: Promise<IDBDatabase> | null = null;
let seedPromise: Promise<void> | null = null;
let mirrorTimer: ReturnType<typeof setTimeout> | null = null;
let mirrorInFlight = false;
let mirrorQueued = false;

export function hashPasswordClient(password: string): string {
  return sha256Hex(password);
}

export function sanitizeDb(db: ForensicDatabase): ForensicDatabase {
  return {
    ...db,
    usuarios: db.usuarios.map(({ senhausuario: _removed, ...rest }) => rest),
  };
}

function openRawIdb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      dbPromise = null;
      reject(new Error('IndexedDB não disponível neste navegador.'));
      return;
    }
    if (navigator?.storage?.persist) {
      navigator.storage.persist().catch(() => {});
    }

    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_CADASTROS)) {
        db.createObjectStore(STORE_CADASTROS, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_SHARDS)) {
        db.createObjectStore(STORE_SHARDS, { keyPath: 'year' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onblocked = () => {
      dbPromise = null;
      reject(new Error('Abertura do IndexedDB bloqueada por outra aba.'));
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      db.onclose = () => {
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error || new Error('Erro ao abrir IndexedDB.'));
    };
  });
  return dbPromise;
}

function idbGet<T>(storeName: string, key: IDBValidKey): Promise<T | undefined> {
  return openRawIdb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result as T | undefined);
        req.onerror = () => reject(req.error);
        tx.onabort = () => reject(tx.error || new Error('Leitura IndexedDB abortada.'));
      })
  );
}

function idbGetAll<T>(storeName: string): Promise<T[]> {
  return openRawIdb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const req = store.getAll();
        req.onsuccess = () => resolve((req.result as T[]) || []);
        req.onerror = () => reject(req.error);
        tx.onabort = () => reject(tx.error || new Error('Leitura IndexedDB abortada.'));
      })
  );
}

function idbPut(storeName: string, value: unknown): Promise<void> {
  return openRawIdb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        store.put(value);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('Erro ao gravar no IndexedDB.'));
        tx.onabort = () => reject(tx.error || new Error('Gravação no IndexedDB abortada.'));
      })
  );
}

function idbClearStore(storeName: string): Promise<void> {
  return openRawIdb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('Erro ao limpar store IndexedDB.'));
        tx.onabort = () => reject(tx.error || new Error('Limpeza IndexedDB abortada.'));
      })
  );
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

export function createEmptyShard(year: string): YearShardData {
  return {
    year: sanitizeYearKey(year),
    demandas: [],
    demandaItens: [],
    demandaPerguntas: [],
    objetos: [],
    veiculos: [],
    danos: [],
    galeriaPastas: [],
    galeriaFotos: [],
  };
}

function sortYearsDesc(years: string[]): string[] {
  return [...years].sort((a, b) => {
    if (a === 'sem-data') return 1;
    if (b === 'sem-data') return -1;
    return Number(b) - Number(a);
  });
}

function computeNextIdsFromShards(shards: YearShardData[]): NextIds {
  const next: NextIds = {
    demandaItem: 1,
    demandaPergunta: 1,
    objeto: 1,
    veiculo: 1,
    dano: 1,
    galeriaPasta: 1,
    galeriaFoto: 1,
  };
  for (const s of shards) {
    for (const i of s.demandaItens) next.demandaItem = Math.max(next.demandaItem, i.id + 1);
    for (const p of s.demandaPerguntas) next.demandaPergunta = Math.max(next.demandaPergunta, p.id + 1);
    for (const o of s.objetos) next.objeto = Math.max(next.objeto, o.codobjeto + 1);
    for (const v of s.veiculos) next.veiculo = Math.max(next.veiculo, v.ordemveiculo + 1);
    for (const d of s.danos) next.dano = Math.max(next.dano, d.ordDanos + 1);
    for (const gp of s.galeriaPastas) next.galeriaPasta = Math.max(next.galeriaPasta, gp.id + 1);
    for (const gf of s.galeriaFotos) next.galeriaFoto = Math.max(next.galeriaFoto, gf.id + 1);
  }
  return next;
}

function resolveDefaultYearFromIndex(index: YearIndex): string {
  const currentYear = String(new Date().getFullYear());
  const numericYears = sortYearsDesc(
    Object.keys(index.yearCounts).filter((y) => y !== 'sem-data')
  );
  if (numericYears.includes(currentYear) && (index.yearCounts[currentYear] || 0) > 0) {
    return currentYear;
  }
  if (numericYears.length > 0) {
    return numericYears[0];
  }
  if (index.yearCounts['sem-data'] !== undefined) {
    return 'sem-data';
  }
  return currentYear;
}

async function tryFetchServerBackup(): Promise<ForensicDatabase | null> {
  if (typeof fetch === 'undefined') return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch('/api/backup/export', {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as ForensicDatabase;
    if (data && Array.isArray(data.demandas) && Array.isArray(data.usuarios)) {
      return data;
    }
    return null;
  } catch {
    return null;
  }
}

async function runServerMirrorSync(): Promise<void> {
  if (typeof fetch === 'undefined') return;
  if (mirrorInFlight) {
    mirrorQueued = true;
    return;
  }
  mirrorInFlight = true;
  try {
    const full = await exportFullDatabase();
    await fetch('/api/backup/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(full),
    });
  } catch {
    // Best-effort local disk mirror only; ignore errors when running offline/static
  } finally {
    mirrorInFlight = false;
    if (mirrorQueued) {
      mirrorQueued = false;
      void runServerMirrorSync();
    }
  }
}

export function scheduleServerMirrorSync(immediate = false): void {
  if (mirrorTimer) {
    clearTimeout(mirrorTimer);
    mirrorTimer = null;
  }
  if (immediate) {
    void runServerMirrorSync();
    return;
  }
  mirrorTimer = setTimeout(() => {
    mirrorTimer = null;
    void runServerMirrorSync();
  }, 450);
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && mirrorTimer) {
      clearTimeout(mirrorTimer);
      mirrorTimer = null;
      void runServerMirrorSync();
    }
  });
}

export async function saveLastActiveYear(year: string): Promise<void> {
  const clean = sanitizeYearKey(year);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LOCAL_LAST_YEAR_KEY, clean);
    }
  } catch {
    // ignore storage restriction
  }
  await idbPut(STORE_META, { key: 'lastActiveYear', year: clean });
}

export async function loadLastActiveYear(): Promise<string | null> {
  try {
    const stored = await idbGet<{ key: string; year?: string }>(STORE_META, 'lastActiveYear');
    if (stored?.year) return sanitizeYearKey(stored.year);
  } catch {
    // ignore
  }
  try {
    if (typeof localStorage !== 'undefined') {
      const ls = localStorage.getItem(LOCAL_LAST_YEAR_KEY);
      if (ls) return sanitizeYearKey(ls);
    }
  } catch {
    // ignore
  }
  return null;
}

async function splitFullDbToIdb(
  full: ForensicDatabase
): Promise<{ activeYear: string; years: Record<string, number> }> {
  await idbClearStore(STORE_SHARDS);

  const shardMap = new Map<string, YearShardData>();
  const getShard = (y: string): YearShardData => {
    const key = sanitizeYearKey(y);
    let existing = shardMap.get(key);
    if (!existing) {
      existing = createEmptyShard(key);
      shardMap.set(key, existing);
    }
    return existing;
  };

  const demandaYearMap = new Map<string, string>();
  for (const d of full.demandas || []) {
    const y = extractYearFromDtPericia(d.dtatendimento, {
      dtrecebimento: d.dtrecebimento,
      dtdocumento: d.dtdocumento,
    });
    demandaYearMap.set(d.demanda, y);
    getShard(y).demandas.push(d);
  }

  const veiculoYearMap = new Map<number, string>();
  for (const v of full.veiculos || []) {
    const y = demandaYearMap.get(v.demandaveiculo) || String(new Date().getFullYear());
    veiculoYearMap.set(v.ordemveiculo, y);
    getShard(y).veiculos.push(v);
  }

  for (const i of full.demandaItens || []) {
    const y = demandaYearMap.get(i.demanda) || String(new Date().getFullYear());
    getShard(y).demandaItens.push(i);
  }
  for (const q of full.demandaPerguntas || []) {
    const y = demandaYearMap.get(q.demanda) || String(new Date().getFullYear());
    getShard(y).demandaPerguntas.push(q);
  }
  for (const o of full.objetos || []) {
    const y = demandaYearMap.get(o.demanda) || String(new Date().getFullYear());
    getShard(y).objetos.push(o);
  }
  for (const dn of full.danos || []) {
    const y = veiculoYearMap.get(dn.codVeiculo) || String(new Date().getFullYear());
    getShard(y).danos.push(dn);
  }
  for (const gp of full.galeriaPastas || []) {
    const y = demandaYearMap.get(gp.demanda) || String(new Date().getFullYear());
    getShard(y).galeriaPastas.push(gp);
  }
  for (const gf of full.galeriaFotos || []) {
    const y = demandaYearMap.get(gf.demanda) || String(new Date().getFullYear());
    getShard(y).galeriaFotos.push(gf);
  }

  if (shardMap.size === 0) {
    const currYear = String(new Date().getFullYear());
    shardMap.set(currYear, createEmptyShard(currYear));
  }

  const shards = Array.from(shardMap.values());
  const nextIds = computeNextIdsFromShards(shards);

  const cadastros: SharedCatalogs & { key: string } = {
    key: 'shared',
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
    nextIds,
  };

  await idbPut(STORE_CADASTROS, cadastros);

  const index: YearIndex = { demandaToYear: {}, yearCounts: {} };
  for (const shard of shards) {
    await idbPut(STORE_SHARDS, shard);
    index.yearCounts[shard.year] = shard.demandas.length;
    for (const d of shard.demandas) {
      index.demandaToYear[d.demanda] = shard.year;
    }
  }
  await idbPut(STORE_META, { key: 'yearIndex', ...index });

  const resolvedYear = resolveDefaultYearFromIndex(index);
  await saveLastActiveYear(resolvedYear);
  return { activeYear: resolvedYear, years: index.yearCounts };
}

export async function ensureSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    const existing = await idbGet<SharedCatalogs & { key: string }>(STORE_CADASTROS, 'shared');
    if (existing) return;
    const serverBackup = await tryFetchServerBackup();
    await splitFullDbToIdb(serverBackup || createInitialSeed());
  })().catch((err) => {
    seedPromise = null;
    throw err;
  });
  return seedPromise;
}

export async function rebuildIndexFromIdb(): Promise<YearIndex> {
  const shards = await idbGetAll<YearShardData>(STORE_SHARDS);
  const index: YearIndex = { demandaToYear: {}, yearCounts: {} };
  for (const shard of shards) {
    const year = sanitizeYearKey(shard.year);
    index.yearCounts[year] = shard.demandas.length;
    for (const d of shard.demandas) {
      index.demandaToYear[d.demanda] = year;
    }
  }
  await idbPut(STORE_META, { key: 'yearIndex', ...index });
  return index;
}

export async function loadIndex(): Promise<YearIndex> {
  await ensureSeeded();
  const stored = await idbGet<YearIndex & { key: string }>(STORE_META, 'yearIndex');
  if (!stored) {
    return rebuildIndexFromIdb();
  }
  return {
    demandaToYear: stored.demandaToYear || {},
    yearCounts: stored.yearCounts || {},
  };
}

export async function saveIndex(index: YearIndex): Promise<void> {
  await idbPut(STORE_META, { key: 'yearIndex', ...index });
}

export async function listYearInfos(): Promise<YearShardInfo[]> {
  const index = await loadIndex();
  const keys = new Set(Object.keys(index.yearCounts));
  keys.add(String(new Date().getFullYear()));
  return sortYearsDesc(Array.from(keys)).map((year) => ({
    year,
    count: index.yearCounts[year] || 0,
  }));
}

export async function resolveDefaultYear(): Promise<string> {
  const index = await loadIndex();
  const savedYear = await loadLastActiveYear();
  if (savedYear && index.yearCounts[savedYear] !== undefined) {
    if (index.yearCounts[savedYear] > 0 || Object.values(index.yearCounts).every((c) => c === 0)) {
      return savedYear;
    }
  }
  return resolveDefaultYearFromIndex(index);
}

export async function loadCadastros(): Promise<SharedCatalogs> {
  await ensureSeeded();
  const stored = await idbGet<Partial<SharedCatalogs> & { key: string }>(STORE_CADASTROS, 'shared');
  if (!stored) {
    await splitFullDbToIdb(createInitialSeed());
    return loadCadastros();
  }
  let dirty = false;
  if (!Array.isArray(stored.modelosDocumento)) {
    stored.modelosDocumento = createInitialModelosDocumento();
    dirty = true;
  }
  if (!stored.nextIds) {
    const shards = await idbGetAll<YearShardData>(STORE_SHARDS);
    stored.nextIds = computeNextIdsFromShards(shards);
    dirty = true;
  }
  const { key: _k, ...cad } = stored;
  const complete = cad as SharedCatalogs;
  if (dirty) {
    await saveCadastros(complete, { skipMirror: true });
  }
  return complete;
}

export async function saveCadastros(
  cad: SharedCatalogs,
  options?: { skipMirror?: boolean }
): Promise<void> {
  await idbPut(STORE_CADASTROS, { key: 'shared', ...cad });
  if (!options?.skipMirror) {
    scheduleServerMirrorSync();
  }
}

export function allocateId(cad: SharedCatalogs, key: keyof NextIds): number {
  const id = cad.nextIds[key] || 1;
  cad.nextIds[key] = id + 1;
  return id;
}

export async function listAllShardYears(): Promise<string[]> {
  await ensureSeeded();
  const shards = await idbGetAll<YearShardData>(STORE_SHARDS);
  return sortYearsDesc(shards.map((s) => s.year));
}

export async function loadYearShard(year: string): Promise<YearShardData> {
  await ensureSeeded();
  const key = sanitizeYearKey(year);
  const stored = await idbGet<YearShardData>(STORE_SHARDS, key);
  return stored || createEmptyShard(key);
}

export async function saveYearShard(
  year: string,
  shard: YearShardData,
  options?: { skipIndexUpdate?: boolean; skipMirror?: boolean }
): Promise<void> {
  const key = sanitizeYearKey(year);
  const normalized: YearShardData = { ...shard, year: key };
  await idbPut(STORE_SHARDS, normalized);

  if (!options?.skipIndexUpdate) {
    const index = await loadIndex();
    for (const [demCode, y] of Object.entries(index.demandaToYear)) {
      if (y === key) {
        delete index.demandaToYear[demCode];
      }
    }
    for (const d of normalized.demandas) {
      index.demandaToYear[d.demanda] = key;
    }
    index.yearCounts[key] = normalized.demandas.length;
    await saveIndex(index);
  }
  if (!options?.skipMirror) {
    scheduleServerMirrorSync();
  }
}

export async function clearAllYearShards(): Promise<void> {
  await idbClearStore(STORE_SHARDS);
}

export async function loadDbForYear(requestedYear?: string): Promise<ForensicDatabase> {
  const cad = await loadCadastros();
  const targetYear = requestedYear ? sanitizeYearKey(requestedYear) : await resolveDefaultYear();
  const shard = await loadYearShard(targetYear);
  const { nextIds: _omit, ...sharedOnly } = cad;
  return sanitizeDb({
    ...sharedOnly,
    demandas: shard.demandas,
    demandaItens: shard.demandaItens,
    demandaPerguntas: shard.demandaPerguntas,
    objetos: shard.objetos,
    veiculos: shard.veiculos,
    danos: shard.danos,
    galeriaPastas: shard.galeriaPastas,
    galeriaFotos: shard.galeriaFotos,
    activeYear: targetYear,
    availableYears: await listYearInfos(),
  });
}

export async function findYearByDemanda(demandaCode: string): Promise<string | null> {
  const index = await loadIndex();
  return index.demandaToYear[demandaCode] || null;
}

export async function findYearByChildId(
  kind: 'objeto' | 'veiculo' | 'dano' | 'galeriaPasta' | 'galeriaFoto',
  id: number,
  preferredYear?: string
): Promise<string | null> {
  const allYears = await listAllShardYears();
  const ordered = preferredYear
    ? [sanitizeYearKey(preferredYear), ...allYears.filter((y) => y !== sanitizeYearKey(preferredYear))]
    : allYears;

  for (const y of ordered) {
    const shard = await loadYearShard(y);
    if (kind === 'objeto' && shard.objetos.some((o) => o.codobjeto === id)) return y;
    if (kind === 'veiculo' && shard.veiculos.some((v) => v.ordemveiculo === id)) return y;
    if (kind === 'dano' && shard.danos.some((d) => d.ordDanos === id)) return y;
    if (kind === 'galeriaPasta' && shard.galeriaPastas.some((p) => p.id === id)) return y;
    if (kind === 'galeriaFoto' && shard.galeriaFotos.some((f) => f.id === id)) return y;
  }
  return null;
}

export async function moveDemandaToYear(
  demandaCode: string,
  fromYear: string,
  toYear: string
): Promise<void> {
  const srcKey = sanitizeYearKey(fromYear);
  const dstKey = sanitizeYearKey(toYear);
  if (srcKey === dstKey) return;

  const srcShard = await loadYearShard(srcKey);
  const dstShard = await loadYearShard(dstKey);

  const movedDemanda = srcShard.demandas.find((d) => d.demanda === demandaCode);
  if (!movedDemanda) return;

  const movedVeicIds = new Set(
    srcShard.veiculos
      .filter((v) => v.demandaveiculo === demandaCode)
      .map((v) => v.ordemveiculo)
  );

  dstShard.demandas.unshift(movedDemanda);
  dstShard.demandaItens.push(...srcShard.demandaItens.filter((i) => i.demanda === demandaCode));
  dstShard.demandaPerguntas.push(
    ...srcShard.demandaPerguntas.filter((q) => q.demanda === demandaCode)
  );
  dstShard.objetos.push(...srcShard.objetos.filter((o) => o.demanda === demandaCode));
  dstShard.veiculos.push(...srcShard.veiculos.filter((v) => v.demandaveiculo === demandaCode));
  dstShard.danos.push(...srcShard.danos.filter((dn) => movedVeicIds.has(dn.codVeiculo)));
  dstShard.galeriaPastas.push(...srcShard.galeriaPastas.filter((gp) => gp.demanda === demandaCode));
  dstShard.galeriaFotos.push(...srcShard.galeriaFotos.filter((gf) => gf.demanda === demandaCode));

  srcShard.demandas = srcShard.demandas.filter((d) => d.demanda !== demandaCode);
  srcShard.demandaItens = srcShard.demandaItens.filter((i) => i.demanda !== demandaCode);
  srcShard.demandaPerguntas = srcShard.demandaPerguntas.filter((q) => q.demanda !== demandaCode);
  srcShard.objetos = srcShard.objetos.filter((o) => o.demanda !== demandaCode);
  srcShard.veiculos = srcShard.veiculos.filter((v) => v.demandaveiculo !== demandaCode);
  srcShard.danos = srcShard.danos.filter((dn) => !movedVeicIds.has(dn.codVeiculo));
  srcShard.galeriaPastas = srcShard.galeriaPastas.filter((gp) => gp.demanda !== demandaCode);
  srcShard.galeriaFotos = srcShard.galeriaFotos.filter((gf) => gf.demanda !== demandaCode);

  await saveYearShard(srcKey, srcShard);
  await saveYearShard(dstKey, dstShard);
}

export async function searchAllYears(params: {
  q: string;
  scope: 'todos' | 'demandas' | 'objetos' | 'veiculos';
  ano?: string;
}): Promise<SearchHit[]> {
  const cad = await loadCadastros();
  const q = params.q.trim().toLowerCase();
  const targetYears =
    params.ano && params.ano !== 'todos'
      ? [sanitizeYearKey(params.ano)]
      : await listAllShardYears();

  const hits: SearchHit[] = [];

  for (const year of targetYears) {
    const shard = await loadYearShard(year);

    if (params.scope === 'todos' || params.scope === 'demandas') {
      for (const d of shard.demandas) {
        const tipo = cad.tipos.find((t) => t.codTipo === d.tipo)?.descricao || '';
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
    }

    if (params.scope === 'todos' || params.scope === 'objetos') {
      for (const o of shard.objetos) {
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
      for (const v of shard.veiculos) {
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
      for (const item of shard.demandaItens) {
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

export async function searchTextsAllYears(params: {
  q: string;
  ano?: string;
}): Promise<CrossTextHit[]> {
  const cad = await loadCadastros();
  const q = params.q.trim().toLowerCase();
  if (!q) return [];

  const results: CrossTextHit[] = [];

  for (const m of cad.modItens) {
    if (m.textmod.toLowerCase().includes(q)) {
      const tipoName = cad.tipos.find((t) => t.codTipo === m.codtipo)?.descricao || `Tipo ${m.codtipo}`;
      const itemName = cad.tipoItens.find((ti) => ti.codItem === m.coditem)?.descitem || `Item ${m.coditem}`;
      results.push({
        source: 'Modelo Padrão',
        ref: `${tipoName} · ${itemName}`,
        text: m.textmod,
      });
    }
  }

  const targetYears =
    params.ano && params.ano !== 'todos'
      ? [sanitizeYearKey(params.ano)]
      : await listAllShardYears();

  for (const year of targetYears) {
    const shard = await loadYearShard(year);
    for (const di of shard.demandaItens) {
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

export async function exportFullDatabase(): Promise<ForensicDatabase> {
  const cad = await loadCadastros();
  const { nextIds: _omit, ...sharedOnly } = cad;
  const full: ForensicDatabase = {
    ...sharedOnly,
    demandas: [],
    demandaItens: [],
    demandaPerguntas: [],
    objetos: [],
    veiculos: [],
    danos: [],
    galeriaPastas: [],
    galeriaFotos: [],
  };
  for (const year of await listAllShardYears()) {
    const shard = await loadYearShard(year);
    full.demandas.push(...shard.demandas);
    full.demandaItens.push(...shard.demandaItens);
    full.demandaPerguntas.push(...shard.demandaPerguntas);
    full.objetos.push(...shard.objetos);
    full.veiculos.push(...shard.veiculos);
    full.danos.push(...shard.danos);
    full.galeriaPastas.push(...shard.galeriaPastas);
    full.galeriaFotos.push(...shard.galeriaFotos);
  }
  return full;
}

export async function importFullDatabase(incoming: ForensicDatabase): Promise<{
  activeYear: string;
  years: Record<string, number>;
}> {
  const res = await splitFullDbToIdb(incoming);
  scheduleServerMirrorSync(true);
  return res;
}
