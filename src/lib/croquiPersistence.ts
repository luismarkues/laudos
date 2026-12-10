import type {
  CroquiAssetsBundle,
  CroquiCustomSymbol,
  CroquiProjectState,
  VehicleCustomImageMap,
} from '../types/forensic';
import { normalizeDemandaCode } from './forensicUtils';
import {
  deleteCroquiProject as deleteIdbCroquiProject,
  loadCroquiAssets as loadIdbCroquiAssets,
  loadCroquiProject as loadIdbCroquiProject,
  saveCroquiAssets as saveIdbCroquiAssets,
  saveCroquiProject as saveIdbCroquiProject,
} from './storageBackend';
import {
  loadCustomVehicleImagesFromStorage,
  saveCustomVehicleImagesToStorage,
  setCustomVehicleImages,
} from './croqui/silhuetas';

export const CROQUI_PROJECT_STORAGE_PREFIX = 'periciacrim:croqui:v1:';
export const CROQUI_CUSTOM_SYMBOLS_STORAGE_KEY = 'periciacrim:croqui:custom_symbols';

function parseTime(iso?: string): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

function mergeVehicleImages(
  older: VehicleCustomImageMap,
  newer: VehicleCustomImageMap
): VehicleCustomImageMap {
  const result: VehicleCustomImageMap = { ...older };
  for (const [sub, imgs] of Object.entries(newer || {})) {
    result[sub] = {
      ...(result[sub] || {}),
      ...(imgs || {}),
    };
  }
  return result;
}

function mergeCustomSymbols(
  older: CroquiCustomSymbol[],
  newer: CroquiCustomSymbol[]
): CroquiCustomSymbol[] {
  const byKey = new Map<string, CroquiCustomSymbol>();
  for (const sym of older) {
    if (!sym || !sym.name) continue;
    const key = sym.id || `${sym.category || 'urban'}::${sym.name}`;
    byKey.set(key, sym);
  }
  for (const sym of newer) {
    if (!sym || !sym.name) continue;
    const key = sym.id || `${sym.category || 'urban'}::${sym.name}`;
    byKey.set(key, sym);
  }
  return Array.from(byKey.values());
}

function writeCustomSymbolsLocalCache(symbols: CroquiCustomSymbol[]): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(symbols);
    if (serialized.length < 2_500_000) {
      window.localStorage.setItem(CROQUI_CUSTOM_SYMBOLS_STORAGE_KEY, serialized);
    } else {
      window.localStorage.removeItem(CROQUI_CUSTOM_SYMBOLS_STORAGE_KEY);
    }
  } catch {
    try {
      window.localStorage.removeItem(CROQUI_CUSTOM_SYMBOLS_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

function readCustomSymbolsLocalCache(): CroquiCustomSymbol[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CROQUI_CUSTOM_SYMBOLS_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as CroquiCustomSymbol[]) : [];
  } catch {
    return [];
  }
}

function writeCroquiLocalCache(demandaCode: string, project: CroquiProjectState): void {
  if (typeof window === 'undefined' || !demandaCode) return;
  try {
    const serialized = JSON.stringify(project);
    if (serialized.length < 2_500_000) {
      window.localStorage.setItem(`${CROQUI_PROJECT_STORAGE_PREFIX}${demandaCode}`, serialized);
    } else {
      window.localStorage.removeItem(`${CROQUI_PROJECT_STORAGE_PREFIX}${demandaCode}`);
    }
  } catch {
    try {
      window.localStorage.removeItem(`${CROQUI_PROJECT_STORAGE_PREFIX}${demandaCode}`);
    } catch {
      // ignore
    }
  }
}

function readCroquiLocalCache(demandaCode: string): CroquiProjectState | null {
  if (typeof window === 'undefined' || !demandaCode) return null;
  const norm = normalizeDemandaCode(demandaCode) || demandaCode;
  for (const key of [norm, demandaCode]) {
    try {
      const raw = window.localStorage.getItem(`${CROQUI_PROJECT_STORAGE_PREFIX}${key}`);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as CroquiProjectState;
      if (parsed && Array.isArray(parsed.objects)) {
        return parsed;
      }
    } catch {
      // ignore corrupted localStorage entry
    }
  }
  return null;
}

export async function loadPersistedCroquiAssets(): Promise<CroquiAssetsBundle> {
  const localCacheVeh = loadCustomVehicleImagesFromStorage();
  const localCacheSyms = readCustomSymbolsLocalCache();

  const [idbAssets, serverAssets] = await Promise.all([
    loadIdbCroquiAssets().catch(
      (): CroquiAssetsBundle => ({ vehicleImages: {}, customSymbols: [] })
    ),
    fetch('/api/croqui/assets')
      .then(async (r) => (r.ok ? ((await r.json()) as CroquiAssetsBundle) : null))
      .catch(() => null),
  ]);

  const idbTime = parseTime(idbAssets.updatedAt);
  const srvTime = parseTime(serverAssets?.updatedAt);

  let vehicleImages: VehicleCustomImageMap;
  let customSymbols: CroquiCustomSymbol[];
  let updatedAt = idbAssets.updatedAt || serverAssets?.updatedAt;

  if (srvTime > 0 || idbTime > 0) {
    if (serverAssets && srvTime > idbTime) {
      vehicleImages = serverAssets.vehicleImages || {};
      customSymbols = serverAssets.customSymbols || [];
      updatedAt = serverAssets.updatedAt;
    } else {
      vehicleImages = idbAssets.vehicleImages || {};
      customSymbols = idbAssets.customSymbols || [];
      updatedAt = idbAssets.updatedAt;
    }
  } else if (serverAssets) {
    vehicleImages = mergeVehicleImages(
      mergeVehicleImages(localCacheVeh, serverAssets.vehicleImages || {}),
      idbAssets.vehicleImages
    );
    customSymbols = mergeCustomSymbols(
      mergeCustomSymbols(localCacheSyms, serverAssets.customSymbols || []),
      idbAssets.customSymbols
    );
  } else {
    vehicleImages = mergeVehicleImages(localCacheVeh, idbAssets.vehicleImages);
    customSymbols = mergeCustomSymbols(localCacheSyms, idbAssets.customSymbols);
  }

  const merged: CroquiAssetsBundle = {
    vehicleImages,
    customSymbols,
    updatedAt,
  };

  setCustomVehicleImages(vehicleImages);
  saveCustomVehicleImagesToStorage(vehicleImages);
  writeCustomSymbolsLocalCache(customSymbols);

  const hasAny =
    Object.keys(vehicleImages).length > 0 || customSymbols.length > 0;
  const syncStamp = updatedAt || new Date().toISOString();

  if (srvTime > idbTime || (!idbTime && hasAny)) {
    void saveIdbCroquiAssets({ ...merged, updatedAt: syncStamp }).catch(() => {});
  }
  if (serverAssets && (idbTime > srvTime || (!srvTime && hasAny))) {
    void fetch('/api/croqui/assets', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...merged, updatedAt: syncStamp }),
    }).catch(() => {});
  }

  return merged;
}

export async function persistCroquiAssets(bundle: {
  vehicleImages: VehicleCustomImageMap;
  customSymbols: CroquiCustomSymbol[];
}): Promise<CroquiAssetsBundle> {
  const stamped: CroquiAssetsBundle = {
    vehicleImages: bundle.vehicleImages || {},
    customSymbols: Array.isArray(bundle.customSymbols) ? bundle.customSymbols : [],
    updatedAt: new Date().toISOString(),
  };

  setCustomVehicleImages(stamped.vehicleImages);
  saveCustomVehicleImagesToStorage(stamped.vehicleImages);
  writeCustomSymbolsLocalCache(stamped.customSymbols);

  let idbOk = false;
  let serverOk = false;

  await saveIdbCroquiAssets(stamped)
    .then(() => {
      idbOk = true;
    })
    .catch((err) => {
      console.error('Falha ao salvar ativos do croqui no IndexedDB:', err);
    });

  try {
    const res = await fetch('/api/croqui/assets', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(stamped),
    });
    if (res.ok) {
      serverOk = true;
    }
  } catch (err) {
    console.error('Falha ao salvar ativos do croqui no servidor:', err);
  }

  if (!idbOk && !serverOk) {
    throw new Error('Não foi possível gravar as silhuetas e elementos personalizados.');
  }

  return stamped;
}

export async function loadPersistedCroquiProject(
  demandaCode: string
): Promise<CroquiProjectState | null> {
  const norm = normalizeDemandaCode(demandaCode) || demandaCode;
  if (!norm) return null;

  const lsProj = readCroquiLocalCache(norm);
  const [idbProj, serverProj] = await Promise.all([
    loadIdbCroquiProject(norm).catch(() => null),
    fetch(`/api/croqui/projetos/${encodeURIComponent(norm)}`)
      .then(async (r) => (r.ok ? ((await r.json()) as CroquiProjectState) : null))
      .catch(() => null),
  ]);

  const candidates = [serverProj, idbProj, lsProj].filter(
    (p): p is CroquiProjectState => Boolean(p && Array.isArray(p.objects))
  );
  if (candidates.length === 0) return null;

  // Prefer the newest valid copy based on updatedAt (fallback to server/idb order)
  candidates.sort((a, b) => parseTime(b.updatedAt) - parseTime(a.updatedAt));
  const best = candidates[0];

  // Hydrate missing/older local cache + IDB silently
  writeCroquiLocalCache(norm, best);
  if (!idbProj || parseTime(best.updatedAt) > parseTime(idbProj.updatedAt)) {
    void saveIdbCroquiProject(norm, best).catch(() => {});
  }
  if (!serverProj || parseTime(best.updatedAt) > parseTime(serverProj.updatedAt)) {
    void fetch(`/api/croqui/projetos/${encodeURIComponent(norm)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(best),
    }).catch(() => {});
  }

  return best;
}

export async function persistCroquiProject(
  demandaCode: string,
  project: CroquiProjectState,
  options?: { keepalive?: boolean }
): Promise<CroquiProjectState> {
  const norm = normalizeDemandaCode(demandaCode) || demandaCode;
  if (!norm) {
    throw new Error('Demanda inválida para salvar o croqui.');
  }

  const stamped: CroquiProjectState = {
    ...project,
    demandaCode: norm,
    updatedAt: new Date().toISOString(),
  };

  writeCroquiLocalCache(norm, stamped);

  let idbOk = false;
  let serverOk = false;

  const idbPromise = saveIdbCroquiProject(norm, stamped)
    .then(() => {
      idbOk = true;
    })
    .catch((err) => {
      console.error('Falha ao salvar croqui no IndexedDB:', err);
    });

  const bodyJson = JSON.stringify(stamped);
  const canKeepalive = Boolean(options?.keepalive && bodyJson.length < 60_000);
  const serverPromise = fetch(`/api/croqui/projetos/${encodeURIComponent(norm)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: bodyJson,
    ...(canKeepalive ? { keepalive: true } : {}),
  })
    .then((res) => {
      if (res.ok) serverOk = true;
    })
    .catch((err) => {
      console.error('Falha ao salvar croqui no servidor:', err);
    });

  await Promise.all([idbPromise, serverPromise]);

  if (!idbOk && !serverOk) {
    throw new Error('Não foi possível salvar o croqui no banco local ou no servidor.');
  }

  return stamped;
}

export async function removePersistedCroquiProject(demandaCode: string): Promise<void> {
  const norm = normalizeDemandaCode(demandaCode) || demandaCode;
  if (!norm) return;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(`${CROQUI_PROJECT_STORAGE_PREFIX}${norm}`);
    } catch {
      // ignore
    }
  }
  await Promise.all([
    deleteIdbCroquiProject(norm).catch(() => {}),
    fetch(`/api/croqui/projetos/${encodeURIComponent(norm)}`, {
      method: 'DELETE',
    }).catch(() => {}),
  ]);
}
