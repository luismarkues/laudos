export interface Setor {
  codsetor: number;
  descsetor: string;
}

export interface Cargo {
  codCargo: number;
  nomeCargo: string;
}

export interface Delegacia {
  coddelegacia: number;
  nomedelegacia: string;
  artigo: 'o' | 'a';
}

export interface Delegado {
  coddelegado: number;
  nomeDelegado: string;
  delegacia: number;
  cargodelegado: number;
  artigodelegado: 'o' | 'a';
}

export interface Documento {
  coddocumento: number;
  nomedocumento: string;
}

export interface Procedimento {
  codprocedimento: number;
  nomeprocedimento: string;
}

export interface Usuario {
  codUsuario: string;
  nomeUsuario: string;
  cargoUsuario: string;
  artigoUsuario: 'o' | 'a';
  setorusuario: number;
  introducao: string;
  historico: string;
  conclusao: string;
  lacre: number;
  diretorio: string;
  diretorioFotos?: string;
  chatFontSize?: number;
  senhausuario?: string;
}

export interface Tipo {
  codTipo: number;
  descricao: string;
  historico: string;
  setor: number;
}

export interface TipoItem {
  codItem: number;
  descitem: string;
  texto: string;
}

export interface RelTipoItem {
  id: number;
  codTipo: number;
  numitem: number;
  numerador: string;
  editavel: boolean;
}

export interface ModItem {
  ordem: number;
  codtipo: number;
  coditem: number;
  textmod: string;
}

export interface ModPergunta {
  tcodpergunta: number;
  tpergunta: string;
  tresposta: string;
}

export interface Resposta {
  codresposta: number;
  descresposta: string;
}

export interface PerguntaRespostaLink {
  codpergunta: number;
  codresposta: number;
}

export interface ModObjeto {
  codObjeto: string;
  descricao: string;
}

export type ModalidadeLaudo = 'laudo' | 'it' | 'errata';

export interface Demanda {
  demanda: string;
  tipo: number;
  delegado: number;
  delegRequisitante: number;
  delegLaudo: number;
  endereco: string;
  bairro: string;
  numero: string;
  tipodoc: number;
  documento: string;
  tipoproc: number;
  procedimento: string;
  dtdocumento: string;
  dtrecebimento: string;
  dtatendimento: string;
  horaPericia?: string;
  coordenadas?: string;
  dtEntrega: string;
  matricula: string;
  observacao: string;
  ematendimento: boolean;
  cobranca: boolean;
  concluido: boolean;
  modalidade: ModalidadeLaudo;
  lacre: number;
}

export interface DemandaItem {
  id: number;
  demanda: string;
  codTipo: number;
  numitem: number;
  numerador: string;
  editavel: boolean;
  ordem: number;
  descricao: string;
}

export interface DemandaPergunta {
  id: number;
  demanda: string;
  ordem: number;
  codpergunta: number;
  descpergunta: string;
  resposta: string;
}

export interface Objeto {
  codobjeto: number;
  demanda: string;
  objeto: string;
  quantidade: number;
  valor: number;
  depreciacao: number;
  fonte: string;
}

export interface Veiculo {
  ordemveiculo: number;
  demandaveiculo: string;
  placa: string;
  cidadeplaca: string;
  estadoplaca: string;
  tipo: string;
  descricao: string;
  observacoes: string;
  cor: string;
  anofabricacao: number;
  anomodelo: number;
  niv: string;
  proprietario: string;
  condutor: string;
  enderecocondutor: string;
  registro: string;
  categoria: string;
  datavalidade: string;
}

export interface Dano {
  ordDanos: number;
  codVeiculo: number;
  descDanos: string;
}

export interface BuscaGlobalResultado {
  demanda: string;
  campo: string;
  texto: string;
}

export interface GaleriaPasta {
  id: number;
  demanda: string;
  nome: string;
  ordem: number;
}

export interface GaleriaFoto {
  id: number;
  demanda: string;
  pasta: string;
  nomeArquivo: string;
  url: string;
  legenda: string;
  ordem: number;
  criadoEm: string;
  itemId?: number;
  itemNumerador?: string;
}

export type CampoVariavelTipo = 'texto' | 'data' | 'textarea' | 'selecao';

export interface CampoVariavelModelo {
  chave: string;
  rotulo: string;
  tipo: CampoVariavelTipo;
  valorPadrao: string;
  opcoes?: string[];
}

export interface ModeloDocumentoItem {
  numitem: number;
  numerador: string;
  editavel: boolean;
  descricao: string;
}

export interface ModeloDocumentoQuesito {
  codpergunta: number;
  descpergunta: string;
  resposta: string;
}

export interface ModeloDocumento {
  id: number;
  nome: string;
  descricao: string;
  modalidade: ModalidadeLaudo;
  tipoId: number;
  observacaoPadrao: string;
  camposVariaveis: CampoVariavelModelo[];
  itens: ModeloDocumentoItem[];
  quesitos: ModeloDocumentoQuesito[];
  atualizadoEm: string;
}

export interface ForensicDatabase {
  setores: Setor[];
  cargos: Cargo[];
  delegacias: Delegacia[];
  delegados: Delegado[];
  documentos: Documento[];
  procedimentos: Procedimento[];
  usuarios: Usuario[];
  tipos: Tipo[];
  tipoItens: TipoItem[];
  relTipoItens: RelTipoItem[];
  modItens: ModItem[];
  modPerguntas: ModPergunta[];
  respostas: Resposta[];
  perguntaRespostas: PerguntaRespostaLink[];
  modObjetos: ModObjeto[];
  demandas: Demanda[];
  demandaItens: DemandaItem[];
  demandaPerguntas: DemandaPergunta[];
  objetos: Objeto[];
  veiculos: Veiculo[];
  danos: Dano[];
  galeriaPastas: GaleriaPasta[];
  galeriaFotos: GaleriaFoto[];
  modelosDocumento: ModeloDocumento[];
  croquiAssets?: CroquiAssetsBundle;
  croquiProjects?: Record<string, CroquiProjectState>;
  activeYear?: string;
  availableYears?: YearShardInfo[];
}

export interface YearShardInfo {
  year: string;
  count: number;
}

export interface SearchHit {
  demanda: string;
  ano: string;
  categoria: 'Demanda' | 'Objeto' | 'Veículo' | 'Item/Texto';
  resumo: string;
  detalhe: string;
}

export interface CrossTextHit {
  source: 'Modelo Padrão' | 'Laudo Anterior';
  ano?: string;
  demanda?: string;
  ref: string;
  text: string;
}

export interface HsqldbImportSummary {
  activeYear: string;
  years: Record<string, number>;
  cadastros: Record<string, number>;
  totalDemandas: number;
  warnings: string[];
  db: ForensicDatabase;
}

export interface ExtractedVeiculoFicha {
  tipo: string;
  descricao: string;
  cor: string;
  placa: string;
  cidadeplaca: string;
  estadoplaca: string;
  anofabricacao: number;
  anomodelo: number;
  niv: string;
  proprietario: string;
  condutor: string;
  enderecocondutor: string;
  registro: string;
  categoria: string;
  datavalidade: string;
  observacoes: string;
  danos: string[];
}

export interface PdfExtractionResult {
  demanda: string;
  tipo: number | null;
  modalidade: ModalidadeLaudo;
  delegado: number | null;
  delegRequisitante: number | null;
  delegLaudo: number | null;
  tipodoc: number | null;
  documento: string;
  tipoproc: number | null;
  procedimento: string;
  dtdocumento: string;
  dtrecebimento: string;
  dtatendimento: string;
  horaPericia?: string;
  coordenadas?: string;
  endereco: string;
  bairro: string;
  numero: string;
  observacao: string;
  cobranca: boolean;
  delegadoDetectado: string;
  orgaoDetectado: string;
  tipoDetectado: string;
  quesitosDetectados: string[];
  veiculosDetectados?: ExtractedVeiculoFicha[];
  elementosCroqui?: string;
  dinamicaTexto?: string;
  conclusaoTexto?: string;
  resumoExtracao: string;
}

export interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiChatDraftItem {
  itemId: number;
  numerador: string;
  titulo: string;
  descricao: string;
}

export interface AiChatDraftQuesito {
  perguntaId: number;
  ordem: number;
  descpergunta: string;
  resposta: string;
}

export interface AiChatLaudoResponse {
  status: 'asking' | 'ready';
  assistantMessage: string;
  missingTopics: string[];
  itensPreenchidos: AiChatDraftItem[];
  quesitosRespondidos: AiChatDraftQuesito[];
}

export interface FichaLocalPdfAttachment {
  fileName: string;
  dataUrl: string;
  extraction?: PdfExtractionResult;
}

export interface CroquiLayer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
}

export type CroquiObjectType =
  | 'rect'
  | 'circle'
  | 'line'
  | 'dashed'
  | 'arrow'
  | 'arc'
  | 'polygon'
  | 'freehand'
  | 'text'
  | 'dimension'
  | 'custom-image'
  | 'stamp'
  | 'legend'
  | 'symbol';

export interface CroquiPoint {
  x: number;
  y: number;
}

export interface CroquiObject {
  id: string;
  type: CroquiObjectType;
  subtype?: string;
  name?: string;
  layer: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  noFill?: boolean;
  opacity?: number;
  locked?: boolean;
  lineStyle?: 'solid' | 'dashed';
  texture?: string;
  texSize?: number;
  points?: CroquiPoint[];
  dimMode?: 'dim-h' | 'dim-v' | 'dim-free';
  decimals?: number;
  keepHorizontal?: boolean;
  manualText?: string;
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  textAlign?: 'left' | 'center' | 'right';
  hasBg?: boolean;
  isVehicle?: boolean;
  veiculoOrdem?: number;
  tag?: string;
  plate?: string;
  model?: string;
  driver?: string;
  sideMain?: boolean;
  sideFlip?: boolean;
  topShape?: { ratio: number; rotation: number };
  customTopDataUrl?: string;
  customSideDataUrl?: string;
  recolorWhite?: boolean;
  isEvidence?: boolean;
  desc?: string;
  dataUrl?: string;
}

export interface CroquiGeomSnapshot {
  x: number;
  y: number;
  width: number;
  rotation: number;
}

export interface CroquiLegendCustomItem {
  id: string;
  tag: string;
  color: string;
  text: string;
}

export interface CroquiReportMeta {
  org: string;
  caseNum: string;
  date: string;
  location: string;
  expert: string;
  notes: string;
  legendTitle?: string;
  customLegendItems?: CroquiLegendCustomItem[];
  showStamp: boolean;
  showLegend: boolean;
  stampGeom?: CroquiGeomSnapshot | null;
  legendGeom?: CroquiGeomSnapshot | null;
}

export interface CroquiBackgroundMeta {
  dataUrl: string | null;
  x: number;
  y: number;
  width: number;
  height: number;
  scale: number;
  rotation: number;
  opacity: number;
  locked: boolean;
}

export interface CroquiCustomSymbol {
  id?: string;
  name: string;
  category?: 'roads' | 'urban' | 'signs' | 'vehicles' | 'evidence';
  layer?: string;
  w: number;
  h: number;
  fill?: string;
  stroke?: string;
  isVehicle?: boolean;
  isEvidence?: boolean;
  isCustom: true;
  dataUrl: string;
  sideDataUrl?: string;
  recolorWhite?: boolean;
}

export type VehicleCustomImageMap = Record<
  string,
  { topPng?: string; sidePng?: string }
>;

export interface CroquiAssetsBundle {
  vehicleImages: VehicleCustomImageMap;
  customSymbols: CroquiCustomSymbol[];
  updatedAt?: string;
}

export interface CroquiCustomTexture {
  name: string;
  dataUrl: string;
}

export interface CroquiProjectState {
  version: string;
  demandaCode?: string;
  updatedAt?: string;
  scale: { ppm: number; unit: string };
  grid: {
    visible: boolean;
    snap: boolean;
    stepMeters: number;
    color: string;
    alpha: number;
  };
  layers: CroquiLayer[];
  report: CroquiReportMeta;
  background?: CroquiBackgroundMeta;
  counters: { vehicle: number; evidence: number };
  textures: Record<string, CroquiCustomTexture>;
  objects: CroquiObject[];
  lastLandscapeDataUrl?: string;
}

export interface CroquiAiElement {
  kind: 'road' | 'urban' | 'sign' | 'evidence' | 'text' | 'dimension' | 'arrow' | 'rect' | 'line' | 'dashed';
  subtype?: string;
  layer: string;
  name: string;
  xM: number;
  yM: number;
  widthM: number;
  heightM: number;
  rotationDeg: number;
  fill?: string;
  stroke?: string;
  lineStyle?: 'solid' | 'dashed';
  texture?: string;
  tag?: string;
  desc?: string;
  text?: string;
  fontSize?: number;
  manualText?: string;
}

export interface CroquiAiVehicle {
  veiculoIndex: number;
  tag: string;
  subtype:
    | 'veh-sedan'
    | 'veh-hatch'
    | 'veh-suv'
    | 'veh-moto'
    | 'veh-truck'
    | 'veh-semi'
    | 'veh-bus'
    | 'veh-bike'
    | 'veh-police';
  xM: number;
  yM: number;
  rotationDeg: number;
  sideView?: boolean;
  sideFlip?: boolean;
  fill?: string;
  observacaoPosicao?: string;
}

export interface CroquiAiGeneratedScene {
  resumoCenario: string;
  scalePpm?: number;
  elements: CroquiAiElement[];
  vehicles: CroquiAiVehicle[];
}

export type AiUsageOperation =
  | 'extrair-pdf'
  | 'redigir-item'
  | 'chat-laudo'
  | 'legendar-fotos'
  | 'gerar-croqui'
  | 'gerar-croqui-realista';

export interface AiUsageEvent {
  id: string;
  timestamp: string;
  operation: AiUsageOperation;
  label: string;
  model: string;
  demanda?: string;
  promptTokens: number;
  outputTokens: number;
  thoughtsTokens: number;
  cachedTokens: number;
  totalTokens: number;
}

export type AiTextProviderPreference =
  | 'auto'
  | 'gemini'
  | 'deepseek-chat'
  | 'deepseek-reasoner';

export interface AiProviderConfig {
  textProvider: AiTextProviderPreference;
  geminiConfigured: boolean;
  deepseekConfigured: boolean;
  effectiveTextProvider: 'gemini' | 'deepseek-chat' | 'deepseek-reasoner';
}

export interface AiUsageSummary {
  dailyTokenLimit: number | null;
  monthlyTokenLimit: number | null;
  providerConfig?: AiProviderConfig;
  totals: {
    requests: number;
    promptTokens: number;
    outputTokens: number;
    thoughtsTokens: number;
    cachedTokens: number;
    totalTokens: number;
  };
  today: {
    date: string;
    requests: number;
    promptTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
  month: {
    monthKey: string;
    requests: number;
    promptTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
  byOperation: Array<{
    operation: AiUsageOperation;
    label: string;
    requests: number;
    promptTokens: number;
    outputTokens: number;
    totalTokens: number;
  }>;
  byModel: Array<{
    model: string;
    requests: number;
    totalTokens: number;
  }>;
  recentEvents: AiUsageEvent[];
}
