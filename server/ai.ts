import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, ThinkingLevel, Type, type GenerateContentResponse } from '@google/genai';
import type {
  AiChatLaudoResponse,
  AiChatMessage,
  AiTextProviderPreference,
  AiUsageOperation,
  CroquiAiGeneratedScene,
  Dano,
  Demanda,
  DemandaItem,
  DemandaPergunta,
  ExtractedVeiculoFicha,
  ForensicDatabase,
  PdfExtractionResult,
  Usuario,
  Veiculo,
} from '../src/types/forensic';
import {
  compareNumerador,
  isZeroDemandaCode,
  normalizeDateBR,
  normalizeDemandaCode,
  normalizeTimeBR,
} from '../src/lib/forensicUtils.ts';
import { getAiProviderConfig, recordAiUsageEvent } from './db.ts';

const GEMINI_MODEL = 'gemini-4-hydrogen';
const GEMINI_FALLBACK_MODEL = 'gemini-3.5-flash-lite';

function isPericiaIndiretaContext(...sources: Array<string | undefined | null>): boolean {
  const combined = sources
    .map((s) => String(s || '').trim())
    .filter(Boolean)
    .join(' ');
  if (!combined) return false;
  return /(?:per[ií]cia|exame|avalia[cç][aã]o|laudo|verifica[cç][aã]o|levantamento)\s+(?:de\s+)?(?:cunho\s+)?indiret[oa]|cunho\s+indiret[oa]|per[ií]cia\s+indireta|an[aá]lise\s+(?:indireta|de\s+(?:imagens?|fotografias?|fotos?|v[ií]deos?|m[ií]dias?|documentos?|prontu[aá]rios?))|documentoscopia|grafot[eé]cnic|fon[eé]tic|audiovisual/i.test(
    combined
  );
}

function buildOnScenePerspectiveRule(isIndirectExam: boolean): string {
  if (isIndirectExam) {
    return (
      'EXCEÇÃO APLICÁVEL — PERÍCIA DE CUNHO INDIRETO: ' +
      'Como esta demanda caracteriza perícia de cunho indireto, é permitido mencionar expressamente os elementos analisados de forma indireta (fotografias, vídeos, documentos, prontuários ou peças encaminhadas), mantendo linguagem técnica formal na 3ª pessoa impessoal.'
    );
  }
  return (
    'REGRA OBRIGATÓRIA DE PERSPECTIVA — SOMENTE ANÁLISE DE LOCAL (EXAME DIRETO): ' +
    'Todos os itens do laudo DEVEM ser redigidos como fruto exclusivo do exame direto realizado pelo Perito NO LOCAL dos fatos ("Constatou-se no local...", "Durante os exames procedidos na via...", "Verificou-se no imóvel/veículo..."). ' +
    'É ESTRITAMENTE PROIBIDO mencionar no texto redigido expressões como "análise de fotografias", "exame das fotos", "observa-se na fotografia/imagem", "conforme a foto", "ficha de local", "ficha de levantamento de local", "segundo o croqui anexo", "arquivo PDF", "boletim de ocorrência", "informado no chat" ou qualquer referência a documentação/mídia de apoio como fonte dos achados. ' +
    'Utilize eventuais fotografias e arquivos de apoio anexados apenas internamente para conhecer os fatos materiais do local e converta-os em constatações diretas in loco (quando citar marcador de figura, use-o apenas de forma ilustrativa entre parênteses, ex.: "constatou-se dano na parte frontal (Figura 1 [FIGURA:id])", nunca afirmando que analisou a fotografia). ' +
    'EXCEÇÃO ÚNICA: apenas se o caso tratar expressamente de perícia de cunho indireto (ex.: exame indireto de imagens, vídeos, prontuários ou documentos) será permitido mencionar a análise desses materiais.'
  );
}
const CROQUI_PARAM_PDF_REL = path.join(
  'public',
  'assets',
  'aistudio',
  'Laudo_Croqui_Pericial_1796261659588_d1dc9463.pdf'
);

let cachedCroquiParamBase64: string | null | undefined;
let cachedCroquiFileUri:
  | { uri: string; mimeType: string; keyFingerprint: string; expiresAt: number }
  | null = null;
let inflightCroquiUpload: Promise<{ uri: string; mimeType: string } | null> | null = null;

// Cooldown temporário quando a cota diária gratuita do modelo principal é atingida
let primaryDailyCooldownUntil = 0;
let lastPrimaryDailyQuotaError: unknown = null;

// Cache em memória (LRU simples) para extrações repetidas do mesmo PDF
const PDF_CACHE_MAX = 16;
const PDF_CACHE_TTL_MS = 30 * 60 * 1000;
const pdfExtractionCache = new Map<
  string,
  { expiresAt: number; result: PdfExtractionResult }
>();

function getCroquiParameterPdfPath(): string {
  return path.resolve(process.cwd(), CROQUI_PARAM_PDF_REL);
}

function getCroquiParameterPdfBase64(): string | null {
  if (cachedCroquiParamBase64 !== undefined) {
    return cachedCroquiParamBase64;
  }
  try {
    const fullPath = getCroquiParameterPdfPath();
    if (fs.existsSync(fullPath)) {
      cachedCroquiParamBase64 = fs.readFileSync(fullPath).toString('base64');
      return cachedCroquiParamBase64;
    }
  } catch {
    // ignore missing file
  }
  cachedCroquiParamBase64 = null;
  return null;
}

function getApiKeyOrThrow(): string {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'Chave GEMINI_API_KEY não configurada no ambiente do servidor. Configure a variável para utilizar os recursos de IA.'
    );
  }
  return apiKey;
}

function getApiKeyFingerprint(apiKey: string): string {
  return crypto.createHash('sha256').update(apiKey).digest('hex').slice(0, 12);
}

function getGeminiClient(timeoutMs = 45000): GoogleGenAI {
  const apiKey = getApiKeyOrThrow();
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
      timeout: timeoutMs,
    },
  });
}

async function getCroquiParameterPart(
  ai: GoogleGenAI,
  apiKey: string
): Promise<
  | { fileData: { fileUri: string; mimeType: string } }
  | { inlineData: { mimeType: string; data: string } }
  | null
> {
  const fullPath = getCroquiParameterPdfPath();
  if (!fs.existsSync(fullPath)) return null;

  const keyFp = getApiKeyFingerprint(apiKey);
  if (
    cachedCroquiFileUri &&
    cachedCroquiFileUri.keyFingerprint === keyFp &&
    cachedCroquiFileUri.expiresAt > Date.now()
  ) {
    return {
      fileData: {
        fileUri: cachedCroquiFileUri.uri,
        mimeType: cachedCroquiFileUri.mimeType,
      },
    };
  }

  try {
    if (!inflightCroquiUpload) {
      inflightCroquiUpload = ai.files
        .upload({
          file: fullPath,
          config: {
            mimeType: 'application/pdf',
            displayName: 'Laudo_Croqui_Pericial_Parametro',
          },
        })
        .then((uploaded) => {
          if (uploaded?.uri) {
            const mimeType = uploaded.mimeType || 'application/pdf';
            cachedCroquiFileUri = {
              uri: uploaded.uri,
              mimeType,
              keyFingerprint: keyFp,
              expiresAt: Date.now() + 12 * 60 * 60 * 1000,
            };
            return { uri: uploaded.uri, mimeType };
          }
          return null;
        })
        .catch(() => null)
        .finally(() => {
          inflightCroquiUpload = null;
        });
    }

    const uploaded = await inflightCroquiUpload;
    if (uploaded?.uri) {
      return {
        fileData: {
          fileUri: uploaded.uri,
          mimeType: uploaded.mimeType,
        },
      };
    }
  } catch {
    // fallback para inlineData caso Files API falhe
  }

  const b64 = getCroquiParameterPdfBase64();
  return b64 ? { inlineData: { mimeType: 'application/pdf', data: b64 } } : null;
}

function sleepWithJitter(baseMs: number): Promise<void> {
  const jitter = Math.floor(Math.random() * 250);
  return new Promise((resolve) => setTimeout(resolve, baseMs + jitter));
}

function parseGeminiErrorDetails(err: unknown): {
  statusCode?: number;
  statusText?: string;
  message: string;
  transient: boolean;
  dailyQuotaExhausted: boolean;
} {
  const rawMessage = err instanceof Error ? err.message : String(err || '');
  let statusCode: number | undefined =
    typeof (err as { status?: unknown })?.status === 'number'
      ? (err as { status: number }).status
      : undefined;
  let statusText: string | undefined;
  let extractedMessage = rawMessage;

  const trimmed = rawMessage.trim();
  const jsonStart = trimmed.indexOf('{');
  if (jsonStart >= 0) {
    try {
      const parsed = JSON.parse(trimmed.slice(jsonStart)) as {
        error?: { code?: number; message?: string; status?: string };
      };
      if (parsed?.error) {
        if (typeof parsed.error.code === 'number') statusCode = parsed.error.code;
        if (typeof parsed.error.status === 'string') statusText = parsed.error.status;
        if (typeof parsed.error.message === 'string') extractedMessage = parsed.error.message;
      }
    } catch {
      // ignore non-JSON message
    }
  }

  const lower = `${statusText || ''} ${extractedMessage}`.toLowerCase();
  const dailyQuotaExhausted =
    statusCode === 429 &&
    (lower.includes('perday') ||
      lower.includes('per day') ||
      lower.includes('requestsperday') ||
      lower.includes('daily'));

  const transient =
    statusCode === 503 ||
    statusCode === 502 ||
    statusCode === 504 ||
    statusCode === 500 ||
    (statusCode === 429 && !dailyQuotaExhausted) ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('temporarily') ||
    lower.includes('timeout') ||
    lower.includes('econnreset') ||
    lower.includes('fetch failed');

  return { statusCode, statusText, message: extractedMessage, transient, dailyQuotaExhausted };
}

function formatGeminiError(
  err: unknown,
  primaryErr?: unknown
): Error & { statusCode?: number } {
  const info = parseGeminiErrorDetails(err);
  const primaryInfo = primaryErr ? parseGeminiErrorDetails(primaryErr) : undefined;
  let friendly = info.message || 'Falha ao consultar o serviço de IA.';

  if (
    info.dailyQuotaExhausted ||
    (primaryInfo?.dailyQuotaExhausted &&
      (info.statusCode === 503 || info.statusCode === 429))
  ) {
    friendly =
      info.statusCode === 503
        ? 'A cota diária gratuita do modelo principal (Gemini) foi atingida (429) e o modelo alternativo está temporariamente sobrecarregado (503). Aguarde alguns instantes ou configure uma chave com faturamento em Settings > Secrets.'
        : 'Cota diária gratuita de requisições da IA atingida (erro 429). Aguarde a renovação da cota ou configure uma chave com faturamento em Settings > Secrets.';
  } else if (
    info.statusCode === 503 ||
    info.statusText === 'UNAVAILABLE' ||
    info.message.toLowerCase().includes('high demand')
  ) {
    friendly =
      'O serviço de IA (Gemini) está temporariamente sobrecarregado com alta demanda (erro 503). Aguarde alguns segundos e tente novamente.';
  } else if (
    info.statusCode === 429 ||
    info.statusText === 'RESOURCE_EXHAUSTED'
  ) {
    friendly =
      'Limite temporário de requisições da IA atingido (erro 429). Aguarde alguns instantes e tente novamente.';
  } else if (
    info.statusCode === 401 ||
    info.statusCode === 403 ||
    info.statusText === 'PERMISSION_DENIED' ||
    info.message.toLowerCase().includes('api_key')
  ) {
    friendly =
      'Chave da API Gemini inválida ou sem permissão no ambiente do servidor. Verifique as configurações de Secrets.';
  } else if (info.statusCode === 404 || info.statusText === 'NOT_FOUND') {
    friendly = `Modelo ou recurso de IA não encontrado (404): ${info.message}`;
  }

  const out = new Error(friendly) as Error & { statusCode?: number };
  out.statusCode = primaryInfo?.dailyQuotaExhausted && info.statusCode === 503 ? 503 : info.statusCode || 500;
  return out;
}

type GenerateContentRequest = Omit<
  Parameters<GoogleGenAI['models']['generateContent']>[0],
  'model'
>;

async function withAttemptTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error('503 UNAVAILABLE timeout waiting for model response'));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

interface AiUsageTrackingMeta {
  operation: AiUsageOperation;
  label: string;
  demanda?: string;
}

function recordUsageFromResponse(
  model: string,
  response: GenerateContentResponse | undefined,
  tracking?: AiUsageTrackingMeta
): void {
  if (!tracking || !response?.usageMetadata) return;
  try {
    const meta = response.usageMetadata;
    const promptTokens = Number(meta.promptTokenCount) || 0;
    const outputTokens = Number(meta.candidatesTokenCount) || 0;
    const thoughtsTokens = Number(meta.thoughtsTokenCount) || 0;
    const cachedTokens = Number(meta.cachedContentTokenCount) || 0;
    const totalTokens =
      Number(meta.totalTokenCount) || promptTokens + outputTokens + thoughtsTokens;
    if (promptTokens === 0 && outputTokens === 0 && totalTokens === 0) return;

    recordAiUsageEvent({
      operation: tracking.operation,
      label: tracking.label,
      model,
      demanda: tracking.demanda,
      promptTokens,
      outputTokens,
      thoughtsTokens,
      cachedTokens,
      totalTokens,
    });
  } catch (err) {
    console.warn('Falha ao registrar consumo de tokens da IA:', err);
  }
}

async function generateContentWithRetry(
  ai: GoogleGenAI,
  request: GenerateContentRequest,
  tracking?: AiUsageTrackingMeta
) {
  let primaryError: unknown = Date.now() < primaryDailyCooldownUntil ? lastPrimaryDailyQuotaError : undefined;
  const skipPrimary = Date.now() < primaryDailyCooldownUntil;

  if (!skipPrimary) {
    const primaryDelaysMs = [600];
    for (let attempt = 0; attempt <= primaryDelaysMs.length; attempt += 1) {
      try {
        const result = await withAttemptTimeout(
          ai.models.generateContent({
            model: GEMINI_MODEL,
            ...request,
          }),
          30000
        );
        primaryDailyCooldownUntil = 0;
        lastPrimaryDailyQuotaError = null;
        recordUsageFromResponse(GEMINI_MODEL, result, tracking);
        return result;
      } catch (err) {
        primaryError = err;
        const details = parseGeminiErrorDetails(err);
        console.warn(
          `[AI] ${GEMINI_MODEL} tentativa ${attempt + 1} falhou (${details.statusCode ?? 'err'}): ${details.message.slice(0, 180)}`
        );

        if (details.dailyQuotaExhausted) {
          primaryDailyCooldownUntil = Date.now() + 10 * 60 * 1000;
          lastPrimaryDailyQuotaError = err;
          break;
        }
        if (details.statusCode === 404) {
          break;
        }
        if (!details.transient) {
          throw formatGeminiError(err);
        }
        if (attempt < primaryDelaysMs.length) {
          await sleepWithJitter(primaryDelaysMs[attempt]);
        }
      }
    }
  }

  // Fallback para modelo alternativo (gemini-3.5-flash-lite) com retry e timeout
  const fallbackConfig = request.config
    ? (() => {
        const { thinkingConfig: _omitThinking, ...restConfig } = request.config;
        return {
          ...restConfig,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        };
      })()
    : { thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } };

  const fallbackDelaysMs = [500];
  let fallbackError: unknown;

  for (let attempt = 0; attempt <= fallbackDelaysMs.length; attempt += 1) {
    try {
      const result = await withAttemptTimeout(
        ai.models.generateContent({
          model: GEMINI_FALLBACK_MODEL,
          contents: request.contents,
          config: fallbackConfig,
        }),
        22000
      );
      recordUsageFromResponse(GEMINI_FALLBACK_MODEL, result, tracking);
      return result;
    } catch (err) {
      fallbackError = err;
      const details = parseGeminiErrorDetails(err);
      console.warn(
        `[AI] Fallback ${GEMINI_FALLBACK_MODEL} tentativa ${attempt + 1} falhou (${details.statusCode ?? 'err'}): ${details.message.slice(0, 180)}`
      );
      if (!details.transient) {
        throw formatGeminiError(err, primaryError);
      }
      if (attempt < fallbackDelaysMs.length) {
        await sleepWithJitter(fallbackDelaysMs[attempt]);
      }
    }
  }

  throw formatGeminiError(fallbackError || primaryError, primaryError);
}

const DEEPSEEK_CHAT_ENDPOINT = 'https://api.deepseek.com/chat/completions';

function getDeepSeekApiKeyOrThrow(): string {
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      'Chave DEEPSEEK_API_KEY não configurada nas variáveis de ambiente (Secrets) do servidor. Configure-a no painel Settings > Secrets ou selecione o modo Gemini.'
    ) as Error & { statusCode?: number };
    err.statusCode = 400;
    throw err;
  }
  return apiKey;
}

function resolveTextEngine(options: {
  preferred?: AiTextProviderPreference;
  hasBinaryAttachments: boolean;
}): { provider: 'gemini' } | { provider: 'deepseek'; model: 'deepseek-chat' | 'deepseek-reasoner' } {
  const pref = options.preferred || getAiProviderConfig().textProvider || 'auto';
  const hasDeepSeek = Boolean(process.env.DEEPSEEK_API_KEY?.trim());

  if (pref === 'gemini') {
    return { provider: 'gemini' };
  }
  if (pref === 'deepseek-chat' || pref === 'deepseek-reasoner') {
    return { provider: 'deepseek', model: pref };
  }
  if (hasDeepSeek && !options.hasBinaryAttachments) {
    return { provider: 'deepseek', model: 'deepseek-chat' };
  }
  return { provider: 'gemini' };
}

function formatFichaExtractionSummary(ficha?: PdfExtractionResult): string {
  if (!ficha) return '';
  const parts = [
    ficha.resumoExtracao ? `Resumo da Ficha: ${ficha.resumoExtracao}` : '',
    ficha.elementosCroqui ? `Elementos de croqui observados: ${ficha.elementosCroqui}` : '',
    ficha.dinamicaTexto ? `Dinâmica extraída da Ficha: ${ficha.dinamicaTexto}` : '',
    ficha.conclusaoTexto ? `Conclusão preliminar extraída: ${ficha.conclusaoTexto}` : '',
  ].filter(Boolean);
  return parts.join('\n');
}

async function callDeepSeekChat(params: {
  model: 'deepseek-chat' | 'deepseek-reasoner';
  systemInstruction: string;
  prompt: string;
  jsonMode?: boolean;
  timeoutMs?: number;
  tracking?: AiUsageTrackingMeta;
}): Promise<string> {
  const apiKey = getDeepSeekApiKeyOrThrow();
  const timeoutMs = params.timeoutMs ?? (params.model === 'deepseek-reasoner' ? 90000 : 55000);

  const attemptCall = async (): Promise<{ text: string; usage?: Record<string, unknown> }> => {
    const res = await fetch(DEEPSEEK_CHAT_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: params.model,
        messages: [
          { role: 'system', content: params.systemInstruction },
          { role: 'user', content: params.prompt },
        ],
        stream: false,
        ...(params.jsonMode ? { response_format: { type: 'json_object' } } : {}),
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    const rawBody = await res.text();
    let parsedBody: Record<string, unknown> = {};
    try {
      parsedBody = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      // non-json body
    }

    if (!res.ok) {
      const apiMsg =
        (parsedBody?.error as { message?: string } | undefined)?.message ||
        rawBody.slice(0, 220) ||
        `Erro HTTP ${res.status}`;
      const err = new Error(apiMsg) as Error & { statusCode?: number; transient?: boolean };
      err.statusCode = res.status;
      err.transient = res.status === 429 || res.status >= 500;
      if (res.status === 401 || res.status === 403) {
        err.message =
          'Chave DEEPSEEK_API_KEY inválida ou sem autorização. Verifique a chave configurada em Secrets.';
      } else if (res.status === 402) {
        err.message =
          'Saldo insuficiente na conta DeepSeek (erro 402). Verifique seus créditos ou alterne para o modo Gemini.';
      } else if (res.status === 429) {
        err.message =
          'Limite temporário de requisições da API DeepSeek atingido (erro 429). Aguarde instantes e tente novamente.';
      }
      throw err;
    }

    const choices = Array.isArray(parsedBody.choices) ? parsedBody.choices : [];
    const firstMsg = (choices[0] as { message?: { content?: string } } | undefined)?.message;
    const text = String(firstMsg?.content || '').trim();
    return {
      text,
      usage: parsedBody.usage as Record<string, unknown> | undefined,
    };
  };

  let result: { text: string; usage?: Record<string, unknown> };
  try {
    result = await attemptCall();
  } catch (err) {
    const transient = Boolean((err as { transient?: boolean })?.transient);
    if (!transient) throw err;
    await sleepWithJitter(700);
    result = await attemptCall();
  }

  if (params.tracking && result.usage) {
    const promptTokens = Number(result.usage.prompt_tokens) || 0;
    const outputTokens = Number(result.usage.completion_tokens) || 0;
    const details = result.usage.completion_tokens_details as { reasoning_tokens?: number } | undefined;
    const thoughtsTokens = Number(details?.reasoning_tokens) || 0;
    const cachedTokens = Number(result.usage.prompt_cache_hit_tokens) || 0;
    const totalTokens = Number(result.usage.total_tokens) || promptTokens + outputTokens;
    if (promptTokens > 0 || outputTokens > 0 || totalTokens > 0) {
      recordAiUsageEvent({
        operation: params.tracking.operation,
        label: params.tracking.label,
        model: params.model,
        demanda: params.tracking.demanda,
        promptTokens,
        outputTokens,
        thoughtsTokens,
        cachedTokens,
        totalTokens,
      });
    }
  }

  return result.text;
}

export async function checkAiHealth(): Promise<{
  ok: boolean;
  keyConfigured: boolean;
  deepseekConfigured: boolean;
  activeModel: string | null;
  latencyMs: number;
  primaryStatus: { ok: boolean; statusCode?: number; detail: string };
  fallbackStatus: { ok: boolean; statusCode?: number; detail: string };
}> {
  const startedAt = Date.now();
  const deepseekConfigured = Boolean(process.env.DEEPSEEK_API_KEY?.trim());
  let ai: GoogleGenAI;
  try {
    ai = getGeminiClient();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Chave não configurada.';
    return {
      ok: deepseekConfigured,
      keyConfigured: false,
      deepseekConfigured,
      activeModel: deepseekConfigured ? 'deepseek-chat' : null,
      latencyMs: Date.now() - startedAt,
      primaryStatus: { ok: false, detail: msg },
      fallbackStatus: { ok: false, detail: msg },
    };
  }

  const probeModel = async (model: string, thinkingLevel: ThinkingLevel) => {
    try {
      await withAttemptTimeout(
        ai.models.generateContent({
          model,
          contents: 'OK',
          config: { thinkingConfig: { thinkingLevel } },
        }),
        15000
      );
      return { ok: true, statusCode: 200, detail: 'Operacional' };
    } catch (err) {
      const details = parseGeminiErrorDetails(err);
      return {
        ok: false,
        statusCode: details.statusCode,
        detail: details.message.slice(0, 220),
      };
    }
  };

  const [primaryStatus, fallbackStatus] = await Promise.all([
    probeModel(GEMINI_MODEL, ThinkingLevel.LOW),
    probeModel(GEMINI_FALLBACK_MODEL, ThinkingLevel.MINIMAL),
  ]);

  if (primaryStatus.ok) {
    primaryDailyCooldownUntil = 0;
    lastPrimaryDailyQuotaError = null;
  } else if (primaryStatus.statusCode === 429) {
    primaryDailyCooldownUntil = Date.now() + 10 * 60 * 1000;
    lastPrimaryDailyQuotaError = new Error(`429 RESOURCE_EXHAUSTED ${primaryStatus.detail}`);
  }

  const activeModel = primaryStatus.ok
    ? GEMINI_MODEL
    : fallbackStatus.ok
      ? GEMINI_FALLBACK_MODEL
      : null;

  return {
    ok: Boolean(activeModel) || deepseekConfigured,
    keyConfigured: true,
    deepseekConfigured,
    activeModel: activeModel || (deepseekConfigured ? 'deepseek-chat' : null),
    latencyMs: Date.now() - startedAt,
    primaryStatus,
    fallbackStatus,
  };
}

export async function extractDemandaFromPdf(params: {
  base64Data: string;
  fileName: string;
  currentDemandaCode?: string;
  db: Pick<
    ForensicDatabase,
    'tipos' | 'delegados' | 'delegacias' | 'documentos' | 'procedimentos'
  >;
}): Promise<PdfExtractionResult> {
  const { base64Data, fileName, currentDemandaCode, db } = params;

  const catalogSignature = `${db.tipos.length}:${db.delegados.length}:${db.delegacias.length}:${db.documentos.length}:${db.procedimentos.length}`;
  const cacheKey = crypto
    .createHash('sha256')
    .update(`${currentDemandaCode || ''}|${catalogSignature}|`)
    .update(base64Data)
    .digest('hex');

  const cached = pdfExtractionCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.result;
  }
  if (cached) {
    pdfExtractionCache.delete(cacheKey);
  }

  const ai = getGeminiClient();

  const tiposList = db.tipos.map((t) => `${t.codTipo}: ${t.descricao}`).join('\n');
  const delegadosList = db.delegados
    .map((d) => `${d.coddelegado}: ${d.nomeDelegado} (delegacia ${d.delegacia})`)
    .join('\n');
  const delegaciasList = db.delegacias
    .map((d) => `${d.coddelegacia}: ${d.nomedelegacia}`)
    .join('\n');
  const documentosList = db.documentos
    .map((d) => `${d.coddocumento}: ${d.nomedocumento}`)
    .join('\n');
  const procedimentosList = db.procedimentos
    .map((p) => `${p.codprocedimento}: ${p.nomeprocedimento}`)
    .join('\n');

  const prompt = `Analise o documento PDF anexado ("${fileName}") — que pode ser uma requisição de perícia, ofício, guia pericial, Ficha de Levantamento de Local, Croqui Pericial ou Boletim de Ocorrência — e extraia todos os dados estruturados disponíveis.${
    currentDemandaCode
      ? `\nCONTEXTO IMPORTANTE: O sistema já está operando sobre a demanda atual nº "${currentDemandaCode}". Extraia veículos, condutores, quesitos e informações do local presentes no arquivo para vincular a esta demanda.`
      : ''
  }

REGRAS DE EXTRAÇÃO:
1. "demanda": número de requisição, OS, demanda ou guia pericial no formato 00000000-00 (8 dígitos, hífen e 2 dígitos verificadores, ex: "00170515-92"). Se aparecer sem zeros à esquerda (ex: "170515-92") ou sem hífen ("0017051592"), normalize para "00170515-92". Se não houver número de demanda/OS claro, retorne "".
2. Para códigos de catálogo ("tipo", "delegado", "delegRequisitante", "delegLaudo", "tipodoc", "tipoproc"), escolha o ID numérico exato da lista abaixo que melhor corresponda ao texto do PDF. Caso nenhum item da lista corresponda de forma razoável, retorne null e preencha o campo "...Detectado" com o texto literal encontrado no documento.
3. Datas ("dtdocumento", "dtrecebimento", "dtatendimento"): formate sempre como "dd/mm/aaaa".
   - IMPORTANTE PARA FICHA DE LOCAL / CROQUI: quando o documento for ou incluir uma Ficha de Local (Ficha de Levantamento de Local), procure especificamente o campo "Data/Hora:" (ou "Data / Hora:") e utilize a data nele informada obrigatoriamente como "dtatendimento" (data da perícia). Não copie a data de "Data/Hora:" da Ficha de Local para "dtdocumento" nem para "dtrecebimento" se houver data própria do ofício/requisição (deixe "dtdocumento" e "dtrecebimento" com "" caso seja apenas uma Ficha de Local sem requisição).
   - Caso seja um ofício/requisição com data do documento ("dtdocumento") e sem data de recebimento distinta, repita a mesma data em "dtrecebimento". Se alguma data não constar no PDF, retorne "".
3b. "horaPericia": horário do atendimento/exame pericial no formato "HH:mm" (ex: "14:30"). Quando houver Ficha de Local, extraia obrigatoriamente o horário informado no campo "Data/Hora:" (ex: se constar "Data/Hora: 05/12/2026 14:35" ou "05/12/2026 às 14h35", retorne dtatendimento="05/12/2026" e horaPericia="14:35"). Se não constar, retorne "".
4. Endereço e coordenadas: separe logradouro em "endereco" (ex: "Av. Frei Serafim"), número predial/km em "numero" (ex: "1500" ou "km 42" ou "s/n") e bairro/distrito em "bairro". Para "coordenadas", quando houver Ficha de Local, procure especificamente o campo "Coordenadas GPS:" (ou "Coordenadas GPS" / "GPS") e extraia exatamente o valor das coordenadas encontrado (ex: "-5.08921, -42.8016" ou "05°05'21.1\"S 42°48'05.7\"O"), sem o rótulo "Coordenadas GPS:". Se não houver coordenadas no documento, retorne "".
5. "observacao": inclua nomes de vítimas, investigados, envolvidos, placas citadas ou resumo objetivo do fato requisitado (em uma frase clara e concisa).
6. "cobranca": true somente se o documento mencionar reiteração, cobrança de laudo, urgência judicial ou prazo vencido reiterado; caso contrário false.
7. "modalidade": "laudo" por padrão; use "it" apenas se o documento pedir explicitamente Informação Técnica; use "errata" se pedir errata/retificação de laudo anterior.
8. "quesitosDetectados": liste eventuais quesitos/perguntas formulados pela autoridade no PDF (strings limpas, sem repetir numeração).
9. "veiculosDetectados": SE HOUVER Ficha de Local, Levantamento de Local, Croqui ou BO mencionando veículos ou condutores envolvidos (V1, V2, V9, V10, etc.), extraia CADA veículo envolvido com todos os dados encontrados no documento:
   - "tipo": espécie/tipo do veículo (ex: "Automóvel", "Motocicleta", "SUV / Caminhonete", "Caminhão", "Bicicleta")
   - "descricao": marca/modelo/versão (ex: "Honda CG 160 Titan", "Toyota Hilux", "Fiat Argo")
   - "cor": cor predominante
   - "placa": placa alfanumérica sem espaços (ex: "PIQ4E21" ou "")
   - "cidadeplaca": município de emplacamento
   - "estadoplaca": UF com 2 letras
   - "anofabricacao": número inteiro (0 se ausente)
   - "anomodelo": número inteiro (0 se ausente)
   - "niv": chassi/NIV se informado
   - "proprietario": nome do proprietário se informado
   - "condutor": nome completo do condutor envolvido (ou "Não identificado" / "Evadiu-se" se assim constar; "" se totalmente ausente)
   - "enderecocondutor": endereço do condutor se informado
   - "registro": número da CNH/registro do condutor se informado
   - "categoria": categoria da CNH se informada (ex: "AB", "B", "D")
   - "datavalidade": validade da CNH no formato "dd/mm/aaaa" se informada
   - "observacoes": identificador do veículo na ficha/croqui (ex: "V1 - Sentido Centro/Leste", posição de repouso ou síntese)
   - "danos": lista de avarias/danos observados naquele veículo (strings objetivas; [] se não constarem)
   Caso não haja menção a nenhum veículo ou condutor no PDF, retorne [].
10. "elementosCroqui": caso o PDF contenha ficha de local ou croqui pericial, descreva objetivamente os elementos geométricos, vias, faixas, canteiro central, sinalização, semáforos, medidas em metros e pontos de colisão/repouso observados (ou "" se não houver croqui/ficha).
10b. "dinamicaTexto": SE O PDF FOR OU INCLUIR FICHA DE LOCAL, LEVANTAMENTO DE LOCAL OU CROQUI PERICIAL, leia internamente todos os campos de dinâmica/relato técnico e os elementos do croqui (trajetórias dos veículos V1/V2/pedestres, sentido de circulação, ponto/sítio de colisão, marcas de frenagem/arrastamento, dispersão de vestígios, sinalização e posições de repouso). Redija um texto pericial técnico completo e formal para o item "Dinâmica do Evento", em português brasileiro, 3ª pessoa impessoal ("Constatou-se", "Infere-se", "Verificou-se"), sem Markdown (sem ** ou #), utilizando o número da demanda atual quando aplicável e sem inventar medidas ausentes. REGRA ESSENCIAL: redija como constatação direta da análise de local ("Durante os exames no local...", "Com base nos vestígios constatados in loco..."); NUNCA mencione "ficha de local", "croqui", "análise de fotografias", "fotos" ou "PDF" no texto (exceto se o documento tratar expressamente de perícia de cunho indireto). Se o PDF for apenas um ofício/requisição sem dados técnicos do local nem croqui, retorne "".
10c. "conclusaoTexto": Com base nos elementos técnicos extraídos, redija a síntese objetiva para o item "Conclusão" do laudo (Portaria nº 01/DPTC/2020, item 5.8), indicando a causa determinante ou dinâmica compatível com os vestígios observados no local, em 3ª pessoa impessoal, sem Markdown, sem extrapolar os vestígios, sem inventar numeração de páginas, fecho ou assinatura, e SEM mencionar "ficha de local", "croqui", "fotografias" ou "PDF" (salvo se for perícia de cunho indireto). Caso não haja dados técnicos suficientes no PDF, retorne "".
11. "resumoExtracao": frase curta em português informando o que foi identificado no PDF (tipo de documento, número de veículos/condutores, análise de dinâmica/croqui e principais dados extraídos).

CATÁLOGOS DO SISTEMA:
[Tipos de Exame]
${tiposList}

[Autoridades Requisitantes]
${delegadosList}

[Órgãos / Delegacias]
${delegaciasList}

[Tipos de Documento]
${documentosList}

[Tipos de Procedimento]
${procedimentosList}`;

  const response = await generateContentWithRetry(
    ai,
    {
      contents: [
        {
          inlineData: {
            mimeType: 'application/pdf',
            data: base64Data,
          },
        },
        { text: prompt },
      ],
      config: {
        systemInstruction:
          'Você é um assistente especializado em triagem e extração de dados de requisições periciais e fichas de levantamento de local de crimes/trânsito no Brasil. Responda estritamente no esquema JSON solicitado, sem inventar informações ausentes no documento. Ao redigir dinamicaTexto e conclusaoTexto, escreva sempre como exame direto realizado no local, sem mencionar "ficha de local", "croqui", "análise de fotografias" ou "PDF", salvo quando se tratar expressamente de perícia de cunho indireto.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          demanda: { type: Type.STRING },
          tipo: { type: Type.INTEGER, nullable: true },
          modalidade: { type: Type.STRING, enum: ['laudo', 'it', 'errata'] },
          delegado: { type: Type.INTEGER, nullable: true },
          delegRequisitante: { type: Type.INTEGER, nullable: true },
          delegLaudo: { type: Type.INTEGER, nullable: true },
          tipodoc: { type: Type.INTEGER, nullable: true },
          documento: { type: Type.STRING },
          tipoproc: { type: Type.INTEGER, nullable: true },
          procedimento: { type: Type.STRING },
          dtdocumento: { type: Type.STRING },
          dtrecebimento: { type: Type.STRING },
          dtatendimento: { type: Type.STRING },
          horaPericia: { type: Type.STRING },
          coordenadas: { type: Type.STRING },
          endereco: { type: Type.STRING },
          bairro: { type: Type.STRING },
          numero: { type: Type.STRING },
          observacao: { type: Type.STRING },
          cobranca: { type: Type.BOOLEAN },
          delegadoDetectado: { type: Type.STRING },
          orgaoDetectado: { type: Type.STRING },
          tipoDetectado: { type: Type.STRING },
          quesitosDetectados: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          veiculosDetectados: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                tipo: { type: Type.STRING },
                descricao: { type: Type.STRING },
                cor: { type: Type.STRING },
                placa: { type: Type.STRING },
                cidadeplaca: { type: Type.STRING },
                estadoplaca: { type: Type.STRING },
                anofabricacao: { type: Type.INTEGER },
                anomodelo: { type: Type.INTEGER },
                niv: { type: Type.STRING },
                proprietario: { type: Type.STRING },
                condutor: { type: Type.STRING },
                enderecocondutor: { type: Type.STRING },
                registro: { type: Type.STRING },
                categoria: { type: Type.STRING },
                datavalidade: { type: Type.STRING },
                observacoes: { type: Type.STRING },
                danos: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: [
                'tipo',
                'descricao',
                'cor',
                'placa',
                'cidadeplaca',
                'estadoplaca',
                'anofabricacao',
                'anomodelo',
                'niv',
                'proprietario',
                'condutor',
                'enderecocondutor',
                'registro',
                'categoria',
                'datavalidade',
                'observacoes',
                'danos',
              ],
            },
          },
          elementosCroqui: { type: Type.STRING },
          dinamicaTexto: { type: Type.STRING },
          conclusaoTexto: { type: Type.STRING },
          resumoExtracao: { type: Type.STRING },
        },
        required: [
          'demanda',
          'modalidade',
          'documento',
          'procedimento',
          'dtdocumento',
          'dtrecebimento',
          'dtatendimento',
          'horaPericia',
          'coordenadas',
          'endereco',
          'bairro',
          'numero',
          'observacao',
          'cobranca',
          'delegadoDetectado',
          'orgaoDetectado',
          'tipoDetectado',
          'quesitosDetectados',
          'veiculosDetectados',
          'elementosCroqui',
          'dinamicaTexto',
          'conclusaoTexto',
          'resumoExtracao',
        ],
      },
    },
    },
    {
      operation: 'extrair-pdf',
      label: 'Extrair PDF / Ficha de Local',
      demanda: currentDemandaCode,
    }
  );

  const rawText = response.text;
  if (!rawText) {
    throw new Error('O modelo não retornou dados legíveis a partir do PDF.');
  }

  const jsonBody = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const parsed = JSON.parse(jsonBody) as PdfExtractionResult;
  const normalizedDemanda = normalizeDemandaCode(parsed.demanda || '');
  const cleanDemanda =
    !normalizedDemanda || isZeroDemandaCode(normalizedDemanda) ? '' : normalizedDemanda;

  const dtDocNorm = normalizeDateBR((parsed.dtdocumento || '').trim());
  const dtRecRaw = normalizeDateBR((parsed.dtrecebimento || '').trim());
  const dtRecNorm = dtRecRaw || dtDocNorm;
  const dtAtendNorm = normalizeDateBR((parsed.dtatendimento || '').trim());

  const veiculosClean: ExtractedVeiculoFicha[] = Array.isArray(parsed.veiculosDetectados)
    ? parsed.veiculosDetectados
        .map((v) => ({
          tipo: (v.tipo || '').trim() || 'Veículo',
          descricao: (v.descricao || '').trim(),
          cor: (v.cor || '').trim(),
          placa: (v.placa || '').trim().toUpperCase(),
          cidadeplaca: (v.cidadeplaca || '').trim(),
          estadoplaca: (v.estadoplaca || '').trim().toUpperCase().slice(0, 2),
          anofabricacao: Number(v.anofabricacao) || 0,
          anomodelo: Number(v.anomodelo) || 0,
          niv: (v.niv || '').trim().toUpperCase(),
          proprietario: (v.proprietario || '').trim(),
          condutor: (v.condutor || '').trim(),
          enderecocondutor: (v.enderecocondutor || '').trim(),
          registro: (v.registro || '').trim(),
          categoria: (v.categoria || '').trim().toUpperCase(),
          datavalidade: normalizeDateBR((v.datavalidade || '').trim()),
          observacoes: (v.observacoes || '').trim(),
          danos: Array.isArray(v.danos)
            ? v.danos.map((d) => String(d || '').trim()).filter(Boolean)
            : [],
        }))
        .filter((v) => v.placa || v.descricao || v.condutor || v.observacoes)
    : [];

  const finalResult: PdfExtractionResult = {
    demanda: cleanDemanda,
    tipo: typeof parsed.tipo === 'number' ? parsed.tipo : null,
    modalidade:
      parsed.modalidade === 'it' || parsed.modalidade === 'errata'
        ? parsed.modalidade
        : 'laudo',
    delegado: typeof parsed.delegado === 'number' ? parsed.delegado : null,
    delegRequisitante:
      typeof parsed.delegRequisitante === 'number' ? parsed.delegRequisitante : null,
    delegLaudo: typeof parsed.delegLaudo === 'number' ? parsed.delegLaudo : null,
    tipodoc: typeof parsed.tipodoc === 'number' ? parsed.tipodoc : null,
    documento: (parsed.documento || '').trim(),
    tipoproc: typeof parsed.tipoproc === 'number' ? parsed.tipoproc : null,
    procedimento: (parsed.procedimento || '').trim(),
    dtdocumento: dtDocNorm,
    dtrecebimento: dtRecNorm,
    dtatendimento: dtAtendNorm,
    horaPericia: normalizeTimeBR((parsed.horaPericia || '').trim()),
    coordenadas: (parsed.coordenadas || '').trim(),
    endereco: (parsed.endereco || '').trim(),
    bairro: (parsed.bairro || '').trim(),
    numero: (parsed.numero || '').trim(),
    observacao: (parsed.observacao || '').trim(),
    cobranca: Boolean(parsed.cobranca),
    delegadoDetectado: (parsed.delegadoDetectado || '').trim(),
    orgaoDetectado: (parsed.orgaoDetectado || '').trim(),
    tipoDetectado: (parsed.tipoDetectado || '').trim(),
    quesitosDetectados: Array.isArray(parsed.quesitosDetectados)
      ? parsed.quesitosDetectados.map((q) => q.trim()).filter(Boolean)
      : [],
    veiculosDetectados: veiculosClean,
    elementosCroqui: (parsed.elementosCroqui || '').trim(),
    dinamicaTexto: (parsed.dinamicaTexto || '').trim(),
    conclusaoTexto: (parsed.conclusaoTexto || '').trim(),
    resumoExtracao: (parsed.resumoExtracao || 'Dados extraídos do PDF.').trim(),
  };

  if (pdfExtractionCache.size >= PDF_CACHE_MAX) {
    const oldestKey = pdfExtractionCache.keys().next().value;
    if (oldestKey) pdfExtractionCache.delete(oldestKey);
  }
  pdfExtractionCache.set(cacheKey, {
    expiresAt: Date.now() + PDF_CACHE_TTL_MS,
    result: finalResult,
  });

  return finalResult;
}

export async function draftLaudoItemText(params: {
  prompt: string;
  mode: 'replace' | 'append';
  currentText: string;
  demanda: Demanda;
  item: DemandaItem;
  db: Pick<
    ForensicDatabase,
    'tipos' | 'tipoItens' | 'veiculos' | 'danos' | 'objetos' | 'galeriaFotos'
  >;
  usuario?: Usuario;
  fichaLocalPdfBase64?: string;
  fichaExtraction?: PdfExtractionResult;
  useCroquiParameter?: boolean;
  textProvider?: AiTextProviderPreference;
}): Promise<string> {
  const {
    prompt,
    mode,
    currentText,
    demanda,
    item,
    db,
    usuario,
    fichaLocalPdfBase64,
    fichaExtraction,
    useCroquiParameter = true,
    textProvider,
  } = params;

  const targetNormCode = normalizeDemandaCode(demanda.demanda) || demanda.demanda;
  const matchesCurrentDemanda = (code?: string): boolean => {
    if (!code) return false;
    return code === demanda.demanda || normalizeDemandaCode(code) === targetNormCode;
  };

  const tipoObj = db.tipos.find((t) => t.codTipo === demanda.tipo);
  const itemDef = db.tipoItens.find((ti) => ti.codItem === item.numitem);

  const veiculos = db.veiculos.filter((v) => matchesCurrentDemanda(v.demandaveiculo));
  const veiculosResumo =
    veiculos.length > 0
      ? veiculos
          .map((v, idx) => {
            const danos = db.danos
              .filter((d) => d.codVeiculo === v.ordemveiculo)
              .map((d) => d.descDanos)
              .join('; ');
            const extras = [
              v.placa ? `placa ${v.placa}` : '',
              v.cor ? `cor ${v.cor}` : '',
              v.condutor ? `condutor ${v.condutor}${v.registro ? ` (CNH ${v.registro})` : ''}` : '',
              v.proprietario ? `proprietário ${v.proprietario}` : '',
              v.observacoes ? `obs.: ${v.observacoes}` : '',
            ]
              .filter(Boolean)
              .join(', ');
            return `V${idx + 1}: ${v.tipo} ${v.descricao}${extras ? `, ${extras}` : ''}${
              danos ? ` | Danos: ${danos}` : ''
            }`;
          })
          .join('\n')
      : 'Nenhum veículo cadastrado.';

  const objetos = db.objetos.filter((o) => matchesCurrentDemanda(o.demanda));
  const objetosResumo =
    objetos.length > 0
      ? objetos
          .map(
            (o) =>
              `- ${o.quantidade}x ${o.objeto} (valor unit. R$ ${o.valor.toFixed(
                2
              )}, depreciação ${o.depreciacao}%)`
          )
          .join('\n')
      : 'Nenhum objeto avaliado cadastrado.';

  const fotos = db.galeriaFotos
    .filter((f) => matchesCurrentDemanda(f.demanda))
    .sort((a, b) => a.ordem - b.ordem || a.id - b.id);

  const isPhotoBoundToItem = (f: (typeof fotos)[number]): boolean =>
    f.itemId === item.id ||
    (Boolean(f.itemNumerador) &&
      Boolean(item.numerador) &&
      f.itemNumerador?.trim() === item.numerador?.trim());

  const fotosWithIndex = fotos.map((f, idx) => ({
    foto: f,
    figNum: idx + 1,
    bound: isPhotoBoundToItem(f),
  }));

  // Priorizar fotos vinculadas ao item atual antes das demais fotos do caso
  const prioritizedFotos = [
    ...fotosWithIndex.filter((x) => x.bound),
    ...fotosWithIndex.filter((x) => !x.bound),
  ];

  const attachedPhotos: Array<{
    figNum: number;
    id: number;
    pasta: string;
    legenda: string;
    bound: boolean;
    mimeType: string;
    data: string;
  }> = [];

  let totalPhotoBytes = 0;
  const MAX_PHOTO_ATTACHMENTS = 12;
  const MAX_PHOTO_TOTAL_BYTES = 10 * 1024 * 1024;

  for (const entry of prioritizedFotos) {
    const f = entry.foto;
    const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i.exec(
      f.url || ''
    );
    if (!match) continue;
    const rawMime = match[1].toLowerCase();
    const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    const cleanData = match[2].replace(/\s+/g, '');
    const byteLen = Buffer.byteLength(cleanData, 'base64');
    if (
      attachedPhotos.length < MAX_PHOTO_ATTACHMENTS &&
      totalPhotoBytes + byteLen <= MAX_PHOTO_TOTAL_BYTES
    ) {
      totalPhotoBytes += byteLen;
      attachedPhotos.push({
        figNum: entry.figNum,
        id: f.id,
        pasta: f.pasta || 'Geral',
        legenda: f.legenda || f.nomeArquivo || 'Sem legenda',
        bound: entry.bound,
        mimeType,
        data: cleanData,
      });
    }
  }

  const attachedPhotoIds = new Set(attachedPhotos.map((p) => p.id));
  const fotosResumo =
    fotos.length > 0
      ? fotos
          .map(
            (f, idx) =>
              `Figura ${idx + 1} (marcador [FIGURA:${f.id}]): ${f.legenda} [pasta: ${f.pasta}]${
                isPhotoBoundToItem(f) ? ' [VINCULADA A ESTE ITEM]' : ''
              }${
                attachedPhotoIds.has(f.id) ? ' [IMAGEM ANEXADA PARA ANÁLISE VISUAL]' : ''
              }`
          )
          .join('\n')
      : 'Nenhuma fotografia anexada ao caso.';

  const engine = resolveTextEngine({
    preferred: textProvider,
    hasBinaryAttachments: Boolean(fichaLocalPdfBase64) || attachedPhotos.length > 0,
  });

  const ai = engine.provider === 'gemini' ? getGeminiClient() : null;
  const croquiParamPart =
    engine.provider === 'gemini' && ai && useCroquiParameter
      ? await getCroquiParameterPart(ai, getApiKeyOrThrow())
      : null;
  const croquiParamBase64 = Boolean(croquiParamPart);
  const fichaExtractionText = formatFichaExtractionSummary(fichaExtraction);
  const indirectExam = isPericiaIndiretaContext(
    tipoObj?.descricao,
    demanda.observacao,
    itemDef?.descitem,
    prompt,
    currentText
  );
  const perspectiveRule = buildOnScenePerspectiveRule(indirectExam);

  const userInstructions = `Redija o texto técnico para o seguinte item de laudo pericial criminal em estrita conformidade com a Portaria nº 01/DPTC/2020 e a Portaria nº 01/2022:

REGRAS CRÍTICAS DE CONFORMIDADE (PORTARIA Nº 01/DPTC/2020 E PORTARIA Nº 01/2022):
- Utilize SEMPRE o número da demanda atual: "${demanda.demanda}".
- NUNCA copie números de demanda, nomes de perito, logradouros ou dados fictícios do documento PDF de parâmetro de referência (ex: nunca use "00166519-55" ou dados de exemplo que não pertençam à demanda atual).
- NÃO insira automaticamente uma seção "DISCUSSÃO", a menos que o item selecionado acima seja explicitamente "Discussão" ou que o Perito peça expressamente uma discussão técnica.
- NÃO simule ou invente número de páginas, fecho, assinaturas, QR Codes ou códigos de autenticação.
- Não confunda informações constantes na requisição/BO com fatos constatados diretamente pelo Perito.
- ${perspectiveRule}

DADOS DA DEMANDA ATUAL:
- Demanda nº: ${demanda.demanda}
- Tipo de Exame: ${tipoObj?.descricao || `Tipo ${demanda.tipo}`}
- Natureza Enquadrada: ${indirectExam ? 'Perícia de Cunho Indireto' : 'Perícia Direta / Análise de Local'}
- Local do Fato: ${[demanda.endereco, demanda.numero ? `nº ${demanda.numero}` : '', demanda.bairro]
    .filter(Boolean)
    .join(', ') || 'Não informado'}
- Coordenadas Geográficas: ${demanda.coordenadas || 'Não informadas'}
- Data / Horário da Perícia: ${demanda.dtatendimento || 'Não informada'}${
    demanda.horaPericia ? ` às ${demanda.horaPericia}h` : ''
  }
- Observação / Envolvidos: ${demanda.observacao || 'Não informada'}
- Perito Responsável: ${usuario ? `${usuario.cargoUsuario} ${usuario.nomeUsuario}` : demanda.matricula}

ITEM DO LAUDO SELECIONADO:
- Numerador e Título: ${item.numerador} ${itemDef?.descitem || `Item ${item.numitem}`}
- Modo de Inserção: ${
    mode === 'append'
      ? 'COMPLEMENTAR / CONTINUAR o texto já existente abaixo (gere apenas o trecho adicional que dá continuidade lógica sem repetir o que já está escrito).'
      : 'SUBSTITUIR / GERAR REDAÇÃO COMPLETA do item.'
  }

TEXTO ATUAL NO EDITOR:
${currentText.trim() ? currentText.trim() : '(vazio)'}

VEÍCULOS E CONDUTORES VINCULADOS À DEMANDA ${demanda.demanda}:
${veiculosResumo}

OBJETOS VINCULADOS:
${objetosResumo}

SUBSÍDIO VISUAL DO CASO (marcadores disponíveis "Figura N [FIGURA:id]"):
${fotosResumo}
${
  attachedPhotos.length > 0 && engine.provider === 'gemini'
    ? `\nINSTRUÇÃO SOBRE AS IMAGENS DE SUBSÍDIO ANEXADAS: Foram enviadas ${attachedPhotos.length} imagem(ns) do local desta demanda apenas para que você identifique os fatos materiais (avarias em veículos, vestígios na via, sinalização, características do local, objetos e posições de repouso). ${
        indirectExam
          ? 'Como se trata de perícia de cunho indireto, você pode referir-se às imagens analisadas quando necessário, citando "Figura N [FIGURA:id]".'
          : 'REDIJA como constatação direta realizada no local, SEM mencionar "análise de fotografias", "pela foto" ou "observa-se na imagem"; quando oportuno, apenas ilustre a constatação do local indicando "(Figura N [FIGURA:id])".'
      } Não invente detalhes ausentes.`
    : ''
}${
  croquiParamBase64
    ? '\nPARÂMETRO TÉCNICO DO LAUDO (1º PDF ANEXO - "Laudo_Croqui_Pericial"): Utilize este arquivo exclusivamente como modelo/parâmetro técnico de padrão descritivo do DPTC/Perícia de Trânsito (organização de legenda técnica de veículos V1/V2..., descrição de faixas de rolamento, canteiro central, sinalização semafórica/horizontal/vertical, cotas e medidas métricas em metros com duas casas decimais, escala e dinâmica), substituindo qualquer identificação pelo número da demanda atual (' +
      demanda.demanda +
      ') e pelos fatos reais deste caso.'
    : ''
}${
  fichaExtractionText
    ? `\nDADOS EXTRAÍDOS DA FICHA DE LOCAL (USO INTERNO — NÃO CITE "FICHA DE LOCAL" OU "PDF"):\n${fichaExtractionText}`
    : ''
}${
    fichaLocalPdfBase64 && engine.provider === 'gemini'
      ? `\nDOCUMENTO DE SUBSÍDIO DESTA DEMANDA (PDF ANEXO): Extraia internamente veículos, condutores, medidas, posições de repouso, sinalização e vestígios para incorporá-los ao texto${
          indirectExam
            ? '.'
            : ', redigindo estritamente como fatos constatados diretamente na análise de local (SEM mencionar "ficha de local", "croqui" ou "PDF" na redação final).'
        }`
      : ''
  }

DESCRIÇÃO DO PERITO SOBRE O QUE DESEJA REDIGIR NESTE ITEM:
${prompt.trim()}`;

  const itemSystemInstruction =
    'Você é um assistente redacional para Peritos Criminais oficiais do DPTC-PI (Polícia Civil do Estado do Piauí), atuando estritamente conforme a Portaria nº 01/DPTC/2020 e a Portaria nº 01/2022. Redija em português brasileiro formal, técnico, objetivo, imparcial e na 3ª pessoa impessoal (ex: "Constatou-se", "Verificou-se", "Procedeu-se"), compatível com laudos periciais oficiais em .DOCX. NÃO use formatação Markdown (sem asteriscos **, sem títulos #). Retorne exclusivamente o texto pronto do item, sem saudações, explicações ou comentários extras. Nunca insira seção Discussão automaticamente se ela não for o item selecionado nem solicitada pelo perito; nunca simule assinaturas ou QR codes. REGRA FUNDAMENTAL: os itens devem ser elaborados estritamente como baseados na análise direta do local dos fatos — JAMAIS mencione "análise de fotografias", "exame de fotos", "ficha de local", "croqui anexo" ou "PDF" no texto redigido (cite eventual Figura N [FIGURA:id] apenas de modo ilustrativo entre parênteses sobre o que foi constatado no local), considerando como ÚNICA EXCEÇÃO as perícias de cunho indireto.';

  const itemTracking: AiUsageTrackingMeta = {
    operation: 'redigir-item',
    label: 'Redigir Item do Laudo',
    demanda: demanda.demanda,
  };

  if (engine.provider === 'deepseek') {
    const generated = await callDeepSeekChat({
      model: engine.model,
      systemInstruction: itemSystemInstruction,
      prompt: userInstructions,
      jsonMode: false,
      tracking: itemTracking,
    });
    if (!generated) {
      throw new Error('O DeepSeek não retornou texto para este item.');
    }
    return generated;
  }

  const parts: Array<
    | { fileData: { fileUri: string; mimeType: string } }
    | { inlineData: { mimeType: string; data: string } }
    | { text: string }
  > = [];

  if (croquiParamPart) {
    parts.push(croquiParamPart);
  }
  if (fichaLocalPdfBase64) {
    parts.push({
      inlineData: {
        mimeType: 'application/pdf',
        data: fichaLocalPdfBase64,
      },
    });
  }
  for (const photo of attachedPhotos) {
    const boundHint = photo.bound ? ' [VINCULADA A ESTE ITEM]' : '';
    parts.push({
      text: `FOTOGRAFIA ${photo.figNum} DO CASO (Demanda ${demanda.demanda})${boundHint} — Referência: Figura ${photo.figNum} [FIGURA:${photo.id}] | Pasta: ${photo.pasta} | Legenda: ${photo.legenda}`,
    });
    parts.push({
      inlineData: {
        mimeType: photo.mimeType,
        data: photo.data,
      },
    });
  }
  parts.push({ text: userInstructions });

  const requestConfig = {
    systemInstruction: itemSystemInstruction,
    thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
  };

  let response;
  try {
    response = await generateContentWithRetry(
      ai!,
      {
        contents: parts,
        config: requestConfig,
      },
      itemTracking
    );
  } catch (err) {
    // Se falhar por referência de fileData expirada/inválida, invalida cache e tenta inlineData
    if (croquiParamPart && 'fileData' in croquiParamPart) {
      cachedCroquiFileUri = null;
      const fallbackB64 = getCroquiParameterPdfBase64();
      if (fallbackB64) {
        const inlineParts = parts.map((p) =>
          p === croquiParamPart
            ? { inlineData: { mimeType: 'application/pdf', data: fallbackB64 } }
            : p
        );
        response = await generateContentWithRetry(
          ai!,
          {
            contents: inlineParts,
            config: requestConfig,
          },
          itemTracking
        );
      } else {
        throw err;
      }
    } else {
      throw err;
    }
  }

  const generated = (response.text || '').trim();
  if (!generated) {
    throw new Error('A IA não retornou texto para este item.');
  }
  return generated;
}

export async function chatDraftLaudo(params: {
  demanda: Demanda;
  itens: DemandaItem[];
  quesitos: DemandaPergunta[];
  messages: AiChatMessage[];
  forceFinalize?: boolean;
  db: Pick<
    ForensicDatabase,
    'tipos' | 'tipoItens' | 'veiculos' | 'danos' | 'objetos' | 'galeriaFotos'
  >;
  usuario?: Usuario;
  fichaLocalPdfBase64?: string;
  fichaExtraction?: PdfExtractionResult;
  useCroquiParameter?: boolean;
  textProvider?: AiTextProviderPreference;
}): Promise<AiChatLaudoResponse> {
  const {
    demanda,
    itens,
    quesitos,
    messages,
    forceFinalize = false,
    db,
    usuario,
    fichaLocalPdfBase64,
    fichaExtraction,
    useCroquiParameter = true,
    textProvider,
  } = params;

  const targetNormCode = normalizeDemandaCode(demanda.demanda) || demanda.demanda;
  const matchesCurrentDemanda = (code?: string): boolean => {
    if (!code) return false;
    return code === demanda.demanda || normalizeDemandaCode(code) === targetNormCode;
  };

  const tipoObj = db.tipos.find((t) => t.codTipo === demanda.tipo);

  const sortedItens = [...itens].sort((a, b) => compareNumerador(a.numerador, b.numerador));
  const editableItems = sortedItens.filter((it) => it.editavel);
  const targetItems = editableItems.length > 0 ? editableItems : sortedItens;

  const sortedQuesitos = [...quesitos].sort((a, b) => a.ordem - b.ordem || a.id - b.id);

  const veiculos = db.veiculos.filter((v) => matchesCurrentDemanda(v.demandaveiculo));
  const veiculosResumo =
    veiculos.length > 0
      ? veiculos
          .map((v, idx) => {
            const danos = db.danos
              .filter((d) => d.codVeiculo === v.ordemveiculo)
              .map((d) => d.descDanos)
              .join('; ');
            const extras = [
              v.placa ? `placa ${v.placa}` : '',
              v.cor ? `cor ${v.cor}` : '',
              v.condutor ? `condutor ${v.condutor}${v.registro ? ` (CNH ${v.registro})` : ''}` : '',
              v.proprietario ? `proprietário ${v.proprietario}` : '',
              v.observacoes ? `obs.: ${v.observacoes}` : '',
            ]
              .filter(Boolean)
              .join(', ');
            return `V${idx + 1}: ${v.tipo} ${v.descricao}${extras ? `, ${extras}` : ''}${
              danos ? ` | Danos: ${danos}` : ''
            }`;
          })
          .join('\n')
      : 'Nenhum veículo cadastrado.';

  const objetos = db.objetos.filter((o) => matchesCurrentDemanda(o.demanda));
  const objetosResumo =
    objetos.length > 0
      ? objetos
          .map(
            (o) =>
              `- Cod ${o.codobjeto}: ${o.quantidade}x ${o.objeto} (valor unit. R$ ${o.valor.toFixed(
                2
              )}, depreciação ${o.depreciacao}%, fonte: ${o.fonte || 'não informada'})`
          )
          .join('\n')
      : 'Nenhum objeto avaliado cadastrado.';

  const fotos = db.galeriaFotos
    .filter((f) => matchesCurrentDemanda(f.demanda))
    .sort((a, b) => a.ordem - b.ordem || a.id - b.id);

  const attachedPhotos: Array<{
    figNum: number;
    id: number;
    pasta: string;
    legenda: string;
    itemNumerador?: string;
    mimeType: string;
    data: string;
  }> = [];

  let totalPhotoBytes = 0;
  const MAX_PHOTO_ATTACHMENTS = 12;
  const MAX_PHOTO_TOTAL_BYTES = 10 * 1024 * 1024;

  fotos.forEach((f, idx) => {
    const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i.exec(
      f.url || ''
    );
    if (!match) return;
    const rawMime = match[1].toLowerCase();
    const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    const cleanData = match[2].replace(/\s+/g, '');
    const byteLen = Buffer.byteLength(cleanData, 'base64');
    if (
      attachedPhotos.length < MAX_PHOTO_ATTACHMENTS &&
      totalPhotoBytes + byteLen <= MAX_PHOTO_TOTAL_BYTES
    ) {
      totalPhotoBytes += byteLen;
      attachedPhotos.push({
        figNum: idx + 1,
        id: f.id,
        pasta: f.pasta || 'Geral',
        legenda: f.legenda || f.nomeArquivo || 'Sem legenda',
        itemNumerador: f.itemNumerador,
        mimeType,
        data: cleanData,
      });
    }
  });

  const attachedPhotoIds = new Set(attachedPhotos.map((p) => p.id));
  const fotosResumo =
    fotos.length > 0
      ? fotos
          .map(
            (f, idx) =>
              `Figura ${idx + 1} (marcador [FIGURA:${f.id}]): ${f.legenda} [pasta: ${f.pasta}]${
                f.itemNumerador ? ` [vinculada ao item ${f.itemNumerador}]` : ''
              }${attachedPhotoIds.has(f.id) ? ' [IMAGEM ANEXADA]' : ''}`
          )
          .join('\n')
      : 'Nenhuma fotografia anexada ao caso.';

  const itensResumo =
    targetItems.length > 0
      ? targetItems
          .map((it) => {
            const cat = db.tipoItens.find((ti) => ti.codItem === it.numitem);
            const titulo = cat?.descitem || `Item ${it.numitem}`;
            const atual = it.descricao.trim();
            return `- itemId=${it.id} | ${it.numerador} ${titulo} | Estado: ${
              atual ? `JÁ PREENCHIDO ("${atual.slice(0, 350)}${atual.length > 350 ? '...' : ''}")` : 'VAZIO (precisa preencher)'
            }`;
          })
          .join('\n')
      : 'Nenhum item editável cadastrado.';

  const quesitosResumo =
    sortedQuesitos.length > 0
      ? sortedQuesitos
          .map(
            (q, idx) =>
              `- perguntaId=${q.id} | ordem=${idx + 1} | Quesito: "${q.descpergunta}" | Resposta atual: ${
                q.resposta.trim() ? `"${q.resposta.trim()}"` : '(SEM RESPOSTA)'
              }`
          )
          .join('\n')
      : 'Nenhum quesito cadastrado na requisição.';

  const conversationTranscript =
    messages.length > 0
      ? messages
          .map((m) => `${m.role === 'user' ? 'PERITO' : 'ASSISTENTE IA'}: ${m.content}`)
          .join('\n\n')
      : '(Início do atendimento: analise agora os dados da demanda, itens editáveis, fotos, Ficha de Local e quesitos para identificar apenas as informações necessárias que ainda faltam.)';

  const engine = resolveTextEngine({
    preferred: textProvider,
    hasBinaryAttachments: Boolean(fichaLocalPdfBase64) || attachedPhotos.length > 0,
  });
  const ai = engine.provider === 'gemini' ? getGeminiClient() : null;
  const croquiParamPart =
    engine.provider === 'gemini' && ai && useCroquiParameter && (forceFinalize || messages.length > 0)
      ? await getCroquiParameterPart(ai, getApiKeyOrThrow())
      : null;
  const fichaExtractionText = formatFichaExtractionSummary(fichaExtraction);

  const indirectExam = isPericiaIndiretaContext(
    tipoObj?.descricao,
    demanda.observacao,
    ...messages.map((m) => m.content)
  );
  const perspectiveRule = buildOnScenePerspectiveRule(indirectExam);

  const promptText = `Você está conduzindo uma entrevista técnica em chat com o Perito Criminal responsável pela Demanda nº ${demanda.demanda}.

OBJETIVO:
1. Preencher TODOS os itens editáveis listados abaixo com qualidade técnica pericial (Portaria nº 01/DPTC/2020 e Portaria nº 01/2022).
2. Verificar cada quesito da requisição (se houver) e garantir que você possui todas as informações necessárias para responder TODO o questionamento ao final.
3. Perguntar SOMENTE o que for realmente NECESSÁRIO e que ainda NÃO conste nos dados já fornecidos (cadastro, veículos, objetos, fotografias visíveis, Ficha de Local anexada ou respostas anteriores no chat).
4. ${perspectiveRule}

DADOS DA DEMANDA:
- Demanda nº: ${demanda.demanda}
- Tipo de Exame: ${tipoObj?.descricao || `Tipo ${demanda.tipo}`}
- Natureza Enquadrada: ${indirectExam ? 'Perícia de Cunho Indireto' : 'Perícia Direta / Análise de Local'}
- Local do Fato: ${[demanda.endereco, demanda.numero ? `nº ${demanda.numero}` : '', demanda.bairro]
    .filter(Boolean)
    .join(', ') || 'Não informado'}
- Coordenadas GPS: ${demanda.coordenadas || 'Não informadas'}
- Data / Horário da Perícia: ${demanda.dtatendimento || 'Não informada'}${
    demanda.horaPericia ? ` às ${demanda.horaPericia}h` : ''
  }
- Documento / Procedimento: ${demanda.documento || '—'} / ${demanda.procedimento || '—'}
- Observação / Envolvidos: ${demanda.observacao || 'Não informada'}
- Perito Responsável: ${usuario ? `${usuario.cargoUsuario} ${usuario.nomeUsuario}` : demanda.matricula}

ITENS EDITÁVEIS DO LAUDO A PREENCHER (${targetItems.length}):
${itensResumo}

QUESITOS / QUESTIONAMENTO PRESENTE NA REQUISIÇÃO (${sortedQuesitos.length}):
${quesitosResumo}

VEÍCULOS E DANOS VINCULADOS:
${veiculosResumo}

OBJETOS CADASTRADOS:
${objetosResumo}

IMAGENS DE SUBSÍDIO DO CASO (use o conteúdo visual apenas como conhecimento fático do local; não escreva no laudo "análise de fotos" ou "observa-se na foto", salvo em perícia de cunho indireto):
${fotosResumo}
${
  croquiParamPart
    ? `\nPARÂMETRO TÉCNICO DO LAUDO ("Laudo_Croqui_Pericial"): utilize-o apenas como referência estrutural e de rigor descritivo/métrico (sem jamais copiar números de demanda, nomes ou locais fictícios do modelo).`
    : ''
}${
  fichaExtractionText
    ? `\nDADOS EXTRAÍDOS DA FICHA DE LOCAL (USO INTERNO — NÃO CITE "FICHA DE LOCAL" OU "PDF"):\n${fichaExtractionText}`
    : ''
}${
    fichaLocalPdfBase64 && engine.provider === 'gemini'
      ? `\nDOCUMENTO DE SUBSÍDIO ANEXADO (PDF): extraia dele todos os dados disponíveis antes de perguntar qualquer coisa ao perito, mas JAMAIS cite "ficha de local", "croqui" ou "PDF" na redação final dos itens (salvo se for perícia de cunho indireto).`
      : ''
  }

HISTÓRICO DA CONVERSA ATÉ AQUI:
${conversationTranscript}

MODO DE EXECUÇÃO ATUAL: ${
    forceFinalize
      ? 'FINALIZAÇÃO FORÇADA PELO PERITO -> Retorne OBRIGATORIAMENTE status="ready" agora, preenchendo TODOS os itens editáveis e respondendo TODOS os quesitos com os dados disponíveis (registrando expressamente eventual impossibilidade técnica se algum dado não foi informado).'
      : 'ENTREVISTA ADAPTATIVA -> Analise se ainda faltam informações estritamente necessárias.'
  }

REGRAS ESTRITAS DE DECISÃO:
A) QUANDO PERGUNTAR (status="asking"):
   - REGRA OBRIGATÓRIA DE PERGUNTA INDIVIDUAL (UMA POR VEZ):
     * Faça EXATAMENTE UMA ÚNICA PERGUNTA INDIVIDUAL por turno em "assistantMessage" e AGUARDE a resposta do perito antes de fazer a pergunta seguinte!
     * É ESTRITAMENTE PROIBIDO agrupar duas ou mais perguntas na mesma resposta, fazer listas numeradas (1., 2., 3.) ou emendar subperguntas ("E também informe...").
     * Se ainda houver outros pontos pendentes além da pergunta atual, registre-os apenas no array "missingTopics", mas escreva SOMENTE 1 (UMA) pergunta objetiva em "assistantMessage".
   - Só pergunte se houver lacuna real para redigir algum item editável vazio/incompleto OU para responder algum quesito da requisição!
   - Priorize a próxima pergunta mais importante dentre o que ainda falta:
     * Se ainda não houver resumo do caso nem dados suficientes, solicite um breve resumo inicial do ocorrido/constatações ou o dado principal faltante (uma única pergunta).
     * Sobre o LOCAL (quando houver item de local/via ou quesito pertinente e faltar dado): ruas/vias e cruzamentos, tipo de pavimento/revestimento, estado de conservação, iluminação/visibilidade, sinalização horizontal/vertical/semafórica, medidas, vestígios ou posição de repouso.
     * Sobre OBJETOS (quando houver objetos cadastrados ou item/quesito sobre objetos/instrumentos e faltar dado): cor, peso/massa, dimensões, marca/modelo/série, material, estado de conservação, finalidade/uso ou funcionamento/eficácia.
     * Sobre QUESITOS: verifique se falta algum fato específico exigido por qualquer quesito da lista!
   - NÃO faça perguntas redundantes sobre o que já consta no resumo do perito, nas fotos, no endereço, nos objetos, nos veículos, na Ficha de Local ou já respondido anteriormente no chat!
   - NÃO faça perguntas genéricas ou burocráticas desnecessárias (como matrícula do perito, nome de delegado, número de páginas, etc., pois já estão no sistema).
   - Se o perito respondeu na conversa que algo "não foi constatado", "não informado" ou "prejudicado", aceite isso como informação final e avance para a próxima pergunta necessária (ou conclua com status="ready").

B) QUANDO CONCLUIR E REDIGIR (status="ready"):
   - Retorne status="ready" assim que todas as informações necessárias tiverem sido obtidas (inclusive já após o resumo inicial se os dados/fotos/Ficha de Local já forem suficientes!) OU quando forceFinalize=true.
   - Preencha "itensPreenchidos" contendo UM registro para CADA item editável listado acima (usando exatamente o "itemId", "numerador" e "titulo" correspondentes).
   - Cada "descricao" deve ser texto técnico completo, formal, em português brasileiro, 3ª pessoa impessoal ("Constatou-se", "Verificou-se", "Procedeu-se"), SEM Markdown (sem ** e sem #), redigido estritamente como resultado direto da análise de local${
     indirectExam
       ? ' (ou análise indireta dos elementos apresentados, por tratar-se de perícia de cunho indireto)'
       : ' — NUNCA mencione "análise de fotografias", "exame de fotos", "ficha de local", "croqui anexo" ou "PDF"; eventuais figuras devem aparecer apenas como ilustração entre parênteses como "(Figura N [FIGURA:id])"'
   }. Não crie seção "Discussão" se não houver item editável correspondente nem pedido expresso. Nunca simule assinatura, QR Code, fecho ou número de páginas.
   - Preencha "quesitosRespondidos" contendo UM registro para CADA quesito listado acima (usando exatamente "perguntaId", "ordem" e "descpergunta"), respondendo TODO o questionamento de forma técnica, objetiva e fundamentada nos exames (utilizando "Vide item X" quando pertinente, conforme Portaria nº 01/DPTC/2020 item 5.9). Se não houver quesitos, retorne [].`;

  const chatSystemInstruction =
    'Você é um assistente pericial sênior do DPTC-PI (Portaria nº 01/DPTC/2020 e Portaria nº 01/2022). Conduza entrevistas técnicas objetivas a partir do resumo do perito, fazendo estritamente UMA ÚNICA pergunta individual por vez (nunca agrupe ou liste várias perguntas na mesma mensagem) e aguardando a resposta antes de perguntar o próximo ponto necessário para preencher todos os itens editáveis e responder integralmente todos os quesitos. REGRA FUNDAMENTAL DA REDAÇÃO DOS ITENS: os itens devem ser elaborados estritamente como baseados na análise direta do local — JAMAIS mencione "análise de fotografias", "exame de fotos", "ficha de local", "croqui" ou "PDF" nos textos finais do laudo (use eventuais figuras apenas de forma ilustrativa entre parênteses sobre achados do local), com EXCEÇÃO ÚNICA para perícias de cunho indireto. Redija sempre em português brasileiro formal com acentuação ortográfica correta (utilizando normalmente ç, ã, õ, á, é, í, ó, ú, ê, ô), respondendo estritamente no JSON solicitado, sem Markdown nos textos finais do laudo.';

  const chatTracking: AiUsageTrackingMeta = {
    operation: 'chat-laudo',
    label: 'Chat Assistido do Laudo',
    demanda: demanda.demanda,
  };

  let rawText = '';
  if (engine.provider === 'deepseek') {
    const deepseekJsonSchemaNote = `

FORMATO JSON OBRIGATÓRIO DA RESPOSTA (retorne exclusivamente um objeto JSON válido com estas chaves):
{
  "status": "asking" | "ready",
  "assistantMessage": "string (1 única pergunta se asking, ou resumo da conclusão se ready)",
  "missingTopics": ["string"],
  "itensPreenchidos": [
    { "itemId": number, "numerador": "string", "titulo": "string", "descricao": "string" }
  ],
  "quesitosRespondidos": [
    { "perguntaId": number, "ordem": number, "descpergunta": "string", "resposta": "string" }
  ]
}`;
    rawText = await callDeepSeekChat({
      model: engine.model,
      systemInstruction: chatSystemInstruction,
      prompt: `${promptText}${deepseekJsonSchemaNote}`,
      jsonMode: true,
      tracking: chatTracking,
    });
  } else {
    const parts: Array<
      | { fileData: { fileUri: string; mimeType: string } }
      | { inlineData: { mimeType: string; data: string } }
      | { text: string }
    > = [];

    if (croquiParamPart) {
      parts.push(croquiParamPart);
    }
    if (fichaLocalPdfBase64) {
      parts.push({
        inlineData: {
          mimeType: 'application/pdf',
          data: fichaLocalPdfBase64,
        },
      });
    }
    for (const photo of attachedPhotos) {
      parts.push({
        text: `FOTOGRAFIA ${photo.figNum} (Demanda ${demanda.demanda})${
          photo.itemNumerador ? ` [Item ${photo.itemNumerador}]` : ''
        } — Figura ${photo.figNum} [FIGURA:${photo.id}] | Pasta: ${photo.pasta} | Legenda: ${photo.legenda}`,
      });
      parts.push({
        inlineData: {
          mimeType: photo.mimeType,
          data: photo.data,
        },
      });
    }
    parts.push({ text: promptText });

    const requestConfig = {
      systemInstruction: chatSystemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          status: { type: Type.STRING, enum: ['asking', 'ready'] },
          assistantMessage: { type: Type.STRING },
          missingTopics: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          itensPreenchidos: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                itemId: { type: Type.INTEGER },
                numerador: { type: Type.STRING },
                titulo: { type: Type.STRING },
                descricao: { type: Type.STRING },
              },
              required: ['itemId', 'numerador', 'titulo', 'descricao'],
            },
          },
          quesitosRespondidos: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                perguntaId: { type: Type.INTEGER },
                ordem: { type: Type.INTEGER },
                descpergunta: { type: Type.STRING },
                resposta: { type: Type.STRING },
              },
              required: ['perguntaId', 'ordem', 'descpergunta', 'resposta'],
            },
          },
        },
        required: [
          'status',
          'assistantMessage',
          'missingTopics',
          'itensPreenchidos',
          'quesitosRespondidos',
        ],
      },
    };

    let response;
    try {
      response = await generateContentWithRetry(
        ai!,
        {
          contents: parts,
          config: requestConfig,
        },
        chatTracking
      );
    } catch (err) {
      if (croquiParamPart && 'fileData' in croquiParamPart) {
        cachedCroquiFileUri = null;
        const fallbackB64 = getCroquiParameterPdfBase64();
        if (fallbackB64) {
          const inlineParts = parts.map((p) =>
            p === croquiParamPart
              ? { inlineData: { mimeType: 'application/pdf', data: fallbackB64 } }
              : p
          );
          response = await generateContentWithRetry(
            ai!,
            {
              contents: inlineParts,
              config: requestConfig,
            },
            chatTracking
          );
        } else {
          throw err;
        }
      } else {
        throw err;
      }
    }

    rawText = response.text || '';
  }

  if (!rawText) {
    throw new Error('A IA não retornou resposta para o chat do laudo.');
  }

  const jsonBody = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const parsed = JSON.parse(jsonBody) as Partial<AiChatLaudoResponse>;

  const status: 'asking' | 'ready' =
    forceFinalize || parsed.status === 'ready' ? 'ready' : 'asking';

  const itensOut = Array.isArray(parsed.itensPreenchidos)
    ? parsed.itensPreenchidos.map((it) => ({
        itemId: Number(it.itemId) || 0,
        numerador: String(it.numerador || '').trim(),
        titulo: String(it.titulo || '').trim(),
        descricao: String(it.descricao || '').trim(),
      }))
    : [];

  const quesitosOut = Array.isArray(parsed.quesitosRespondidos)
    ? parsed.quesitosRespondidos.map((q) => ({
        perguntaId: Number(q.perguntaId) || 0,
        ordem: Number(q.ordem) || 0,
        descpergunta: String(q.descpergunta || '').trim(),
        resposta: String(q.resposta || '').trim(),
      }))
    : [];

  return {
    status,
    assistantMessage:
      (parsed.assistantMessage || '').trim() ||
      (status === 'ready'
        ? 'Redação concluída para os itens editáveis e quesitos.'
        : 'Informe os dados adicionais necessários para concluir a redação.'),
    missingTopics: Array.isArray(parsed.missingTopics)
      ? parsed.missingTopics.map((t) => String(t || '').trim()).filter(Boolean)
      : [],
    itensPreenchidos: status === 'ready' ? itensOut : [],
    quesitosRespondidos: status === 'ready' ? quesitosOut : [],
  };
}

function cleanGeneratedCaption(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/^(?:figura\s*\d+\s*[-–—:]\s*|foto(?:grafia)?\s*\d*\s*[-–—:]\s*|imagem\s*\d*\s*[-–—:]\s*)/i, '')
    .replace(/\s+/g, ' ')
    .replace(/^["'“”]+|["'“”]+$/g, '')
    .trim();
}

export async function generatePhotoCaptions(params: {
  demanda?: string;
  tipoExame?: string;
  observacao?: string;
  pasta?: string;
  itemTitulo?: string;
  photos: Array<{
    id: string;
    nomeArquivo: string;
    mimeType: string;
    data: string;
  }>;
}): Promise<Array<{ id: string; legenda: string }>> {
  const ai = getGeminiClient();
  const results: Array<{ id: string; legenda: string }> = [];
  const BATCH_SIZE = 6;

  for (let i = 0; i < params.photos.length; i += BATCH_SIZE) {
    const batch = params.photos.slice(i, i + BATCH_SIZE);
    const parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }> = [];

    for (const photo of batch) {
      parts.push({
        text: `FOTO ID="${photo.id}" | Arquivo: ${photo.nomeArquivo}`,
      });
      parts.push({
        inlineData: {
          mimeType: photo.mimeType === 'image/jpg' ? 'image/jpeg' : photo.mimeType,
          data: photo.data,
        },
      });
    }

    parts.push({
      text: `Analise visualmente CADA uma das ${batch.length} fotografia(s) acima e crie uma legenda técnica pericial específica e objetiva para cada uma delas.

CONTEXTO DA PERÍCIA:
- Demanda nº: ${params.demanda || 'Não informada'}
- Tipo de Exame: ${params.tipoExame || 'Exame Pericial Criminal'}
- Pasta de destino: ${params.pasta || 'Geral'}
- Item do laudo vinculado: ${params.itemTitulo || 'Geral / Anexo'}
- Observação / Envolvidos: ${params.observacao || 'Não informada'}

REGRAS ESTRITAS PARA AS LEGENDAS:
1. Retorne UM objeto em "captions" para CADA FOTO ID enviada, mantendo exatamente o mesmo "id".
2. Redija em português brasileiro formal e técnico, estilo pericial DPTC (ex.: "Vista geral da fachada do imóvel objeto do exame", "Detalhe dos danos na região frontal esquerda do veículo", "Aspecto da fechadura da porta de acesso com sinais de forçamento", "Instrumento perfurocortante arrecadado sobre o piso da cozinha").
3. NÃO inicie com "Figura 1", "Foto", "Imagem" ou numeração, pois o laudo adicionará "Figura N – " automaticamente antes da legenda.
4. Seja conciso e preciso (entre 6 e 22 palavras), descrevendo exclusivamente o que está visível na fotografia sem inventar placas, caracteres, nomes ou fatos ilegíveis.
5. Utilize acentuação ortográfica correta e sem formatação Markdown.`,
    });

    const response = await generateContentWithRetry(
      ai,
      {
        contents: parts,
        config: {
          systemInstruction:
            'Você é um Perito Criminal sênior redigindo legendas fotográficas técnicas para laudos oficiais (Portaria nº 01/DPTC/2020). Analise cada imagem enviada e produza uma legenda objetiva, clara e fiel ao conteúdo visual em português brasileiro formal com acentuação correta, respondendo estritamente no JSON solicitado.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              captions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    legenda: { type: Type.STRING },
                  },
                  required: ['id', 'legenda'],
                },
              },
            },
            required: ['captions'],
          },
        },
      },
      {
        operation: 'legendar-fotos',
        label: 'Legendar Fotografias',
        demanda: params.demanda,
      }
    );

    const rawText = response.text;
    if (!rawText) {
      throw new Error('A IA não retornou resposta ao gerar legendas das fotografias.');
    }

    const jsonBody = rawText
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const parsed = JSON.parse(jsonBody) as {
      captions?: Array<{ id?: string; legenda?: string }>;
    };

    const parsedMap = new Map<string, string>();
    for (const entry of parsed.captions || []) {
      const idKey = String(entry?.id || '').trim();
      const cap = cleanGeneratedCaption(String(entry?.legenda || ''));
      if (idKey && cap) {
        parsedMap.set(idKey, cap);
      }
    }

    for (const photo of batch) {
      const generated = parsedMap.get(photo.id);
      if (generated) {
        results.push({ id: photo.id, legenda: generated });
      }
    }
  }

  return results;
}

export async function generateCroquiFromFichaLocal(params: {
  demanda: Demanda;
  veiculos: Veiculo[];
  danos: Dano[];
  tipoExame?: string;
  fichaLocalPdfBase64?: string;
  fichaExtraction?: PdfExtractionResult;
  promptComplementar?: string;
  textProvider?: AiTextProviderPreference;
}): Promise<CroquiAiGeneratedScene> {
  const {
    demanda,
    veiculos,
    danos,
    tipoExame,
    fichaLocalPdfBase64,
    fichaExtraction,
    promptComplementar,
    textProvider,
  } = params;

  const veiculosResumo =
    veiculos.length > 0
      ? veiculos
          .map((v, idx) => {
            const vDanos = danos
              .filter((d) => d.codVeiculo === v.ordemveiculo)
              .map((d) => d.descDanos)
              .join('; ');
            return `Índice ${idx} -> Tag V${idx + 1}: Tipo="${v.tipo || 'Veículo'}", Modelo="${v.descricao || 'Não informado'}", Cor="${v.cor || 'Não informada'}", Placa="${v.placa || 'Sem placa'}", Condutor="${v.condutor || 'Não informado'}", Obs="${v.observacoes || ''}"${vDanos ? `, Danos="${vDanos}"` : ''}`;
          })
          .join('\n')
      : 'Nenhum veículo cadastrado na demanda.';

  const fichaResumoTexto = [
    fichaExtraction?.elementosCroqui
      ? `Elementos de croqui detectados na Ficha de Local: ${fichaExtraction.elementosCroqui}`
      : '',
    fichaExtraction?.dinamicaTexto
      ? `Dinâmica extraída da Ficha de Local: ${fichaExtraction.dinamicaTexto}`
      : '',
    fichaExtraction?.observacao
      ? `Observações extraídas: ${fichaExtraction.observacao}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const promptText = `Gere a cena vetorial EDITÁVEL de um CROQUI PERICIAL em orientação PAISAGEM (largura maior que altura, coordenada central em (0, 0) metros, com faixa útil recomendada xM de -18 a +18 e yM de -9 a +9).

DADOS DA DEMANDA ATUAL (${demanda.demanda}):
- Tipo de Exame: ${tipoExame || `Tipo ${demanda.tipo}`}
- Endereço / Local: ${[demanda.endereco, demanda.numero ? `nº ${demanda.numero}` : '', demanda.bairro].filter(Boolean).join(', ') || 'Não informado'}
- Observação: ${demanda.observacao || 'Não informada'}

VEÍCULOS CADASTRADOS NA DEMANDA (USE TODOS NO CROQUI COM SEUS ÍNDICES EXATOS):
${veiculosResumo}

${fichaResumoTexto ? `SUBSÍDIOS EXTRAÍDOS DA FICHA DE LOCAL:\n${fichaResumoTexto}\n` : ''}
${promptComplementar?.trim() ? `INSTRUÇÕES ADICIONAIS DO PERITO:\n${promptComplementar.trim()}\n` : ''}
CATÁLOGO DE SUBTIPOS PERMITIDOS EM "elements":
- Vias (layer "roads"): "road-single" (pista simples; largura padrão w=7.0m, comprimento h=26m -> para pista HORIZONTAL use rotationDeg=90, widthM=7, heightM=30), "road-double" (pista dupla com canteiro; w=14, h=30, rotationDeg=90 para horizontal), "lane-line" (faixa divisória contínua/tracejada: lineStyle="solid"|"dashed", w=0.16, h=28, rotationDeg=90 na horizontal, cor "#ffffff" ou "#facc15"), "cross-plus" (cruzamento +), "cross-t" (interseção T), "cross-y" (interseção Y), "roundabout" (rotatória), "road-curve" (curva 90°), "shoulder" (acostamento), "speed-bump" (lombada), "bike-lane" (ciclovia).
- Urbanismo (layer "urban"): "sidewalk" (calçada, ex: widthM=2.5, heightM=30, rotationDeg=90 nas bordas superior/inferior da via horizontal), "passeio", "crosswalk" (faixa pedestres), "house" (edificação), "commercial", "wall", "pole" (poste), "tree" (árvore), "bus-stop", "manhole".
- Sinalização (layer "signs"): "sign-stop" (Placa PARE), "sign-yield", "sign-speed", "sign-warn", "traffic-light" (semáforo), "arrow-straight" (seta direcional; rotationDeg=90 aponta p/ direita, -90 p/ esquerda, 0 p/ cima, 180 p/ baixo), "arrow-turn", "zebra-island", "parking-box".
- Vestígios & Perícia (layer "evidence"): "ev-impact" (tag="PI"), "ev-brake" (marca de frenagem), "ev-skid" (derrapagem), "ev-glass" (estilhaços vidro), "ev-fluid" (mancha fluido), "ev-marker" (marcador numerado "1","2"), "ev-ref" (ponto referência tag="PR"), "ev-traj-pre" (seta trajetória pré-impacto azul, rotationDeg=0 aponta p/ cima, 90 direita, -90 esquerda), "ev-traj-post" (seta trajetória pós-impacto vermelha), "compass" (Rosa dos Ventos Norte, coloque no canto superior direito ex: xM=14, yM=-7.5, widthM=2.6, heightM=2.6).
- Textos (layer "texts", kind="text"): rótulos curtos e legíveis como nomes de ruas (ex: "AV. PRINCIPAL - SENTIDO CENTRO"), sentido de fluxo ou identificações ("PONTO DE IMPACTO").
- Cotas Métricas (layer "dimensions", kind="dimension"): largura da via (ex: widthM=7.0 com rotationDeg=90 para medir verticalmente entre as bordas de uma rua horizontal, manualText="7,00 m") ou distância entre vestígio e meio-fio.

REGRAS PARA "vehicles":
- Inclua obrigatoriamente TODOS os veículos listados acima (0 até ${Math.max(0, veiculos.length - 1)}), preservando o "veiculoIndex" exato e "tag" ("V1", "V2"...).
- Escolha "subtype" coerente com o tipo do veículo cadastrado: "veh-sedan", "veh-hatch", "veh-suv", "veh-moto", "veh-truck", "veh-semi", "veh-bus", "veh-bike" ou "veh-police".
- Na vista superior (padrão, sideView=false), rotationDeg=0 aponta para CIMA, rotationDeg=90 aponta para DIREITA, rotationDeg=-90 aponta para ESQUERDA, rotationDeg=180 aponta para BAIXO.
- Mapeie a cor do veículo cadastrado para hexadecimal realista em "fill" (ex: Branca "#f8fafc", Prata "#94a3b8", Cinza "#64748b", Preto "#1e293b", Vermelho "#dc2626", Azul "#2563eb", Verde "#16a34a", Amarelo "#eab308").
- SE HOUVER PDF DA FICHA DE LOCAL ANEXO: leia atentamente o esquema gráfico / croqui à mão / anotações de via, cruzamento, sentidos de tráfego, posições finais dos veículos, pontos de impacto, frenagens, calçadas, sinalização e medidas existentes no PDF e reproduza-os fielmente como elementos editáveis!`;

  const engine = resolveTextEngine({
    preferred: textProvider,
    hasBinaryAttachments: Boolean(fichaLocalPdfBase64),
  });
  const croquiSystemInstruction =
    'Você é um Perito Criminal especialista em levantamentos de local e desenho técnico pericial viário (CAD). Gere layouts limpos, proporcionais em metros e em formato paisagem, sem sobreposição acidental de rótulos, retornando exclusivamente JSON estruturado conforme o schema.';
  const croquiTracking: AiUsageTrackingMeta = {
    operation: 'gerar-croqui',
    label: 'Gerar Croqui Editável',
    demanda: demanda.demanda,
  };

  let rawText = '';
  if (engine.provider === 'deepseek') {
    const deepseekCroquiSchema = `

FORMATO JSON OBRIGATÓRIO (retorne exclusivamente um objeto JSON válido):
{
  "resumoCenario": "string",
  "scalePpm": number (ex: 40),
  "elements": [
    {
      "kind": "road" | "urban" | "sign" | "evidence" | "text" | "dimension" | "arrow" | "rect" | "line" | "dashed",
      "subtype": "string",
      "layer": "roads" | "urban" | "signs" | "evidence" | "dimensions" | "texts",
      "name": "string",
      "xM": number,
      "yM": number,
      "widthM": number,
      "heightM": number,
      "rotationDeg": number,
      "fill": "string (opcional)",
      "stroke": "string (opcional)",
      "lineStyle": "solid" | "dashed (opcional)",
      "tag": "string (opcional)",
      "desc": "string (opcional)",
      "text": "string (opcional)",
      "fontSize": number (opcional),
      "manualText": "string (opcional)"
    }
  ],
  "vehicles": [
    {
      "veiculoIndex": number,
      "tag": "string (ex: V1)",
      "subtype": "veh-sedan" | "veh-hatch" | "veh-suv" | "veh-moto" | "veh-truck" | "veh-semi" | "veh-bus" | "veh-bike" | "veh-police",
      "xM": number,
      "yM": number,
      "rotationDeg": number,
      "sideView": boolean (opcional),
      "sideFlip": boolean (opcional),
      "fill": "string (hexadecimal)",
      "observacaoPosicao": "string (opcional)"
    }
  ]
}`;
    rawText = await callDeepSeekChat({
      model: engine.model,
      systemInstruction: croquiSystemInstruction,
      prompt: `${promptText}${deepseekCroquiSchema}`,
      jsonMode: true,
      tracking: croquiTracking,
    });
  } else {
    const ai = getGeminiClient();
    const parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }> = [];
    if (fichaLocalPdfBase64) {
      parts.push({
        inlineData: {
          mimeType: 'application/pdf',
          data: fichaLocalPdfBase64,
        },
      });
    }
    parts.push({ text: promptText });

    const response = await generateContentWithRetry(ai, {
      contents: parts,
      config: {
        systemInstruction: croquiSystemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            resumoCenario: { type: Type.STRING },
            scalePpm: { type: Type.NUMBER },
            elements: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  kind: {
                    type: Type.STRING,
                    enum: ['road', 'urban', 'sign', 'evidence', 'text', 'dimension', 'arrow', 'rect', 'line', 'dashed'],
                  },
                  subtype: { type: Type.STRING },
                  layer: {
                    type: Type.STRING,
                    enum: ['roads', 'urban', 'signs', 'evidence', 'dimensions', 'texts'],
                  },
                  name: { type: Type.STRING },
                  xM: { type: Type.NUMBER },
                  yM: { type: Type.NUMBER },
                  widthM: { type: Type.NUMBER },
                  heightM: { type: Type.NUMBER },
                  rotationDeg: { type: Type.NUMBER },
                  fill: { type: Type.STRING },
                  stroke: { type: Type.STRING },
                  lineStyle: { type: Type.STRING, enum: ['solid', 'dashed'] },
                  texture: { type: Type.STRING },
                  tag: { type: Type.STRING },
                  desc: { type: Type.STRING },
                  text: { type: Type.STRING },
                  fontSize: { type: Type.NUMBER },
                  manualText: { type: Type.STRING },
                },
                required: ['kind', 'layer', 'name', 'xM', 'yM', 'widthM', 'heightM', 'rotationDeg'],
              },
            },
            vehicles: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  veiculoIndex: { type: Type.INTEGER },
                  tag: { type: Type.STRING },
                  subtype: {
                    type: Type.STRING,
                    enum: [
                      'veh-sedan',
                      'veh-hatch',
                      'veh-suv',
                      'veh-moto',
                      'veh-truck',
                      'veh-semi',
                      'veh-bus',
                      'veh-bike',
                      'veh-police',
                    ],
                  },
                  xM: { type: Type.NUMBER },
                  yM: { type: Type.NUMBER },
                  rotationDeg: { type: Type.NUMBER },
                  sideView: { type: Type.BOOLEAN },
                  sideFlip: { type: Type.BOOLEAN },
                  fill: { type: Type.STRING },
                  observacaoPosicao: { type: Type.STRING },
                },
                required: ['veiculoIndex', 'tag', 'subtype', 'xM', 'yM', 'rotationDeg'],
              },
            },
          },
          required: ['resumoCenario', 'elements', 'vehicles'],
        },
      },
    }, croquiTracking);

    rawText = response.text || '';
  }

  if (!rawText) {
    throw new Error('O modelo não retornou uma estrutura de croqui válida.');
  }

  const jsonBody = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const parsed = JSON.parse(jsonBody) as Partial<CroquiAiGeneratedScene>;

  return {
    resumoCenario: (parsed.resumoCenario || 'Croqui gerado com base nos dados do caso.').trim(),
    scalePpm: typeof parsed.scalePpm === 'number' && parsed.scalePpm >= 15 && parsed.scalePpm <= 80 ? parsed.scalePpm : 40,
    elements: Array.isArray(parsed.elements) ? parsed.elements : [],
    vehicles: Array.isArray(parsed.vehicles) ? parsed.vehicles : [],
  };
}

export async function generateRealisticCroquiImage(params: {
  baseCroquiPngBase64: string;
  baseCroquiMimeType?: string;
  demanda: Demanda;
  veiculos: Veiculo[];
  tipoExame?: string;
  sceneSummary?: string;
  vehicleDescriptions?: string[];
  stylePreset?: 'aerial-photo' | '3d-forensic';
  customPrompt?: string;
  highQuality?: boolean;
}): Promise<{ imageDataUrl: string; modelUsed: string; caption?: string }> {
  const ai = getGeminiClient(95000);
  const {
    baseCroquiPngBase64,
    baseCroquiMimeType = 'image/png',
    demanda,
    veiculos,
    tipoExame,
    sceneSummary,
    vehicleDescriptions,
    stylePreset = 'aerial-photo',
    customPrompt,
    highQuality = false,
  } = params;

  const modelUsed = highQuality
    ? 'gemini-nano-banana-3'
    : 'gemini-3.1-flash-lite-image';

  const veiculosList =
    vehicleDescriptions && vehicleDescriptions.length > 0
      ? vehicleDescriptions.join('\n')
      : veiculos.length > 0
        ? veiculos
            .map(
              (v, idx) =>
                `- V${idx + 1}: ${v.tipo || 'Veículo'} ${v.descricao || ''} | Cor: ${v.cor || 'Não informada'} | Placa: ${v.placa || 'N/I'}`
            )
            .join('\n')
        : 'Nenhum veículo específico informado.';

  const styleInstruction =
    stylePreset === '3d-forensic'
      ? 'Estilo visual: Ilustração técnica pericial 3D fotorrealista de alta precisão (renderização limpa e detalhada em vista superior/aérea levemente texturizada, asfalto realista com granulometria natural, sinalização nítida, calçadas de concreto, arborização realista e veículos fotorrealistas detalhados mantendo as cores e orientações exatas da referência).'
      : 'Estilo visual: Vista aérea fotorrealista de altíssima definição (estilo levantamento aéreo por drone ortorretificado de trânsito), com textura real de asfalto, faixas pintadas no pavimento, meio-fio, calçadas, sombras suaves e veículos fotorrealistas reais nas posições, ângulos e cores exatas mostradas na imagem base.';

  const prompt = `Transforme este croqui esquemático CAD em um CROQUI PERICIAL REALISTA em formato PAISAGEM (16:9), preservando FIELMENTE o layout espacial, os ângulos, as posições relativas e a legibilidade pericial da imagem de referência anexa.

DADOS DO LOCAL E DA DEMANDA (${demanda.demanda}):
- Tipo de Exame: ${tipoExame || `Tipo ${demanda.tipo}`}
- Local: ${[demanda.endereco, demanda.numero ? `nº ${demanda.numero}` : '', demanda.bairro].filter(Boolean).join(', ') || 'Via pública'}
${sceneSummary ? `- Síntese da cena: ${sceneSummary}` : ''}

VEÍCULOS PRESENTES NO CROQUI (MANTENHA CORES, MODELOS E IDENTIFICAÇÕES EXATAS):
${veiculosList}

${styleInstruction}

REGRAS OBRIGATÓRIAS DE PRESERVAÇÃO PERICIAL:
1. Mantenha rigorosamente a orientação PAISAGEM e a geometria viária (larguras, cruzamentos, rotatórias, curvas, faixas de pedestres, canteiros e calçadas) da imagem base.
2. Substitua os ícones esquemáticos planos (asfalto, calçadas, árvores, vegetação, edificações, postes e principalmente os veículos) por imagens REALISTAS e coerentes com a respectiva vista (vista superior ou vista lateral, conforme representado no croqui base) e na COR EXATA de cada veículo.
3. Preserve de forma clara, nítida e legível sobre a cena: os identificadores dos veículos (V1, V2, etc.), setas de trajetória, pontos de impacto (PI) e marcadores periciais, rosa dos ventos (N), cotas métricas, quadro de LEGENDA e quadro de CARIMBO TÉCNICO sem distorcer nem embaralhar textos.
4. Não invente novos veículos, vítimas ou objetos fora do croqui base.
${customPrompt?.trim() ? `OBSERVAÇÃO COMPLEMENTAR DO PERITO: ${customPrompt.trim()}` : ''}`;

  const config: {
    imageConfig: { aspectRatio: string; imageSize?: string };
  } = {
    imageConfig:
      modelUsed === 'gemini-nano-banana-3'
        ? { aspectRatio: '16:9', imageSize: '2K' }
        : { aspectRatio: '16:9' },
  };

  let response;
  try {
    response = await withAttemptTimeout(
      ai.models.generateContent({
        model: modelUsed,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: baseCroquiMimeType,
                data: baseCroquiPngBase64,
              },
            },
            { text: prompt },
          ],
        },
        config,
      }),
      90000
    );
  } catch (err) {
    const details = parseGeminiErrorDetails(err);
    if (details.transient) {
      await sleepWithJitter(800);
      try {
        response = await withAttemptTimeout(
          ai.models.generateContent({
            model: modelUsed,
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType: baseCroquiMimeType,
                    data: baseCroquiPngBase64,
                  },
                },
                { text: prompt },
              ],
            },
            config,
          }),
          90000
        );
      } catch (retryErr) {
        throw formatGeminiError(retryErr);
      }
    } else {
      throw formatGeminiError(err);
    }
  }

  recordUsageFromResponse(modelUsed, response, {
    operation: 'gerar-croqui-realista',
    label: 'Gerar Croqui Realista',
    demanda: demanda.demanda,
  });

  let imageDataUrl = '';
  const textNotes: string[] = [];
  for (const part of response.candidates?.[0]?.content?.parts ?? []) {
    if (part.thought) continue;
    if (part.inlineData?.data && !imageDataUrl) {
      const mime = part.inlineData.mimeType || 'image/png';
      imageDataUrl = `data:${mime};base64,${part.inlineData.data}`;
    } else if (part.text) {
      const clean = part.text.trim();
      if (clean) textNotes.push(clean);
    }
  }

  if (!imageDataUrl) {
    throw new Error(
      'O modelo de imagem não retornou uma imagem realista válida. Tente novamente em instantes.'
    );
  }

  return {
    imageDataUrl,
    modelUsed,
    caption: textNotes.join(' ').trim() || undefined,
  };
}




