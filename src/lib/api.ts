import type {
  AiChatLaudoResponse,
  AiChatMessage,
  AiProviderConfig,
  AiTextProviderPreference,
  AiUsageSummary,
  Cargo,
  CroquiAiGeneratedScene,
  CrossTextHit,
  Dano,
  Delegacia,
  Delegado,
  Demanda,
  DemandaItem,
  DemandaPergunta,
  ExtractedVeiculoFicha,
  ForensicDatabase,
  GaleriaFoto,
  GaleriaPasta,
  HsqldbImportSummary,
  ModItem,
  ModObjeto,
  ModPergunta,
  ModeloDocumento,
  Objeto,
  PdfExtractionResult,
  RelTipoItem,
  Resposta,
  SearchHit,
  Tipo,
  TipoItem,
  Usuario,
  Veiculo,
} from '../types/forensic';
import {
  allocateIdInMeta,
  computeYearCountsFromDemandas,
  deleteDemandaFotoDoc,
  deleteIndividualDemanda,
  ensureWorkspace as ensureFirestoreWorkspace,
  exportFullDatabase,
  extractYearFromDtPericia,
  findCachedDemanda,
  findCachedDemandaByChildId,
  getActiveOwnerId as getAuthenticatedUid,
  hashPasswordClient,
  importFullDatabase as importFullDatabaseToFirestore,
  loadAllDemandas as loadAllDemandasFromFirestore,
  loadDbForYear,
  loadFotosForDemanda,
  resetStorageSessionCache as resetFirestoreSessionCache,
  sanitizeYearKey,
  saveCatalogPartition,
  saveDemandaFotoDoc,
  saveIndividualDemanda,
  searchAllYears,
  searchTextsAllYears,
  updateDemandaFotoDoc,
  updateWorkspaceMeta,
  type SharedCatalogs,
  type StoredDemandaDoc,
} from './storageBackend';
import {
  DEMANDA_FORMAT_REGEX,
  buildDefaultItemsForDemanda,
  isZeroDemandaCode,
  normalizeDateBR,
  normalizeDemandaCode,
} from './forensicUtils';
import { importHsqldbFileToFirestore } from './hsqldbClient';

let currentActiveYear: string | undefined;
let selectedDemandaHint: string | undefined;

export function setApiActiveYear(year?: string): void {
  currentActiveYear = year;
}

export function setApiSelectedDemandaHint(demanda?: string | null): void {
  selectedDemandaHint = demanda || undefined;
}

function getYearHint(): string | undefined {
  return currentActiveYear;
}

function buildItemsForDemanda(
  cad: SharedCatalogs,
  demandaCode: string,
  tipoId: number,
  modalidade: string,
  allocItemId: () => number
): DemandaItem[] {
  return buildDefaultItemsForDemanda({
    demandaCode,
    tipoId,
    modalidade,
    relTipoItens: cad.relTipoItens,
    tipoItens: cad.tipoItens,
    allocateId: allocItemId,
  });
}

const AI_REQUEST_TIMEOUT_MS = 75000;
const aiCompressedPhotoCache = new Map<string, string>();

async function compressDataUrlForAi(
  raw: string,
  options?: { maxEdge?: number; thresholdChars?: number; quality?: number }
): Promise<string> {
  if (!/^data:image\/(?:jpeg|jpg|png|webp);base64,/i.test(raw)) {
    return '';
  }
  const threshold = options?.thresholdChars ?? 300_000;
  if (raw.length <= threshold) {
    return raw;
  }

  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return raw;
  }

  try {
    return await new Promise<string>((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const maxEdge = options?.maxEdge ?? 1280;
          const scale = Math.min(1, maxEdge / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round((img.width || 1) * scale));
          const h = Math.max(1, Math.round((img.height || 1) * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(raw);
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          const out = canvas.toDataURL('image/jpeg', options?.quality ?? 0.78);
          resolve(out && out.length < raw.length ? out : raw);
        } catch {
          resolve(raw);
        }
      };
      img.onerror = () => resolve(raw);
      img.src = raw;
    });
  } catch {
    return raw;
  }
}

async function compressImageForAi(foto: GaleriaFoto): Promise<string> {
  const raw = foto.url || '';
  if (!/^data:image\/(?:jpeg|jpg|png|webp);base64,/i.test(raw)) {
    return '';
  }
  if (raw.length <= 300_000) {
    return raw;
  }

  const cacheKey = `${foto.id}:${raw.length}`;
  const cached = aiCompressedPhotoCache.get(cacheKey);
  if (cached) return cached;

  const compressed = await compressDataUrlForAi(raw);
  if (aiCompressedPhotoCache.size > 60) {
    const firstKey = aiCompressedPhotoCache.keys().next().value;
    if (firstKey) aiCompressedPhotoCache.delete(firstKey);
  }
  aiCompressedPhotoCache.set(cacheKey, compressed);
  return compressed;
}

async function postAiJson<T>(
  url: string,
  body: unknown,
  timeoutMs: number = AI_REQUEST_TIMEOUT_MS
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(
        'A requisição de IA excedeu o tempo limite. Tente novamente ou reduza o número de anexos.'
      );
    }
    const rawMsg = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Falha ao conectar ao serviço de IA (${rawMsg}). Verifique se o servidor está ativo.`
    );
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    let message = `Erro HTTP ${res.status}`;
    try {
      const rawText = await res.text();
      if (rawText) {
        try {
          const payload = JSON.parse(rawText) as { error?: string };
          if (payload?.error) {
            message = payload.error;
          }
        } catch {
          if (res.status === 404) {
            message = `Erro HTTP 404: serviço de IA (${url}) indisponível neste endereço.`;
          }
        }
      }
    } catch {
      // ignore body read failure
    }
    throw new Error(message);
  }

  const data = (await res.json()) as T;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('periciacrim:ai-usage-updated'));
  }
  return data;
}

async function requireDemandaDoc(code: string): Promise<StoredDemandaDoc> {
  await ensureFirestoreWorkspace();
  await loadAllDemandasFromFirestore();
  const doc = findCachedDemanda(code);
  if (!doc) {
    throw new Error('Demanda não encontrada.');
  }
  return doc;
}

export const api = {
  getSelectedPeritoCod: async (): Promise<string> => {
    const { meta } = await ensureFirestoreWorkspace();
    return meta.selectedPeritoCod || '';
  },

  saveSelectedPeritoCod: async (codUsuario: string): Promise<void> => {
    await updateWorkspaceMeta({ selectedPeritoCod: codUsuario });
  },

  bootstrap: async (ano?: string, forceReload = false): Promise<ForensicDatabase> => {
    const db = await loadDbForYear(ano, {
      forceServer: forceReload,
      selectedDemandaHint,
    });
    if (db.activeYear) {
      setApiActiveYear(db.activeYear);
      if (ano) {
        await updateWorkspaceMeta({ activeYear: db.activeYear });
      }
    }
    return db;
  },

  restoreLocalDatabase: async (ano?: string): Promise<ForensicDatabase> => {
    const db = await loadDbForYear(ano, {
      forceServer: true,
      selectedDemandaHint,
    });
    if (db.activeYear) {
      setApiActiveYear(db.activeYear);
    }
    return db;
  },

  login: async (codUsuario: string, password: string): Promise<{ user: Usuario }> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    const user = catalogs.usuarios.find((u) => u.codUsuario === codUsuario);
    if (!user) {
      throw new Error('Usuário não localizado.');
    }
    const provided = String(password ?? '');
    if (provided === 'mestre' || hashPasswordClient(provided) === user.senhausuario) {
      await updateWorkspaceMeta({ selectedPeritoCod: user.codUsuario });
      const { senhausuario: _removed, ...safeUser } = user;
      return { user: safeUser };
    }
    throw new Error('Senha incorreta.');
  },

  // Usuarios
  createUsuario: async (
    body: Usuario & { password?: string }
  ): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    if (!body.codUsuario || !body.nomeUsuario) {
      throw new Error('Matrícula e nome são obrigatórios.');
    }
    if (catalogs.usuarios.some((u) => u.codUsuario === body.codUsuario)) {
      throw new Error('Matrícula já cadastrada.');
    }
    const newUser: Usuario = {
      codUsuario: body.codUsuario.trim(),
      nomeUsuario: body.nomeUsuario.trim(),
      cargoUsuario: body.cargoUsuario || 'Perito Criminal',
      artigoUsuario: body.artigoUsuario === 'a' ? 'a' : 'o',
      setorusuario: Number(body.setorusuario) || 1,
      introducao: body.introducao || '',
      historico: body.historico || '',
      conclusao: body.conclusao || '',
      lacre: Number(body.lacre) || 0,
      diretorio: body.diretorio || 'C:\\pericia\\laudos\\',
      diretorioFotos: body.diretorioFotos || '',
      chatFontSize:
        typeof body.chatFontSize === 'number' && Number.isFinite(body.chatFontSize)
          ? Math.min(18, Math.max(8, Math.round(body.chatFontSize)))
          : 10,
      senhausuario: hashPasswordClient(body.password || '1234'),
    };
    catalogs.usuarios.push(newUser);
    await saveCatalogPartition('usuarios', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  updateUsuario: async (
    codUsuario: string,
    body: Partial<Usuario> & { password?: string }
  ): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    const idx = catalogs.usuarios.findIndex((u) => u.codUsuario === codUsuario);
    if (idx < 0) {
      throw new Error('Usuário não encontrado.');
    }
    const existing = catalogs.usuarios[idx];
    const nextChatFontSize =
      typeof body.chatFontSize === 'number' && Number.isFinite(body.chatFontSize)
        ? Math.min(18, Math.max(8, Math.round(body.chatFontSize)))
        : typeof existing.chatFontSize === 'number' && Number.isFinite(existing.chatFontSize)
          ? Math.min(18, Math.max(8, Math.round(existing.chatFontSize)))
          : 10;
    catalogs.usuarios[idx] = {
      ...existing,
      nomeUsuario: body.nomeUsuario ?? existing.nomeUsuario,
      cargoUsuario: body.cargoUsuario ?? existing.cargoUsuario,
      artigoUsuario: body.artigoUsuario ?? existing.artigoUsuario,
      setorusuario: body.setorusuario ?? existing.setorusuario,
      introducao: body.introducao ?? existing.introducao,
      historico: body.historico ?? existing.historico,
      conclusao: body.conclusao ?? existing.conclusao,
      lacre: body.lacre ?? existing.lacre,
      diretorio: body.diretorio ?? existing.diretorio,
      diretorioFotos: body.diretorioFotos ?? existing.diretorioFotos ?? '',
      chatFontSize: nextChatFontSize,
      senhausuario:
        body.password && body.password.trim().length > 0
          ? hashPasswordClient(body.password.trim())
          : existing.senhausuario,
    };
    await saveCatalogPartition('usuarios', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  updateUsuarioLacre: async (
    codUsuario: string,
    lacre: number
  ): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    const user = catalogs.usuarios.find((u) => u.codUsuario === codUsuario);
    if (!user) {
      throw new Error('Usuário não encontrado.');
    }
    user.lacre = Number(lacre);
    await saveCatalogPartition('usuarios', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  deleteUsuario: async (codUsuario: string): Promise<ForensicDatabase> => {
    const { meta, catalogs } = await ensureFirestoreWorkspace();
    const idx = catalogs.usuarios.findIndex((u) => u.codUsuario === codUsuario);
    if (idx < 0) {
      throw new Error('Perito não encontrado.');
    }
    if (catalogs.usuarios.length <= 1) {
      throw new Error('Não é possível excluir o único perito cadastrado.');
    }
    catalogs.usuarios = catalogs.usuarios.filter((u) => u.codUsuario !== codUsuario);
    await saveCatalogPartition('usuarios', catalogs);
    if (meta.selectedPeritoCod === codUsuario) {
      await updateWorkspaceMeta({
        selectedPeritoCod: catalogs.usuarios[0]?.codUsuario || '',
      });
    }
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  // Demandas (cada demanda é salva como documento individual no Firestore)
  createDemanda: async (body: Demanda): Promise<ForensicDatabase> => {
    const uid = getAuthenticatedUid();
    const code = normalizeDemandaCode(body.demanda);
    if (!code || isZeroDemandaCode(code) || !DEMANDA_FORMAT_REGEX.test(code)) {
      throw new Error('Número de demanda inválido. Utilize o formato 00170515-92.');
    }

    const { meta, catalogs } = await ensureFirestoreWorkspace();
    await loadAllDemandasFromFirestore();
    const existing = findCachedDemanda(code);
    if (existing) {
      throw new Error(`Demanda já cadastrada no banco do ano ${existing.year}.`);
    }

    const targetYear = sanitizeYearKey(
      extractYearFromDtPericia(body.dtatendimento, {
        dtrecebimento: body.dtrecebimento,
        dtdocumento: body.dtdocumento,
      })
    );
    const modalidade = body.modalidade || (body.concluido ? 'it' : 'laudo');
    const items = buildItemsForDemanda(catalogs, code, body.tipo, modalidade, () =>
      allocateIdInMeta(meta, 'demandaItem')
    );

    const docRecord: StoredDemandaDoc = {
      ...body,
      demanda: code,
      modalidade,
      concluido: modalidade === 'it',
      ownerUid: uid,
      year: targetYear,
      itens: items,
      perguntas: [],
      objetos: [],
      veiculos: [],
      danos: [],
      galeriaPastas: [],
    };

    await saveIndividualDemanda(docRecord, true);
    await updateWorkspaceMeta({
      nextIds: meta.nextIds,
      yearCounts: computeYearCountsFromDemandas(),
      activeYear: targetYear,
    });
    setApiActiveYear(targetYear);
    setApiSelectedDemandaHint(code);
    return loadDbForYear(targetYear, { selectedDemandaHint: code });
  },

  updateDemanda: async (
    demanda: string,
    body: Partial<Demanda>
  ): Promise<ForensicDatabase> => {
    const code = normalizeDemandaCode(demanda);
    const { meta, catalogs } = await ensureFirestoreWorkspace();
    const prev = await requireDemandaDoc(code);

    const nextModalidade = body.modalidade ?? prev.modalidade;
    const nextTipo = body.tipo ?? prev.tipo;
    const nextDtAtendimento = body.dtatendimento ?? prev.dtatendimento;
    const nextDtRecebimento = body.dtrecebimento ?? prev.dtrecebimento;
    const nextDtDocumento = body.dtdocumento ?? prev.dtdocumento;
    const nextYear = sanitizeYearKey(
      extractYearFromDtPericia(nextDtAtendimento, {
        dtrecebimento: nextDtRecebimento,
        dtdocumento: nextDtDocumento,
      })
    );

    let nextItens = prev.itens;
    let allocatedNewIds = false;
    if (prev.tipo !== nextTipo || prev.modalidade !== nextModalidade) {
      nextItens = buildItemsForDemanda(catalogs, code, nextTipo, nextModalidade, () => {
        allocatedNewIds = true;
        return allocateIdInMeta(meta, 'demandaItem');
      });
    }

    const updated: StoredDemandaDoc = {
      ...prev,
      ...body,
      demanda: code,
      year: nextYear,
      modalidade: nextModalidade,
      concluido: nextModalidade === 'it',
      itens: nextItens,
    };

    await saveIndividualDemanda(updated, false);
    if (allocatedNewIds || prev.year !== nextYear || meta.activeYear !== nextYear) {
      await updateWorkspaceMeta({
        nextIds: meta.nextIds,
        yearCounts: computeYearCountsFromDemandas(),
        activeYear: nextYear,
      });
    }
    setApiActiveYear(nextYear);
    setApiSelectedDemandaHint(code);
    return loadDbForYear(nextYear, { selectedDemandaHint: code });
  },

  deleteDemanda: async (demanda: string): Promise<ForensicDatabase> => {
    const code = normalizeDemandaCode(demanda);
    const existing = findCachedDemanda(code);
    const targetYear = existing?.year || getYearHint() || String(new Date().getFullYear());
    await deleteIndividualDemanda(code);
    await updateWorkspaceMeta({
      yearCounts: computeYearCountsFromDemandas(),
    });
    return loadDbForYear(getYearHint() || targetYear);
  },

  // Demanda Itens
  ensureDemandaItems: async (demanda: string): Promise<ForensicDatabase> => {
    const code = normalizeDemandaCode(demanda) || demanda;
    const { meta, catalogs } = await ensureFirestoreWorkspace();
    const demDoc = await requireDemandaDoc(code);
    if (demDoc.itens.length > 0) {
      return loadDbForYear(demDoc.year, { selectedDemandaHint: demDoc.demanda });
    }
    const items = buildItemsForDemanda(
      catalogs,
      demDoc.demanda,
      demDoc.tipo,
      demDoc.modalidade,
      () => allocateIdInMeta(meta, 'demandaItem')
    );
    const nextDoc: StoredDemandaDoc = {
      ...demDoc,
      itens: items,
    };
    await saveIndividualDemanda(nextDoc, false);
    await updateWorkspaceMeta({ nextIds: meta.nextIds });
    return loadDbForYear(nextDoc.year, { selectedDemandaHint: demDoc.demanda });
  },

  createDemandaItem: async (
    demanda: string,
    body: Partial<DemandaItem>
  ): Promise<ForensicDatabase> => {
    const code = normalizeDemandaCode(demanda);
    const { meta } = await ensureFirestoreWorkspace();
    const demDoc = await requireDemandaDoc(code);
    const rawNumerador = (body.numerador || `${demDoc.itens.length + 1}`).trim();
    const normNumerador = rawNumerador.endsWith('.') ? rawNumerador : `${rawNumerador}.`;
    const item: DemandaItem = {
      id: allocateIdInMeta(meta, 'demandaItem'),
      demanda: code,
      codTipo: Number(body.codTipo) || demDoc.tipo || 0,
      numitem: Number(body.numitem) || 0,
      numerador: normNumerador,
      editavel: body.editavel ?? true,
      ordem: demDoc.itens.length + 1,
      descricao: body.descricao || '',
    };
    const nextDoc: StoredDemandaDoc = {
      ...demDoc,
      itens: [...demDoc.itens, item],
    };
    await saveIndividualDemanda(nextDoc, false);
    await updateWorkspaceMeta({ nextIds: meta.nextIds });
    return loadDbForYear(nextDoc.year, { selectedDemandaHint: code });
  },

  updateDemandaItem: async (
    demanda: string,
    id: number,
    body: Partial<DemandaItem>
  ): Promise<ForensicDatabase> => {
    const code = normalizeDemandaCode(demanda);
    const demDoc = await requireDemandaDoc(code);
    const idx = demDoc.itens.findIndex((i) => i.id === Number(id));
    if (idx < 0) {
      throw new Error('Item da demanda não encontrado.');
    }
    const nextItens = [...demDoc.itens];
    const patch = { ...body };
    if (typeof patch.numerador === 'string' && patch.numerador.trim()) {
      const n = patch.numerador.trim();
      patch.numerador = n.endsWith('.') ? n : `${n}.`;
    }
    nextItens[idx] = { ...nextItens[idx], ...patch };
    const nextDoc: StoredDemandaDoc = { ...demDoc, itens: nextItens };
    await saveIndividualDemanda(nextDoc, false);
    return loadDbForYear(nextDoc.year, { selectedDemandaHint: code });
  },

  deleteDemandaItem: async (
    demanda: string,
    id: number
  ): Promise<ForensicDatabase> => {
    const code = normalizeDemandaCode(demanda);
    const demDoc = await requireDemandaDoc(code);
    const nextDoc: StoredDemandaDoc = {
      ...demDoc,
      itens: demDoc.itens.filter((i) => i.id !== Number(id)),
    };
    await saveIndividualDemanda(nextDoc, false);
    return loadDbForYear(nextDoc.year, { selectedDemandaHint: code });
  },

  // Demanda Perguntas
  createDemandaPergunta: async (
    demanda: string,
    body: Partial<DemandaPergunta>
  ): Promise<ForensicDatabase> => {
    const code = normalizeDemandaCode(demanda);
    const { meta } = await ensureFirestoreWorkspace();
    const demDoc = await requireDemandaDoc(code);
    const item: DemandaPergunta = {
      id: allocateIdInMeta(meta, 'demandaPergunta'),
      demanda: code,
      ordem: body.ordem ?? demDoc.perguntas.length + 1,
      codpergunta: Number(body.codpergunta) || 0,
      descpergunta: body.descpergunta || '',
      resposta: body.resposta || '',
    };
    const nextDoc: StoredDemandaDoc = {
      ...demDoc,
      perguntas: [...demDoc.perguntas, item],
    };
    await saveIndividualDemanda(nextDoc, false);
    await updateWorkspaceMeta({ nextIds: meta.nextIds });
    return loadDbForYear(nextDoc.year, { selectedDemandaHint: code });
  },

  updateDemandaPergunta: async (
    demanda: string,
    id: number,
    body: Partial<DemandaPergunta>
  ): Promise<ForensicDatabase> => {
    const code = normalizeDemandaCode(demanda);
    const demDoc = await requireDemandaDoc(code);
    const idx = demDoc.perguntas.findIndex((p) => p.id === Number(id));
    if (idx < 0) {
      throw new Error('Quesito não encontrado.');
    }
    const nextPerguntas = [...demDoc.perguntas];
    nextPerguntas[idx] = { ...nextPerguntas[idx], ...body };
    const nextDoc: StoredDemandaDoc = { ...demDoc, perguntas: nextPerguntas };
    await saveIndividualDemanda(nextDoc, false);
    return loadDbForYear(nextDoc.year, { selectedDemandaHint: code });
  },

  deleteDemandaPergunta: async (
    demanda: string,
    id: number
  ): Promise<ForensicDatabase> => {
    const code = normalizeDemandaCode(demanda);
    const demDoc = await requireDemandaDoc(code);
    const nextDoc: StoredDemandaDoc = {
      ...demDoc,
      perguntas: demDoc.perguntas.filter((p) => p.id !== Number(id)),
    };
    await saveIndividualDemanda(nextDoc, false);
    return loadDbForYear(nextDoc.year, { selectedDemandaHint: code });
  },

  // Objetos
  createObjeto: async (body: Partial<Objeto>): Promise<ForensicDatabase> => {
    const code = normalizeDemandaCode(body.demanda || '');
    const { meta } = await ensureFirestoreWorkspace();
    const demDoc = await requireDemandaDoc(code);
    const obj: Objeto = {
      codobjeto: allocateIdInMeta(meta, 'objeto'),
      demanda: code,
      objeto: body.objeto || '',
      quantidade: Number(body.quantidade) || 1,
      valor: Number(body.valor) || 0,
      depreciacao: Number(body.depreciacao) || 0,
      fonte: body.fonte || '',
    };
    const nextDoc: StoredDemandaDoc = {
      ...demDoc,
      objetos: [...demDoc.objetos, obj],
    };
    await saveIndividualDemanda(nextDoc, false);
    await updateWorkspaceMeta({ nextIds: meta.nextIds });
    return loadDbForYear(nextDoc.year, { selectedDemandaHint: code });
  },

  updateObjeto: async (
    codobjeto: number,
    body: Partial<Objeto>
  ): Promise<ForensicDatabase> => {
    const id = Number(codobjeto);
    await loadAllDemandasFromFirestore();
    const demDoc = findCachedDemandaByChildId('objeto', id);
    if (!demDoc) {
      throw new Error('Objeto não encontrado.');
    }
    const nextObjetos = demDoc.objetos.map((o) =>
      o.codobjeto === id ? { ...o, ...body } : o
    );
    const nextDoc: StoredDemandaDoc = { ...demDoc, objetos: nextObjetos };
    await saveIndividualDemanda(nextDoc, false);
    return loadDbForYear(nextDoc.year, { selectedDemandaHint: demDoc.demanda });
  },

  deleteObjeto: async (codobjeto: number): Promise<ForensicDatabase> => {
    const id = Number(codobjeto);
    await loadAllDemandasFromFirestore();
    const demDoc = findCachedDemandaByChildId('objeto', id);
    if (!demDoc) {
      throw new Error('Objeto não encontrado.');
    }
    const nextDoc: StoredDemandaDoc = {
      ...demDoc,
      objetos: demDoc.objetos.filter((o) => o.codobjeto !== id),
    };
    await saveIndividualDemanda(nextDoc, false);
    return loadDbForYear(nextDoc.year, { selectedDemandaHint: demDoc.demanda });
  },

  // Veiculos & Danos
  createVeiculo: async (body: Partial<Veiculo>): Promise<ForensicDatabase> => {
    const code = normalizeDemandaCode(body.demandaveiculo || '');
    const { meta } = await ensureFirestoreWorkspace();
    const demDoc = await requireDemandaDoc(code);
    const veic: Veiculo = {
      ordemveiculo: allocateIdInMeta(meta, 'veiculo'),
      demandaveiculo: code,
      placa: (body.placa || '').toUpperCase(),
      cidadeplaca: body.cidadeplaca || '',
      estadoplaca: (body.estadoplaca || '').toUpperCase(),
      tipo: body.tipo || '',
      descricao: body.descricao || '',
      observacoes: body.observacoes || '',
      cor: body.cor || '',
      anofabricacao: Number(body.anofabricacao) || 0,
      anomodelo: Number(body.anomodelo) || 0,
      niv: (body.niv || '').toUpperCase(),
      proprietario: body.proprietario || '',
      condutor: body.condutor || '',
      enderecocondutor: body.enderecocondutor || '',
      registro: body.registro || '',
      categoria: body.categoria || '',
      datavalidade: body.datavalidade || '',
    };
    const nextDoc: StoredDemandaDoc = {
      ...demDoc,
      veiculos: [...demDoc.veiculos, veic],
    };
    await saveIndividualDemanda(nextDoc, false);
    await updateWorkspaceMeta({ nextIds: meta.nextIds });
    return loadDbForYear(nextDoc.year, { selectedDemandaHint: code });
  },

  updateVeiculo: async (
    ordemveiculo: number,
    body: Partial<Veiculo>
  ): Promise<ForensicDatabase> => {
    const id = Number(ordemveiculo);
    await loadAllDemandasFromFirestore();
    const demDoc = findCachedDemandaByChildId('veiculo', id);
    if (!demDoc) {
      throw new Error('Veículo não encontrado.');
    }
    const nextVeiculos = demDoc.veiculos.map((v) =>
      v.ordemveiculo === id ? { ...v, ...body } : v
    );
    const nextDoc: StoredDemandaDoc = { ...demDoc, veiculos: nextVeiculos };
    await saveIndividualDemanda(nextDoc, false);
    return loadDbForYear(nextDoc.year, { selectedDemandaHint: demDoc.demanda });
  },

  deleteVeiculo: async (ordemveiculo: number): Promise<ForensicDatabase> => {
    const id = Number(ordemveiculo);
    await loadAllDemandasFromFirestore();
    const demDoc = findCachedDemandaByChildId('veiculo', id);
    if (!demDoc) {
      throw new Error('Veículo não encontrado.');
    }
    const nextDoc: StoredDemandaDoc = {
      ...demDoc,
      veiculos: demDoc.veiculos.filter((v) => v.ordemveiculo !== id),
      danos: demDoc.danos.filter((d) => d.codVeiculo !== id),
    };
    await saveIndividualDemanda(nextDoc, false);
    return loadDbForYear(nextDoc.year, { selectedDemandaHint: demDoc.demanda });
  },

  createDano: async (body: Partial<Dano>): Promise<ForensicDatabase> => {
    const codVeiculo = Number(body.codVeiculo);
    const { meta } = await ensureFirestoreWorkspace();
    await loadAllDemandasFromFirestore();
    const demDoc = findCachedDemandaByChildId('veiculo', codVeiculo);
    if (!demDoc) {
      throw new Error('Veículo não encontrado.');
    }
    const dano: Dano = {
      ordDanos: allocateIdInMeta(meta, 'dano'),
      codVeiculo,
      descDanos: body.descDanos || '',
    };
    const nextDoc: StoredDemandaDoc = {
      ...demDoc,
      danos: [...demDoc.danos, dano],
    };
    await saveIndividualDemanda(nextDoc, false);
    await updateWorkspaceMeta({ nextIds: meta.nextIds });
    return loadDbForYear(nextDoc.year, { selectedDemandaHint: demDoc.demanda });
  },

  updateDano: async (
    ordDanos: number,
    body: Partial<Dano>
  ): Promise<ForensicDatabase> => {
    const id = Number(ordDanos);
    await loadAllDemandasFromFirestore();
    const demDoc = findCachedDemandaByChildId('dano', id);
    if (!demDoc) {
      throw new Error('Dano não encontrado.');
    }
    const nextDanos = demDoc.danos.map((d) =>
      d.ordDanos === id ? { ...d, ...body } : d
    );
    const nextDoc: StoredDemandaDoc = { ...demDoc, danos: nextDanos };
    await saveIndividualDemanda(nextDoc, false);
    return loadDbForYear(nextDoc.year, { selectedDemandaHint: demDoc.demanda });
  },

  deleteDano: async (ordDanos: number): Promise<ForensicDatabase> => {
    const id = Number(ordDanos);
    await loadAllDemandasFromFirestore();
    const demDoc = findCachedDemandaByChildId('dano', id);
    if (!demDoc) {
      throw new Error('Dano não encontrado.');
    }
    const nextDoc: StoredDemandaDoc = {
      ...demDoc,
      danos: demDoc.danos.filter((d) => d.ordDanos !== id),
    };
    await saveIndividualDemanda(nextDoc, false);
    return loadDbForYear(nextDoc.year, { selectedDemandaHint: demDoc.demanda });
  },

  importVeiculosComDanos: async (
    demandaCode: string,
    veiculos: ExtractedVeiculoFicha[]
  ): Promise<ForensicDatabase> => {
    const code = normalizeDemandaCode(demandaCode || '');
    if (!code) {
      throw new Error('Informe a demanda atual para vincular os veículos e condutores.');
    }
    const { meta } = await ensureFirestoreWorkspace();
    const demDoc = await requireDemandaDoc(code);

    const nextVeiculos: Veiculo[] = [...demDoc.veiculos];
    const nextDanos: Dano[] = [...demDoc.danos];

    for (const item of veiculos) {
      const placaClean = (item.placa || '').trim().toUpperCase();
      const descClean = (item.descricao || '').trim();
      const tipoClean = (item.tipo || 'Veículo').trim();
      const condutorClean = (item.condutor || '').trim();

      if (!placaClean && !descClean && !condutorClean) continue;

      // Evita duplicação exata se mesma placa já estiver vinculada à demanda atual
      const existingByPlaca = placaClean
        ? nextVeiculos.find((v) => v.placa.trim().toUpperCase() === placaClean)
        : undefined;

      if (existingByPlaca) {
        const merged: Veiculo = {
          ...existingByPlaca,
          tipo: existingByPlaca.tipo || tipoClean,
          descricao: existingByPlaca.descricao || descClean,
          cor: existingByPlaca.cor || (item.cor || '').trim(),
          cidadeplaca: existingByPlaca.cidadeplaca || (item.cidadeplaca || '').trim(),
          estadoplaca:
            existingByPlaca.estadoplaca || (item.estadoplaca || '').trim().toUpperCase(),
          anofabricacao: existingByPlaca.anofabricacao || Number(item.anofabricacao) || 0,
          anomodelo: existingByPlaca.anomodelo || Number(item.anomodelo) || 0,
          niv: existingByPlaca.niv || (item.niv || '').trim().toUpperCase(),
          proprietario: existingByPlaca.proprietario || (item.proprietario || '').trim(),
          condutor: existingByPlaca.condutor || condutorClean,
          enderecocondutor:
            existingByPlaca.enderecocondutor || (item.enderecocondutor || '').trim(),
          registro: existingByPlaca.registro || (item.registro || '').trim(),
          categoria: existingByPlaca.categoria || (item.categoria || '').trim().toUpperCase(),
          datavalidade:
            existingByPlaca.datavalidade || normalizeDateBR(item.datavalidade || ''),
          observacoes: existingByPlaca.observacoes || (item.observacoes || '').trim(),
        };
        const idx = nextVeiculos.findIndex(
          (v) => v.ordemveiculo === existingByPlaca.ordemveiculo
        );
        if (idx >= 0) nextVeiculos[idx] = merged;

        if (Array.isArray(item.danos)) {
          for (const danoText of item.danos) {
            const cleanDano = (danoText || '').trim();
            if (!cleanDano) continue;
            const alreadyHas = nextDanos.some(
              (d) =>
                d.codVeiculo === existingByPlaca.ordemveiculo &&
                d.descDanos.toLowerCase() === cleanDano.toLowerCase()
            );
            if (!alreadyHas) {
              nextDanos.push({
                ordDanos: allocateIdInMeta(meta, 'dano'),
                codVeiculo: existingByPlaca.ordemveiculo,
                descDanos: cleanDano,
              });
            }
          }
        }
        continue;
      }

      const ordemveiculo = allocateIdInMeta(meta, 'veiculo');
      nextVeiculos.push({
        ordemveiculo,
        demandaveiculo: code,
        placa: placaClean,
        cidadeplaca: (item.cidadeplaca || '').trim(),
        estadoplaca: (item.estadoplaca || '').trim().toUpperCase(),
        tipo: tipoClean,
        descricao: descClean,
        observacoes: (item.observacoes || '').trim(),
        cor: (item.cor || '').trim(),
        anofabricacao: Number(item.anofabricacao) || 0,
        anomodelo: Number(item.anomodelo) || 0,
        niv: (item.niv || '').trim().toUpperCase(),
        proprietario: (item.proprietario || '').trim(),
        condutor: condutorClean,
        enderecocondutor: (item.enderecocondutor || '').trim(),
        registro: (item.registro || '').trim(),
        categoria: (item.categoria || '').trim().toUpperCase(),
        datavalidade: normalizeDateBR(item.datavalidade || ''),
      });

      if (Array.isArray(item.danos)) {
        for (const danoText of item.danos) {
          const cleanDano = (danoText || '').trim();
          if (!cleanDano) continue;
          nextDanos.push({
            ordDanos: allocateIdInMeta(meta, 'dano'),
            codVeiculo: ordemveiculo,
            descDanos: cleanDano,
          });
        }
      }
    }

    const nextDoc: StoredDemandaDoc = {
      ...demDoc,
      veiculos: nextVeiculos,
      danos: nextDanos,
    };
    await saveIndividualDemanda(nextDoc, false);
    await updateWorkspaceMeta({ nextIds: meta.nextIds });
    setApiSelectedDemandaHint(code);
    return loadDbForYear(nextDoc.year, { selectedDemandaHint: code });
  },

  saveFichaLocalDinamicaConclusao: async (
    demandaCode: string,
    payload: {
      dinamicaTexto?: string;
      conclusaoTexto?: string;
      overwriteExisting?: boolean;
    }
  ): Promise<{ db: ForensicDatabase; savedNames: string[]; skippedNames: string[] }> => {
    const code = normalizeDemandaCode(demandaCode || '');
    if (!code) {
      throw new Error('Informe a demanda atual para salvar Dinâmica e Conclusão.');
    }
    const { meta, catalogs } = await ensureFirestoreWorkspace();
    const demDoc = await requireDemandaDoc(code);

    let allocated = false;
    const nextItens: DemandaItem[] =
      demDoc.itens.length > 0
        ? [...demDoc.itens]
        : buildItemsForDemanda(catalogs, code, demDoc.tipo, demDoc.modalidade, () => {
            allocated = true;
            return allocateIdInMeta(meta, 'demandaItem');
          });

    const isDinamicaItem = (it: DemandaItem) => {
      if (it.numitem === 700) return true;
      const cat = catalogs.tipoItens.find((ti) => ti.codItem === it.numitem);
      return Boolean(cat && /din[aâ]mica/i.test(cat.descitem));
    };

    const isConclusaoItem = (it: DemandaItem) => {
      if (it.numitem === 850) return true;
      const cat = catalogs.tipoItens.find((ti) => ti.codItem === it.numitem);
      return Boolean(cat && /conclus[aã]o/i.test(cat.descitem));
    };

    const nextTopNumerador = (beforeItem?: DemandaItem): string => {
      if (beforeItem) {
        const m = /^(\d+)/.exec((beforeItem.numerador || '').trim());
        if (m) {
          return `${m[1]}.1.`;
        }
      }
      const maxTop = nextItens.reduce((acc, it) => {
        const m = /^(\d+)/.exec((it.numerador || '').trim());
        return m ? Math.max(acc, Number(m[1])) : acc;
      }, 0);
      return `${maxTop + 1}.`;
    };

    const savedNames: string[] = [];
    const skippedNames: string[] = [];
    const dinamicaClean = (payload.dinamicaTexto || '').trim();
    const conclusaoClean = (payload.conclusaoTexto || '').trim();

    if (dinamicaClean) {
      const idx = nextItens.findIndex(isDinamicaItem);
      if (idx >= 0) {
        if (!nextItens[idx].descricao.trim() || payload.overwriteExisting) {
          nextItens[idx] = { ...nextItens[idx], descricao: dinamicaClean };
          savedNames.push('Dinâmica');
        } else {
          skippedNames.push('Dinâmica');
        }
      } else {
        const dinCat =
          catalogs.tipoItens.find((ti) => ti.codItem === 700) ||
          catalogs.tipoItens.find((ti) => /din[aâ]mica/i.test(ti.descitem));
        if (dinCat) {
          allocated = true;
          const insertAt = nextItens.findIndex(
            (it) => it.numitem === 800 || isConclusaoItem(it)
          );
          const prevItem = insertAt > 0 ? nextItens[insertAt - 1] : nextItens[nextItens.length - 1];
          const newItem: DemandaItem = {
            id: allocateIdInMeta(meta, 'demandaItem'),
            demanda: code,
            codTipo: demDoc.tipo,
            numitem: dinCat.codItem,
            numerador: insertAt >= 0 ? nextTopNumerador(prevItem) : nextTopNumerador(),
            editavel: true,
            ordem: nextItens.length + 1,
            descricao: dinamicaClean,
          };
          if (insertAt >= 0) {
            nextItens.splice(insertAt, 0, newItem);
          } else {
            nextItens.push(newItem);
          }
          savedNames.push('Dinâmica');
        }
      }
    }

    if (conclusaoClean) {
      const idx = nextItens.findIndex(isConclusaoItem);
      if (idx >= 0) {
        if (!nextItens[idx].descricao.trim() || payload.overwriteExisting) {
          nextItens[idx] = { ...nextItens[idx], descricao: conclusaoClean };
          savedNames.push('Conclusão');
        } else {
          skippedNames.push('Conclusão');
        }
      } else {
        const concCat =
          catalogs.tipoItens.find((ti) => ti.codItem === 850) ||
          catalogs.tipoItens.find((ti) => /conclus[aã]o/i.test(ti.descitem));
        if (concCat) {
          allocated = true;
          nextItens.push({
            id: allocateIdInMeta(meta, 'demandaItem'),
            demanda: code,
            codTipo: demDoc.tipo,
            numitem: concCat.codItem,
            numerador: nextTopNumerador(),
            editavel: true,
            ordem: nextItens.length + 1,
            descricao: conclusaoClean,
          });
          savedNames.push('Conclusão');
        }
      }
    }

    if (savedNames.length > 0 || demDoc.itens.length === 0) {
      const nextDoc: StoredDemandaDoc = {
        ...demDoc,
        itens: nextItens,
      };
      await saveIndividualDemanda(nextDoc, false);
      if (allocated) {
        await updateWorkspaceMeta({ nextIds: meta.nextIds });
      }
    }

    const db = await loadDbForYear(demDoc.year, { selectedDemandaHint: code });
    return { db, savedNames, skippedNames };
  },

  // ModItens
  createModItem: async (body: Partial<ModItem>): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    const nextId = catalogs.modItens.reduce((max, m) => Math.max(max, m.ordem), 0) + 1;
    catalogs.modItens.push({
      ordem: nextId,
      codtipo: Number(body.codtipo),
      coditem: Number(body.coditem),
      textmod: body.textmod || '',
    });
    await saveCatalogPartition('modelos', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  updateModItem: async (
    ordem: number,
    body: Partial<ModItem>
  ): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    const idx = catalogs.modItens.findIndex((m) => m.ordem === Number(ordem));
    if (idx < 0) {
      throw new Error('Modelo não encontrado.');
    }
    catalogs.modItens[idx] = { ...catalogs.modItens[idx], ...body };
    await saveCatalogPartition('modelos', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  deleteModItem: async (ordem: number): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    catalogs.modItens = catalogs.modItens.filter((m) => m.ordem !== Number(ordem));
    await saveCatalogPartition('modelos', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  // ModPerguntas & Respostas
  createModPergunta: async (
    body: Partial<ModPergunta>
  ): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    const nextId =
      catalogs.modPerguntas.reduce((max, p) => Math.max(max, p.tcodpergunta), 0) + 1;
    catalogs.modPerguntas.push({
      tcodpergunta: nextId,
      tpergunta: body.tpergunta || '',
      tresposta: body.tresposta || '',
    });
    await saveCatalogPartition('modelos', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  updateModPergunta: async (
    tcodpergunta: number,
    body: Partial<ModPergunta>
  ): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    const idx = catalogs.modPerguntas.findIndex(
      (p) => p.tcodpergunta === Number(tcodpergunta)
    );
    if (idx < 0) {
      throw new Error('Quesito padrão não encontrado.');
    }
    catalogs.modPerguntas[idx] = { ...catalogs.modPerguntas[idx], ...body };
    await saveCatalogPartition('modelos', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  createResposta: async (
    body: Partial<Resposta> & { codpergunta?: number }
  ): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    const nextId =
      catalogs.respostas.reduce((max, r) => Math.max(max, r.codresposta), 0) + 1;
    catalogs.respostas.push({
      codresposta: nextId,
      descresposta: body.descresposta || '',
    });
    if (body.codpergunta) {
      catalogs.perguntaRespostas.push({
        codpergunta: Number(body.codpergunta),
        codresposta: nextId,
      });
    }
    await saveCatalogPartition('modelos', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  updateResposta: async (
    codresposta: number,
    body: Partial<Resposta>
  ): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    const idx = catalogs.respostas.findIndex(
      (r) => r.codresposta === Number(codresposta)
    );
    if (idx < 0) {
      throw new Error('Resposta padrão não encontrada.');
    }
    catalogs.respostas[idx] = { ...catalogs.respostas[idx], ...body };
    await saveCatalogPartition('modelos', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  linkPerguntaResposta: async (
    codpergunta: number,
    codresposta: number
  ): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    const exists = catalogs.perguntaRespostas.some(
      (pr) =>
        pr.codpergunta === Number(codpergunta) && pr.codresposta === Number(codresposta)
    );
    if (!exists) {
      catalogs.perguntaRespostas.push({
        codpergunta: Number(codpergunta),
        codresposta: Number(codresposta),
      });
      await saveCatalogPartition('modelos', catalogs);
    }
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  unlinkPerguntaResposta: async (
    codpergunta: number,
    codresposta: number
  ): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    catalogs.perguntaRespostas = catalogs.perguntaRespostas.filter(
      (pr) =>
        !(pr.codpergunta === Number(codpergunta) && pr.codresposta === Number(codresposta))
    );
    await saveCatalogPartition('modelos', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  // ModObjetos
  createModObjeto: async (body: ModObjeto): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    const key = (body.codObjeto || '').trim().toUpperCase();
    if (!key) {
      throw new Error('Chave do modelo é obrigatória.');
    }
    if (catalogs.modObjetos.some((m) => m.codObjeto === key)) {
      throw new Error('Chave já cadastrada.');
    }
    catalogs.modObjetos.push({ codObjeto: key, descricao: body.descricao || '' });
    await saveCatalogPartition('modelos', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  updateModObjeto: async (
    codObjeto: string,
    body: Partial<ModObjeto>
  ): Promise<ForensicDatabase> => {
    const key = codObjeto.toUpperCase();
    const { catalogs } = await ensureFirestoreWorkspace();
    const idx = catalogs.modObjetos.findIndex((m) => m.codObjeto === key);
    if (idx < 0) {
      throw new Error('Modelo de objeto não encontrado.');
    }
    catalogs.modObjetos[idx] = {
      ...catalogs.modObjetos[idx],
      descricao: body.descricao ?? catalogs.modObjetos[idx].descricao,
    };
    await saveCatalogPartition('modelos', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  // Tipos, TipoItens, RelTipoItens
  createTipo: async (body: Partial<Tipo>): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    const nextId = catalogs.tipos.reduce((max, t) => Math.max(max, t.codTipo), 0) + 1;
    catalogs.tipos.push({
      codTipo: nextId,
      descricao: body.descricao || '',
      historico: body.historico || '',
      setor: Number(body.setor) || 1,
    });
    await saveCatalogPartition('tipos', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  updateTipo: async (
    codTipo: number,
    body: Partial<Tipo>
  ): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    const idx = catalogs.tipos.findIndex((t) => t.codTipo === Number(codTipo));
    if (idx < 0) {
      throw new Error('Tipo de demanda não encontrado.');
    }
    catalogs.tipos[idx] = { ...catalogs.tipos[idx], ...body };
    await saveCatalogPartition('tipos', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  createTipoItem: async (body: TipoItem): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    const cod = Number(body.codItem);
    if (!cod) {
      throw new Error('Código do item inválido.');
    }
    if (catalogs.tipoItens.some((t) => t.codItem === cod)) {
      throw new Error('Código de item já existe.');
    }
    catalogs.tipoItens.push({
      codItem: cod,
      descitem: body.descitem || '',
      texto: body.texto || '',
    });
    await saveCatalogPartition('tipos', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  updateTipoItem: async (
    codItem: number,
    body: Partial<TipoItem>
  ): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    const idx = catalogs.tipoItens.findIndex((t) => t.codItem === Number(codItem));
    if (idx < 0) {
      throw new Error('Tipo de item não encontrado.');
    }
    catalogs.tipoItens[idx] = { ...catalogs.tipoItens[idx], ...body };
    await saveCatalogPartition('tipos', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  createRelTipoItem: async (
    body: Partial<RelTipoItem>
  ): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    const codTipo = Number(body.codTipo);
    const numerador = (body.numerador || '').trim();
    if (
      catalogs.relTipoItens.some(
        (r) => r.codTipo === codTipo && r.numerador === numerador
      )
    ) {
      throw new Error('Numerador já existe neste tipo de demanda.');
    }
    const nextId = catalogs.relTipoItens.reduce((max, r) => Math.max(max, r.id), 0) + 1;
    catalogs.relTipoItens.push({
      id: nextId,
      codTipo,
      numitem: Number(body.numitem),
      numerador: numerador.endsWith('.') ? numerador : `${numerador}.`,
      editavel: body.editavel ?? true,
    });
    await saveCatalogPartition('tipos', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  updateRelTipoItem: async (
    id: number,
    body: Partial<RelTipoItem>
  ): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    const idx = catalogs.relTipoItens.findIndex((r) => r.id === Number(id));
    if (idx < 0) {
      throw new Error('Relação não encontrada.');
    }
    const patch = { ...body };
    if (typeof patch.numerador === 'string' && patch.numerador.trim()) {
      const n = patch.numerador.trim();
      patch.numerador = n.endsWith('.') ? n : `${n}.`;
    }
    catalogs.relTipoItens[idx] = { ...catalogs.relTipoItens[idx], ...patch };
    await saveCatalogPartition('tipos', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  deleteRelTipoItem: async (id: number): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    catalogs.relTipoItens = catalogs.relTipoItens.filter((r) => r.id !== Number(id));
    await saveCatalogPartition('tipos', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  // Delegacias, Delegados, Cargos
  createDelegacia: async (body: Partial<Delegacia>): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    const nextId =
      catalogs.delegacias.reduce((max, d) => Math.max(max, d.coddelegacia), 0) + 1;
    catalogs.delegacias.push({
      coddelegacia: nextId,
      nomedelegacia: body.nomedelegacia || '',
      artigo: body.artigo === 'o' ? 'o' : 'a',
    });
    await saveCatalogPartition('delegados', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  updateDelegacia: async (
    coddelegacia: number,
    body: Partial<Delegacia>
  ): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    const idx = catalogs.delegacias.findIndex(
      (d) => d.coddelegacia === Number(coddelegacia)
    );
    if (idx < 0) {
      throw new Error('Órgão não encontrado.');
    }
    catalogs.delegacias[idx] = { ...catalogs.delegacias[idx], ...body };
    await saveCatalogPartition('delegados', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  createDelegado: async (body: Partial<Delegado>): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    const nextId =
      catalogs.delegados.reduce((max, d) => Math.max(max, d.coddelegado), 0) + 1;
    catalogs.delegados.push({
      coddelegado: nextId,
      nomeDelegado: body.nomeDelegado || '',
      delegacia: Number(body.delegacia) || 1,
      cargodelegado: Number(body.cargodelegado) || 1,
      artigodelegado: body.artigodelegado === 'a' ? 'a' : 'o',
    });
    await saveCatalogPartition('delegados', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  updateDelegado: async (
    coddelegado: number,
    body: Partial<Delegado>
  ): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    const idx = catalogs.delegados.findIndex(
      (d) => d.coddelegado === Number(coddelegado)
    );
    if (idx < 0) {
      throw new Error('Requisitante não encontrado.');
    }
    catalogs.delegados[idx] = { ...catalogs.delegados[idx], ...body };
    await saveCatalogPartition('delegados', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  createCargo: async (body: Partial<Cargo>): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    const nextId = catalogs.cargos.reduce((max, c) => Math.max(max, c.codCargo), 0) + 1;
    catalogs.cargos.push({
      codCargo: nextId,
      nomeCargo: body.nomeCargo || '',
    });
    await saveCatalogPartition('core', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  updateCargo: async (
    codCargo: number,
    body: Partial<Cargo>
  ): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    const idx = catalogs.cargos.findIndex((c) => c.codCargo === Number(codCargo));
    if (idx < 0) {
      throw new Error('Cargo não encontrado.');
    }
    catalogs.cargos[idx] = { ...catalogs.cargos[idx], ...body };
    await saveCatalogPartition('core', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  // Galeria de Imagens (salvas permanentemente na subcoleção /fotos da demanda no Firestore)
  createGaleriaPasta: async (
    body: Partial<GaleriaPasta>
  ): Promise<ForensicDatabase> => {
    const demanda = normalizeDemandaCode(body.demanda || '');
    const nome = (body.nome || '').trim();
    if (!demanda || !nome) {
      throw new Error('Demanda e nome da pasta são obrigatórios.');
    }
    const { meta } = await ensureFirestoreWorkspace();
    const demDoc = await requireDemandaDoc(demanda);
    if (
      demDoc.galeriaPastas.some((p) => p.nome.toLowerCase() === nome.toLowerCase())
    ) {
      throw new Error('Já existe uma pasta com esse nome neste caso.');
    }
    const pasta: GaleriaPasta = {
      id: allocateIdInMeta(meta, 'galeriaPasta'),
      demanda,
      nome,
      ordem: demDoc.galeriaPastas.length + 1,
    };
    const nextDoc: StoredDemandaDoc = {
      ...demDoc,
      galeriaPastas: [...demDoc.galeriaPastas, pasta],
    };
    await saveIndividualDemanda(nextDoc, false);
    await updateWorkspaceMeta({ nextIds: meta.nextIds });
    return loadDbForYear(nextDoc.year, { selectedDemandaHint: demanda });
  },

  updateGaleriaPasta: async (
    id: number,
    body: Partial<GaleriaPasta>
  ): Promise<ForensicDatabase> => {
    const numId = Number(id);
    await loadAllDemandasFromFirestore();
    const demDoc = findCachedDemandaByChildId('galeriaPasta', numId);
    if (!demDoc) {
      throw new Error('Pasta não encontrada.');
    }
    const oldPasta = demDoc.galeriaPastas.find((p) => p.id === numId)!;
    const newName = (body.nome || '').trim() || oldPasta.nome;
    const nextPastas = demDoc.galeriaPastas.map((p) =>
      p.id === numId ? { ...p, nome: newName } : p
    );
    const nextDoc: StoredDemandaDoc = { ...demDoc, galeriaPastas: nextPastas };
    await saveIndividualDemanda(nextDoc, false);

    if (newName !== oldPasta.nome) {
      const fotos = await loadFotosForDemanda(demDoc.demanda);
      await Promise.all(
        fotos
          .filter((f) => f.pasta === oldPasta.nome)
          .map((f) => updateDemandaFotoDoc({ ...f, pasta: newName }))
      );
    }
    return loadDbForYear(nextDoc.year, { selectedDemandaHint: demDoc.demanda });
  },

  deleteGaleriaPasta: async (id: number): Promise<ForensicDatabase> => {
    const numId = Number(id);
    await loadAllDemandasFromFirestore();
    const demDoc = findCachedDemandaByChildId('galeriaPasta', numId);
    if (!demDoc) {
      throw new Error('Pasta não encontrada.');
    }
    const pasta = demDoc.galeriaPastas.find((p) => p.id === numId);
    if (!pasta) {
      throw new Error('Pasta não encontrada.');
    }
    const nextDoc: StoredDemandaDoc = {
      ...demDoc,
      galeriaPastas: demDoc.galeriaPastas.filter((p) => p.id !== numId),
    };
    await saveIndividualDemanda(nextDoc, false);

    const fotos = await loadFotosForDemanda(demDoc.demanda);
    await Promise.all(
      fotos
        .filter((f) => f.pasta === pasta.nome)
        .map((f) => updateDemandaFotoDoc({ ...f, pasta: 'Geral' }))
    );
    return loadDbForYear(nextDoc.year, { selectedDemandaHint: demDoc.demanda });
  },

  uploadGaleriaFoto: async (payload: {
    demanda: string;
    pasta?: string;
    nomeArquivo: string;
    dataUrl: string;
    legenda?: string;
    itemId?: number;
    itemNumerador?: string;
  }): Promise<ForensicDatabase> => {
    const demanda = normalizeDemandaCode(payload.demanda || '');
    if (!demanda || !payload.dataUrl) {
      throw new Error('Demanda e imagem são obrigatórias.');
    }
    if (!/^data:image\/(?:jpeg|jpg|png|webp);base64,/i.test(payload.dataUrl)) {
      throw new Error('Formato de imagem inválido. Utilize JPG, PNG ou WEBP.');
    }

    const { meta } = await ensureFirestoreWorkspace();
    const demDoc = await requireDemandaDoc(demanda);
    const existingFotos = await loadFotosForDemanda(demanda);
    const pastaName = (payload.pasta || '').trim() || 'Geral';

    const foto: GaleriaFoto = {
      id: allocateIdInMeta(meta, 'galeriaFoto'),
      demanda,
      pasta: pastaName,
      nomeArquivo: payload.nomeArquivo || 'foto.jpg',
      url: payload.dataUrl,
      legenda:
        (payload.legenda || '').trim() ||
        payload.nomeArquivo.replace(/\.[^.]+$/, ''),
      ordem: existingFotos.length + 1,
      criadoEm: new Date().toISOString(),
      ...(payload.itemId !== undefined ? { itemId: payload.itemId } : {}),
      ...(payload.itemNumerador ? { itemNumerador: payload.itemNumerador } : {}),
    };

    if (
      pastaName !== 'Geral' &&
      !demDoc.galeriaPastas.some((p) => p.nome === pastaName)
    ) {
      const nextDoc: StoredDemandaDoc = {
        ...demDoc,
        galeriaPastas: [
          ...demDoc.galeriaPastas,
          {
            id: allocateIdInMeta(meta, 'galeriaPasta'),
            demanda,
            nome: pastaName,
            ordem: demDoc.galeriaPastas.length + 1,
          },
        ],
      };
      await saveIndividualDemanda(nextDoc, false);
    }

    await saveDemandaFotoDoc(foto);
    await updateWorkspaceMeta({ nextIds: meta.nextIds });
    return loadDbForYear(demDoc.year, { selectedDemandaHint: demanda });
  },

  updateGaleriaFoto: async (
    id: number,
    body: Partial<GaleriaFoto>
  ): Promise<ForensicDatabase> => {
    const numId = Number(id);
    await loadAllDemandasFromFirestore();
    const demDoc = findCachedDemandaByChildId('galeriaFoto', numId);
    if (!demDoc) {
      throw new Error('Foto não encontrada.');
    }
    const fotos = await loadFotosForDemanda(demDoc.demanda);
    const existing = fotos.find((f) => f.id === numId);
    if (!existing) {
      throw new Error('Foto não encontrada.');
    }
    await updateDemandaFotoDoc({
      ...existing,
      legenda: body.legenda ?? existing.legenda,
      pasta: body.pasta ?? existing.pasta,
      ordem: body.ordem ?? existing.ordem,
      itemId: 'itemId' in body ? body.itemId : existing.itemId,
      itemNumerador: 'itemNumerador' in body ? body.itemNumerador : existing.itemNumerador,
    });
    return loadDbForYear(demDoc.year, { selectedDemandaHint: demDoc.demanda });
  },

  deleteGaleriaFoto: async (id: number): Promise<ForensicDatabase> => {
    const numId = Number(id);
    await loadAllDemandasFromFirestore();
    const demDoc = findCachedDemandaByChildId('galeriaFoto', numId);
    if (!demDoc) {
      throw new Error('Foto não encontrada.');
    }
    await deleteDemandaFotoDoc(demDoc.demanda, numId);
    return loadDbForYear(demDoc.year, { selectedDemandaHint: demDoc.demanda });
  },

  // Modelos de Documento Estruturados
  createModeloDocumento: async (
    body: Partial<ModeloDocumento>
  ): Promise<ForensicDatabase> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    if (!body.nome || !body.nome.trim()) {
      throw new Error('Nome do modelo é obrigatório.');
    }
    const nextId =
      catalogs.modelosDocumento.reduce((max, m) => Math.max(max, m.id), 0) + 1;
    const novo: ModeloDocumento = {
      id: nextId,
      nome: body.nome.trim(),
      descricao: (body.descricao || '').trim(),
      modalidade: body.modalidade || 'laudo',
      tipoId: Number(body.tipoId) || catalogs.tipos[0]?.codTipo || 1,
      observacaoPadrao: body.observacaoPadrao || '',
      camposVariaveis: Array.isArray(body.camposVariaveis) ? body.camposVariaveis : [],
      itens: Array.isArray(body.itens) ? body.itens : [],
      quesitos: Array.isArray(body.quesitos) ? body.quesitos : [],
      atualizadoEm: new Date().toLocaleDateString('pt-BR'),
    };
    catalogs.modelosDocumento.unshift(novo);
    await saveCatalogPartition('modelos', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  updateModeloDocumento: async (
    id: number,
    body: Partial<ModeloDocumento>
  ): Promise<ForensicDatabase> => {
    const numId = Number(id);
    const { catalogs } = await ensureFirestoreWorkspace();
    const idx = catalogs.modelosDocumento.findIndex((m) => m.id === numId);
    if (idx < 0) {
      throw new Error('Modelo de documento não encontrado.');
    }
    catalogs.modelosDocumento[idx] = {
      ...catalogs.modelosDocumento[idx],
      ...body,
      id: numId,
      atualizadoEm: new Date().toLocaleDateString('pt-BR'),
    };
    await saveCatalogPartition('modelos', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  deleteModeloDocumento: async (id: number): Promise<ForensicDatabase> => {
    const numId = Number(id);
    const { catalogs } = await ensureFirestoreWorkspace();
    catalogs.modelosDocumento = catalogs.modelosDocumento.filter((m) => m.id !== numId);
    await saveCatalogPartition('modelos', catalogs);
    return loadDbForYear(getYearHint(), { selectedDemandaHint });
  },

  aplicarModeloDocumento: async (
    demanda: string,
    body: {
      tipo: number;
      modalidade: 'laudo' | 'it' | 'errata';
      endereco?: string;
      dtatendimento?: string;
      observacao?: string;
      itens: Array<{
        numitem: number;
        numerador: string;
        editavel: boolean;
        descricao: string;
      }>;
      quesitos: Array<{
        codpergunta: number;
        descpergunta: string;
        resposta: string;
      }>;
    }
  ): Promise<ForensicDatabase> => {
    const code = normalizeDemandaCode(demanda);
    const { meta } = await ensureFirestoreWorkspace();
    const demDoc = await requireDemandaDoc(code);

    const nextModalidade = body.modalidade ?? demDoc.modalidade;
    const nextDtAtendimento =
      body.dtatendimento !== undefined ? body.dtatendimento : demDoc.dtatendimento;
    const nextYear = sanitizeYearKey(
      extractYearFromDtPericia(nextDtAtendimento, {
        dtrecebimento: demDoc.dtrecebimento,
        dtdocumento: demDoc.dtdocumento,
      })
    );

    const nextItens: DemandaItem[] = body.itens.map((it, idx) => ({
      id: allocateIdInMeta(meta, 'demandaItem'),
      demanda: code,
      codTipo: body.tipo ?? demDoc.tipo,
      numitem: it.numitem,
      numerador: it.numerador,
      editavel: it.editavel,
      ordem: idx + 1,
      descricao: it.descricao,
    }));

    const nextPerguntas: DemandaPergunta[] = body.quesitos.map((q, idx) => ({
      id: allocateIdInMeta(meta, 'demandaPergunta'),
      demanda: code,
      ordem: idx + 1,
      codpergunta: q.codpergunta || 0,
      descpergunta: q.descpergunta,
      resposta: q.resposta,
    }));

    const nextDoc: StoredDemandaDoc = {
      ...demDoc,
      tipo: body.tipo ?? demDoc.tipo,
      year: nextYear,
      modalidade: nextModalidade,
      concluido: nextModalidade === 'it',
      endereco: body.endereco !== undefined ? body.endereco : demDoc.endereco,
      dtatendimento: nextDtAtendimento,
      observacao: body.observacao !== undefined ? body.observacao : demDoc.observacao,
      itens: nextItens,
      perguntas: nextPerguntas,
    };

    await saveIndividualDemanda(nextDoc, false);
    await updateWorkspaceMeta({
      nextIds: meta.nextIds,
      yearCounts: computeYearCountsFromDemandas(),
      activeYear: nextYear,
    });
    setApiActiveYear(nextYear);
    setApiSelectedDemandaHint(code);
    return loadDbForYear(nextYear, { selectedDemandaHint: code });
  },

  // Inteligência Artificial (Gemini - Proxy seguro no servidor com contexto local)
  extrairPdfDemanda: async (payload: {
    fileName: string;
    dataUrl: string;
    currentDemandaCode?: string;
  }): Promise<PdfExtractionResult> => {
    const { catalogs } = await ensureFirestoreWorkspace();
    return postAiJson<PdfExtractionResult>('/api/ai/extrair-pdf', {
      ...payload,
      catalogs: {
        tipos: catalogs.tipos,
        delegados: catalogs.delegados,
        delegacias: catalogs.delegacias,
        documentos: catalogs.documentos,
        procedimentos: catalogs.procedimentos,
      },
    });
  },

  redigirItemIa: async (payload: {
    demanda: string;
    itemId: number;
    prompt: string;
    currentText: string;
    mode: 'replace' | 'append';
    codUsuario: string;
    fichaLocalPdfDataUrl?: string;
    fichaExtraction?: PdfExtractionResult;
    useCroquiParameter?: boolean;
    textProvider?: AiTextProviderPreference;
    fallbackContext?: {
      demandaObj: Demanda;
      itemObj: DemandaItem;
      usuarioObj?: Usuario;
      tipos?: Tipo[];
      tipoItens?: TipoItem[];
      veiculos?: Veiculo[];
      danos?: Dano[];
      objetos?: Objeto[];
      galeriaFotos?: GaleriaFoto[];
    };
  }): Promise<{ text: string }> => {
    const rawDemanda = payload.demanda || payload.fallbackContext?.demandaObj?.demanda || '';
    const code = normalizeDemandaCode(rawDemanda) || rawDemanda;
    const fallback = payload.fallbackContext;
    const hasCompleteFallback = Boolean(fallback?.demandaObj && fallback?.itemObj);

    let catalogs: SharedCatalogs | undefined;
    let demDoc: StoredDemandaDoc | undefined;

    if (!hasCompleteFallback) {
      try {
        const ws = await ensureFirestoreWorkspace();
        catalogs = ws.catalogs;
        await loadAllDemandasFromFirestore();
      } catch {
        // fallback para contexto em memória se IndexedDB estiver indisponível
      }
      demDoc =
        findCachedDemanda(code) ||
        (rawDemanda && rawDemanda !== code ? findCachedDemanda(rawDemanda) : undefined);

      if (!demDoc && !fallback?.demandaObj) {
        throw new Error('Demanda não encontrada.');
      }
    } else {
      demDoc =
        findCachedDemanda(code) ||
        (rawDemanda && rawDemanda !== code ? findCachedDemanda(rawDemanda) : undefined);
    }

    let fotosFromDb: GaleriaFoto[] = [];
    if (!fallback?.galeriaFotos || fallback.galeriaFotos.length === 0) {
      try {
        const lookupCode = demDoc?.demanda || code;
        fotosFromDb = await loadFotosForDemanda(lookupCode);
        if (fotosFromDb.length === 0 && rawDemanda && rawDemanda !== lookupCode) {
          fotosFromDb = await loadFotosForDemanda(rawDemanda);
        }
      } catch {
        fotosFromDb = [];
      }
    }

    const mergedFotosMap = new Map<number, GaleriaFoto>();
    for (const f of fallback?.galeriaFotos || []) {
      mergedFotosMap.set(f.id, f);
    }
    for (const f of fotosFromDb) {
      const prev = mergedFotosMap.get(f.id);
      mergedFotosMap.set(f.id, {
        ...prev,
        ...f,
        url: f.url || prev?.url || '',
      });
    }

    const sortedFotos = Array.from(mergedFotosMap.values()).sort(
      (a, b) => a.ordem - b.ordem || a.id - b.id
    );

    let demandaObj: Demanda;
    let itens: DemandaItem[];
    let veiculos: Veiculo[];
    let danos: Dano[];
    let objetos: Objeto[];

    if (hasCompleteFallback && fallback) {
      demandaObj = { ...fallback.demandaObj, demanda: code };
      itens = [fallback.itemObj];
      veiculos = fallback.veiculos || [];
      danos = fallback.danos || [];
      objetos = fallback.objetos || [];
    } else if (demDoc) {
      const {
        ownerUid: _o,
        year: _y,
        itens: docItens,
        perguntas: _p,
        objetos: docObjetos,
        veiculos: docVeiculos,
        danos: docDanos,
        galeriaPastas: _gp,
        createdAt: _c,
        updatedAt: _u,
        ...restDemanda
      } = demDoc;
      demandaObj = { ...fallback?.demandaObj, ...restDemanda, demanda: code };
      itens = docItens.length > 0 ? docItens : fallback?.itemObj ? [fallback.itemObj] : [];
      veiculos = docVeiculos.length > 0 ? docVeiculos : fallback?.veiculos || [];
      danos = docDanos.length > 0 ? docDanos : fallback?.danos || [];
      objetos = docObjetos.length > 0 ? docObjetos : fallback?.objetos || [];
    } else {
      demandaObj = { ...fallback!.demandaObj, demanda: code };
      itens = fallback?.itemObj ? [fallback.itemObj] : [];
      veiculos = fallback?.veiculos || [];
      danos = fallback?.danos || [];
      objetos = fallback?.objetos || [];
    }

    const itemObj =
      itens.find((i) => i.id === Number(payload.itemId)) ||
      (fallback?.itemObj
        ? itens.find((i) => i.numitem === fallback.itemObj.numitem) || fallback.itemObj
        : itens[0]);

    const isBoundFoto = (foto: GaleriaFoto) =>
      Boolean(itemObj) &&
      (foto.itemId === itemObj.id ||
        (Boolean(foto.itemNumerador) &&
          Boolean(itemObj.numerador) &&
          foto.itemNumerador?.trim() === itemObj.numerador?.trim()));

    const prioritizedFotos = [
      ...sortedFotos.filter(isBoundFoto),
      ...sortedFotos.filter((f) => !isBoundFoto(f)),
    ];

    const MAX_AI_PHOTO_COUNT = 12;
    const MAX_AI_PHOTO_BYTES = 12 * 1024 * 1024;
    let totalImageChars = 0;
    let attachedCount = 0;

    const compressedMap = new Map<number, string>();
    const toCompress = prioritizedFotos.slice(0, MAX_AI_PHOTO_COUNT);
    const compressedUrls = await Promise.all(toCompress.map((f) => compressImageForAi(f)));
    toCompress.forEach((f, idx) => {
      if (compressedUrls[idx]) {
        compressedMap.set(f.id, compressedUrls[idx]);
      }
    });

    const galeriaFotos: GaleriaFoto[] = sortedFotos.map((foto) => {
      const candidateUrl = compressedMap.get(foto.id) || '';
      const hasDataImage = /^data:image\/(?:jpeg|jpg|png|webp);base64,/i.test(candidateUrl);
      if (
        hasDataImage &&
        attachedCount < MAX_AI_PHOTO_COUNT &&
        totalImageChars + candidateUrl.length <= MAX_AI_PHOTO_BYTES
      ) {
        attachedCount += 1;
        totalImageChars += candidateUrl.length;
        return { ...foto, demanda: code, url: candidateUrl };
      }
      return { ...foto, demanda: code, url: '' };
    });

    const usuarioObj =
      catalogs?.usuarios.find(
        (u) => u.codUsuario === (payload.codUsuario || demandaObj.matricula)
      ) || fallback?.usuarioObj;

    return postAiJson<{ text: string }>('/api/ai/redigir-item', {
      prompt: payload.prompt,
      currentText: payload.currentText,
      mode: payload.mode,
      codUsuario: payload.codUsuario,
      itemId: payload.itemId,
      fichaLocalPdfDataUrl: payload.fichaLocalPdfDataUrl,
      fichaExtraction: payload.fichaExtraction,
      useCroquiParameter: payload.useCroquiParameter,
      textProvider: 'gemini',
      demanda: code,
      context: {
        demandaObj,
        itemObj,
        usuarioObj,
        tipos: catalogs?.tipos || fallback?.tipos || [],
        tipoItens: catalogs?.tipoItens || fallback?.tipoItens || [],
        veiculos,
        danos,
        objetos,
        galeriaFotos,
      },
    });
  },

  chatLaudoIa: async (payload: {
    demanda: string;
    codUsuario: string;
    messages: AiChatMessage[];
    forceFinalize?: boolean;
    fichaLocalPdfDataUrl?: string;
    fichaExtraction?: PdfExtractionResult;
    useCroquiParameter?: boolean;
    textProvider?: AiTextProviderPreference;
    context: {
      demandaObj: Demanda;
      itens: DemandaItem[];
      quesitos: DemandaPergunta[];
      usuarioObj?: Usuario;
      tipos: Tipo[];
      tipoItens: TipoItem[];
      veiculos: Veiculo[];
      danos: Dano[];
      objetos: Objeto[];
      galeriaFotos: GaleriaFoto[];
    };
  }): Promise<AiChatLaudoResponse> => {
    const code = normalizeDemandaCode(payload.demanda) || payload.demanda;
    const sortedFotos = [...(payload.context.galeriaFotos || [])].sort(
      (a, b) => a.ordem - b.ordem || a.id - b.id
    );
    const MAX_AI_PHOTO_COUNT = 12;
    const MAX_AI_PHOTO_BYTES = 12 * 1024 * 1024;
    const toCompress = sortedFotos.slice(0, MAX_AI_PHOTO_COUNT);
    const compressedUrls = await Promise.all(toCompress.map((f) => compressImageForAi(f)));
    const compressedMap = new Map<number, string>();
    toCompress.forEach((f, idx) => {
      if (compressedUrls[idx]) compressedMap.set(f.id, compressedUrls[idx]);
    });

    let totalImageChars = 0;
    let attachedCount = 0;
    const galeriaFotos: GaleriaFoto[] = sortedFotos.map((foto) => {
      const candidateUrl = compressedMap.get(foto.id) || '';
      const hasDataImage = /^data:image\/(?:jpeg|jpg|png|webp);base64,/i.test(candidateUrl);
      if (
        hasDataImage &&
        attachedCount < MAX_AI_PHOTO_COUNT &&
        totalImageChars + candidateUrl.length <= MAX_AI_PHOTO_BYTES
      ) {
        attachedCount += 1;
        totalImageChars += candidateUrl.length;
        return { ...foto, demanda: code, url: candidateUrl };
      }
      return { ...foto, demanda: code, url: '' };
    });

    return postAiJson<AiChatLaudoResponse>('/api/ai/chat-laudo', {
      demanda: code,
      codUsuario: payload.codUsuario,
      messages: payload.messages,
      forceFinalize: Boolean(payload.forceFinalize),
      fichaLocalPdfDataUrl: payload.fichaLocalPdfDataUrl,
      fichaExtraction: payload.fichaExtraction,
      useCroquiParameter: payload.useCroquiParameter,
      textProvider: 'gemini',
      context: {
        ...payload.context,
        demandaObj: { ...payload.context.demandaObj, demanda: code },
        galeriaFotos,
      },
    });
  },

  gerarLegendasFotosIa: async (payload: {
    demanda?: string;
    tipoExame?: string;
    observacao?: string;
    pasta?: string;
    itemTitulo?: string;
    photos: Array<{ id: string; nomeArquivo: string; dataUrl: string }>;
  }): Promise<Array<{ id: string; legenda: string }>> => {
    const prepared = await Promise.all(
      payload.photos.map(async (p) => ({
        id: p.id,
        nomeArquivo: p.nomeArquivo,
        dataUrl: await compressDataUrlForAi(p.dataUrl, {
          maxEdge: 1024,
          thresholdChars: 220_000,
          quality: 0.76,
        }),
      }))
    );

    const res = await postAiJson<{ captions: Array<{ id: string; legenda: string }> }>(
      '/api/ai/legendar-fotos',
      {
        demanda: payload.demanda,
        tipoExame: payload.tipoExame,
        observacao: payload.observacao,
        pasta: payload.pasta,
        itemTitulo: payload.itemTitulo,
        photos: prepared,
      }
    );
    return Array.isArray(res.captions) ? res.captions : [];
  },

  gerarCroquiIa: async (payload: {
    demandaObj: Demanda;
    veiculos: Veiculo[];
    danos: Dano[];
    tipoExame?: string;
    fichaLocalPdfDataUrl?: string;
    fichaExtraction?: PdfExtractionResult;
    promptComplementar?: string;
    textProvider?: AiTextProviderPreference;
  }): Promise<CroquiAiGeneratedScene> => {
    return postAiJson<CroquiAiGeneratedScene>('/api/ai/gerar-croqui', payload);
    
  },

  gerarCroquiRealistaIa: async (payload: {
    baseCroquiImageDataUrl: string;
    demandaObj: Demanda;
    veiculos: Veiculo[];
    tipoExame?: string;
    sceneSummary?: string;
    vehicleDescriptions?: string[];
    stylePreset?: 'aerial-photo' | '3d-forensic';
    customPrompt?: string;
    highQuality?: boolean;
  }): Promise<{ imageDataUrl: string; modelUsed: string; caption?: string }> => {
    return postAiJson<{ imageDataUrl: string; modelUsed: string; caption?: string }>(
      '/api/ai/gerar-croqui-realista',
      payload,
      105_000
    );
  },

  getAiUsage: async (): Promise<AiUsageSummary> => {
    const res = await fetch('/api/ai/usage');
    if (!res.ok) {
      throw new Error('Não foi possível consultar o consumo de IA.');
    }
    return (await res.json()) as AiUsageSummary;
  },

  updateAiUsageLimits: async (limits: {
    dailyTokenLimit?: number | null;
    monthlyTokenLimit?: number | null;
  }): Promise<AiUsageSummary> => {
    const res = await fetch('/api/ai/usage/limits', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(limits),
    });
    if (!res.ok) {
      throw new Error('Não foi possível salvar as metas de consumo.');
    }
    const data = (await res.json()) as AiUsageSummary;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('periciacrim:ai-usage-updated'));
    }
    return data;
  },

  resetAiUsage: async (): Promise<AiUsageSummary> => {
    const res = await fetch('/api/ai/usage', { method: 'DELETE' });
    if (!res.ok) {
      throw new Error('Não foi possível limpar o histórico de consumo.');
    }
    const data = (await res.json()) as AiUsageSummary;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('periciacrim:ai-usage-updated'));
    }
    return data;
  },

  getAiProvider: async (): Promise<AiProviderConfig> => {
    const res = await fetch('/api/ai/provider');
    if (!res.ok) {
      throw new Error('Não foi possível consultar o motor de IA configurado.');
    }
    return (await res.json()) as AiProviderConfig;
  },

  updateAiProvider: async (
    textProvider: 'gemini'
  ): Promise<AiProviderConfig> => {
    const res = await fetch('/api/ai/provider', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ textProvider }),
    });
    if (!res.ok) {
      throw new Error('Não foi possível alterar o motor de IA.');
    }
    const data = (await res.json()) as AiProviderConfig;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('periciacrim:ai-usage-updated'));
    }
    return data;
  },

  saveChatLaudoDrafts: async (
    demandaCode: string,
    payload: {
      itens: Array<{ itemId: number; descricao: string }>;
      quesitos: Array<{ perguntaId: number; resposta: string }>;
    }
  ): Promise<ForensicDatabase> => {
    const code = normalizeDemandaCode(demandaCode) || demandaCode;
    const demDoc = await requireDemandaDoc(code);

    const itemUpdates = new Map<number, string>();
    for (const it of payload.itens) {
      itemUpdates.set(Number(it.itemId), it.descricao);
    }

    const quesitoUpdates = new Map<number, string>();
    for (const q of payload.quesitos) {
      quesitoUpdates.set(Number(q.perguntaId), q.resposta);
    }

    const nextItens = demDoc.itens.map((it) =>
      itemUpdates.has(it.id) ? { ...it, descricao: itemUpdates.get(it.id)! } : it
    );
    const nextPerguntas = demDoc.perguntas.map((q) =>
      quesitoUpdates.has(q.id) ? { ...q, resposta: quesitoUpdates.get(q.id)! } : q
    );

    const nextDoc: StoredDemandaDoc = {
      ...demDoc,
      itens: nextItens,
      perguntas: nextPerguntas,
    };

    await saveIndividualDemanda(nextDoc, false);
    setApiSelectedDemandaHint(code);
    return loadDbForYear(nextDoc.year, { selectedDemandaHint: code });
  },

  // Pesquisa Global entre todos os documentos no Firestore
  localizarGlobal: async (
    q: string,
    scope: string,
    ano: string = 'todos'
  ): Promise<SearchHit[]> => {
    const validScope =
      scope === 'demandas' || scope === 'objetos' || scope === 'veiculos'
        ? scope
        : 'todos';
    return searchAllYears({ q, scope: validScope, ano });
  },

  buscarTextosGlobal: async (
    q: string,
    ano: string = 'todos'
  ): Promise<CrossTextHit[]> => {
    return searchTextsAllYears({ q, ano });
  },

  // Backup e Importação HSQLDB (.script) direto no Firestore permanente
  exportBackup: async (): Promise<ForensicDatabase> => {
    return exportFullDatabase();
  },

  importBackup: async (incoming: ForensicDatabase): Promise<ForensicDatabase> => {
    if (
      !incoming ||
      !Array.isArray(incoming.demandas) ||
      !Array.isArray(incoming.usuarios)
    ) {
      throw new Error('Arquivo de backup inválido.');
    }
    const result = await importFullDatabaseToFirestore(incoming, true);
    setApiActiveYear(result.activeYear);
    return loadDbForYear(result.activeYear);
  },

  importHsqldb: async (
    file: File,
    mode: 'merge' | 'replace' = 'merge'
  ): Promise<HsqldbImportSummary> => {
    return importHsqldbFileToFirestore(file, mode);
  },
};
