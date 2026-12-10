import fs from 'fs';
import readline from 'readline';
import type {
  Cargo,
  Dano,
  Delegacia,
  Delegado,
  Demanda,
  DemandaItem,
  DemandaPergunta,
  Documento,
  ModItem,
  ModObjeto,
  ModPergunta,
  ModalidadeLaudo,
  Objeto,
  PerguntaRespostaLink,
  Procedimento,
  RelTipoItem,
  Resposta,
  Setor,
  Tipo,
  TipoItem,
  Usuario,
  Veiculo,
} from '../src/types/forensic';
import {
  extractYearFromDtPericia,
  hashPassword,
  listAllShardYearsOnDisk,
  loadCadastros,
  loadYearShard,
  rebuildIndexFromDisk,
  resolveDefaultYear,
  saveCadastros,
  saveYearShard,
  type YearShardData,
} from './db.ts';
import { isZeroDemandaCode, normalizeDemandaCode } from '../src/lib/forensicUtils.ts';

function decodeHsqldbString(raw: string): string {
  return raw.replace(/\\u([0-9a-fA-F]{4})/g, (_m, hex: string) =>
    String.fromCharCode(parseInt(hex, 16))
  );
}

function cleanTableName(raw: string): string {
  const unquoted = raw.replace(/["`[\]]/g, '').trim();
  const parts = unquoted.split('.');
  return parts[parts.length - 1].toLowerCase();
}

function normalizeColName(raw: string): string {
  return raw.replace(/["`[\]]/g, '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

function formatDateFromSql(val: unknown): string {
  if (val === null || val === undefined) return '';
  const str = String(val).trim();
  if (!str || /^[\s/_-]+$/.test(str)) return '';
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/.exec(str);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  return str;
}

function toBool(val: unknown): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  const s = String(val ?? '').trim().toLowerCase();
  return s === 'true' || s === '1' || s === 's' || s === 'sim' || s === 't';
}

function toNum(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  const n = Number(String(val ?? '').replace(',', '.'));
  return Number.isNaN(n) ? fallback : n;
}

function toStr(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val);
}

function splitTopLevelCommas(body: string): string[] {
  const parts: string[] = [];
  let current = '';
  let inQuote = false;
  let depth = 0;

  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (inQuote) {
      current += ch;
      if (ch === "'") {
        if (body[i + 1] === "'") {
          current += "'";
          i++;
        } else {
          inQuote = false;
        }
      }
    } else {
      if (ch === "'") {
        inQuote = true;
        current += ch;
      } else if (ch === '(') {
        depth++;
        current += ch;
      } else if (ch === ')') {
        depth = Math.max(0, depth - 1);
        current += ch;
      } else if (ch === ',' && depth === 0) {
        parts.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
  }
  if (current.trim().length > 0) {
    parts.push(current.trim());
  }
  return parts;
}

function parseSqlValue(token: string): unknown {
  const trimmed = token.trim();
  if (!trimmed || trimmed.toUpperCase() === 'NULL') return null;
  if (trimmed.toUpperCase() === 'TRUE') return true;
  if (trimmed.toUpperCase() === 'FALSE') return false;
  if (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2) {
    const inner = trimmed.slice(1, -1).replace(/''/g, "'");
    return decodeHsqldbString(inner);
  }
  if (/^X'[0-9a-fA-F]*'$/i.test(trimmed)) {
    // Hex binary literal (skip huge BLOB payloads cleanly)
    return '';
  }
  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }
  return trimmed;
}

function hasUnclosedQuote(line: string): boolean {
  let inQuote = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === "'") {
      if (inQuote && line[i + 1] === "'") {
        i++;
      } else {
        inQuote = !inQuote;
      }
    }
  }
  return inQuote;
}

function parseCreateTableColumns(stmt: string): { table: string; cols: string[] } | null {
  const match =
    /^CREATE\s+(?:MEMORY\s+|CACHED\s+|TEMP\s+|GLOBAL\s+|LOCAL\s+|TEXT\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([^\s(]+)\s*\(([\s\S]+)\)\s*;?$/i.exec(
      stmt.trim()
    );
  if (!match) return null;
  const table = cleanTableName(match[1]);
  const defs = splitTopLevelCommas(match[2]);
  const cols: string[] = [];

  for (const def of defs) {
    const upper = def.trim().toUpperCase();
    if (
      upper.startsWith('PRIMARY KEY') ||
      upper.startsWith('FOREIGN KEY') ||
      upper.startsWith('CONSTRAINT') ||
      upper.startsWith('UNIQUE') ||
      upper.startsWith('CHECK')
    ) {
      continue;
    }
    const firstTokenMatch = /^("[^"]+"|`[^`]+`|[^\s(]+)/.exec(def.trim());
    if (firstTokenMatch) {
      cols.push(normalizeColName(firstTokenMatch[1]));
    }
  }
  return { table, cols };
}

function extractTuplesFromValues(valuesPart: string): unknown[][] {
  const tuples: unknown[][] = [];
  let i = 0;
  const len = valuesPart.length;

  while (i < len) {
    while (i < len && valuesPart[i] !== '(') i++;
    if (i >= len) break;
    i++; // skip '('
    const start = i;
    let depth = 1;
    let inQuote = false;

    while (i < len && depth > 0) {
      const ch = valuesPart[i];
      if (inQuote) {
        if (ch === "'") {
          if (valuesPart[i + 1] === "'") {
            i++;
          } else {
            inQuote = false;
          }
        }
      } else {
        if (ch === "'") inQuote = true;
        else if (ch === '(') depth++;
        else if (ch === ')') depth--;
      }
      i++;
    }

    const tupleBody = valuesPart.slice(start, i - 1);
    const tokens = splitTopLevelCommas(tupleBody);
    tuples.push(tokens.map(parseSqlValue));
  }

  return tuples;
}

function parseInsertStatement(
  stmt: string,
  tableSchemas: Map<string, string[]>
): { table: string; rows: Record<string, unknown>[] } | null {
  const match =
    /^INSERT\s+INTO\s+([^\s(]+)\s*(?:\(([^)]+)\)\s*)?VALUES\s*([\s\S]+?)\s*;?$/i.exec(
      stmt.trim()
    );
  if (!match) return null;

  const table = cleanTableName(match[1]);
  const explicitCols = match[2]
    ? splitTopLevelCommas(match[2]).map(normalizeColName)
    : null;
  const cols = explicitCols || tableSchemas.get(table) || [];
  const tuples = extractTuplesFromValues(match[3]);

  const rows = tuples.map((values) => {
    const obj: Record<string, unknown> = {};
    values.forEach((val, idx) => {
      const key = cols[idx] || `col${idx}`;
      obj[key] = val;
    });
    return obj;
  });

  return { table, rows };
}

function pick(row: Record<string, unknown>, ...keys: string[]): unknown {
  for (const k of keys) {
    const norm = normalizeColName(k);
    if (row[norm] !== undefined) return row[norm];
  }
  return undefined;
}

export async function importHsqldbScriptFile(params: {
  filePath: string;
  mode?: 'merge' | 'replace';
}): Promise<{
  activeYear: string;
  years: Record<string, number>;
  cadastros: Record<string, number>;
  totalDemandas: number;
  warnings: string[];
}> {
  const mode = params.mode === 'replace' ? 'replace' : 'merge';
  const cad = loadCadastros();

  if (mode === 'replace') {
    cad.setores = [];
    cad.cargos = [];
    cad.delegacias = [];
    cad.delegados = [];
    cad.documentos = [];
    cad.procedimentos = [];
    cad.tipos = [];
    cad.tipoItens = [];
    cad.relTipoItens = [];
    cad.modItens = [];
    cad.modPerguntas = [];
    cad.respostas = [];
    cad.perguntaRespostas = [];
    cad.modObjetos = [];
  }

  const tableSchemas = new Map<string, string[]>();
  const importedDemandas: Demanda[] = [];
  const importedItens: DemandaItem[] = [];
  const importedPerguntas: DemandaPergunta[] = [];
  const importedObjetos: Objeto[] = [];
  const importedVeiculos: Veiculo[] = [];
  const importedDanos: Dano[] = [];

  const cadCounters: Record<string, number> = {};
  const bump = (key: string) => {
    cadCounters[key] = (cadCounters[key] || 0) + 1;
  };

  const upsert = <T>(
    arr: T[],
    item: T,
    matchFn: (existing: T) => boolean
  ) => {
    const idx = arr.findIndex(matchFn);
    if (idx >= 0) arr[idx] = item;
    else arr.push(item);
  };

  const processStatement = (stmt: string) => {
    const trimmed = stmt.trim();
    if (!trimmed) return;
    const upper = trimmed.toUpperCase();

    if (upper.startsWith('CREATE ') && upper.includes('TABLE')) {
      const parsed = parseCreateTableColumns(trimmed);
      if (parsed && parsed.cols.length > 0) {
        tableSchemas.set(parsed.table, parsed.cols);
      }
      return;
    }

    if (!upper.startsWith('INSERT INTO ')) return;
    const parsed = parseInsertStatement(trimmed, tableSchemas);
    if (!parsed) return;

    const { table, rows } = parsed;

    for (const r of rows) {
      if (table === 'setor' || table === 'setores') {
        const codsetor = toNum(pick(r, 'codsetor', 'id', 'codigo', 'col0'));
        const descsetor = toStr(pick(r, 'descsetor', 'descricao', 'nome', 'col1'));
        if (codsetor) {
          upsert<Setor>(cad.setores, { codsetor, descsetor }, (x) => x.codsetor === codsetor);
          bump('setores');
        }
      } else if (table === 'cargo' || table === 'cargos') {
        const codCargo = toNum(pick(r, 'codcargo', 'id', 'codigo', 'col0'));
        const nomeCargo = toStr(pick(r, 'nomecargo', 'descricao', 'nome', 'col1'));
        if (codCargo) {
          upsert<Cargo>(cad.cargos, { codCargo, nomeCargo }, (x) => x.codCargo === codCargo);
          bump('cargos');
        }
      } else if (table === 'delegacia' || table === 'delegacias' || table === 'vdelegacia') {
        const coddelegacia = toNum(pick(r, 'coddelegacia', 'id', 'codigo', 'col0'));
        const nomedelegacia = toStr(pick(r, 'nomedelegacia', 'nome', 'descricao', 'col1'));
        const art = toStr(pick(r, 'artigo', 'col2')).toLowerCase() === 'o' ? 'o' : 'a';
        if (coddelegacia) {
          upsert<Delegacia>(
            cad.delegacias,
            { coddelegacia, nomedelegacia, artigo: art },
            (x) => x.coddelegacia === coddelegacia
          );
          bump('delegacias');
        }
      } else if (table === 'delegado' || table === 'delegados') {
        const coddelegado = toNum(pick(r, 'coddelegado', 'id', 'codigo', 'col0'));
        const nomeDelegado = toStr(pick(r, 'nomedelegado', 'nome', 'col1'));
        const delegacia = toNum(pick(r, 'delegacia', 'coddelegacia', 'col2'), 1);
        const cargodelegado = toNum(pick(r, 'cargodelegado', 'cargo', 'col3'), 1);
        const art = toStr(pick(r, 'artigodelegado', 'artigo', 'col4')).toLowerCase() === 'a' ? 'a' : 'o';
        if (coddelegado) {
          upsert<Delegado>(
            cad.delegados,
            { coddelegado, nomeDelegado, delegacia, cargodelegado, artigodelegado: art },
            (x) => x.coddelegado === coddelegado
          );
          bump('delegados');
        }
      } else if (table === 'documento' || table === 'documentos') {
        const coddocumento = toNum(pick(r, 'coddocumento', 'id', 'codigo', 'col0'));
        const nomedocumento = toStr(pick(r, 'nomedocumento', 'nome', 'descricao', 'col1'));
        if (coddocumento) {
          upsert<Documento>(
            cad.documentos,
            { coddocumento, nomedocumento },
            (x) => x.coddocumento === coddocumento
          );
          bump('documentos');
        }
      } else if (table === 'procedimento' || table === 'procedimentos') {
        const codprocedimento = toNum(pick(r, 'codprocedimento', 'id', 'codigo', 'col0'));
        const nomeprocedimento = toStr(pick(r, 'nomeprocedimento', 'nome', 'descricao', 'col1'));
        if (codprocedimento) {
          upsert<Procedimento>(
            cad.procedimentos,
            { codprocedimento, nomeprocedimento },
            (x) => x.codprocedimento === codprocedimento
          );
          bump('procedimentos');
        }
      } else if (table === 'usuario' || table === 'usuarios') {
        const codUsuario = toStr(pick(r, 'codusuario', 'matricula', 'id', 'col0')).trim();
        if (!codUsuario) continue;
        const rawPass = toStr(pick(r, 'senhausuario', 'senha', 'password'));
        const senhausuario =
          /^[a-f0-9]{64}$/i.test(rawPass)
            ? rawPass
            : hashPassword(rawPass || '1234');
        const user: Usuario = {
          codUsuario,
          nomeUsuario: toStr(pick(r, 'nomeusuario', 'nome', 'col1')),
          cargoUsuario: toStr(pick(r, 'cargousuario', 'cargo', 'col2')) || 'Perito Criminal',
          artigoUsuario: toStr(pick(r, 'artigousuario', 'artigo')).toLowerCase() === 'a' ? 'a' : 'o',
          setorusuario: toNum(pick(r, 'setorusuario', 'setor'), 1),
          introducao: toStr(pick(r, 'introducao')),
          historico: toStr(pick(r, 'historico')),
          conclusao: toStr(pick(r, 'conclusao')),
          lacre: toNum(pick(r, 'lacre'), 0),
          diretorio: toStr(pick(r, 'diretorio')) || 'C:\\pericia\\laudos\\',
          senhausuario,
        };
        upsert<Usuario>(cad.usuarios, user, (x) => x.codUsuario === codUsuario);
        bump('usuarios');
      } else if (table === 'tipo' || table === 'tipodemanda' || table === 'tipos') {
        const codTipo = toNum(pick(r, 'codtipo', 'id', 'codigo', 'col0'));
        if (codTipo) {
          upsert<Tipo>(
            cad.tipos,
            {
              codTipo,
              descricao: toStr(pick(r, 'descricao', 'nome', 'desc', 'col1')),
              historico: toStr(pick(r, 'historico', 'col2')),
              setor: toNum(pick(r, 'setor', 'codsetor', 'col3'), 1),
            },
            (x) => x.codTipo === codTipo
          );
          bump('tipos');
        }
      } else if (table === 'tipoitem' || table === 'tipoitens') {
        const codItem = toNum(pick(r, 'coditem', 'id', 'codigo', 'col0'));
        if (codItem) {
          upsert<TipoItem>(
            cad.tipoItens,
            {
              codItem,
              descitem: toStr(pick(r, 'descitem', 'descricao', 'nome', 'col1')),
              texto: toStr(pick(r, 'texto', 'col2')),
            },
            (x) => x.codItem === codItem
          );
          bump('tipoItens');
        }
      } else if (table === 'reltipoitem' || table === 'reltipoitens') {
        const codTipo = toNum(pick(r, 'codtipo', 'tipo'));
        const numitem = toNum(pick(r, 'numitem', 'coditem', 'item'));
        const numerador = toStr(pick(r, 'numerador'));
        const id = toNum(pick(r, 'id', 'ordem')) || cad.relTipoItens.length + 1;
        if (codTipo && numitem) {
          upsert<RelTipoItem>(
            cad.relTipoItens,
            {
              id,
              codTipo,
              numitem,
              numerador: numerador || '1.',
              editavel: pick(r, 'editavel') !== undefined ? toBool(pick(r, 'editavel')) : true,
            },
            (x) => x.codTipo === codTipo && x.numerador === numerador && x.numitem === numitem
          );
          bump('relTipoItens');
        }
      } else if (table === 'moditem' || table === 'moditens') {
        const ordem = toNum(pick(r, 'ordem', 'id')) || cad.modItens.length + 1;
        const codtipo = toNum(pick(r, 'codtipo', 'tipo'));
        const coditem = toNum(pick(r, 'coditem', 'item', 'numitem'));
        const textmod = toStr(pick(r, 'textmod', 'texto', 'descricao'));
        upsert<ModItem>(
          cad.modItens,
          { ordem, codtipo, coditem, textmod },
          (x) => x.ordem === ordem
        );
        bump('modItens');
      } else if (table === 'modpergunta' || table === 'modperguntas') {
        const tcodpergunta = toNum(pick(r, 'tcodpergunta', 'codpergunta', 'id'));
        if (tcodpergunta) {
          upsert<ModPergunta>(
            cad.modPerguntas,
            {
              tcodpergunta,
              tpergunta: toStr(pick(r, 'tpergunta', 'pergunta', 'descpergunta')),
              tresposta: toStr(pick(r, 'tresposta', 'resposta')),
            },
            (x) => x.tcodpergunta === tcodpergunta
          );
          bump('modPerguntas');
        }
      } else if (table === 'resposta' || table === 'respostas') {
        const codresposta = toNum(pick(r, 'codresposta', 'id'));
        if (codresposta) {
          upsert<Resposta>(
            cad.respostas,
            {
              codresposta,
              descresposta: toStr(pick(r, 'descresposta', 'resposta', 'descricao')),
            },
            (x) => x.codresposta === codresposta
          );
          bump('respostas');
        }
      } else if (table === 'perguntaresposta' || table === 'perguntarespostas') {
        const codpergunta = toNum(pick(r, 'codpergunta', 'tcodpergunta', 'col0'));
        const codresposta = toNum(pick(r, 'codresposta', 'col1'));
        if (codpergunta && codresposta) {
          upsert<PerguntaRespostaLink>(
            cad.perguntaRespostas,
            { codpergunta, codresposta },
            (x) => x.codpergunta === codpergunta && x.codresposta === codresposta
          );
          bump('perguntaRespostas');
        }
      } else if (table === 'modobjeto' || table === 'modobjetos') {
        const codObjeto = toStr(pick(r, 'codobjeto', 'codigo', 'id', 'col0')).trim().toUpperCase();
        if (codObjeto) {
          upsert<ModObjeto>(
            cad.modObjetos,
            { codObjeto, descricao: toStr(pick(r, 'descricao', 'desc', 'col1')) },
            (x) => x.codObjeto === codObjeto
          );
          bump('modObjetos');
        }
      } else if (table === 'demanda' || table === 'demandas') {
        const demanda = normalizeDemandaCode(pick(r, 'demanda', 'coddemanda', 'id', 'col0'));
        if (!demanda || isZeroDemandaCode(demanda)) continue;
        const concluido = toBool(pick(r, 'concluido'));
        const rawMod = toStr(pick(r, 'modalidade')).toLowerCase();
        const modalidade: ModalidadeLaudo =
          rawMod === 'it' || rawMod === 'errata' || rawMod === 'laudo'
            ? rawMod
            : concluido
            ? 'it'
            : 'laudo';
        const dtatendimento = formatDateFromSql(
          pick(r, 'dtatendimento', 'dtpericia', 'datapericia', 'dataatendimento')
        );
        importedDemandas.push({
          demanda,
          tipo: toNum(pick(r, 'tipo', 'codtipo'), 1),
          delegado: toNum(pick(r, 'delegado', 'coddelegado'), 1),
          delegRequisitante: toNum(pick(r, 'delegrequisitante', 'delegaciareq', 'delegacia'), 1),
          delegLaudo: toNum(pick(r, 'deleglaudo', 'delegacialaudo', 'delegrequisitante'), 1),
          endereco: toStr(pick(r, 'endereco', 'local')),
          bairro: toStr(pick(r, 'bairro')),
          numero: toStr(pick(r, 'numero')),
          tipodoc: toNum(pick(r, 'tipodoc', 'coddocumento'), 1),
          documento: toStr(pick(r, 'documento', 'numdocumento')),
          tipoproc: toNum(pick(r, 'tipoproc', 'codprocedimento'), 1),
          procedimento: toStr(pick(r, 'procedimento', 'numprocedimento')),
          dtdocumento: formatDateFromSql(pick(r, 'dtdocumento', 'datadocumento')),
          dtrecebimento: formatDateFromSql(pick(r, 'dtrecebimento', 'datarecebimento')),
          dtatendimento,
          dtEntrega: formatDateFromSql(pick(r, 'dtentrega', 'dataentrega')),
          matricula: toStr(pick(r, 'matricula', 'codusuario', 'usuario')) || cad.usuarios[0]?.codUsuario || '001',
          observacao: toStr(pick(r, 'observacao', 'obs')),
          ematendimento: pick(r, 'ematendimento') !== undefined ? toBool(pick(r, 'ematendimento')) : true,
          cobranca: toBool(pick(r, 'cobranca')),
          concluido,
          modalidade,
          lacre: toNum(pick(r, 'lacre'), 0),
        });
      } else if (table === 'demandaitem' || table === 'demandaitens') {
        const demanda = normalizeDemandaCode(pick(r, 'demanda', 'coddemanda'));
        if (!demanda || isZeroDemandaCode(demanda)) continue;
        importedItens.push({
          id: toNum(pick(r, 'id'), 0),
          demanda,
          codTipo: toNum(pick(r, 'codtipo', 'tipo'), 0),
          numitem: toNum(pick(r, 'numitem', 'coditem', 'item'), 0),
          numerador: toStr(pick(r, 'numerador')) || '1.',
          editavel: pick(r, 'editavel') !== undefined ? toBool(pick(r, 'editavel')) : true,
          ordem: toNum(pick(r, 'ordem'), 1),
          descricao: toStr(pick(r, 'descricao', 'texto')),
        });
      } else if (table === 'demandapergunta' || table === 'demandaperguntas') {
        const demanda = normalizeDemandaCode(pick(r, 'demanda', 'coddemanda'));
        if (!demanda || isZeroDemandaCode(demanda)) continue;
        importedPerguntas.push({
          id: toNum(pick(r, 'id'), 0),
          demanda,
          ordem: toNum(pick(r, 'ordem'), 1),
          codpergunta: toNum(pick(r, 'codpergunta'), 0),
          descpergunta: toStr(pick(r, 'descpergunta', 'pergunta')),
          resposta: toStr(pick(r, 'resposta')),
        });
      } else if (table === 'objeto' || table === 'objetos') {
        const demanda = normalizeDemandaCode(pick(r, 'demanda', 'coddemanda'));
        if (!demanda || isZeroDemandaCode(demanda)) continue;
        importedObjetos.push({
          codobjeto: toNum(pick(r, 'codobjeto', 'id'), 0),
          demanda,
          objeto: toStr(pick(r, 'objeto', 'descricao')),
          quantidade: toNum(pick(r, 'quantidade', 'qtd'), 1),
          valor: toNum(pick(r, 'valor', 'valorunitario'), 0),
          depreciacao: toNum(pick(r, 'depreciacao'), 0),
          fonte: toStr(pick(r, 'fonte')),
        });
      } else if (table === 'veiculo' || table === 'veiculos') {
        const demanda = normalizeDemandaCode(pick(r, 'demandaveiculo', 'demanda', 'coddemanda'));
        if (!demanda || isZeroDemandaCode(demanda)) continue;
        importedVeiculos.push({
          ordemveiculo: toNum(pick(r, 'ordemveiculo', 'id', 'codveiculo'), 0),
          demandaveiculo: demanda,
          placa: toStr(pick(r, 'placa')).toUpperCase(),
          cidadeplaca: toStr(pick(r, 'cidadeplaca', 'cidade')),
          estadoplaca: toStr(pick(r, 'estadoplaca', 'estado', 'uf')).toUpperCase(),
          tipo: toStr(pick(r, 'tipo')),
          descricao: toStr(pick(r, 'descricao', 'modelo')),
          observacoes: toStr(pick(r, 'observacoes', 'obs')),
          cor: toStr(pick(r, 'cor')),
          anofabricacao: toNum(pick(r, 'anofabricacao'), 0),
          anomodelo: toNum(pick(r, 'anomodelo'), 0),
          niv: toStr(pick(r, 'niv', 'chassi')).toUpperCase(),
          proprietario: toStr(pick(r, 'proprietario')),
          condutor: toStr(pick(r, 'condutor')),
          enderecocondutor: toStr(pick(r, 'enderecocondutor')),
          registro: toStr(pick(r, 'registro', 'cnh')),
          categoria: toStr(pick(r, 'categoria')),
          datavalidade: formatDateFromSql(pick(r, 'datavalidade')),
        });
      } else if (table === 'dano' || table === 'danos') {
        const codVeiculo = toNum(pick(r, 'codveiculo', 'veiculo'), 0);
        if (!codVeiculo) continue;
        importedDanos.push({
          ordDanos: toNum(pick(r, 'orddanos', 'id'), 0),
          codVeiculo,
          descDanos: toStr(pick(r, 'descdanos', 'descricao', 'dano')),
        });
      }
    }
  };

  const rl = readline.createInterface({
    input: fs.createReadStream(params.filePath, { encoding: 'utf-8' }),
    crlfDelay: Infinity,
  });

  let buffer = '';
  for await (const line of rl) {
    buffer = buffer ? `${buffer}\n${line}` : line;
    if (hasUnclosedQuote(buffer)) {
      continue;
    }
    const trimmed = buffer.trim();
    if (trimmed) {
      processStatement(trimmed);
    }
    buffer = '';
  }
  if (buffer.trim()) {
    processStatement(buffer.trim());
  }

  // Group imported demands & children by dtpericia (dtatendimento) year
  const demandaYearMap = new Map<string, string>();
  for (const d of importedDemandas) {
    const year = extractYearFromDtPericia(d.dtatendimento, {
      dtrecebimento: d.dtrecebimento,
      dtdocumento: d.dtdocumento,
    });
    demandaYearMap.set(d.demanda, year);
  }

  const veiculoYearMap = new Map<number, string>();
  for (const v of importedVeiculos) {
    const y = demandaYearMap.get(v.demandaveiculo) || String(new Date().getFullYear());
    veiculoYearMap.set(v.ordemveiculo, y);
  }

  const targetYears = new Set<string>(Array.from(demandaYearMap.values()));
  if (mode === 'replace') {
    for (const existingY of listAllShardYearsOnDisk()) {
      targetYears.add(existingY);
    }
  }

  const shardCache = new Map<string, YearShardData>();
  const getShard = (y: string): YearShardData => {
    let s = shardCache.get(y);
    if (!s) {
      s = mode === 'replace'
        ? {
            year: y,
            demandas: [],
            demandaItens: [],
            demandaPerguntas: [],
            objetos: [],
            veiculos: [],
            danos: [],
            galeriaPastas: [],
            galeriaFotos: [],
          }
        : loadYearShard(y);
      shardCache.set(y, s);
    }
    return s;
  };

  for (const d of importedDemandas) {
    const y = demandaYearMap.get(d.demanda)!;
    const shard = getShard(y);
    const idx = shard.demandas.findIndex((x) => x.demanda === d.demanda);
    if (idx >= 0) shard.demandas[idx] = d;
    else shard.demandas.push(d);
  }

  // Assign auto IDs if missing in legacy dump
  let nextItemId = cad.nextIds.demandaItem;
  for (const it of importedItens) {
    if (!it.id) it.id = nextItemId++;
    else nextItemId = Math.max(nextItemId, it.id + 1);
    const y = demandaYearMap.get(it.demanda) || String(new Date().getFullYear());
    const shard = getShard(y);
    const idx = shard.demandaItens.findIndex((x) => x.id === it.id);
    if (idx >= 0) shard.demandaItens[idx] = it;
    else shard.demandaItens.push(it);
  }
  cad.nextIds.demandaItem = nextItemId;

  let nextPergId = cad.nextIds.demandaPergunta;
  for (const q of importedPerguntas) {
    if (!q.id) q.id = nextPergId++;
    else nextPergId = Math.max(nextPergId, q.id + 1);
    const y = demandaYearMap.get(q.demanda) || String(new Date().getFullYear());
    const shard = getShard(y);
    const idx = shard.demandaPerguntas.findIndex((x) => x.id === q.id);
    if (idx >= 0) shard.demandaPerguntas[idx] = q;
    else shard.demandaPerguntas.push(q);
  }
  cad.nextIds.demandaPergunta = nextPergId;

  let nextObjId = cad.nextIds.objeto;
  for (const o of importedObjetos) {
    if (!o.codobjeto) o.codobjeto = nextObjId++;
    else nextObjId = Math.max(nextObjId, o.codobjeto + 1);
    const y = demandaYearMap.get(o.demanda) || String(new Date().getFullYear());
    const shard = getShard(y);
    const idx = shard.objetos.findIndex((x) => x.codobjeto === o.codobjeto);
    if (idx >= 0) shard.objetos[idx] = o;
    else shard.objetos.push(o);
  }
  cad.nextIds.objeto = nextObjId;

  let nextVeicId = cad.nextIds.veiculo;
  for (const v of importedVeiculos) {
    if (!v.ordemveiculo) v.ordemveiculo = nextVeicId++;
    else nextVeicId = Math.max(nextVeicId, v.ordemveiculo + 1);
    const y = demandaYearMap.get(v.demandaveiculo) || String(new Date().getFullYear());
    const shard = getShard(y);
    const idx = shard.veiculos.findIndex((x) => x.ordemveiculo === v.ordemveiculo);
    if (idx >= 0) shard.veiculos[idx] = v;
    else shard.veiculos.push(v);
  }
  cad.nextIds.veiculo = nextVeicId;

  let nextDanoId = cad.nextIds.dano;
  for (const dn of importedDanos) {
    if (!dn.ordDanos) dn.ordDanos = nextDanoId++;
    else nextDanoId = Math.max(nextDanoId, dn.ordDanos + 1);
    const y = veiculoYearMap.get(dn.codVeiculo) || String(new Date().getFullYear());
    const shard = getShard(y);
    const idx = shard.danos.findIndex((x) => x.ordDanos === dn.ordDanos);
    if (idx >= 0) shard.danos[idx] = dn;
    else shard.danos.push(dn);
  }
  cad.nextIds.dano = nextDanoId;

  saveCadastros(cad);
  for (const shard of shardCache.values()) {
    saveYearShard(shard.year, shard);
  }
  const index = rebuildIndexFromDisk();

  const warnings: string[] = [];
  if (importedDemandas.length === 0 && Object.keys(cadCounters).length === 0) {
    warnings.push(
      'Nenhum comando CREATE/INSERT compatível foi reconhecido no arquivo enviado. Verifique se o arquivo é um .script / .sql do HSQLDB.'
    );
  }

  const importedYearsCounts: Record<string, number> = {};
  for (const d of importedDemandas) {
    const y = demandaYearMap.get(d.demanda)!;
    importedYearsCounts[y] = (importedYearsCounts[y] || 0) + 1;
  }

  return {
    activeYear: resolveDefaultYear(),
    years: Object.keys(importedYearsCounts).length > 0 ? importedYearsCounts : index.yearCounts,
    cadastros: cadCounters,
    totalDemandas: importedDemandas.length,
    warnings,
  };
}
