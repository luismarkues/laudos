import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  ImageRun,
  LineRuleType,
  Packer,
  PageNumber,
  Paragraph,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TabStopPosition,
  TabStopType,
  TextRun,
  VerticalAlignTable,
  WidthType,
  convertMillimetersToTwip,
} from 'docx';
import type {
  Demanda,
  DemandaPergunta,
  ForensicDatabase,
  GaleriaFoto,
  Objeto,
  Usuario,
  Veiculo,
} from '../types/forensic';
import {
  buildDefaultItemsForDemanda,
  calculateObjetosTotals,
  compareNumerador,
  dataPorExtenso,
  formatCurrencyBRL,
  formatTodayBR,
  isItemObjetos,
  isItemVeiculos,
  normalizeDemandaCode,
  numeroInteiroPorExtensoGenero,
  ordinalPorExtenso,
  resolveKnownTags,
} from './forensicUtils';

export const BRASAO_ASSET_URL = '/assets/aistudio/image_ae7dcb97.png';
export const RODAPE_ASSINATURA_URL = '/assets/aistudio/rodape_assinatura_digital_amplo.png';
export const DIGITAL_VERIFICATION_URL = '';

export const OFFICIAL_DOCUMENT_TITLES = [
  'LAUDO DE EXAME PERICIAL',
  'INFORMAÇÃO TÉCNICA',
  'LAUDO DE EXAME PERICIAL COMPLEMENTAR',
  'INFORMAÇÃO TÉCNICA DE EXAME COMPLEMENTAR',
  'LAUDO DE EXAME PRELIMINAR',
  'RELATÓRIO TÉCNICO',
] as const;

export type OfficialDocumentTitle = (typeof OFFICIAL_DOCUMENT_TITLES)[number];

export type SignatureMode = 'digital' | 'impresso';

export interface SegundoPeritoInfo {
  nome: string;
  cargo: string;
  matricula: string;
}

export interface ReportFormatOptions {
  docTitle?: OfficialDocumentTitle;
  signatureMode?: SignatureMode;
  ocorrencia?: string;
  protocolo?: string;
  laudoNumero?: string;
  totalPagesOverride?: number | null;
  apendicesPages?: number[];
  anexosPages?: number[];
  useCompactPreambulo?: boolean;
  compactTipoServico?: string;
  compactLocalColeta?: string;
  compactDataHoraColeta?: string;
  compactDataHoraExame?: string;
  segundoPerito?: SegundoPeritoInfo | null;
  dataRedacao?: string;
}

export interface ReportTextSpan {
  text: string;
  bold?: boolean;
  italic?: boolean;
}

export type ReportContentBlock =
  | { kind: 'paragraph'; spans: ReportTextSpan[]; text: string; noIndent?: boolean }
  | { kind: 'figure'; figNum: number; foto: GaleriaFoto };

export interface ReportSectionBlock {
  numerador?: string;
  titulo: string;
  editavel: boolean;
  blocks: ReportContentBlock[];
  hasObjetosTable?: boolean;
  hasVeiculosSection?: boolean;
  hasQuesitosList?: boolean;
}

export function sectionHasBodyContent(
  section: ReportSectionBlock,
  report: Pick<BuiltForensicReport, 'veiculos' | 'objetos' | 'quesitos'>
): boolean {
  return (
    section.blocks.length > 0 ||
    Boolean(section.hasVeiculosSection && report.veiculos.length > 0) ||
    Boolean(section.hasObjetosTable && report.objetos.length > 0) ||
    Boolean(section.hasQuesitosList && report.quesitos.length > 0)
  );
}

export function shouldInsertBlankParagraphAfterSection(
  section: ReportSectionBlock,
  nextSection: ReportSectionBlock | undefined,
  report: Pick<BuiltForensicReport, 'veiculos' | 'objetos' | 'quesitos'>
): boolean {
  if (!sectionHasBodyContent(section, report)) {
    return false;
  }
  if (!nextSection) {
    return true;
  }
  if (!section.editavel && !nextSection.editavel) {
    return false;
  }
  return true;
}

export interface SignatureEntry {
  nome: string;
  cargo: string;
  matricula: string;
}

export interface BuiltForensicReport {
  docTitle: OfficialDocumentTitle;
  setorLine: string;
  originLine: string;
  runningHeaderLeft: string;
  institutionalLines: string[];
  preambuloBlocks: ReportContentBlock[];
  isCompactPreambulo: boolean;
  sections: ReportSectionBlock[];
  objetos: Objeto[];
  objetosTotals: { valorTotal: number; depreciacaoTotal: number; valorFinal: number };
  veiculos: Array<Veiculo & { danos: string[] }>;
  quesitos: DemandaPergunta[];
  quesitosIntro: string;
  fechoText: string;
  estimatedPages: number;
  resolvedPagesCount: number;
  signatureMode: SignatureMode;
  signatures: SignatureEntry[];
  digitalFooterText: string;
  demandaCode: string;
  filename: string;
  optionsUsed: Required<
    Pick<
      ReportFormatOptions,
      | 'docTitle'
      | 'signatureMode'
      | 'ocorrencia'
      | 'protocolo'
      | 'laudoNumero'
      | 'apendicesPages'
      | 'anexosPages'
      | 'useCompactPreambulo'
      | 'compactTipoServico'
      | 'compactLocalColeta'
      | 'compactDataHoraColeta'
      | 'compactDataHoraExame'
      | 'dataRedacao'
    >
  > & {
    totalPagesOverride: number | null;
    segundoPerito: SegundoPeritoInfo | null;
  };
}

const FOREIGN_TERMS = [
  'ipsissimis verbis',
  'in loco',
  'post mortem',
  'ante mortem',
  'peri mortem',
  'modus operandi',
  'corpus delicti',
  'ipis litteris',
  'ipsissima verba',
  'lato sensu',
  'stricto sensu',
  'status quo',
  'a priori',
  'a posteriori',
  'sub judice',
  'habeas corpus',
  'de cujus',
  'cui bono',
  'ad hoc',
  'data venia',
  'ex officio',
  'onus probandi',
  'per se',
  'in dubio pro reo',
  'fumus boni iuris',
  'periculum in mora',
  'ab initio',
  'in situ',
  'in vitro',
  'in vivo',
  'animus necandi',
  'animus laedendi',
  'animus furandi',
  'pen drive',
  'sim card',
  'print screen',
  'off-line',
  'off-road',
  'pick-up',
  'check-up',
  'wi-fi',
  'e-mail',
  'airbags',
  'airbag',
  'smartphones',
  'smartphone',
  'notebooks',
  'notebook',
  'tablets',
  'tablet',
  'desktops',
  'desktop',
  'laptops',
  'laptop',
  'pendrives',
  'pendrive',
  'softwares',
  'software',
  'hardwares',
  'hardware',
  'websites',
  'website',
  'backups',
  'backup',
  'downloads',
  'download',
  'uploads',
  'upload',
  'bluetooth',
  'wireless',
  'hotspot',
  'offline',
  'online',
  'scanner',
  'scanners',
  'drones',
  'drone',
  'pixels',
  'pixel',
  'frames',
  'frame',
  'layout',
  'checkup',
  'pickup',
  'sedan',
  'hatch',
  'scooter',
  'design',
  'feedback',
  'know-how',
  'compliance',
  'hashes',
  'hash',
  'chips',
  'chip',
  'login',
  'logout',
  'reset',
  'spray',
  'laser',
  'flash',
  'zoom',
  'wifi',
  'email',
  'links',
  'link',
  'site',
  'sites',
  'kit',
  'kits',
  'log',
  'logs',
  'abs',
  'gps',
  'ssd',
  'dvr',
  'nvr',
  'suv',
  'dvd',
  'cd',
  'hd',
];

const FOREIGN_TERMS_REGEX = new RegExp(
  `\\b(${FOREIGN_TERMS.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`,
  'gi'
);

export function tokenizeForeignWords(
  text: string,
  baseBold = false
): ReportTextSpan[] {
  if (!text) return [];
  const spans: ReportTextSpan[] = [];
  let lastIndex = 0;
  FOREIGN_TERMS_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = FOREIGN_TERMS_REGEX.exec(text)) !== null) {
    if (match.index > lastIndex) {
      spans.push({
        text: text.slice(lastIndex, match.index),
        bold: baseBold || undefined,
      });
    }
    spans.push({
      text: match[0],
      bold: baseBold || undefined,
      italic: true,
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    spans.push({
      text: text.slice(lastIndex),
      bold: baseBold || undefined,
    });
  }

  return spans;
}

function splitBoldPhrase(
  text: string,
  phraseToBold: string
): ReportTextSpan[] {
  if (!phraseToBold.trim()) {
    return tokenizeForeignWords(text, false);
  }
  const escaped = phraseToBold.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);
  const spans: ReportTextSpan[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (!part) continue;
    const isMatch = i % 2 === 1;
    spans.push(...tokenizeForeignWords(part, isMatch));
  }
  return spans;
}

function parseParagraphsAndFigures(
  text: string,
  fotoById: Map<number, { foto: GaleriaFoto; figNum: number }>,
  referencedIds: Set<number>,
  boldPhrase = ''
): ReportContentBlock[] {
  const blocks: ReportContentBlock[] = [];
  const lines = text.split(/\n+/);

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const tokenRegex = /(?:\[FIGURA:(\d+)\]|<figura:(\d+)>)/gi;
    let lastIdx = 0;
    let textBuffer = '';
    let match: RegExpExecArray | null;
    const inlineFigures: Array<{ foto: GaleriaFoto; figNum: number }> = [];

    while ((match = tokenRegex.exec(trimmed)) !== null) {
      const id = Number(match[1] || match[2]);
      textBuffer += trimmed.slice(lastIdx, match.index);
      const entry = fotoById.get(id);
      if (entry) {
        referencedIds.add(id);
        inlineFigures.push(entry);
        if (!/Figura\s+\d+\s*$/i.test(textBuffer.trim())) {
          textBuffer += `Figura ${entry.figNum}`;
        }
      }
      lastIdx = match.index + match[0].length;
    }

    textBuffer += trimmed.slice(lastIdx);
    const cleanedText = textBuffer.replace(/\s+\)/g, ')').trim();
    if (cleanedText) {
      blocks.push({
        kind: 'paragraph',
        text: cleanedText,
        spans: boldPhrase ? splitBoldPhrase(cleanedText, boldPhrase) : tokenizeForeignWords(cleanedText),
      });
    }
    for (const fig of inlineFigures) {
      blocks.push({ kind: 'figure', figNum: fig.figNum, foto: fig.foto });
    }
  }

  return blocks;
}

export function defaultDocTitleForDemanda(demanda: Demanda): OfficialDocumentTitle {
  if (demanda.modalidade === 'it') return 'INFORMAÇÃO TÉCNICA';
  return 'LAUDO DE EXAME PERICIAL';
}

export function supportsCompactPreambulo(title: OfficialDocumentTitle): boolean {
  return (
    title === 'LAUDO DE EXAME PERICIAL COMPLEMENTAR' ||
    title === 'INFORMAÇÃO TÉCNICA DE EXAME COMPLEMENTAR' ||
    title === 'LAUDO DE EXAME PRELIMINAR' ||
    title === 'RELATÓRIO TÉCNICO'
  );
}

function buildOfficialPreambuloText(params: {
  demanda: Demanda;
  usuario: Usuario;
  db: ForensicDatabase;
}): { fullText: string; examName: string } {
  const { demanda, usuario, db } = params;
  const tipo = db.tipos.find((t) => t.codTipo === demanda.tipo);
  const delegReq = db.delegacias.find((d) => d.coddelegacia === demanda.delegRequisitante);
  const delegado = db.delegados.find((d) => d.coddelegado === demanda.delegado);
  const cargoDelegado = db.cargos.find((c) => c.codCargo === delegado?.cargodelegado);
  const doc = db.documentos.find((d) => d.coddocumento === demanda.tipodoc);
  const proc = db.procedimentos.find((p) => p.codprocedimento === demanda.tipoproc);

  const dtReceb = dataPorExtenso(demanda.dtrecebimento || demanda.dtatendimento || formatTodayBR());
  const dtDoc = dataPorExtenso(demanda.dtdocumento || demanda.dtrecebimento || formatTodayBR());
  const prepOrgao = delegReq?.artigo === 'o' ? 'do' : 'da';
  const nomeOrgao = (delegReq?.nomedelegacia || 'ÓRGÃO REQUISITANTE').toUpperCase();
  const docNome = doc?.nomedocumento || 'Ofício';
  const numDoc = demanda.documento || 'S/N';
  const prepDelegado = delegado?.artigodelegado === 'a' ? 'pela' : 'pelo';
  const cargoDeleg = cargoDelegado?.nomeCargo || 'Delegado(a) de Polícia';
  const nomeDelegado = delegado?.nomeDelegado || 'Autoridade Requisitante';
  const examName = tipo?.descricao || 'Exame Pericial';
  const procNome = proc?.nomeprocedimento || 'Inquérito Policial';
  const numProc = demanda.procedimento || 'S/N';
  const artPerito = usuario.artigoUsuario === 'a' ? 'a' : 'o';
  const cargoPerito = usuario.cargoUsuario || 'Perito Criminal';
  const nomePerito = (usuario.nomeUsuario || 'PERITO CRIMINAL').toUpperCase();

  const fullText = `Em ${dtReceb}, no INSTITUTO DE CRIMINALÍSTICA do DEPARTAMENTO DE POLÍCIA TÉCNICO-CIENTÍFICA da POLÍCIA CIVIL DO ESTADO DO PIAUÍ, fora recebida solicitação ${prepOrgao} ${nomeOrgao}, formalizada por meio do ${docNome} nº ${numDoc}, datado de ${dtDoc}, recebido em ${dtReceb}, subscrito ${prepDelegado} ${cargoDeleg} ${nomeDelegado}, para proceder a ${examName}, no interesse do ${procNome} nº ${numProc}, demanda para a qual fora designado pela Direção ${artPerito} ${cargoPerito} ${nomePerito}, descrevendo com verdade e com todas as circunstâncias tudo quanto possa interessar.`;

  return { fullText, examName };
}

function shiftTopLevelNumerator(numerador: string): string {
  const match = /^(\d+)(\..*)?$/.exec(numerador.trim());
  if (!match) return numerador;
  const top = Number(match[1]);
  if (top <= 1) return numerador;
  return `${top - 1}${match[2] || '.'}`;
}

function describePageBreakdown(pagesList: number[], unitSingular: string, unitPlural: string): string {
  const parts = pagesList.map((pg, idx) => {
    const safePg = Math.max(1, Math.floor(pg || 1));
    const ord = ordinalPorExtenso(idx + 1);
    const pgExt = numeroInteiroPorExtensoGenero(safePg, 'f');
    const pgWord = safePg === 1 ? 'página' : 'páginas';
    return `o ${ord} com ${safePg} (${pgExt}) ${pgWord}`;
  });
  if (parts.length === 0) return '';
  if (parts.length === 1) return `sendo ${parts[0]}`;
  const head = parts.slice(0, -1).join(', ');
  const tail = parts[parts.length - 1];
  const count = pagesList.length;
  void unitSingular;
  void unitPlural;
  return `sendo ${head} e ${tail}`;
}

export function buildFechoText(params: {
  docTitle: OfficialDocumentTitle;
  dataRedacao: string;
  totalPages: number;
  apendicesPages: number[];
  anexosPages: number[];
}): string {
  const { docTitle, dataRedacao, totalPages, apendicesPages, anexosPages } = params;
  const dataExt = dataPorExtenso(dataRedacao || formatTodayBR());

  const isInfoTecnica =
    docTitle === 'INFORMAÇÃO TÉCNICA' || docTitle === 'INFORMAÇÃO TÉCNICA DE EXAME COMPLEMENTAR';
  if (isInfoTecnica) {
    return `Era o que tinha a informar. Relatado em ${dataExt}.`;
  }

  const safePages = Math.max(1, Math.floor(totalPages || 1));
  const pagesExt = numeroInteiroPorExtensoGenero(safePages, 'f');
  const pagesWord = safePages === 1 ? 'página' : 'páginas';
  const titleLower = docTitle.toLowerCase();

  let fecho = `Nada mais havendo a acrescentar, deu-se por findo em ${dataExt} o presente ${titleLower} que, redigido em ${safePages} (${pagesExt}) ${pagesWord}`;

  const hasAp = apendicesPages.length > 0;
  const hasAn = anexosPages.length > 0;

  if (hasAp) {
    const apCount = apendicesPages.length;
    const apExt = numeroInteiroPorExtensoGenero(apCount, 'm');
    const apWord = apCount === 1 ? 'apêndice' : 'apêndices';
    fecho += ` e ${apCount} (${apExt}) ${apWord}, ${describePageBreakdown(apendicesPages, 'apêndice', 'apêndices')}`;
  }

  if (hasAn) {
    const anCount = anexosPages.length;
    const anExt = numeroInteiroPorExtensoGenero(anCount, 'm');
    const anWord = anCount === 1 ? 'anexo' : 'anexos';
    fecho += `${hasAp ? '; e' : ' e'} ${anCount} (${anExt}) ${anWord}, ${describePageBreakdown(anexosPages, 'anexo', 'anexos')}`;
  }

  if (hasAp || hasAn) {
    fecho += ', lidos e achados conformes, segue assinado pelo seu relator.';
  } else {
    fecho += ', segue assinado pelo seu relator.';
  }

  return fecho;
}

function estimateReportPages(params: {
  preambuloBlocks: ReportContentBlock[];
  sections: ReportSectionBlock[];
  objetosCount: number;
  veiculosCount: number;
  quesitosCount: number;
}): number {
  let chars = 650; // institutional header + title + origin + fecho + signatures
  let figures = 0;

  for (const b of params.preambuloBlocks) {
    if (b.kind === 'paragraph') chars += b.text.length;
    else figures += 1;
  }
  for (const s of params.sections) {
    chars += s.titulo.length + 45;
    for (const b of s.blocks) {
      if (b.kind === 'paragraph') chars += b.text.length + 30;
      else figures += 1;
    }
  }
  chars += params.objetosCount * 140;
  chars += params.veiculosCount * 280;
  chars += params.quesitosCount * 220;

  const textPages = Math.ceil(chars / 2900);
  const figurePages = Math.ceil(figures / 2);
  return Math.max(1, textPages + Math.max(0, figurePages - (figures > 0 ? 1 : 0)));
}

export function buildForensicReport(params: {
  demanda: Demanda;
  usuario: Usuario;
  db: ForensicDatabase;
  options?: ReportFormatOptions;
}): BuiltForensicReport {
  const { demanda, usuario, db, options = {} } = params;
  const tipo = db.tipos.find((t) => t.codTipo === demanda.tipo);
  const setor = db.setores.find((s) => s.codsetor === (tipo?.setor || usuario.setorusuario));
  const proc = db.procedimentos.find((p) => p.codprocedimento === demanda.tipoproc);
  const doc = db.documentos.find((d) => d.coddocumento === demanda.tipodoc);

  const docTitle: OfficialDocumentTitle = options.docTitle || defaultDocTitleForDemanda(demanda);
  const signatureMode: SignatureMode = options.signatureMode || 'impresso';
  const useCompact = Boolean(options.useCompactPreambulo && supportsCompactPreambulo(docTitle));

  const ocorrencia = (options.ocorrencia ?? (demanda.procedimento || '')).trim();
  const protocolo = (options.protocolo ?? '').trim();
  const laudoNumero = (options.laudoNumero ?? '').trim();
  const apendicesPages = (options.apendicesPages || []).filter((n) => Number.isFinite(n) && n > 0);
  const anexosPages = (options.anexosPages || []).filter((n) => Number.isFinite(n) && n > 0);
  const dataRedacao = (options.dataRedacao || demanda.dtEntrega || formatTodayBR()).trim();

  const objetos = db.objetos.filter((o) => o.demanda === demanda.demanda);
  const objetosTotals = calculateObjetosTotals(objetos);

  const veiculosRaw = db.veiculos.filter((v) => v.demandaveiculo === demanda.demanda);
  const veiculos = veiculosRaw.map((v) => ({
    ...v,
    danos: db.danos.filter((d) => d.codVeiculo === v.ordemveiculo).map((d) => d.descDanos),
  }));

  const fotosCaso = db.galeriaFotos
    .filter((f) => f.demanda === demanda.demanda)
    .sort((a, b) => a.ordem - b.ordem || a.id - b.id);
  const fotoById = new Map<number, { foto: GaleriaFoto; figNum: number }>();
  fotosCaso.forEach((foto, idx) => {
    fotoById.set(foto.id, { foto, figNum: idx + 1 });
  });
  const referencedFotoIds = new Set<number>();

  const quesitos = db.demandaPerguntas
    .filter((q) => q.demanda === demanda.demanda)
    .sort((a, b) => a.ordem - b.ordem)
    .map((q) => ({
      ...q,
      descpergunta: resolveKnownTags(q.descpergunta, { demanda, usuario, db }).resolvedText,
      resposta: resolveKnownTags(q.resposta, { demanda, usuario, db }).resolvedText,
    }));

  const normDemCode = normalizeDemandaCode(demanda.demanda);
  const existingItens = db.demandaItens
    .filter(
      (i) =>
        i.demanda === demanda.demanda ||
        (normDemCode && normalizeDemandaCode(i.demanda) === normDemCode)
    )
    .sort((a, b) => compareNumerador(a.numerador, b.numerador) || a.ordem - b.ordem);
  let fallbackItemSeq = 1;
  const itens =
    existingItens.length > 0
      ? existingItens
      : buildDefaultItemsForDemanda({
          demandaCode: demanda.demanda,
          tipoId: demanda.tipo,
          modalidade: demanda.modalidade,
          relTipoItens: db.relTipoItens,
          tipoItens: db.tipoItens,
          allocateId: () => fallbackItemSeq++,
        });

  const institutionalLines = [
    'GOVERNO DO ESTADO DO PIAUÍ',
    'SECRETARIA DE SEGURANÇA PÚBLICA',
    'POLÍCIA CIVIL DO ESTADO DO PIAUÍ',
    'DEPARTAMENTO DE POLÍCIA TÉCNICO-CIENTÍFICA',
    'INSTITUTO DE CRIMINALÍSTICA',
  ];

  const setorLine = `(${(setor?.descsetor || 'CRIMINALÍSTICA').toUpperCase()})`;

  // 3.2: DEMANDA X   PROCEDIMENTO/OCORRÊNCIA Y   PROTOCOLO Z   LAUDO Nº W
  const originParts: string[] = [`DEMANDA ${demanda.demanda}`];
  if (ocorrencia) {
    const procLabel = (proc?.nomeprocedimento || 'OCORRÊNCIA').toUpperCase();
    originParts.push(`${procLabel} ${ocorrencia.toUpperCase()}`);
  }
  if (protocolo) {
    originParts.push(`PROTOCOLO ${protocolo.toUpperCase()}`);
  }
  if (demanda.documento) {
    const docLabel = (doc?.nomedocumento || 'OFÍCIO').toUpperCase();
    originParts.push(`${docLabel} ${demanda.documento.toUpperCase()}`);
  }
  if (laudoNumero) {
    originParts.push(`LAUDO Nº ${laudoNumero.toUpperCase()}`);
  }
  const originLine = originParts.join('   ');
  const runningHeaderLeft = [`DEMANDA ${demanda.demanda}`, protocolo ? `PROTOCOLO ${protocolo.toUpperCase()}` : '']
    .filter(Boolean)
    .join('   ');

  // 3.3 / 3.4 Preamble
  const preambuloBlocks: ReportContentBlock[] = [];
  const item1 = itens.find((i) => i.numitem === 1);
  const examName = tipo?.descricao || 'Exame Pericial';

  const compactTipoServico = (options.compactTipoServico ?? examName).trim();
  const compactLocalColeta = (
    options.compactLocalColeta ??
    [demanda.endereco, demanda.numero ? `nº ${demanda.numero}` : '', demanda.bairro]
      .filter(Boolean)
      .join(', ')
  ).trim();
  const defaultCompactDataHora = [
    demanda.dtatendimento?.trim() || '',
    demanda.horaPericia?.trim() ? `às ${demanda.horaPericia.trim()}h` : '',
  ]
    .filter(Boolean)
    .join(', ');
  const compactDataHoraColeta = (options.compactDataHoraColeta ?? defaultCompactDataHora).trim();
  const compactDataHoraExame = (options.compactDataHoraExame ?? dataRedacao).trim();

  const appendBoundPhotosToBlocks = (
    item: { id: number; numerador: string },
    blocks: ReportContentBlock[]
  ) => {
    const itemNumNorm = (item.numerador || '').trim();
    const boundFotos = fotosCaso.filter(
      (f) =>
        !referencedFotoIds.has(f.id) &&
        (f.itemId === item.id ||
          (Boolean(f.itemNumerador) && Boolean(itemNumNorm) && f.itemNumerador?.trim() === itemNumNorm))
    );
    for (const foto of boundFotos) {
      referencedFotoIds.add(foto.id);
      blocks.push({
        kind: 'figure',
        figNum: fotoById.get(foto.id)?.figNum || 1,
        foto,
      });
    }
  };

  if (useCompact) {
    const compactRows: Array<[string, string]> = [
      ['Tipo de serviço:', compactTipoServico || examName],
      ['Local do exame / coleta:', compactLocalColeta || 'Conforme registros da demanda'],
      ...(demanda.coordenadas?.trim()
        ? ([['Coordenadas geográficas:', demanda.coordenadas.trim()]] as Array<[string, string]>)
        : []),
      ['Data / hora da coleta / atendimento:', compactDataHoraColeta || 'Não informada'],
      ['Data do exame / análise:', compactDataHoraExame || dataRedacao],
      ['Perito responsável:', `${usuario.cargoUsuario} ${usuario.nomeUsuario}`],
    ];
    for (const [label, val] of compactRows) {
      const full = `${label} ${val}`;
      preambuloBlocks.push({
        kind: 'paragraph',
        text: full,
        noIndent: true,
        spans: [{ text: label, bold: true }, { text: ' ' }, ...tokenizeForeignWords(val)],
      });
    }
  } else {
    let customText = '';
    if (item1 && item1.descricao.trim()) {
      const resolvedItem1 = resolveKnownTags(item1.descricao, { demanda, usuario, db }).resolvedText.trim();
      const resolvedIntro = resolveKnownTags(usuario.introducao || '', { demanda, usuario, db }).resolvedText.trim();
      if (resolvedItem1 && resolvedItem1 !== resolvedIntro) {
        customText = resolvedItem1;
      }
    }

    if (customText) {
      preambuloBlocks.push(
        ...parseParagraphsAndFigures(customText, fotoById, referencedFotoIds, examName)
      );
    } else {
      const { fullText, examName: officialExamName } = buildOfficialPreambuloText({
        demanda,
        usuario,
        db,
      });
      preambuloBlocks.push({
        kind: 'paragraph',
        text: fullText,
        spans: splitBoldPhrase(fullText, officialExamName),
      });
    }
    if (item1) {
      appendBoundPhotosToBlocks(item1, preambuloBlocks);
    }
  }

  const sections: ReportSectionBlock[] = [];
  const consumedPreambulo = !useCompact && Boolean(item1) && demanda.modalidade === 'laudo';
  const needsShiftFrom2 =
    consumedPreambulo &&
    itens.some((i) => i.numitem !== 1 && /^2(\.|$)/.test((i.numerador || '').trim()));

  let quesitosSection: ReportSectionBlock | null = null;

  if (demanda.modalidade !== 'laudo') {
    const combinedBlocks: ReportContentBlock[] = [];
    for (const i of itens) {
      const resolvedItem = resolveKnownTags(i.descricao, { demanda, usuario, db }).resolvedText.trim();
      if (resolvedItem) {
        combinedBlocks.push(...parseParagraphsAndFigures(resolvedItem, fotoById, referencedFotoIds));
      }
      appendBoundPhotosToBlocks(i, combinedBlocks);
    }

    if (combinedBlocks.length > 0) {
      sections.push({
        numerador: '1.',
        titulo: docTitle === 'INFORMAÇÃO TÉCNICA' ? 'DOS EXAMES E INFORMAÇÕES' : 'DESENVOLVIMENTO',
        editavel: true,
        blocks: combinedBlocks,
      });
    }
  } else {
    for (const item of itens) {
      // Item 1 was rendered as unheaded 3.3 preamble
      if (item.numitem === 1) continue;
      // 3.4 allows omitting Histórico (item 2) when compact preamble is selected
      if (useCompact && item.numitem === 2) continue;

      const cat = db.tipoItens.find((ti) => ti.codItem === item.numitem);
      const titulo = cat?.descitem || `Item ${item.numitem}`;

      // Regra 5.7 (Portaria nº 01/DPTC/2020): A seção DISCUSSÃO não deve ser inserida automaticamente;
      // só entra no laudo se houver redação explícita do Perito ou fotografia vinculada a ela.
      const isDiscussaoItem = /discuss[aã]o/i.test(titulo);
      const hasBoundPhotoForDiscussao = fotosCaso.some(
        (f) =>
          f.itemId === item.id ||
          (Boolean(f.itemNumerador) && f.itemNumerador?.trim() === item.numerador?.trim())
      );
      if (isDiscussaoItem && !item.descricao.trim() && !hasBoundPhotoForDiscussao) {
        continue;
      }

      let textToUse = item.descricao;
      if (!textToUse.trim()) {
        if (item.numitem === 2) {
          textToUse = tipo?.historico || usuario.historico;
        } else if (item.numitem === 850) {
          textToUse = usuario.conclusao;
        }
      }

      let resolved = resolveKnownTags(textToUse, { demanda, usuario, db }).resolvedText;

      // No Histórico (item 2), acrescenta horário da perícia / coordenadas geográficas caso preenchidos e não citados
      if (item.numitem === 2 && resolved.trim()) {
        const extraDetails: string[] = [];
        const hora = (demanda.horaPericia || '').trim();
        const coords = (demanda.coordenadas || '').trim();
        if (hora && !resolved.includes(hora)) {
          extraDetails.push(`atendimento pericial iniciado às ${hora}h`);
        }
        if (coords && !resolved.includes(coords)) {
          extraDetails.push(`coordenadas geográficas ${coords}`);
        }
        if (extraDetails.length > 0) {
          resolved = `${resolved.trim()}\nRegistros complementares de campo: ${extraDetails.join('; ')}.`;
        }
      }

      const blocks = parseParagraphsAndFigures(resolved, fotoById, referencedFotoIds);
      appendBoundPhotosToBlocks(item, blocks);

      const rawNum = (item.numerador || '').trim();
      const finalNum = needsShiftFrom2 && rawNum ? shiftTopLevelNumerator(rawNum) : rawNum;

      const builtSection: ReportSectionBlock = {
        numerador: finalNum || undefined,
        titulo: titulo.toUpperCase(),
        editavel: Boolean(item.editavel),
        blocks,
        hasObjetosTable: isItemObjetos(item.numitem) && objetos.length > 0,
        hasVeiculosSection: isItemVeiculos(item.numitem) && veiculos.length > 0,
        hasQuesitosList: item.numitem === 800 && quesitos.length > 0,
      };

      // 5.1: Quesitos must appear right AFTER Conclusão
      if (item.numitem === 800) {
        quesitosSection = builtSection;
      } else {
        sections.push(builtSection);
      }
    }
  }

  // Unreferenced photos appended before Quesitos/Fecho
  const unreferenced = fotosCaso.filter((f) => !referencedFotoIds.has(f.id));
  if (unreferenced.length > 0) {
    const annexBlocks: ReportContentBlock[] = [
      {
        kind: 'paragraph',
        text: 'Seguem abaixo os registros fotográficos complementares vinculados à demanda pericial, organizados com numeração de referência e legendas:',
        spans: tokenizeForeignWords(
          'Seguem abaixo os registros fotográficos complementares vinculados à demanda pericial, organizados com numeração de referência e legendas:'
        ),
      },
      ...unreferenced.map((foto): ReportContentBlock => ({
        kind: 'figure',
        figNum: fotoById.get(foto.id)?.figNum || 1,
        foto,
      })),
    ];

    sections.push({
      titulo: 'REGISTRO FOTOGRÁFICO',
      editavel: true,
      blocks: annexBlocks,
    });
  }

  // Re-attach Quesitos right after Conclusão (5.1)
  if (quesitosSection && (quesitosSection.blocks.length > 0 || quesitos.length > 0)) {
    sections.push(quesitosSection);
  } else if (!quesitosSection && quesitos.length > 0) {
    sections.push({
      titulo: 'RESPOSTA AOS QUESITOS',
      editavel: false,
      blocks: [],
      hasQuesitosList: true,
    });
  }

  const estimatedPages = estimateReportPages({
    preambuloBlocks,
    sections,
    objetosCount: objetos.length,
    veiculosCount: veiculos.length,
    quesitosCount: quesitos.length,
  });

  const resolvedPagesCount =
    options.totalPagesOverride && options.totalPagesOverride > 0
      ? Math.floor(options.totalPagesOverride)
      : estimatedPages;

  const fechoText = buildFechoText({
    docTitle,
    dataRedacao,
    totalPages: resolvedPagesCount,
    apendicesPages,
    anexosPages,
  });

  const signatures: SignatureEntry[] = [
    {
      nome: (usuario.nomeUsuario || 'PERITO CRIMINAL').toUpperCase(),
      cargo: (usuario.cargoUsuario || 'PERITO CRIMINAL').toUpperCase(),
      matricula: usuario.codUsuario || '',
    },
  ];

  if (options.segundoPerito && options.segundoPerito.nome.trim()) {
    signatures.push({
      nome: options.segundoPerito.nome.trim().toUpperCase(),
      cargo: (options.segundoPerito.cargo || 'PERITO CRIMINAL').trim().toUpperCase(),
      matricula: options.segundoPerito.matricula.trim(),
    });
  }

  const digitalFooterText = `Documento destinado à assinatura digital oficial (Medida Provisória nº 2.200-2/2001). Os elementos institucionais de autenticação e validação eletrônica devem ser aplicados pelo sistema oficial emissor quando da assinatura do documento referente à Demanda nº ${demanda.demanda}.`;

  const safeDemandaFilename = (demanda.demanda || 'laudo')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_');

  return {
    docTitle,
    setorLine,
    originLine,
    runningHeaderLeft,
    institutionalLines,
    preambuloBlocks,
    isCompactPreambulo: useCompact,
    sections,
    objetos,
    objetosTotals,
    veiculos,
    quesitos,
    quesitosIntro:
      'Assim, passa o perito a transcrever e a responder os quesitos formulados, da maneira como segue:',
    fechoText,
    estimatedPages,
    resolvedPagesCount,
    signatureMode,
    signatures,
    digitalFooterText,
    demandaCode: demanda.demanda,
    filename: `${safeDemandaFilename}.docx`,
    optionsUsed: {
      docTitle,
      signatureMode,
      ocorrencia,
      protocolo,
      laudoNumero,
      totalPagesOverride: options.totalPagesOverride ?? null,
      apendicesPages,
      anexosPages,
      useCompactPreambulo: useCompact,
      compactTipoServico,
      compactLocalColeta,
      compactDataHoraColeta,
      compactDataHoraExame,
      segundoPerito: options.segundoPerito ?? null,
      dataRedacao,
    },
  };
}

// QR Codes e autenticações oficiais não devem ser simulados no aplicativo (Item 9).

async function loadImageForDocx(
  url: string,
  limits: { maxW: number; maxH: number } = { maxW: 440, maxH: 300 }
): Promise<{
  data: Uint8Array;
  type: 'jpg' | 'png';
  width: number;
  height: number;
} | null> {
  try {
    const resp = await fetch(url);
    if (!resp.ok) return null;
    const blob = await resp.blob();
    const objectUrl = URL.createObjectURL(blob);

    const dimensions = await new Promise<{ w: number; h: number }>((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ w: img.naturalWidth || 800, h: img.naturalHeight || 600 });
      img.onerror = () => resolve({ w: 800, h: 600 });
      img.src = objectUrl;
    });

    const scale = Math.min(limits.maxW / dimensions.w, limits.maxH / dimensions.h, 1);
    const width = Math.round(dimensions.w * scale);
    const height = Math.round(dimensions.h * scale);

    if (blob.type === 'image/jpeg' || blob.type === 'image/jpg') {
      const buf = new Uint8Array(await blob.arrayBuffer());
      URL.revokeObjectURL(objectUrl);
      return { data: buf, type: 'jpg', width, height };
    }

    if (blob.type === 'image/png') {
      const buf = new Uint8Array(await blob.arrayBuffer());
      URL.revokeObjectURL(objectUrl);
      return { data: buf, type: 'png', width, height };
    }

    const pngBytes = await new Promise<Uint8Array | null>((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = dimensions.w;
        canvas.height = dimensions.h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        canvas.toBlob(async (pngBlob) => {
          if (!pngBlob) {
            resolve(null);
            return;
          }
          resolve(new Uint8Array(await pngBlob.arrayBuffer()));
        }, 'image/png');
      };
      img.onerror = () => resolve(null);
      img.src = objectUrl;
    });

    URL.revokeObjectURL(objectUrl);
    if (!pngBytes) return null;
    return { data: pngBytes, type: 'png', width, height };
  } catch {
    return null;
  }
}

function makeTextRunsFromSpans(
  spans: ReportTextSpan[],
  sizeHalfPoints = 24
): TextRun[] {
  return spans.map(
    (sp) =>
      new TextRun({
        text: sp.text,
        bold: sp.bold,
        italics: sp.italic,
        size: sizeHalfPoints,
        font: 'Times New Roman',
        color: '000000',
      })
  );
}

function emptyLineParagraph(sizeHalfPoints = 24): Paragraph {
  return new Paragraph({
    spacing: { before: 0, after: 0, line: 240, lineRule: LineRuleType.AUTO },
    children: [
      new TextRun({
        text: '',
        size: sizeHalfPoints,
        font: 'Times New Roman',
        color: '000000',
      }),
    ],
  });
}

const SINGLE_SPACING = { line: 240, lineRule: LineRuleType.AUTO } as const;
const PARAGRAPH_FIRST_LINE_TWIP = convertMillimetersToTwip(20);

const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' } as const;

export async function generateDocxBlob(report: BuiltForensicReport): Promise<Blob> {
  // Usable A4 width: 210mm - 30mm (left) - 15mm (right) = 165mm
  const USABLE_WIDTH_TWIP = convertMillimetersToTwip(165);
  const BRASAO_COL_TWIP = convertMillimetersToTwip(22);
  const TEXT_COL_TWIP = USABLE_WIDTH_TWIP - BRASAO_COL_TWIP;

  const [brasaoPayload, rodapePayload] = await Promise.all([
    loadImageForDocx(BRASAO_ASSET_URL, { maxW: 64, maxH: 82 }),
    loadImageForDocx(RODAPE_ASSINATURA_URL, { maxW: 623, maxH: 100 }),
  ]);

  const children: Array<Paragraph | Table> = [];

  // 2.1 Page 1 Institutional Header (Brasão left + text left-aligned) + 2.2 bottom black line
  const headerTable = new Table({
    width: { size: USABLE_WIDTH_TWIP, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: [BRASAO_COL_TWIP, TEXT_COL_TWIP],
    borders: {
      top: NO_BORDER,
      left: NO_BORDER,
      right: NO_BORDER,
      insideHorizontal: NO_BORDER,
      insideVertical: NO_BORDER,
      bottom: { style: BorderStyle.SINGLE, size: 12, color: '000000' },
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: BRASAO_COL_TWIP, type: WidthType.DXA },
            verticalAlign: VerticalAlignTable.CENTER,
            margins: { top: 40, bottom: 80, left: 0, right: 120 },
            children: [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                spacing: { ...SINGLE_SPACING, before: 0, after: 0 },
                children: brasaoPayload
                  ? [
                      new ImageRun({
                        data: brasaoPayload.data,
                        type: brasaoPayload.type,
                        transformation: {
                          width: brasaoPayload.width,
                          height: brasaoPayload.height,
                        },
                      }),
                    ]
                  : [],
              }),
            ],
          }),
          new TableCell({
            width: { size: TEXT_COL_TWIP, type: WidthType.DXA },
            verticalAlign: VerticalAlignTable.CENTER,
            margins: { top: 40, bottom: 80, left: 40, right: 0 },
            children: report.institutionalLines.map(
              (line, idx) =>
                new Paragraph({
                  alignment: AlignmentType.LEFT,
                  spacing: { ...SINGLE_SPACING, before: 0, after: 0 },
                  children: [
                    new TextRun({
                      text: line,
                      bold: idx === 0 || idx === 4,
                      size: 20, // 10pt header
                      font: 'Times New Roman',
                      color: '000000',
                    }),
                  ],
                })
            ),
          }),
        ],
      }),
    ],
  });

  children.push(headerTable);
  children.push(emptyLineParagraph());

  // 3.1 Title (16pt bold centered uppercase) + (SETOR)
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { ...SINGLE_SPACING, before: 0, after: 0 },
      children: [
        new TextRun({
          text: report.docTitle,
          bold: true,
          size: 32, // 16pt
          font: 'Times New Roman',
          color: '000000',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { ...SINGLE_SPACING, before: 0, after: 0 },
      children: [
        new TextRun({
          text: report.setorLine,
          bold: true,
          size: 32, // 16pt
          font: 'Times New Roman',
          color: '000000',
        }),
      ],
    })
  );

  // Salto de linha + 3.2 Origin line (left-aligned, bold, uppercase)
  children.push(emptyLineParagraph());
  children.push(
    new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { ...SINGLE_SPACING, before: 0, after: 0 },
      children: [
        new TextRun({
          text: report.originLine,
          bold: true,
          size: 24, // 12pt
          font: 'Times New Roman',
          color: '000000',
        }),
      ],
    })
  );

  // Salto de linha + 3.3 / 3.4 Preamble (justified, 12pt, black, 2cm first-line indent)
  children.push(emptyLineParagraph());
  for (const block of report.preambuloBlocks) {
    if (block.kind === 'paragraph') {
      children.push(
        new Paragraph({
          alignment: report.isCompactPreambulo ? AlignmentType.LEFT : AlignmentType.JUSTIFIED,
          spacing: { ...SINGLE_SPACING, before: 0, after: 40 },
          indent: block.noIndent ? undefined : { firstLine: PARAGRAPH_FIRST_LINE_TWIP },
          children: makeTextRunsFromSpans(block.spans, 24),
        })
      );
    } else {
      const imgPayload = await loadImageForDocx(block.foto.url);
      if (imgPayload) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { ...SINGLE_SPACING, before: 120, after: 40 },
            children: [
              new ImageRun({
                data: imgPayload.data,
                type: imgPayload.type,
                transformation: {
                  width: imgPayload.width,
                  height: imgPayload.height,
                },
              }),
            ],
          })
        );
      }
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { ...SINGLE_SPACING, before: 0, after: 140 },
          children: [
            new TextRun({
              text: `Figura ${block.figNum} – `,
              bold: true,
              size: 22,
              font: 'Times New Roman',
              color: '000000',
            }),
            ...makeTextRunsFromSpans(
              tokenizeForeignWords(
                `${block.foto.legenda}${block.foto.pasta ? ` (${block.foto.pasta})` : ''}`
              ),
              22
            ),
          ],
        })
      );
    }
  }

  // Salto de linha before 4.1 items
  children.push(emptyLineParagraph());

  // 4.1 Body Sections (item headings flush at 0cm, body paragraphs with 2cm first-line indent,
  // blank paragraph at end of item text, no blank paragraph between non-editable items)
  for (let sIdx = 0; sIdx < report.sections.length; sIdx++) {
    const section = report.sections[sIdx];
    const nextSection = report.sections[sIdx + 1];
    const addBlankAfter = shouldInsertBlankParagraphAfterSection(section, nextSection, report);

    children.push(
      new Paragraph({
        alignment: AlignmentType.LEFT,
        spacing: { ...SINGLE_SPACING, before: 0, after: 0 },
        indent: { left: 0, firstLine: 0 },
        children: [
          new TextRun({
            text: section.numerador ? `${section.numerador} ${section.titulo}` : section.titulo,
            bold: true,
            size: 24, // 12pt
            font: 'Times New Roman',
            color: '000000',
          }),
        ],
      })
    );

    for (const block of section.blocks) {
      if (block.kind === 'paragraph') {
        children.push(
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { ...SINGLE_SPACING, before: 0, after: 40 },
            indent: block.noIndent ? undefined : { firstLine: PARAGRAPH_FIRST_LINE_TWIP },
            children: makeTextRunsFromSpans(block.spans, 24),
          })
        );
      } else {
        const imgPayload = await loadImageForDocx(block.foto.url);
        if (imgPayload) {
          children.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { ...SINGLE_SPACING, before: 120, after: 40 },
              children: [
                new ImageRun({
                  data: imgPayload.data,
                  type: imgPayload.type,
                  transformation: {
                    width: imgPayload.width,
                    height: imgPayload.height,
                  },
                }),
              ],
            })
          );
        }
        // 1.9 Caption in Times New Roman 11pt (size: 22), black
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { ...SINGLE_SPACING, before: 0, after: 140 },
            children: [
              new TextRun({
                text: `Figura ${block.figNum} – `,
                bold: true,
                size: 22,
                font: 'Times New Roman',
                color: '000000',
              }),
              ...makeTextRunsFromSpans(
                tokenizeForeignWords(
                  `${block.foto.legenda}${block.foto.pasta ? ` (${block.foto.pasta})` : ''}`
                ),
                22
              ),
            ],
          })
        );
      }
    }

    if (section.hasVeiculosSection && report.veiculos.length > 0) {
      report.veiculos.forEach((v, idx) => {
        children.push(
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { ...SINGLE_SPACING, before: 40, after: 40 },
            indent: { firstLine: PARAGRAPH_FIRST_LINE_TWIP },
            children: [
              new TextRun({
                text: `Veículo V${idx + 1}: `,
                bold: true,
                size: 24,
                font: 'Times New Roman',
                color: '000000',
              }),
              ...makeTextRunsFromSpans(
                tokenizeForeignWords(
                  `${v.tipo} ${v.descricao}, cor ${v.cor || 'não informada'}, placa ${
                    v.placa || 'S/P'
                  } (${v.cidadeplaca || '-'}/${v.estadoplaca || '-'}), chassi/NIV ${v.niv || 'não verificado'}.`
                ),
                24
              ),
            ],
          })
        );
        if (v.condutor || v.proprietario) {
          children.push(
            new Paragraph({
              alignment: AlignmentType.JUSTIFIED,
              spacing: { ...SINGLE_SPACING, before: 0, after: 40 },
              indent: { firstLine: PARAGRAPH_FIRST_LINE_TWIP },
              children: [
                new TextRun({
                  text: `Proprietário: ${v.proprietario || 'não informado'}; Condutor: ${
                    v.condutor || 'não informado'
                  }${v.registro ? `; CNH: ${v.registro} (Cat. ${v.categoria || '-'})` : ''}.`,
                  size: 24,
                  font: 'Times New Roman',
                  color: '000000',
                }),
              ],
            })
          );
        }
        if (v.danos.length > 0) {
          v.danos.forEach((dano) => {
            children.push(
              new Paragraph({
                alignment: AlignmentType.JUSTIFIED,
                spacing: { ...SINGLE_SPACING, before: 0, after: 40 },
                indent: { firstLine: PARAGRAPH_FIRST_LINE_TWIP },
                children: makeTextRunsFromSpans(tokenizeForeignWords(`- ${dano}`), 24),
              })
            );
          });
        }
      });
    }

    if (section.hasObjetosTable && report.objetos.length > 0) {
      const headerRow = new TableRow({
        children: ['Item / Descrição', 'Qtd.', 'Valor Unit.', 'Deprec.', 'Subtotal Líq.'].map(
          (heading) =>
            new TableCell({
              children: [
                new Paragraph({
                  spacing: { ...SINGLE_SPACING, before: 40, after: 40 },
                  children: [
                    new TextRun({
                      text: heading,
                      bold: true,
                      size: 22,
                      font: 'Times New Roman',
                      color: '000000',
                    }),
                  ],
                }),
              ],
            })
        ),
      });

      const rows = report.objetos.map((obj) => {
        const bruto = obj.quantidade * obj.valor;
        const liquido = bruto * (1 - obj.depreciacao / 100);
        const cells = [
          `${obj.objeto}${obj.fonte ? ` (Fonte: ${obj.fonte})` : ''}`,
          String(obj.quantidade),
          formatCurrencyBRL(obj.valor),
          `${obj.depreciacao}%`,
          formatCurrencyBRL(liquido),
        ];
        return new TableRow({
          children: cells.map(
            (val, cIdx) =>
              new TableCell({
                children: [
                  new Paragraph({
                    alignment: cIdx >= 1 ? AlignmentType.RIGHT : AlignmentType.LEFT,
                    spacing: { ...SINGLE_SPACING, before: 30, after: 30 },
                    children: makeTextRunsFromSpans(tokenizeForeignWords(val), 22),
                  }),
                ],
              })
          ),
        });
      });

      const totalRow = new TableRow({
        children: [
          new TableCell({
            children: [
              new Paragraph({
                spacing: { ...SINGLE_SPACING, before: 40, after: 40 },
                children: [
                  new TextRun({
                    text: 'TOTAL AVALIADO',
                    bold: true,
                    size: 22,
                    font: 'Times New Roman',
                    color: '000000',
                  }),
                ],
              }),
            ],
          }),
          new TableCell({ children: [emptyLineParagraph(22)] }),
          new TableCell({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { ...SINGLE_SPACING, before: 40, after: 40 },
                children: [
                  new TextRun({
                    text: formatCurrencyBRL(report.objetosTotals.valorTotal),
                    bold: true,
                    size: 22,
                    font: 'Times New Roman',
                    color: '000000',
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { ...SINGLE_SPACING, before: 40, after: 40 },
                children: [
                  new TextRun({
                    text: `-${formatCurrencyBRL(report.objetosTotals.depreciacaoTotal)}`,
                    bold: true,
                    size: 22,
                    font: 'Times New Roman',
                    color: '000000',
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { ...SINGLE_SPACING, before: 40, after: 40 },
                children: [
                  new TextRun({
                    text: formatCurrencyBRL(report.objetosTotals.valorFinal),
                    bold: true,
                    size: 22,
                    font: 'Times New Roman',
                    color: '000000',
                  }),
                ],
              }),
            ],
          }),
        ],
      });

      children.push(
        new Table({
          width: { size: USABLE_WIDTH_TWIP, type: WidthType.DXA },
          borders: {
            top: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
            bottom: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
            left: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
            right: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
            insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
            insideVertical: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
          },
          rows: [headerRow, ...rows, totalRow],
        })
      );
    }

    // 5.1 Quesitos (bold Quesito X: and Resposta:, own lines, 2cm first-line indent)
    if (section.hasQuesitosList && report.quesitos.length > 0) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          spacing: { ...SINGLE_SPACING, before: 40, after: 60 },
          indent: { firstLine: PARAGRAPH_FIRST_LINE_TWIP },
          children: [
            new TextRun({
              text: report.quesitosIntro,
              size: 24,
              font: 'Times New Roman',
              color: '000000',
            }),
          ],
        })
      );

      report.quesitos.forEach((q, idx) => {
        children.push(
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { ...SINGLE_SPACING, before: 40, after: 20 },
            indent: { firstLine: PARAGRAPH_FIRST_LINE_TWIP },
            children: [
              new TextRun({
                text: `Quesito ${idx + 1}: `,
                bold: true,
                size: 24,
                font: 'Times New Roman',
                color: '000000',
              }),
              ...makeTextRunsFromSpans(tokenizeForeignWords(q.descpergunta, false), 24),
            ],
          })
        );
        children.push(
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { ...SINGLE_SPACING, before: 0, after: 60 },
            indent: { firstLine: PARAGRAPH_FIRST_LINE_TWIP },
            children: [
              new TextRun({
                text: 'Resposta: ',
                bold: true,
                size: 24,
                font: 'Times New Roman',
                color: '000000',
              }),
              ...makeTextRunsFromSpans(
                tokenizeForeignWords(q.resposta || 'Prejudicado.', false),
                24
              ),
            ],
          })
        );
      });
    }

    if (addBlankAfter) {
      children.push(emptyLineParagraph());
    }
  }

  // 6.1 / 6.2 Fecho (always separated from preceding content by 1 blank paragraph)
  const lastSec = report.sections[report.sections.length - 1];
  if (!lastSec || !shouldInsertBlankParagraphAfterSection(lastSec, undefined, report)) {
    children.push(emptyLineParagraph());
  }
  children.push(
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      spacing: { ...SINGLE_SPACING, before: 0, after: 0 },
      indent: { firstLine: PARAGRAPH_FIRST_LINE_TWIP },
      children: makeTextRunsFromSpans(tokenizeForeignWords(report.fechoText), 24),
    })
  );

  // 6.3 / 6.4 Signatures: 3 line breaks after fecho (and 3 line breaks between 1st & 2nd perito)
  report.signatures.forEach((sig) => {
    children.push(emptyLineParagraph(), emptyLineParagraph(), emptyLineParagraph());

    if (report.signatureMode === 'digital') {
      // 8.2 "DOCUMENTO ASSINADO DIGITALMENTE" 8pt uppercase above signature
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { ...SINGLE_SPACING, before: 0, after: 20 },
          children: [
            new TextRun({
              text: 'DOCUMENTO ASSINADO DIGITALMENTE',
              size: 16, // 8pt
              font: 'Times New Roman',
              color: '000000',
            }),
          ],
        })
      );
    } else {
      // 7.2 printed signature line
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { ...SINGLE_SPACING, before: 0, after: 20 },
          children: [
            new TextRun({
              text: '____________________________________________________',
              size: 24,
              font: 'Times New Roman',
              color: '000000',
            }),
          ],
        })
      );
    }

    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { ...SINGLE_SPACING, before: 0, after: 0 },
        children: [
          new TextRun({
            text: sig.nome,
            bold: true,
            size: 24,
            font: 'Times New Roman',
            color: '000000',
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { ...SINGLE_SPACING, before: 0, after: 0 },
        children: [
          new TextRun({
            text: sig.cargo,
            size: 24,
            font: 'Times New Roman',
            color: '000000',
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { ...SINGLE_SPACING, before: 0, after: 0 },
        children: [
          new TextRun({
            text: `Matrícula: ${sig.matricula}`,
            size: 24,
            font: 'Times New Roman',
            color: '000000',
          }),
        ],
      })
    );
  });

  // Rodapé da primeira página com imagem institucional de conferência de assinatura digital
  let firstFooter: Footer | undefined;
  if (rodapePayload) {
    firstFooter = new Footer({
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { ...SINGLE_SPACING, before: 0, after: 0 },
          children: [
            new ImageRun({
              data: rodapePayload.data,
              type: rodapePayload.type,
              transformation: {
                width: rodapePayload.width,
                height: rodapePayload.height,
              },
            }),
          ],
        }),
      ],
    });
  } else if (report.signatureMode === 'digital') {
    firstFooter = new Footer({
      children: [
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          spacing: { ...SINGLE_SPACING, before: 60, after: 0 },
          border: {
            top: { style: BorderStyle.SINGLE, size: 4, color: '000000', space: 4 },
          },
          children: [
            new TextRun({
              text: report.digitalFooterText,
              size: 20, // 10pt
              font: 'Times New Roman',
              color: '000000',
            }),
          ],
        }),
      ],
    });
  }

  // 2.3 Pages 2+ Running Header: DEMANDA ... left, Page X of Y right, 10pt black
  const defaultHeader = new Header({
    children: [
      emptyLineParagraph(20),
      new Paragraph({
        spacing: { ...SINGLE_SPACING, before: 0, after: 0 },
        tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
        children: [
          new TextRun({
            text: report.runningHeaderLeft,
            size: 20, // 10pt
            font: 'Times New Roman',
            color: '000000',
          }),
          new TextRun({
            text: '\tPágina ',
            size: 20,
            font: 'Times New Roman',
            color: '000000',
          }),
          new TextRun({
            children: [PageNumber.CURRENT],
            size: 20,
            font: 'Times New Roman',
            color: '000000',
          }),
          new TextRun({
            text: ' de ',
            size: 20,
            font: 'Times New Roman',
            color: '000000',
          }),
          new TextRun({
            children: [PageNumber.TOTAL_PAGES],
            size: 20,
            font: 'Times New Roman',
            color: '000000',
          }),
        ],
      }),
      emptyLineParagraph(20),
    ],
  });

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: 'Times New Roman',
            size: 24,
            color: '000000',
          },
          paragraph: {
            spacing: { line: 240, lineRule: LineRuleType.AUTO },
          },
        },
      },
    },
    sections: [
      {
        properties: {
          titlePage: true,
          page: {
            size: {
              width: convertMillimetersToTwip(210),
              height: convertMillimetersToTwip(297),
            },
            margin: {
              top: convertMillimetersToTwip(10),
              bottom: convertMillimetersToTwip(10),
              left: convertMillimetersToTwip(30),
              right: convertMillimetersToTwip(15),
              header: convertMillimetersToTwip(4),
              footer: convertMillimetersToTwip(4),
            },
          },
        },
        headers: {
          first: new Header({ children: [] }),
          default: defaultHeader,
        },
        footers: {
          first: firstFooter || new Footer({ children: [] }),
          default: new Footer({ children: [] }),
        },
        children,
      },
    ],
  });

  return await Packer.toBlob(doc);
}
