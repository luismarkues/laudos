import type {
  Demanda,
  DemandaItem,
  ForensicDatabase,
  Objeto,
  RelTipoItem,
  TipoItem,
  Usuario,
  Veiculo,
} from '../types/forensic';

export const PLACEHOLDER_TAGS: Array<{ tag: string; label: string }> = [
  { tag: '<demanda>', label: 'Número da demanda (formato 00170515-92)' },
  { tag: '<tipodemanda>', label: 'Descrição do tipo de exame' },
  { tag: '<endereco>', label: 'Endereço / Local da ocorrência' },
  { tag: '<bairro>', label: 'Bairro' },
  { tag: '<numero>', label: 'Número do endereço' },
  { tag: '<delegado>', label: 'Nome da autoridade requisitante' },
  { tag: '<artigodelegado>', label: 'Artigo do requisitante (o/a)' },
  { tag: '<delegrequistante>', label: 'Órgão requisitante' },
  { tag: '<artigodelegaciarequisitante>', label: 'Artigo do órgão requisitante (o/a)' },
  { tag: '<deleglaudo>', label: 'Órgão destinatário do laudo' },
  { tag: '<artigodeleglaudo>', label: 'Artigo do órgão destinatário (o/a)' },
  { tag: '<documento>', label: 'Tipo de documento (Ofício, REP...)' },
  { tag: '<numdocumento>', label: 'Número do documento' },
  { tag: '<procedimento>', label: 'Tipo de procedimento (IP, BO...)' },
  { tag: '<numprocedimento>', label: 'Número do procedimento' },
  { tag: '<dtdocumento>', label: 'Data do documento (dd/mm/aaaa)' },
  { tag: '<dtdocumentodt>', label: 'Data do documento por extenso' },
  { tag: '<dtatendimento>', label: 'Data da perícia (dd/mm/aaaa)' },
  { tag: '<dtatendimentodt>', label: 'Data da perícia por extenso' },
  { tag: '<horapericia>', label: 'Horário da perícia (HH:mm)' },
  { tag: '<coordenadas>', label: 'Coordenadas geográficas do local' },
  { tag: '<dtrecebimento>', label: 'Data de recebimento (dd/mm/aaaa)' },
  { tag: '<dtrecebimentodt>', label: 'Data de recebimento por extenso' },
  { tag: '<dtfinalizacao>', label: 'Data de finalização (dd/mm/aaaa)' },
  { tag: '<dtfinalizacaodt>', label: 'Data de finalização por extenso' },
  { tag: '<observacao>', label: 'Observação / Vítima' },
  { tag: '<perito>', label: 'Nome do perito' },
  { tag: '<cargoperito>', label: 'Cargo do perito' },
  { tag: '<artigoperito>', label: 'Artigo do perito (o/a)' },
  { tag: '<matricula>', label: 'Matrícula do perito' },
  { tag: '<valortotal>', label: 'Valor total bruto dos objetos (R$)' },
  { tag: '<depreciacaototal>', label: 'Depreciação total dos objetos (R$)' },
  { tag: '<valorfinal>', label: 'Valor líquido final avaliado (R$)' },
  { tag: '<vtipo>', label: 'Tipo do veículo V1' },
  { tag: '<vdescricao>', label: 'Descrição/modelo do veículo V1' },
  { tag: '<vobservacao>', label: 'Observações do veículo V1' },
  { tag: '<vplaca>', label: 'Placa do veículo V1' },
  { tag: '<vcidade>', label: 'Cidade da placa do veículo V1' },
  { tag: '<vestado>', label: 'UF da placa do veículo V1' },
  { tag: '<vproprietario>', label: 'Proprietário do veículo V1' },
  { tag: '<vcondutor>', label: 'Condutor do veículo V1' },
  { tag: '<vcnh>', label: 'CNH do condutor V1' },
  { tag: '<vcor>', label: 'Cor do veículo V1' },
  { tag: '<LACRE>', label: 'Número de lacre sequencial automático' },
];

export const DEMANDA_FORMAT_REGEX = /^\d{8}-\d{2}$/;

export function isZeroDemandaCode(code: string): boolean {
  const cleaned = code.replace(/[\s.-]/g, '');
  return cleaned.length > 0 && /^0+$/.test(cleaned);
}

export function maskDemandaInput(raw: string): string {
  const filtered = raw.replace(/[^\d-]/g, '');
  if (!filtered) return '';

  if (filtered.includes('-')) {
    const firstDash = filtered.indexOf('-');
    const left = filtered.slice(0, firstDash).replace(/\D/g, '').slice(0, 8);
    const right = filtered.slice(firstDash + 1).replace(/\D/g, '').slice(0, 2);
    return `${left}-${right}`;
  }

  const digits = filtered.replace(/\D/g, '').slice(0, 10);
  if (digits.length <= 8) return digits;
  return `${digits.slice(0, 8)}-${digits.slice(8)}`;
}

export function normalizeDemandaCode(raw: unknown): string {
  const cleaned = String(raw ?? '').replace(/\s+/g, '');
  if (!cleaned) return '';

  // Preserva códigos legados com letras ou barra (ex: C00175/2014, ICP00001/2017)
  if (/[a-zA-Z/]/.test(cleaned)) {
    return cleaned.toUpperCase();
  }

  const compact = cleaned.replace(/\./g, '');
  const hyphenMatch = /^(\d+)-(\d+)$/.exec(compact);
  if (hyphenMatch) {
    const left = hyphenMatch[1];
    const right = hyphenMatch[2];
    const paddedLeft = left.length < 8 ? left.padStart(8, '0') : left;
    const paddedRight = right.length < 2 ? right.padStart(2, '0') : right.slice(0, 2);
    return `${paddedLeft}-${paddedRight}`;
  }

  const digits = compact.replace(/\D+/g, '');
  if (!digits) return '';

  if (/^0+$/.test(digits)) {
    return '00000000-00';
  }

  if (digits.length <= 2) {
    return `00000000-${digits.padStart(2, '0')}`;
  }

  let prefix = digits.slice(0, -2);
  const suffix = digits.slice(-2);
  while (prefix.length > 8 && prefix.startsWith('0')) {
    prefix = prefix.slice(1);
  }
  prefix = prefix.padStart(8, '0');
  return `${prefix}-${suffix}`;
}

export function formatTodayBR(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function isValidDateBR(dateStr: string): boolean {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dateStr.trim());
  if (!match) return false;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const dt = new Date(year, month - 1, day);
  return dt.getFullYear() === year && dt.getMonth() === month - 1 && dt.getDate() === day;
}

export function maskDateBR(raw: string): string {
  const digits = String(raw ?? '').replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function normalizeDateBR(raw: string): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return '';

  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (isoMatch) {
    const yyyy = isoMatch[1];
    const mm = isoMatch[2].padStart(2, '0');
    const dd = isoMatch[3].padStart(2, '0');
    const candidate = `${dd}/${mm}/${yyyy}`;
    return isValidDateBR(candidate) ? candidate : trimmed;
  }

  const slashMatch = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(trimmed);
  if (slashMatch) {
    const dd = slashMatch[1].padStart(2, '0');
    const mm = slashMatch[2].padStart(2, '0');
    let yyyy = slashMatch[3];
    if (yyyy.length === 2) {
      const yNum = Number(yyyy);
      yyyy = String(yNum <= 49 ? 2000 + yNum : 1900 + yNum);
    }
    const candidate = `${dd}/${mm}/${yyyy}`;
    return isValidDateBR(candidate) ? candidate : trimmed;
  }

  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 8) {
    const candidate = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`;
    return isValidDateBR(candidate) ? candidate : maskDateBR(digits);
  }
  if (digits.length === 6) {
    const yNum = Number(digits.slice(4, 6));
    const yyyy = String(yNum <= 49 ? 2000 + yNum : 1900 + yNum);
    const candidate = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${yyyy}`;
    return isValidDateBR(candidate) ? candidate : trimmed;
  }

  return trimmed;
}

export function parseDateBRToTimestamp(dateStr?: string): number {
  if (!dateStr) return 0;
  const normalized = normalizeDateBR(dateStr);
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(normalized);
  if (!match) return 0;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) {
    return 0;
  }
  return Date.UTC(year, month - 1, day);
}

export function compareDemandasPriority(a: Demanda, b: Demanda): number {
  // 1. Sem data de entrega primeiro
  const aSemEntrega = !a.dtEntrega || a.dtEntrega.trim() === '';
  const bSemEntrega = !b.dtEntrega || b.dtEntrega.trim() === '';
  if (aSemEntrega !== bSemEntrega) {
    return aSemEntrega ? -1 : 1;
  }

  // 2. Data da perícia (dtatendimento) mais recente primeiro
  const aPericiaTs = parseDateBRToTimestamp(a.dtatendimento);
  const bPericiaTs = parseDateBRToTimestamp(b.dtatendimento);
  if (bPericiaTs !== aPericiaTs) {
    return bPericiaTs - aPericiaTs;
  }

  // 3. Data de entrega/recebimento da requisição (dtrecebimento, fallback dtdocumento) mais recente primeiro
  const aReqTs =
    parseDateBRToTimestamp(a.dtrecebimento) || parseDateBRToTimestamp(a.dtdocumento);
  const bReqTs =
    parseDateBRToTimestamp(b.dtrecebimento) || parseDateBRToTimestamp(b.dtdocumento);
  if (bReqTs !== aReqTs) {
    return bReqTs - aReqTs;
  }

  // 4. Número da demanda (decrescente / mais recente primeiro)
  return b.demanda.localeCompare(a.demanda, undefined, { numeric: true });
}

export const compareDemandasAno = compareDemandasPriority;

export function compareNumerador(a: string, b: string): number {
  const segsA = String(a || '')
    .split('.')
    .map((s) => s.trim())
    .filter(Boolean);
  const segsB = String(b || '')
    .split('.')
    .map((s) => s.trim())
    .filter(Boolean);
  const maxLen = Math.max(segsA.length, segsB.length);
  for (let i = 0; i < maxLen; i++) {
    if (i >= segsA.length) return -1;
    if (i >= segsB.length) return 1;
    const numA = Number(segsA[i]);
    const numB = Number(segsB[i]);
    if (!Number.isNaN(numA) && !Number.isNaN(numB) && numA !== numB) {
      return numA - numB;
    }
    const cmp = segsA[i].localeCompare(segsB[i], undefined, { numeric: true });
    if (cmp !== 0) return cmp;
  }
  return String(a || '').localeCompare(String(b || ''), undefined, { numeric: true });
}

export function maskTimeBR(raw: string): string {
  const digits = String(raw ?? '').replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

export function normalizeTimeBR(raw: string): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return '';
  const match = /^(\d{1,2})[:hH.](\d{1,2})$/.exec(trimmed);
  if (match) {
    const hh = Math.min(23, Math.max(0, Number(match[1])));
    const mm = Math.min(59, Math.max(0, Number(match[2])));
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 4) {
    const hh = Math.min(23, Math.max(0, Number(digits.slice(0, 2))));
    const mm = Math.min(59, Math.max(0, Number(digits.slice(2, 4))));
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }
  if (digits.length === 3) {
    const hh = Math.min(23, Math.max(0, Number(digits.slice(0, 1))));
    const mm = Math.min(59, Math.max(0, Number(digits.slice(1, 3))));
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }
  return trimmed;
}

function decimalCoordToGMS(value: number, axis: 'lat' | 'lon'): string {
  const abs = Math.abs(value);
  let deg = Math.floor(abs);
  const minFloat = (abs - deg) * 60;
  let min = Math.floor(minFloat);
  let sec = (minFloat - min) * 60;
  if (sec >= 59.995) {
    sec = 0;
    min += 1;
  }
  if (min >= 60) {
    min = 0;
    deg += 1;
  }
  const hemi = axis === 'lat' ? (value < 0 ? 'S' : 'N') : value < 0 ? 'O' : 'L';
  const degStr = String(deg).padStart(2, '0');
  const minStr = String(min).padStart(2, '0');
  const secStr = sec.toFixed(2).replace('.', ',').padStart(5, '0');
  return `${degStr}°${minStr}'${secStr}"${hemi}`;
}

export function convertCoordsToGMS(raw: string): string {
  const input = String(raw ?? '').trim();
  if (!input) return '';
  // Se já estiver em GMS com símbolos ° e ', apenas normaliza espaços
  if (input.includes('°') && (input.includes("'") || input.includes('′'))) {
    return input.replace(/\s+/g, ' ').trim();
  }
  // Suporta pares como "-5.08921, -42.8016" ou "-5,08921; -42,8016" ou "-5.08921 -42.8016"
  const parts = input
    .split(/[;\s/]+|,\s+(?=[-+]?\d)/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 2) {
    const n1 = Number(parts[0].replace(',', '.'));
    const n2 = Number(parts[1].replace(',', '.'));
    if (!Number.isNaN(n1) && !Number.isNaN(n2) && Math.abs(n1) <= 90 && Math.abs(n2) <= 180) {
      return `${decimalCoordToGMS(n1, 'lat')}  ${decimalCoordToGMS(n2, 'lon')}`;
    }
  }

  // Fallback para vírgula separadora sem espaço "-5.08921,-42.8016"
  const commaPair = /^\s*([-+]?\d+(?:\.\d+)?)\s*[,;]\s*([-+]?\d+(?:\.\d+)?)\s*$/.exec(input);
  if (commaPair) {
    const n1 = Number(commaPair[1]);
    const n2 = Number(commaPair[2]);
    if (!Number.isNaN(n1) && !Number.isNaN(n2) && Math.abs(n1) <= 90 && Math.abs(n2) <= 180) {
      return `${decimalCoordToGMS(n1, 'lat')}  ${decimalCoordToGMS(n2, 'lon')}`;
    }
  }

  const single = Number(input.replace(',', '.'));
  if (!Number.isNaN(single) && Math.abs(single) <= 180) {
    return decimalCoordToGMS(single, Math.abs(single) <= 35 ? 'lat' : 'lon');
  }

  return input;
}

export function normalizeSearchText(value: string): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function shiftDateBR(dateStr: string, deltaDays: number): string {
  const normalized = normalizeDateBR(dateStr);
  if (!isValidDateBR(normalized)) {
    return formatTodayBR();
  }
  const [dd, mm, yyyy] = normalized.split('/').map(Number);
  const dt = new Date(yyyy, mm - 1, dd);
  dt.setDate(dt.getDate() + deltaDays);
  const d = String(dt.getDate()).padStart(2, '0');
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const y = dt.getFullYear();
  return `${d}/${m}/${y}`;
}

const MESES_PT = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

export function dataPorExtenso(dateStr: string): string {
  if (!isValidDateBR(dateStr)) return dateStr || '';
  const [dd, mm, yyyy] = dateStr.split('/').map(Number);
  const diaStr = dd === 1 ? '1º' : String(dd).padStart(2, '0');
  const mesNome = MESES_PT[mm - 1] || '';
  return `${diaStr} de ${mesNome} de ${yyyy}`;
}

export function formatCurrencyBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function calculateObjetosTotals(objetos: Objeto[]): {
  valorTotal: number;
  depreciacaoTotal: number;
  valorFinal: number;
} {
  let valorTotal = 0;
  let depreciacaoTotal = 0;
  for (const obj of objetos) {
    const bruto = (Number(obj.quantidade) || 0) * (Number(obj.valor) || 0);
    const dep = bruto * ((Number(obj.depreciacao) || 0) / 100);
    valorTotal += bruto;
    depreciacaoTotal += dep;
  }
  return {
    valorTotal,
    depreciacaoTotal,
    valorFinal: Math.max(0, valorTotal - depreciacaoTotal),
  };
}

const PREPOSITIONS = new Set([
  'de',
  'da',
  'do',
  'dos',
  'das',
  'e',
  'em',
  'no',
  'na',
  'nos',
  'nas',
  'para',
  'por',
  'com',
  'a',
  'o',
  'as',
  'os',
  'ao',
  'à',
]);

export function formatTitleCasePT(input: string): string {
  if (!input) return '';
  return input
    .toLowerCase()
    .split(/(\s+)/)
    .map((token, idx) => {
      if (!token.trim()) return token;
      if (idx > 0 && PREPOSITIONS.has(token)) {
        return token;
      }
      return token.charAt(0).toUpperCase() + token.slice(1);
    })
    .join('');
}

const UNIDADES = [
  '',
  'um',
  'dois',
  'três',
  'quatro',
  'cinco',
  'seis',
  'sete',
  'oito',
  'nove',
  'dez',
  'onze',
  'doze',
  'treze',
  'quatorze',
  'quinze',
  'dezesseis',
  'dezessete',
  'dezoito',
  'dezenove',
];

const DEZENAS = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];

const CENTENAS = [
  '',
  'cento',
  'duzentos',
  'trezentos',
  'quatrocentos',
  'quinhentos',
  'seiscentos',
  'setecentos',
  'oitocentos',
  'novecentos',
];

function inteiroAte999(n: number): string {
  if (n === 0) return '';
  if (n === 100) return 'cem';
  const c = Math.floor(n / 100);
  const resto = n % 100;
  const parts: string[] = [];
  if (c > 0) parts.push(CENTENAS[c]);
  if (resto > 0) {
    if (resto < 20) {
      parts.push(UNIDADES[resto]);
    } else {
      const d = Math.floor(resto / 10);
      const u = resto % 10;
      if (u > 0) {
        parts.push(`${DEZENAS[d]} e ${UNIDADES[u]}`);
      } else {
        parts.push(DEZENAS[d]);
      }
    }
  }
  return parts.join(' e ');
}

export function numeroInteiroPorExtenso(n: number): string {
  const num = Math.floor(Math.abs(n));
  if (num === 0) return 'zero';

  const milhoes = Math.floor(num / 1_000_000);
  const milhares = Math.floor((num % 1_000_000) / 1000);
  const unidades = num % 1000;

  const blocos: string[] = [];
  if (milhoes > 0) {
    blocos.push(`${inteiroAte999(milhoes)} ${milhoes === 1 ? 'milhão' : 'milhões'}`);
  }
  if (milhares > 0) {
    if (milhares === 1) {
      blocos.push('mil');
    } else {
      blocos.push(`${inteiroAte999(milhares)} mil`);
    }
  }
  if (unidades > 0) {
    blocos.push(inteiroAte999(unidades));
  }

  if (blocos.length === 1) return blocos[0];
  if (blocos.length === 2 && unidades > 0 && (unidades < 100 || unidades % 100 === 0)) {
    return `${blocos[0]} e ${blocos[1]}`;
  }
  return blocos.join(', ');
}

const UNIDADES_FEM = [
  '',
  'uma',
  'duas',
  'três',
  'quatro',
  'cinco',
  'seis',
  'sete',
  'oito',
  'nove',
  'dez',
  'onze',
  'doze',
  'treze',
  'quatorze',
  'quinze',
  'dezesseis',
  'dezessete',
  'dezoito',
  'dezenove',
];

const CENTENAS_FEM = [
  '',
  'cento',
  'duzentas',
  'trezentas',
  'quatrocentas',
  'quinhentas',
  'seiscentas',
  'setecentas',
  'oitocentas',
  'novecentas',
];

function inteiroAte999Genero(n: number, genero: 'm' | 'f'): string {
  if (genero === 'm') return inteiroAte999(n);
  if (n === 0) return '';
  if (n === 100) return 'cem';
  const c = Math.floor(n / 100);
  const resto = n % 100;
  const parts: string[] = [];
  if (c > 0) parts.push(CENTENAS_FEM[c]);
  if (resto > 0) {
    if (resto < 20) {
      parts.push(UNIDADES_FEM[resto]);
    } else {
      const d = Math.floor(resto / 10);
      const u = resto % 10;
      if (u > 0) {
        parts.push(`${DEZENAS[d]} e ${UNIDADES_FEM[u]}`);
      } else {
        parts.push(DEZENAS[d]);
      }
    }
  }
  return parts.join(' e ');
}

export function numeroInteiroPorExtensoGenero(n: number, genero: 'm' | 'f'): string {
  if (genero === 'm') return numeroInteiroPorExtenso(n);
  const num = Math.floor(Math.abs(n));
  if (num === 0) return 'zero';

  const milhoes = Math.floor(num / 1_000_000);
  const milhares = Math.floor((num % 1_000_000) / 1000);
  const unidades = num % 1000;

  const blocos: string[] = [];
  if (milhoes > 0) {
    blocos.push(`${inteiroAte999(milhoes)} ${milhoes === 1 ? 'milhão' : 'milhões'}`);
  }
  if (milhares > 0) {
    if (milhares === 1) {
      blocos.push('mil');
    } else {
      blocos.push(`${inteiroAte999(milhares)} mil`);
    }
  }
  if (unidades > 0) {
    blocos.push(inteiroAte999Genero(unidades, 'f'));
  }

  if (blocos.length === 1) return blocos[0];
  if (blocos.length === 2 && unidades > 0 && (unidades < 100 || unidades % 100 === 0)) {
    return `${blocos[0]} e ${blocos[1]}`;
  }
  return blocos.join(', ');
}

const ORDINAIS_MASC = [
  '',
  'primeiro',
  'segundo',
  'terceiro',
  'quarto',
  'quinto',
  'sexto',
  'sétimo',
  'oitavo',
  'nono',
  'décimo',
  'décimo primeiro',
  'décimo segundo',
  'décimo terceiro',
  'décimo quarto',
  'décimo quinto',
  'décimo sexto',
  'décimo sétimo',
  'décimo oitavo',
  'décimo nono',
  'vigésimo',
];

export function ordinalPorExtenso(n: number): string {
  const num = Math.floor(Math.abs(n));
  if (num >= 1 && num < ORDINAIS_MASC.length) {
    return ORDINAIS_MASC[num];
  }
  return `${num}º`;
}

const UNIT_LABELS: Record<string, [string, string]> = {
  m: ['metro', 'metros'],
  km: ['quilômetro', 'quilômetros'],
  cm: ['centímetro', 'centímetros'],
  mm: ['milímetro', 'milímetros'],
  l: ['litro', 'litros'],
  kg: ['quilograma', 'quilogramas'],
  g: ['grama', 'gramas'],
  kgf: ['quilograma-força', 'quilogramas-força'],
  grf: ['grama-força', 'gramas-força'],
};

export function valorPorExtenso(rawNumeric: string, unit: string = ''): string {
  const normalized = rawNumeric.replace(/\./g, '').replace(',', '.');
  const num = Number(normalized);
  if (Number.isNaN(num)) return rawNumeric;

  const cleanUnit = unit.trim();
  const lowerUnit = cleanUnit.toLowerCase();

  if (cleanUnit === 'R$' || lowerUnit === 'r$') {
    const reais = Math.floor(num);
    const centavos = Math.round((num - reais) * 100);
    const parts: string[] = [];
    if (reais > 0) {
      parts.push(`${numeroInteiroPorExtenso(reais)} ${reais === 1 ? 'real' : 'reais'}`);
    }
    if (centavos > 0) {
      parts.push(`${numeroInteiroPorExtenso(centavos)} ${centavos === 1 ? 'centavo' : 'centavos'}`);
    }
    if (parts.length === 0) return 'zero real';
    return `${formatCurrencyBRL(num)} (${parts.join(' e ')})`;
  }

  const inteiro = Math.floor(num);
  const decimalStr = normalized.includes('.') ? normalized.split('.')[1] : '';
  const unitNames = UNIT_LABELS[lowerUnit];

  let ext = numeroInteiroPorExtenso(inteiro);
  if (decimalStr && Number(decimalStr) > 0) {
    const decVal = Number(decimalStr);
    ext += ` vírgula ${numeroInteiroPorExtenso(decVal)}`;
  }

  if (unitNames) {
    const label = Math.abs(num) === 1 ? unitNames[0] : unitNames[1];
    return `${rawNumeric.trim()} ${cleanUnit} (${ext} ${label})`;
  }

  return `${rawNumeric.trim()} (${ext})`;
}

/**
 * Replicates the Java F3 behavior at cursor position:
 * - Converts tokens like `V1`, `V2` into `V1 (Automóvel Fiat Argo, placa PIQ4E21)`
 * - Converts currency `R$ 1500,50` or `1500,50R$` or `25,4m` / `12km` / `45` into extenso form
 */
export function processF3AtCursor(
  text: string,
  cursorPos: number,
  veiculos: Veiculo[]
): { nextText: string; nextCursor: number; matched: boolean } {
  const safeCursor = Math.max(0, Math.min(cursorPos, text.length));
  let start = safeCursor;
  while (start > 0 && !/\s/.test(text[start - 1])) {
    start--;
  }
  let end = safeCursor;
  while (end < text.length && !/\s/.test(text[end])) {
    end++;
  }

  const token = text.slice(start, end);
  if (!token) {
    return { nextText: text, nextCursor: safeCursor, matched: false };
  }

  // Check V1, V2, ...
  const vMatch = /^V(\d+)$/i.exec(token);
  if (vMatch) {
    const idx = Number(vMatch[1]) - 1;
    const veic = veiculos[idx];
    if (veic) {
      const expanded = `V${idx + 1} (${[veic.tipo, veic.descricao].filter(Boolean).join(' ')}${
        veic.placa ? `, placa ${veic.placa}` : ''
      })`;
      const nextText = text.slice(0, start) + expanded + text.slice(end);
      return { nextText, nextCursor: start + expanded.length, matched: true };
    }
  }

  // Check R$1234,56 or 1234,56R$ or 1234,56cm
  const cleanPunctuation = token.replace(/[.;:!?]+$/, '');
  const trailingPunct = token.slice(cleanPunctuation.length);

  const currencyPrefixMatch = /^R\$(\d+(?:[.,]\d+)?)$/i.exec(cleanPunctuation);
  if (currencyPrefixMatch) {
    const expanded = valorPorExtenso(currencyPrefixMatch[1], 'R$') + trailingPunct;
    const nextText = text.slice(0, start) + expanded + text.slice(end);
    return { nextText, nextCursor: start + expanded.length, matched: true };
  }

  const numUnitMatch = /^(\d+(?:[.,]\d+)?)(R\$|km|cm|mm|kgf|grf|kg|m|l|g)?$/i.exec(cleanPunctuation);
  if (numUnitMatch) {
    const [, numPart, unitPart = ''] = numUnitMatch;
    const expanded = valorPorExtenso(numPart, unitPart) + trailingPunct;
    const nextText = text.slice(0, start) + expanded + text.slice(end);
    return { nextText, nextCursor: start + expanded.length, matched: true };
  }

  return { nextText: text, nextCursor: safeCursor, matched: false };
}

export interface TagResolutionResult {
  resolvedText: string;
  pendingTags: string[];
}

export function findUnresolvedTags(text: string): string[] {
  const matches = text.match(/<[^<>\n]+>/g) || [];
  return Array.from(new Set(matches));
}

export function resolveKnownTags(
  rawText: string,
  params: {
    demanda: Demanda;
    usuario: Usuario;
    db: ForensicDatabase;
  }
): TagResolutionResult {
  const { demanda, usuario, db } = params;
  const tipo = db.tipos.find((t) => t.codTipo === demanda.tipo);
  const delegado = db.delegados.find((d) => d.coddelegado === demanda.delegado);
  const delegReq = db.delegacias.find((d) => d.coddelegacia === demanda.delegRequisitante);
  const delegLaudo = db.delegacias.find((d) => d.coddelegacia === demanda.delegLaudo);
  const doc = db.documentos.find((d) => d.coddocumento === demanda.tipodoc);
  const proc = db.procedimentos.find((p) => p.codprocedimento === demanda.tipoproc);

  const objetosDemanda = db.objetos.filter((o) => o.demanda === demanda.demanda);
  const objTotals = calculateObjetosTotals(objetosDemanda);

  const veiculosDemanda = db.veiculos.filter((v) => v.demandaveiculo === demanda.demanda);
  const v1 = veiculosDemanda[0];

  const dtFinalizacao = demanda.dtEntrega || formatTodayBR();

  const tagMap: Record<string, string> = {
    '<demanda>': demanda.demanda,
    '<tipodemanda>': tipo?.descricao || '',
    '<endereco>': demanda.endereco || '',
    '<bairro>': demanda.bairro || '',
    '<numero>': demanda.numero || '',
    '<delegado>': delegado?.nomeDelegado || '',
    '<artigodelegado>': delegado?.artigodelegado || 'o',
    '<delegrequistante>': delegReq?.nomedelegacia || '',
    '<artigodelegrequistante>': delegReq?.artigo || 'a',
    '<artigodelegaciarequisitante>': delegReq?.artigo || 'a',
    '<deleglaudo>': delegLaudo?.nomedelegacia || '',
    '<artigodeleglaudo>': delegLaudo?.artigo || 'a',
    '<documento>': doc?.nomedocumento || '',
    '<numdocumento>': demanda.documento || '',
    '<procedimento>': proc?.nomeprocedimento || '',
    '<numprocedimento>': demanda.procedimento || '',
    '<dtdocumento>': demanda.dtdocumento || '',
    '<dtdocumentodt>': dataPorExtenso(demanda.dtdocumento),
    '<dtatendimento>': demanda.dtatendimento || '',
    '<dtatendimentodt>': dataPorExtenso(demanda.dtatendimento),
    '<horapericia>': demanda.horaPericia || '',
    '<coordenadas>': demanda.coordenadas || '',
    '<dtrecebimento>': demanda.dtrecebimento || '',
    '<dtrecebimentodt>': dataPorExtenso(demanda.dtrecebimento),
    '<dtfinalizacao>': dtFinalizacao,
    '<dtfinalizacaodt>': dataPorExtenso(dtFinalizacao),
    '<observacao>': demanda.observacao || '',
    '<perito>': usuario.nomeUsuario,
    '<cargoperito>': usuario.cargoUsuario,
    '<artigoperito>': usuario.artigoUsuario,
    '<matricula>': usuario.codUsuario,
    '<valortotal>': formatCurrencyBRL(objTotals.valorTotal),
    '<depreciacaototal>': formatCurrencyBRL(objTotals.depreciacaoTotal),
    '<valorfinal>': formatCurrencyBRL(objTotals.valorFinal),
    '<vtipo>': v1?.tipo || '',
    '<vdescricao>': v1?.descricao || '',
    '<vobservacao>': v1?.observacoes || '',
    '<vplaca>': v1?.placa || '',
    '<vcidade>': v1?.cidadeplaca || '',
    '<vestado>': v1?.estadoplaca || '',
    '<vproprietario>': v1?.proprietario || '',
    '<vcondutor>': v1?.condutor || '',
    '<vcnh>': v1?.registro || '',
    '<vcor>': v1?.cor || '',
  };

  let resolvedText = rawText;
  for (const [tag, value] of Object.entries(tagMap)) {
    resolvedText = resolvedText.split(tag).join(value);
  }

  return {
    resolvedText,
    pendingTags: findUnresolvedTags(resolvedText),
  };
}

export function extractQuestionsFromText(raw: string): string[] {
  const matches = raw.match(/[^.!?\n]+\?/g) || [];
  return matches.map((m) => m.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

export function isItemVeiculos(numitem: number): boolean {
  return numitem >= 250 && numitem <= 299;
}

export function isItemObjetos(numitem: number): boolean {
  return numitem >= 500 && numitem <= 549;
}

export function isItemDanos(numitem: number): boolean {
  return numitem >= 650 && numitem <= 674;
}

export function getModalityLabel(modalidade: Demanda['modalidade']): string {
  switch (modalidade) {
    case 'it':
      return 'Informação Técnica';
    case 'errata':
      return 'Errata';
    default:
      return 'Laudo Pericial';
  }
}

export function buildDefaultItemsForDemanda(params: {
  demandaCode: string;
  tipoId: number;
  modalidade?: string;
  relTipoItens: RelTipoItem[];
  tipoItens?: TipoItem[];
  allocateId: () => number;
}): DemandaItem[] {
  const {
    demandaCode,
    tipoId,
    modalidade = 'laudo',
    relTipoItens,
    tipoItens = [],
    allocateId,
  } = params;

  if (modalidade !== 'laudo') {
    return [
      {
        id: allocateId(),
        demanda: demandaCode,
        codTipo: Number(tipoId) || 0,
        numitem: 900,
        numerador: '1.',
        editavel: true,
        ordem: 1,
        descricao: '',
      },
    ];
  }

  const templateItems = relTipoItens
    .filter((r) => Number(r.codTipo) === Number(tipoId))
    .sort((a, b) => compareNumerador(a.numerador, b.numerador));

  if (templateItems.length > 0) {
    return templateItems.map((item, idx) => ({
      id: allocateId(),
      demanda: demandaCode,
      codTipo: Number(tipoId) || 0,
      numitem: Number(item.numitem),
      numerador: item.numerador || `${idx + 1}.`,
      editavel: item.editavel ?? true,
      ordem: idx + 1,
      descricao: '',
    }));
  }

  const preferredFallbackOrder: Array<{ numitem: number; editavel: boolean }> = [
    { numitem: 1, editavel: false },
    { numitem: 2, editavel: true },
    { numitem: 10, editavel: true },
    { numitem: 800, editavel: false },
    { numitem: 850, editavel: true },
  ];
  const availableCodes = new Set(tipoItens.map((ti) => Number(ti.codItem)));
  const fallbackList = preferredFallbackOrder.filter((f) => availableCodes.has(f.numitem));

  if (fallbackList.length > 0) {
    return fallbackList.map((f, idx) => ({
      id: allocateId(),
      demanda: demandaCode,
      codTipo: Number(tipoId) || 0,
      numitem: f.numitem,
      numerador: `${idx + 1}.`,
      editavel: f.editavel,
      ordem: idx + 1,
      descricao: '',
    }));
  }

  const firstItemCode = Number(tipoItens[0]?.codItem) || 900;
  return [
    {
      id: allocateId(),
      demanda: demandaCode,
      codTipo: Number(tipoId) || 0,
      numitem: firstItemCode,
      numerador: '1.',
      editavel: true,
      ordem: 1,
      descricao: '',
    },
  ];
}
