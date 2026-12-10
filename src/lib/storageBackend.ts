import {
  allocateIdInMeta,
  applyHsqldbBatchToLocal,
  computeLocalYearCountsFromDemandas,
  deleteLocalCroquiProject,
  deleteLocalDemandaFotoDoc,
  deleteLocalIndividualDemanda,
  ensureLocalWorkspace,
  exportLocalFullDatabase,
  extractYearFromDtPericia,
  findLocalCachedDemanda,
  findLocalCachedDemandaByChildId,
  getPhotoDirectoryStatus,
  hashPasswordClient,
  importFullDatabaseToLocal,
  isDirectoryPickerSupported,
  loadAllLocalDemandas,
  loadLocalCroquiAssets,
  loadLocalCroquiProject,
  loadLocalDbForYear,
  loadLocalFotosForDemanda,
  openPhotoFolderPickerImages,
  pickPhotoDirectory,
  resetLocalSessionCache,
  sanitizeYearKey,
  saveLocalCatalogPartition,
  saveLocalCroquiAssets,
  saveLocalCroquiProject,
  saveLocalDemandaFotoDoc,
  saveLocalIndividualDemanda,
  searchLocalAllYears,
  searchLocalTextsAllYears,
  updateLocalDemandaFotoDoc,
  updateLocalWorkspaceMeta,
  type CatalogKey,
  type NextIds,
  type SharedCatalogs,
  type StoredDemandaDoc,
  type UserWorkspaceMeta,
} from './localIndexedDb';

export type { CatalogKey, NextIds, SharedCatalogs, StoredDemandaDoc, UserWorkspaceMeta };
export {
  allocateIdInMeta,
  extractYearFromDtPericia,
  getPhotoDirectoryStatus,
  hashPasswordClient,
  isDirectoryPickerSupported,
  openPhotoFolderPickerImages,
  pickPhotoDirectory,
  sanitizeYearKey,
};

export function resetStorageSessionCache(): void {
  resetLocalSessionCache();
}

export function getActiveOwnerId(): string {
  return 'local';
}

export const ensureWorkspace = ensureLocalWorkspace;
export const loadAllDemandas = loadAllLocalDemandas;
export const loadFotosForDemanda = loadLocalFotosForDemanda;
export const updateWorkspaceMeta = updateLocalWorkspaceMeta;
export const saveCatalogPartition = saveLocalCatalogPartition;
export const computeYearCountsFromDemandas = computeLocalYearCountsFromDemandas;
export const saveIndividualDemanda = saveLocalIndividualDemanda;
export const deleteIndividualDemanda = deleteLocalIndividualDemanda;
export const saveDemandaFotoDoc = saveLocalDemandaFotoDoc;
export const updateDemandaFotoDoc = updateLocalDemandaFotoDoc;
export const deleteDemandaFotoDoc = deleteLocalDemandaFotoDoc;
export const loadCroquiAssets = loadLocalCroquiAssets;
export const saveCroquiAssets = saveLocalCroquiAssets;
export const loadCroquiProject = loadLocalCroquiProject;
export const saveCroquiProject = saveLocalCroquiProject;
export const deleteCroquiProject = deleteLocalCroquiProject;
export const loadDbForYear = loadLocalDbForYear;
export const findCachedDemanda = findLocalCachedDemanda;
export const findCachedDemandaByChildId = findLocalCachedDemandaByChildId;
export const searchAllYears = searchLocalAllYears;
export const searchTextsAllYears = searchLocalTextsAllYears;
export const exportFullDatabase = exportLocalFullDatabase;
export const importFullDatabase = importFullDatabaseToLocal;
export const applyHsqldbBatch = applyHsqldbBatchToLocal;
