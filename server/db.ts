import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  AiProviderConfig,
  AiTextProviderPreference,
  AiUsageEvent,
  AiUsageOperation,
  AiUsageSummary,
  CroquiAssetsBundle,
  CroquiCustomSymbol,
  CroquiProjectState,
  ForensicDatabase,
  VehicleCustomImageMap,
} from '../src/types/forensic';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'pericia-db.json');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const CROQUI_DIR = path.join(DATA_DIR, 'croqui');
const CROQUI_ASSETS_FILE = path.join(CROQUI_DIR, 'assets.json');
const CROQUI_PROJETOS_DIR = path.join(CROQUI_DIR, 'projetos');
const AI_USAGE_FILE = path.join(DATA_DIR, 'ai-usage.json');

export function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password).digest('hex');
}

const ALLOWED_IMAGE_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export function saveUploadedImage(
  demandaCode: string,
  originalName: string,
  dataUrl: string
): { url: string; fileName: string } {
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    throw new Error('Formato de imagem inválido. Utilize JPG, PNG ou WEBP.');
  }
  const mime = match[1].toLowerCase();
  const ext = ALLOWED_IMAGE_MIME[mime] || 'jpg';
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 15 * 1024 * 1024) {
    throw new Error('Imagem excede o limite de 15 MB.');
  }

  const safeDemanda = demandaCode.replace(/[^a-zA-Z0-9_-]/g, '') || 'geral';
  const targetDir = path.join(UPLOADS_DIR, safeDemanda);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const uniqueId = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const baseSafe = originalName
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 40) || 'foto';
  const fileName = `${baseSafe}_${uniqueId}.${ext}`;
  const filePath = path.join(targetDir, fileName);

  fs.writeFileSync(filePath, buffer);
  return {
    url: `/uploads/${safeDemanda}/${fileName}`,
    fileName,
  };
}

export function deleteUploadedImageFile(publicUrl: string): void {
  if (!publicUrl.startsWith('/uploads/')) return;
  const relPath = publicUrl.replace(/^\/uploads\//, '');
  const resolved = path.resolve(UPLOADS_DIR, relPath);
  if (!resolved.startsWith(UPLOADS_DIR)) return;
  if (fs.existsSync(resolved)) {
    fs.unlinkSync(resolved);
  }
}

function createInitialModelosDocumento(): ForensicDatabase['modelosDocumento'] {
  return [
    {
      id: 1,
      nome: 'Laudo Completo — Acidente de Trânsito com Colisão',
      descricao:
        'Estrutura completa com campos variáveis para partes envolvidas, data/local do sinistro e conclusão técnica.',
      modalidade: 'laudo',
      tipoId: 1,
      observacaoPadrao: 'Envolvidos: <nome_partes>',
      camposVariaveis: [
        {
          chave: 'nome_partes',
          rotulo: 'Nome das Partes / Envolvidos',
          tipo: 'texto',
          valorPadrao: '',
        },
        {
          chave: 'data_fato',
          rotulo: 'Data da Ocorrência',
          tipo: 'data',
          valorPadrao: '',
        },
        {
          chave: 'local_fato',
          rotulo: 'Local / Via do Sinistro',
          tipo: 'texto',
          valorPadrao: '',
        },
        {
          chave: 'condicoes_via',
          rotulo: 'Condições da Via e Tempo',
          tipo: 'selecao',
          valorPadrao: 'pista seca, boa visibilidade e sinalização horizontal visível',
          opcoes: [
            'pista seca, boa visibilidade e sinalização horizontal visível',
            'pista molhada sob chuva leve e sinalização parcialmente desgastada',
            'período noturno com iluminação pública artificial operante',
          ],
        },
        {
          chave: 'conclusao_tecnica',
          rotulo: 'Conclusão Técnica Principal',
          tipo: 'textarea',
          valorPadrao:
            'Invasão de faixa de rolamento preferencial sem observância da distância e prioridade de passagem.',
        },
      ],
      itens: [
        { numitem: 1, numerador: '1.', editavel: false, descricao: '' },
        {
          numitem: 2,
          numerador: '2.',
          editavel: true,
          descricao:
            'Em cumprimento à requisição constante no <documento> nº <numdocumento>, referente ao <procedimento> nº <numprocedimento>, examinou-se o local situado em <local_fato>, relativo ao evento envolvendo <nome_partes>, ocorrido em <data_fato>.',
        },
        {
          numitem: 10,
          numerador: '3.',
          editavel: true,
          descricao:
            'No sítio dos exames, localizado em <local_fato>, observou-se via pavimentada com <condicoes_via>. Os vestígios materiais encontrados foram devidamente registrados fotograficamente.',
        },
        { numitem: 250, numerador: '4.', editavel: true, descricao: '' },
        {
          numitem: 700,
          numerador: '5.',
          editavel: true,
          descricao:
            'Considerando a posição final dos veículos e a distribuição dos vestígios no leito viário de <local_fato>, conclui-se tecnicamente que o evento decorreu de: <conclusao_tecnica>',
        },
        { numitem: 800, numerador: '6.', editavel: false, descricao: '' },
        {
          numitem: 850,
          numerador: '7.',
          editavel: true,
          descricao:
            'Diante do exposto, ratifica-se como causa determinante do evento envolvendo <nome_partes>: <conclusao_tecnica>',
        },
      ],
      quesitos: [
        {
          codpergunta: 3,
          descpergunta: 'Qual a causa determinante do acidente de trânsito examinado?',
          resposta: '<conclusao_tecnica>',
        },
      ],
      atualizadoEm: '06/12/2026',
    },
    {
      id: 2,
      nome: 'Laudo Padrão — Furto Qualificado / Rompimento de Obstáculo',
      descricao:
        'Modelo estruturado para exames de dano e arrombamento com definição de partes, local e conclusão técnica.',
      modalidade: 'laudo',
      tipoId: 3,
      observacaoPadrao: 'Vítima / Partes: <nome_partes>',
      camposVariaveis: [
        {
          chave: 'nome_partes',
          rotulo: 'Vítima / Proprietário do Imóvel',
          tipo: 'texto',
          valorPadrao: '',
        },
        {
          chave: 'data_fato',
          rotulo: 'Data do Evento',
          tipo: 'data',
          valorPadrao: '',
        },
        {
          chave: 'local_fato',
          rotulo: 'Endereço do Imóvel Periciado',
          tipo: 'texto',
          valorPadrao: '',
        },
        {
          chave: 'instrumento_provavel',
          rotulo: 'Instrumento / Meio Empregado',
          tipo: 'selecao',
          valorPadrao: 'instrumento contundente tipo alavanca (pé de cabra)',
          opcoes: [
            'instrumento contundente tipo alavanca (pé de cabra)',
            'instrumento corto-contundente / alicate de corte',
            'esforço físico direto sobre o mecanismo de travamento',
          ],
        },
        {
          chave: 'conclusao_tecnica',
          rotulo: 'Conclusão Técnica',
          tipo: 'textarea',
          valorPadrao:
            'Restou materialmente comprovado o rompimento de obstáculo mediante emprego de força física e instrumento adequado para acesso ao interior do imóvel.',
        },
      ],
      itens: [
        { numitem: 1, numerador: '1.', editavel: false, descricao: '' },
        {
          numitem: 10,
          numerador: '2.',
          editavel: true,
          descricao:
            'Trata-se de exame pericial realizado em <data_fato> no imóvel situado em <local_fato>, pertencente a <nome_partes>, para apuração de vestígios de arrombamento.',
        },
        {
          numitem: 650,
          numerador: '3.',
          editavel: true,
          descricao:
            'No acesso principal do imóvel em <local_fato>, constataram-se marcas de compressão e cisalhamento compatíveis com <instrumento_provavel>.',
        },
        { numitem: 500, numerador: '4.', editavel: true, descricao: '' },
        { numitem: 800, numerador: '5.', editavel: false, descricao: '' },
        {
          numitem: 850,
          numerador: '6.',
          editavel: true,
          descricao: '<conclusao_tecnica>',
        },
      ],
      quesitos: [
        {
          codpergunta: 1,
          descpergunta: 'Houve destruição ou rompimento de obstáculo à subtração da coisa?',
          resposta: 'Sim. <conclusao_tecnica>',
        },
        {
          codpergunta: 2,
          descpergunta: 'Qual foi o meio ou instrumento empregado para a prática do evento?',
          resposta: 'Emprego provável de <instrumento_provavel>.',
        },
      ],
      atualizadoEm: '06/12/2026',
    },
  ];
}

function createInitialGaleriaPastas(): ForensicDatabase['galeriaPastas'] {
  return [
    { id: 1, demanda: '00010248-51', nome: 'Visão Geral do Local', ordem: 1 },
    { id: 2, demanda: '00010248-51', nome: 'Veículos e Avarias', ordem: 2 },
    { id: 3, demanda: '00010248-51', nome: 'Vestígios na Pista', ordem: 3 },
    { id: 4, demanda: '00010248-99', nome: 'Objetos Lacrados', ordem: 1 },
  ];
}

function createInitialSeed(): ForensicDatabase {
  return {
    setores: [
      { codsetor: 1, descsetor: 'Perícias Externas e Trânsito' },
      { codsetor: 2, descsetor: 'Patrimônio e Avaliação Econômica' },
      { codsetor: 3, descsetor: 'Balística Forense e Engenharia' },
    ],
    cargos: [
      { codCargo: 1, nomeCargo: 'Delegado de Polícia Civil' },
      { codCargo: 2, nomeCargo: 'Delegada de Polícia Civil' },
      { codCargo: 3, nomeCargo: 'Juiz de Direito' },
      { codCargo: 4, nomeCargo: 'Promotor de Justiça' },
    ],
    delegacias: [
      { coddelegacia: 1, nomedelegacia: '1ª Delegacia de Polícia Civil', artigo: 'a' },
      { coddelegacia: 2, nomedelegacia: '2ª Delegacia de Polícia Civil', artigo: 'a' },
      { coddelegacia: 3, nomedelegacia: 'Delegacia de Repressão aos Crimes de Trânsito', artigo: 'a' },
      { coddelegacia: 4, nomedelegacia: 'Central de Flagrantes', artigo: 'a' },
      { coddelegacia: 5, nomedelegacia: 'Instituto de Criminalística', artigo: 'o' },
    ],
    delegados: [
      { coddelegado: 1, nomeDelegado: 'Dr. Carlos Henrique Vasconcelos', delegacia: 3, cargodelegado: 1, artigodelegado: 'o' },
      { coddelegado: 2, nomeDelegado: 'Dra. Mariana Albuquerque Moura', delegacia: 1, cargodelegado: 2, artigodelegado: 'a' },
      { coddelegado: 3, nomeDelegado: 'Dr. Roberto Nunes Ferreira', delegacia: 4, cargodelegado: 1, artigodelegado: 'o' },
    ],
    documentos: [
      { coddocumento: 1, nomedocumento: 'Ofício' },
      { coddocumento: 2, nomedocumento: 'Requisição de Exame Pericial' },
      { coddocumento: 3, nomedocumento: 'Guia de Encaminhamento' },
      { coddocumento: 4, nomedocumento: 'Memorando' },
    ],
    procedimentos: [
      { codprocedimento: 1, nomeprocedimento: 'Inquérito Policial (IP)' },
      { codprocedimento: 2, nomeprocedimento: 'Boletim de Ocorrência (BO)' },
      { codprocedimento: 3, nomeprocedimento: 'Auto de Prisão em Flagrante (APF)' },
      { codprocedimento: 4, nomeprocedimento: 'Termo Circunstanciado de Ocorrência (TCO)' },
    ],
    usuarios: [
      {
        codUsuario: '104829',
        nomeUsuario: 'Dr. Lucas Mendes Ribeiro',
        cargoUsuario: 'Perito Criminal Oficial',
        artigoUsuario: 'o',
        setorusuario: 1,
        introducao:
          'Aos <dtatendimentodt>, nesta cidade, em cumprimento à requisição contida no <documento> nº <numdocumento>, oriund<artigodelegrequistante> <delegrequistante>, subscrita pel<artigodelegado> <delegado>, referente ao <procedimento> nº <numprocedimento>, <artigoperito> <cargoperito> <perito>, matrícula nº <matricula>, procedeu ao exame pericial requisitado, elaborando o presente Laudo Pericial.',
        historico:
          'Tratava-se de requisição de exame pericial de <tipodemanda>, recebido neste Instituto em <dtrecebimentodt>, visando o esclarecimento dos fatos e resposta aos quesitos formulados pela Autoridade Requisitante.',
        conclusao:
          'Diante do exposto e dos vestígios analisados, encerram-se as considerações técnicas do presente Laudo Pericial, que segue devidamente assinado digitalmente pel<artigoperito> <cargoperito> responsável.',
        lacre: 4051,
        diretorio: 'C:\\pericia\\laudos\\',
        senhausuario: hashPassword('1234'),
      },
      {
        codUsuario: '209412',
        nomeUsuario: 'Dra. Beatriz Almeida Costa',
        cargoUsuario: 'Perita Criminal Oficial',
        artigoUsuario: 'a',
        setorusuario: 2,
        introducao:
          'Em <dtatendimentodt>, atendendo à solicitação formulada por meio do <documento> nº <numdocumento>, procedeu <artigoperito> <cargoperito> <perito>, matrícula nº <matricula>, ao exame técnico requisitado.',
        historico: 'Exame solicitado para fins de avaliação e constatação material.',
        conclusao: 'É o que cumpre relatar. Laudo encerrado na data de <dtfinalizacaodt>.',
        lacre: 1200,
        diretorio: 'C:\\pericia\\laudos\\',
        senhausuario: hashPassword('1234'),
      },
    ],
    tipos: [
      {
        codTipo: 1,
        descricao: 'Local de Acidente de Trânsito',
        historico:
          'Exame de local de acidente de trânsito ocorrido em <endereco>, requisitado pel<artigodelegado> <delegado> mediante <documento> nº <numdocumento>, recebido no IC em <dtrecebimentodt>.',
        setor: 1,
      },
      {
        codTipo: 2,
        descricao: 'Avaliação Econômica de Bens',
        historico:
          'Exame merceológico de avaliação direta de bens encaminhados mediante <documento> nº <numdocumento>, vinculado ao <procedimento> nº <numprocedimento>.',
        setor: 2,
      },
      {
        codTipo: 3,
        descricao: 'Local de Furto / Arrombamento',
        historico:
          'Exame pericial em local de crime contra o patrimônio (arrombamento/furto) situado em <endereco>, atendido em <dtatendimentodt>.',
        setor: 2,
      },
    ],
    tipoItens: [
      { codItem: 1, descitem: 'Preâmbulo', texto: 'Introdução formal do laudo pericial.' },
      { codItem: 2, descitem: 'Histórico', texto: 'Histórico da requisição e contexto fático.' },
      { codItem: 10, descitem: 'Descrição do Local e Vestígios', texto: 'Caracterização da via, iluminação, sinalização e vestígios.' },
      { codItem: 250, descitem: 'Exame dos Veículos', texto: 'Identificação veicular e levantamento de danos (código 250-299).' },
      { codItem: 500, descitem: 'Descrição e Avaliação dos Objetos', texto: 'Avaliação unitária, depreciação e valor final (código 500-549).' },
      { codItem: 650, descitem: 'Levantamento de Danos Materiais', texto: 'Detalhamento das avarias e danos constatados (código 650-674).' },
      { codItem: 700, descitem: 'Dinâmica do Evento', texto: 'Reconstituição técnica e dinâmica provável.' },
      { codItem: 800, descitem: 'Resposta aos Quesitos', texto: 'Quesitos oficiais e respostas fundamentadas.' },
      { codItem: 850, descitem: 'Conclusão', texto: 'Síntese conclusiva do exame pericial.' },
      { codItem: 900, descitem: 'Texto da Informação Técnica / Errata', texto: 'Corpo principal para Informação Técnica ou Errata.' },
    ],
    relTipoItens: [
      { id: 1, codTipo: 1, numitem: 1, numerador: '1.', editavel: false },
      { id: 2, codTipo: 1, numitem: 2, numerador: '2.', editavel: true },
      { id: 3, codTipo: 1, numitem: 10, numerador: '3.', editavel: true },
      { id: 4, codTipo: 1, numitem: 250, numerador: '4.', editavel: true },
      { id: 5, codTipo: 1, numitem: 700, numerador: '5.', editavel: true },
      { id: 6, codTipo: 1, numitem: 800, numerador: '6.', editavel: false },
      { id: 7, codTipo: 1, numitem: 850, numerador: '7.', editavel: true },

      { id: 8, codTipo: 2, numitem: 1, numerador: '1.', editavel: false },
      { id: 9, codTipo: 2, numitem: 2, numerador: '2.', editavel: true },
      { id: 10, codTipo: 2, numitem: 500, numerador: '3.', editavel: true },
      { id: 11, codTipo: 2, numitem: 800, numerador: '4.', editavel: false },
      { id: 12, codTipo: 2, numitem: 850, numerador: '5.', editavel: true },

      { id: 13, codTipo: 3, numitem: 1, numerador: '1.', editavel: false },
      { id: 14, codTipo: 3, numitem: 10, numerador: '2.', editavel: true },
      { id: 15, codTipo: 3, numitem: 650, numerador: '3.', editavel: true },
      { id: 16, codTipo: 3, numitem: 500, numerador: '4.', editavel: true },
      { id: 17, codTipo: 3, numitem: 800, numerador: '5.', editavel: false },
      { id: 18, codTipo: 3, numitem: 850, numerador: '6.', editavel: true },
    ],
    modItens: [
      {
        ordem: 1,
        codtipo: 1,
        coditem: 10,
        textmod:
          'O sítio do evento compreendia trecho de via pública pavimentada em <asfalto§paralelepípedo§terra batida>, de pista <simples§dupla>, com fluxo <mão única§mão dupla>, dotada de sinalização <horizontal e vertical visível§precária§ausente>, sob condições climáticas <secas e com boa visibilidade§chuvosas e pista molhada>.',
      },
      {
        ordem: 2,
        codtipo: 1,
        coditem: 250,
        textmod:
          'O veículo identificado como <vtipo> <vdescricao>, cor <vcor>, placas <vplaca> (<vcidade>/<vestado>), foi examinado no local, apresentando avarias compatíveis com <colisão frontal§abalroamento lateral§colisão traseira>.',
      },
      {
        ordem: 3,
        codtipo: 1,
        coditem: 700,
        textmod:
          'Pela análise da posição de repouso final dos veículos, marcas de frenagem e concentração de fragmentos sólidos sobre a faixa de rolamento, infere-se que o veículo V1 trafegava no sentido <norte-sul§leste-oeste> quando ocorreu o impacto contra a unidade V2.',
      },
      {
        ordem: 4,
        codtipo: 2,
        coditem: 500,
        textmod:
          'Os objetos encaminhados sob o lacre nº <LACRE> foram devidamente inspecionados, constatando-se tratar-se de bens em <bom estado de conservação§estado regular de uso§mau estado>, totalizando o valor de mercado de <valortotal>, com depreciação estimada de <depreciacaototal>, resultando no valor final avaliado de <valorfinal>.',
      },
      {
        ordem: 5,
        codtipo: 3,
        coditem: 650,
        textmod:
          'Constatou-se rompimento de obstáculo mediante <forçamento de fechadura§arrombamento de porta metálica§quebra de vidro temperado>, empregando-se instrumento contundente tipo alavanca.',
      },
    ],
    modPerguntas: [
      {
        tcodpergunta: 1,
        tpergunta: 'Houve destruição ou rompimento de obstáculo à subtração da coisa?',
        tresposta: 'Sim, conforme descrito no item específico deste laudo.',
      },
      {
        tcodpergunta: 2,
        tpergunta: 'Qual foi o meio ou instrumento empregado para a prática do evento?',
        tresposta: 'Instrumento contundente/alavanca aplicado sobre o mecanismo de travamento.',
      },
      {
        tcodpergunta: 3,
        tpergunta: 'Qual a causa determinante do acidente de trânsito examinado?',
        tresposta: 'Inobservância das normas de circulação e distância de segurança conforme dinâmica descrita.',
      },
      {
        tcodpergunta: 4,
        tpergunta: 'Qual o valor atribuído aos bens submetidos a exame pericial?',
        tresposta: 'O valor total avaliado após depreciação consta discriminado na tabela de avaliação.',
      },
      {
        tcodpergunta: 5,
        tpergunta: 'Os veículos apresentavam condições regulares dos sistemas de segurança?',
        tresposta: 'Prejudicado quanto à verificação dinâmica completa em razão das avarias decorrentes do sinistro.',
      },
    ],
    respostas: [
      { codresposta: 1, descresposta: 'Sim, conforme descrito no corpo do presente laudo.' },
      { codresposta: 2, descresposta: 'Não constatado vestígio técnico no momento do exame.' },
      { codresposta: 3, descresposta: 'Prejudicado por ausência de elementos materiais objetivos.' },
      { codresposta: 4, descresposta: 'Conforme detalhamento técnico constante no item de Avaliação Econômica: <valorfinal>.' },
      { codresposta: 5, descresposta: 'O veículo <vdescricao>, placa <vplaca>, apresentava sistema de iluminação e pneus em estado aparente regular.' },
    ],
    perguntaRespostas: [
      { codpergunta: 1, codresposta: 1 },
      { codpergunta: 1, codresposta: 2 },
      { codpergunta: 2, codresposta: 1 },
      { codpergunta: 2, codresposta: 3 },
      { codpergunta: 3, codresposta: 3 },
      { codpergunta: 4, codresposta: 4 },
      { codpergunta: 5, codresposta: 5 },
      { codpergunta: 5, codresposta: 3 },
    ],
    modObjetos: [
      {
        codObjeto: 'CELULAR',
        descricao:
          'Aparelho de telefonia celular marca <marca>, modelo <modelo>, cor <preta§prata§azul>, tela <íntegra§trincada>, acompanhado de <carregador§capa protetora§nenhum acessório>, acondicionado sob lacre nº <LACRE>.',
      },
      {
        codObjeto: 'NOTEBOOK',
        descricao:
          'Computador portátil (notebook) marca <marca>, modelo <modelo>, cor <preta§cinza>, número de série <serial>, apresentando sinais normais de uso.',
      },
      {
        codObjeto: 'BICICLETA',
        descricao:
          'Bicicleta aro <26§29>, quadro em <alumínio§aço>, cor <preta§vermelha§azul>, equipada com <freio a disco§freio V-brake>, em <bom§regular> estado de conservação.',
      },
    ],
    demandas: [
      {
        demanda: '00010248-51',
        tipo: 1,
        delegado: 1,
        delegRequisitante: 3,
        delegLaudo: 3,
        endereco: 'Av. Frei Serafim, cruzamento com Rua Coelho Rodrigues, nº 1420',
        bairro: 'Centro',
        numero: '1420',
        tipodoc: 2,
        documento: '142/2026',
        tipoproc: 2,
        procedimento: '008941/2026',
        dtdocumento: '01/12/2026',
        dtrecebimento: '02/12/2026',
        dtatendimento: '02/12/2026',
        dtEntrega: '',
        matricula: '104829',
        observacao: 'Vítima: João Pedro Sampaio (condutor da motocicleta)',
        ematendimento: true,
        cobranca: false,
        concluido: false,
        modalidade: 'laudo',
        lacre: 0,
      },
      {
        demanda: '00010248-99',
        tipo: 2,
        delegado: 2,
        delegRequisitante: 1,
        delegLaudo: 1,
        endereco: 'Rua Simplício Mendes, nº 455 — Setor de Custódia',
        bairro: 'Centro',
        numero: '455',
        tipodoc: 1,
        documento: '318/2026',
        tipoproc: 1,
        procedimento: '001120/2026',
        dtdocumento: '03/12/2026',
        dtrecebimento: '04/12/2026',
        dtatendimento: '05/12/2026',
        dtEntrega: '',
        matricula: '104829',
        observacao: 'Vítima: Comercial Norte Eletro Ltda.',
        ematendimento: true,
        cobranca: true,
        concluido: false,
        modalidade: 'laudo',
        lacre: 4050,
      },
    ],
    demandaItens: [
      {
        id: 1,
        demanda: '00010248-51',
        codTipo: 1,
        numitem: 1,
        numerador: '1.',
        editavel: false,
        ordem: 1,
        descricao: '',
      },
      {
        id: 2,
        demanda: '00010248-51',
        codTipo: 1,
        numitem: 2,
        numerador: '2.',
        editavel: true,
        ordem: 2,
        descricao:
          'Em cumprimento à requisição contida na Requisição de Exame Pericial nº 142/2026, oriunda da Delegacia de Repressão aos Crimes de Trânsito, procedeu-se ao levantamento pericial no cruzamento da Av. Frei Serafim com Rua Coelho Rodrigues.',
      },
      {
        id: 3,
        demanda: '00010248-51',
        codTipo: 1,
        numitem: 10,
        numerador: '3.',
        editavel: true,
        ordem: 3,
        descricao: '',
      },
      {
        id: 4,
        demanda: '00010248-51',
        codTipo: 1,
        numitem: 250,
        numerador: '4.',
        editavel: true,
        ordem: 4,
        descricao: '',
      },
      {
        id: 5,
        demanda: '00010248-51',
        codTipo: 1,
        numitem: 700,
        numerador: '5.',
        editavel: true,
        ordem: 5,
        descricao: '',
      },
      {
        id: 6,
        demanda: '00010248-51',
        codTipo: 1,
        numitem: 800,
        numerador: '6.',
        editavel: false,
        ordem: 6,
        descricao: '',
      },
      {
        id: 7,
        demanda: '00010248-51',
        codTipo: 1,
        numitem: 850,
        numerador: '7.',
        editavel: true,
        ordem: 7,
        descricao: '',
      },
      {
        id: 8,
        demanda: '00010248-99',
        codTipo: 2,
        numitem: 1,
        numerador: '1.',
        editavel: false,
        ordem: 1,
        descricao: '',
      },
      {
        id: 9,
        demanda: '00010248-99',
        codTipo: 2,
        numitem: 2,
        numerador: '2.',
        editavel: true,
        ordem: 2,
        descricao: '',
      },
      {
        id: 10,
        demanda: '00010248-99',
        codTipo: 2,
        numitem: 500,
        numerador: '3.',
        editavel: true,
        ordem: 3,
        descricao: '',
      },
      {
        id: 11,
        demanda: '00010248-99',
        codTipo: 2,
        numitem: 800,
        numerador: '4.',
        editavel: false,
        ordem: 4,
        descricao: '',
      },
      {
        id: 12,
        demanda: '00010248-99',
        codTipo: 2,
        numitem: 850,
        numerador: '5.',
        editavel: true,
        ordem: 5,
        descricao: '',
      },
    ],
    demandaPerguntas: [
      {
        id: 1,
        demanda: '00010248-51',
        ordem: 1,
        codpergunta: 3,
        descpergunta: 'Qual a causa determinante do acidente de trânsito examinado?',
        resposta: 'Inobservância das normas de circulação e distância de segurança conforme dinâmica descrita.',
      },
    ],
    objetos: [
      {
        codobjeto: 1,
        demanda: '00010248-99',
        objeto: 'Aparelho celular Samsung Galaxy A55 5G, 256GB, cor azul escuro, tela íntegra, lacre 4050',
        quantidade: 2,
        valor: 2150,
        depreciacao: 15,
        fonte: 'Pesquisa de mercado varejista nacional (dez/2026)',
      },
      {
        codobjeto: 2,
        demanda: '00010248-99',
        objeto: 'Notebook Dell Inspiron 15, Core i5, 16GB RAM, SSD 512GB, cor prata',
        quantidade: 1,
        valor: 3400,
        depreciacao: 20,
        fonte: 'Tabela referência fabricante / varejo online',
      },
    ],
    veiculos: [
      {
        ordemveiculo: 1,
        demandaveiculo: '00010248-51',
        placa: 'PIQ4E21',
        cidadeplaca: 'Teresina',
        estadoplaca: 'PI',
        tipo: 'Automóvel',
        descricao: 'Fiat Argo Drive 1.0 Flex',
        observacoes: 'Airbag frontal deflagrado',
        cor: 'Prata',
        anofabricacao: 2023,
        anomodelo: 2024,
        niv: '9BD358A1NPY123456',
        proprietario: 'Marcos Antônio Silva',
        condutor: 'Marcos Antônio Silva',
        enderecocondutor: 'Rua Clodoaldo Freitas, 890',
        registro: '04829103847',
        categoria: 'B',
        datavalidade: '15/08/2029',
      },
      {
        ordemveiculo: 2,
        demandaveiculo: '00010248-51',
        placa: 'QRZ8J90',
        cidadeplaca: 'Teresina',
        estadoplaca: 'PI',
        tipo: 'Motocicleta',
        descricao: 'Honda CG 160 Titan',
        observacoes: 'Imobilizada sobre o acostamento direito',
        cor: 'Vermelha',
        anofabricacao: 2022,
        anomodelo: 2022,
        niv: '9C2KC2210NR098765',
        proprietario: 'João Pedro Sampaio',
        condutor: 'João Pedro Sampaio',
        enderecocondutor: 'Rua 24 de Janeiro, 210',
        registro: '05912837465',
        categoria: 'AB',
        datavalidade: '10/04/2028',
      },
    ],
    danos: [
      {
        ordDanos: 1,
        codVeiculo: 1,
        descDanos: 'Amolgamento e ruptura do para-choque dianteiro direito, com fratura do conjunto óptico direito.',
      },
      {
        ordDanos: 2,
        codVeiculo: 2,
        descDanos: 'Empenamento da bengala dianteira, ruptura do paralama e avaria no guidão.',
      },
    ],
    galeriaPastas: createInitialGaleriaPastas(),
    galeriaFotos: [],
    modelosDocumento: createInitialModelosDocumento(),
  };
}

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

interface YearIndex {
  demandaToYear: Record<string, string>;
  yearCounts: Record<string, number>;
}

const CADASTROS_FILE = path.join(DATA_DIR, 'cadastros.json');
const ANOS_DIR = path.join(DATA_DIR, 'anos');
const INDEX_FILE = path.join(ANOS_DIR, 'indice-demandas.json');

function writeJsonAtomic(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const json = JSON.stringify(data, null, 2);
  const tmpFile = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, json, 'utf-8');
  try {
    fs.renameSync(tmpFile, filePath);
  } catch {
    fs.writeFileSync(filePath, json, 'utf-8');
    if (fs.existsSync(tmpFile)) {
      try {
        fs.unlinkSync(tmpFile);
      } catch {
        // ignore cleanup failure
      }
    }
  }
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

function sanitizeYearKey(year: string): string {
  const clean = year.trim();
  if (/^\d{4}$/.test(clean)) return clean;
  if (clean === 'sem-data') return 'sem-data';
  return String(new Date().getFullYear());
}

function getYearShardPath(year: string): string {
  return path.join(ANOS_DIR, `demandas-${sanitizeYearKey(year)}.json`);
}

function createEmptyShard(year: string): YearShardData {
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

function splitFullDbToDisk(full: ForensicDatabase): { activeYear: string; years: Record<string, number> } {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(ANOS_DIR)) fs.mkdirSync(ANOS_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

  // Clean existing shard files in ANOS_DIR before writing full split
  for (const file of fs.readdirSync(ANOS_DIR)) {
    if (file.startsWith('demandas-') && file.endsWith('.json')) {
      fs.unlinkSync(path.join(ANOS_DIR, file));
    }
  }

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

  const cadastros: SharedCatalogs = {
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
  writeJsonAtomic(CADASTROS_FILE, cadastros);

  const index: YearIndex = { demandaToYear: {}, yearCounts: {} };
  for (const shard of shards) {
    writeJsonAtomic(getYearShardPath(shard.year), shard);
    index.yearCounts[shard.year] = shard.demandas.length;
    for (const d of shard.demandas) {
      index.demandaToYear[d.demanda] = shard.year;
    }
  }
  writeJsonAtomic(INDEX_FILE, index);

  const activeYear = resolveDefaultYearFromIndex(index);
  return { activeYear, years: index.yearCounts };
}

function ensureShardedStorage(): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(ANOS_DIR)) fs.mkdirSync(ANOS_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

  if (fs.existsSync(CADASTROS_FILE)) {
    if (!fs.existsSync(INDEX_FILE)) {
      rebuildIndexFromDisk();
    }
    return;
  }

  if (fs.existsSync(DB_FILE)) {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as ForensicDatabase;
    splitFullDbToDisk(parsed);
    return;
  }

  const seed = createInitialSeed();
  splitFullDbToDisk(seed);
}

function loadIndex(): YearIndex {
  ensureShardedStorage();
  if (!fs.existsSync(INDEX_FILE)) {
    return rebuildIndexFromDisk();
  }
  try {
    return JSON.parse(fs.readFileSync(INDEX_FILE, 'utf-8')) as YearIndex;
  } catch {
    return rebuildIndexFromDisk();
  }
}

function saveIndex(index: YearIndex): void {
  writeJsonAtomic(INDEX_FILE, index);
}

export function rebuildIndexFromDisk(): YearIndex {
  if (!fs.existsSync(ANOS_DIR)) fs.mkdirSync(ANOS_DIR, { recursive: true });
  const index: YearIndex = { demandaToYear: {}, yearCounts: {} };
  for (const file of fs.readdirSync(ANOS_DIR)) {
    const match = /^demandas-(.+)\.json$/.exec(file);
    if (!match) continue;
    const shard = JSON.parse(
      fs.readFileSync(path.join(ANOS_DIR, file), 'utf-8')
    ) as YearShardData;
    const year = sanitizeYearKey(shard.year || match[1]);
    index.yearCounts[year] = shard.demandas.length;
    for (const d of shard.demandas) {
      index.demandaToYear[d.demanda] = year;
    }
  }
  saveIndex(index);
  return index;
}

function sortYearsDesc(years: string[]): string[] {
  return [...years].sort((a, b) => {
    if (a === 'sem-data') return 1;
    if (b === 'sem-data') return -1;
    return Number(b) - Number(a);
  });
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

export function listYearInfos(): Array<{ year: string; count: number }> {
  const index = loadIndex();
  const keys = new Set(Object.keys(index.yearCounts));
  const currentYear = String(new Date().getFullYear());
  keys.add(currentYear);
  return sortYearsDesc(Array.from(keys)).map((year) => ({
    year,
    count: index.yearCounts[year] || 0,
  }));
}

export function resolveDefaultYear(): string {
  return resolveDefaultYearFromIndex(loadIndex());
}

export function loadCadastros(): SharedCatalogs {
  ensureShardedStorage();
  const parsed = JSON.parse(fs.readFileSync(CADASTROS_FILE, 'utf-8')) as Partial<SharedCatalogs>;
  let dirty = false;
  if (!Array.isArray(parsed.modelosDocumento)) {
    parsed.modelosDocumento = createInitialModelosDocumento();
    dirty = true;
  }
  if (!parsed.nextIds) {
    const allShards = listAllShardYearsOnDisk().map((y) => loadYearShard(y));
    parsed.nextIds = computeNextIdsFromShards(allShards);
    dirty = true;
  }
  const complete = parsed as SharedCatalogs;
  if (dirty) {
    saveCadastros(complete);
  }
  return complete;
}

export function saveCadastros(cad: SharedCatalogs): void {
  writeJsonAtomic(CADASTROS_FILE, cad);
}

export function allocateId(cad: SharedCatalogs, key: keyof NextIds): number {
  const id = cad.nextIds[key] || 1;
  cad.nextIds[key] = id + 1;
  return id;
}

export function listAllShardYearsOnDisk(): string[] {
  if (!fs.existsSync(ANOS_DIR)) return [];
  const years: string[] = [];
  for (const file of fs.readdirSync(ANOS_DIR)) {
    const match = /^demandas-(.+)\.json$/.exec(file);
    if (match) years.push(match[1]);
  }
  return sortYearsDesc(years);
}

export function loadYearShard(year: string): YearShardData {
  ensureShardedStorage();
  const key = sanitizeYearKey(year);
  const shardPath = getYearShardPath(key);
  if (!fs.existsSync(shardPath)) {
    return createEmptyShard(key);
  }
  return JSON.parse(fs.readFileSync(shardPath, 'utf-8')) as YearShardData;
}

export function saveYearShard(year: string, shard: YearShardData): void {
  const key = sanitizeYearKey(year);
  const normalized: YearShardData = { ...shard, year: key };
  writeJsonAtomic(getYearShardPath(key), normalized);
  const index = loadIndex();
  for (const [demCode, y] of Object.entries(index.demandaToYear)) {
    if (y === key) {
      delete index.demandaToYear[demCode];
    }
  }
  for (const d of normalized.demandas) {
    index.demandaToYear[d.demanda] = key;
  }
  index.yearCounts[key] = normalized.demandas.length;
  saveIndex(index);
}

export function loadDbForYear(requestedYear?: string): ForensicDatabase {
  const cad = loadCadastros();
  const targetYear = requestedYear ? sanitizeYearKey(requestedYear) : resolveDefaultYear();
  const shard = loadYearShard(targetYear);
  const { nextIds: _omit, ...sharedOnly } = cad;
  return {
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
    availableYears: listYearInfos(),
  };
}

export function findYearByDemanda(demandaCode: string): string | null {
  const index = loadIndex();
  if (index.demandaToYear[demandaCode]) {
    return index.demandaToYear[demandaCode];
  }
  return null;
}

export function findYearByChildId(
  kind: 'objeto' | 'veiculo' | 'dano' | 'galeriaPasta' | 'galeriaFoto',
  id: number,
  preferredYear?: string
): string | null {
  const allYears = listAllShardYearsOnDisk();
  const ordered = preferredYear
    ? [sanitizeYearKey(preferredYear), ...allYears.filter((y) => y !== sanitizeYearKey(preferredYear))]
    : allYears;

  for (const y of ordered) {
    const shard = loadYearShard(y);
    if (kind === 'objeto' && shard.objetos.some((o) => o.codobjeto === id)) return y;
    if (kind === 'veiculo' && shard.veiculos.some((v) => v.ordemveiculo === id)) return y;
    if (kind === 'dano' && shard.danos.some((d) => d.ordDanos === id)) return y;
    if (kind === 'galeriaPasta' && shard.galeriaPastas.some((p) => p.id === id)) return y;
    if (kind === 'galeriaFoto' && shard.galeriaFotos.some((f) => f.id === id)) return y;
  }
  return null;
}

export function moveDemandaToYear(
  demandaCode: string,
  fromYear: string,
  toYear: string
): void {
  const srcKey = sanitizeYearKey(fromYear);
  const dstKey = sanitizeYearKey(toYear);
  if (srcKey === dstKey) return;

  const srcShard = loadYearShard(srcKey);
  const dstShard = loadYearShard(dstKey);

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

  saveYearShard(srcKey, srcShard);
  saveYearShard(dstKey, dstShard);
}

export function searchAllYears(params: {
  q: string;
  scope: 'todos' | 'demandas' | 'objetos' | 'veiculos';
  ano?: string;
}): Array<{
  demanda: string;
  ano: string;
  categoria: 'Demanda' | 'Objeto' | 'Veículo' | 'Item/Texto';
  resumo: string;
  detalhe: string;
}> {
  const cad = loadCadastros();
  const q = params.q.trim().toLowerCase();
  const targetYears =
    params.ano && params.ano !== 'todos'
      ? [sanitizeYearKey(params.ano)]
      : listAllShardYearsOnDisk();

  const hits: Array<{
    demanda: string;
    ano: string;
    categoria: 'Demanda' | 'Objeto' | 'Veículo' | 'Item/Texto';
    resumo: string;
    detalhe: string;
  }> = [];

  for (const year of targetYears) {
    const shard = loadYearShard(year);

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

export function searchTextsAllYears(params: {
  q: string;
  ano?: string;
}): Array<{
  source: 'Modelo Padrão' | 'Laudo Anterior';
  ano?: string;
  demanda?: string;
  ref: string;
  text: string;
}> {
  const cad = loadCadastros();
  const q = params.q.trim().toLowerCase();
  if (!q) return [];

  const results: Array<{
    source: 'Modelo Padrão' | 'Laudo Anterior';
    ano?: string;
    demanda?: string;
    ref: string;
    text: string;
  }> = [];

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
      : listAllShardYearsOnDisk();

  for (const year of targetYears) {
    const shard = loadYearShard(year);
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

function sanitizeCroquiDemandaFileKey(demandaCode: string): string {
  return String(demandaCode || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_');
}

export function loadCroquiAssetsFromDisk(): CroquiAssetsBundle {
  if (!fs.existsSync(CROQUI_ASSETS_FILE)) {
    return { vehicleImages: {}, customSymbols: [] };
  }
  try {
    const raw = JSON.parse(fs.readFileSync(CROQUI_ASSETS_FILE, 'utf-8')) as Partial<CroquiAssetsBundle>;
    return {
      vehicleImages:
        raw.vehicleImages && typeof raw.vehicleImages === 'object'
          ? (raw.vehicleImages as VehicleCustomImageMap)
          : {},
      customSymbols: Array.isArray(raw.customSymbols)
        ? (raw.customSymbols as CroquiCustomSymbol[])
        : [],
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
    };
  } catch {
    return { vehicleImages: {}, customSymbols: [] };
  }
}

export function saveCroquiAssetsToDisk(bundle: CroquiAssetsBundle): CroquiAssetsBundle {
  const normalized: CroquiAssetsBundle = {
    vehicleImages:
      bundle?.vehicleImages && typeof bundle.vehicleImages === 'object'
        ? bundle.vehicleImages
        : {},
    customSymbols: Array.isArray(bundle?.customSymbols) ? bundle.customSymbols : [],
    updatedAt: bundle?.updatedAt || new Date().toISOString(),
  };
  writeJsonAtomic(CROQUI_ASSETS_FILE, normalized);
  return normalized;
}

export function loadCroquiProjectFromDisk(demandaCode: string): CroquiProjectState | null {
  const safeKey = sanitizeCroquiDemandaFileKey(demandaCode);
  if (!safeKey) return null;
  const filePath = path.join(CROQUI_PROJETOS_DIR, `${safeKey}.json`);
  if (!fs.existsSync(filePath)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as CroquiProjectState;
    if (!parsed || !Array.isArray(parsed.objects)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveCroquiProjectToDisk(
  demandaCode: string,
  project: CroquiProjectState
): CroquiProjectState {
  const safeKey = sanitizeCroquiDemandaFileKey(demandaCode);
  if (!safeKey) {
    throw new Error('Código de demanda inválido para salvar croqui.');
  }
  const normalized: CroquiProjectState = {
    ...project,
    demandaCode: demandaCode.trim(),
    updatedAt: project.updatedAt || new Date().toISOString(),
  };
  const filePath = path.join(CROQUI_PROJETOS_DIR, `${safeKey}.json`);
  writeJsonAtomic(filePath, normalized);
  return normalized;
}

export function deleteCroquiProjectFromDisk(demandaCode: string): void {
  const safeKey = sanitizeCroquiDemandaFileKey(demandaCode);
  if (!safeKey) return;
  const filePath = path.join(CROQUI_PROJETOS_DIR, `${safeKey}.json`);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

export function exportFullDatabase(): ForensicDatabase {
  const cad = loadCadastros();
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
  for (const year of listAllShardYearsOnDisk()) {
    const shard = loadYearShard(year);
    full.demandas.push(...shard.demandas);
    full.demandaItens.push(...shard.demandaItens);
    full.demandaPerguntas.push(...shard.demandaPerguntas);
    full.objetos.push(...shard.objetos);
    full.veiculos.push(...shard.veiculos);
    full.danos.push(...shard.danos);
    full.galeriaPastas.push(...shard.galeriaPastas);
    full.galeriaFotos.push(...shard.galeriaFotos);
  }

  const assets = loadCroquiAssetsFromDisk();
  if (
    Object.keys(assets.vehicleImages).length > 0 ||
    assets.customSymbols.length > 0
  ) {
    full.croquiAssets = assets;
  }

  if (fs.existsSync(CROQUI_PROJETOS_DIR)) {
    const croquiMap: Record<string, CroquiProjectState> = {};
    for (const file of fs.readdirSync(CROQUI_PROJETOS_DIR)) {
      if (!file.endsWith('.json')) continue;
      try {
        const proj = JSON.parse(
          fs.readFileSync(path.join(CROQUI_PROJETOS_DIR, file), 'utf-8')
        ) as CroquiProjectState;
        const key = proj.demandaCode || file.replace(/\.json$/, '');
        if (proj && Array.isArray(proj.objects)) {
          croquiMap[key] = proj;
        }
      } catch {
        // ignore unreadable croqui file
      }
    }
    if (Object.keys(croquiMap).length > 0) {
      full.croquiProjects = croquiMap;
    }
  }

  return full;
}

export function importFullDatabase(incoming: ForensicDatabase): {
  activeYear: string;
  years: Record<string, number>;
} {
  const result = splitFullDbToDisk(incoming);
  if (incoming.croquiAssets) {
    saveCroquiAssetsToDisk(incoming.croquiAssets);
  }
  if (incoming.croquiProjects && typeof incoming.croquiProjects === 'object') {
    for (const [demCode, project] of Object.entries(incoming.croquiProjects)) {
      if (project && Array.isArray(project.objects)) {
        saveCroquiProjectToDisk(demCode, project);
      }
    }
  }
  return result;
}

interface StoredAiUsageStore {
  dailyTokenLimit: number | null;
  monthlyTokenLimit: number | null;
  textProvider: AiTextProviderPreference;
  archivedTotals: {
    requests: number;
    promptTokens: number;
    outputTokens: number;
    thoughtsTokens: number;
    cachedTokens: number;
    totalTokens: number;
  };
  events: AiUsageEvent[];
}

function normalizeTextProvider(val: unknown): AiTextProviderPreference {
  if (
    val === 'gemini' ||
    val === 'deepseek-chat' ||
    val === 'deepseek-reasoner' ||
    val === 'auto'
  ) {
    return val;
  }
  return 'auto';
}

const MAX_STORED_AI_EVENTS = 2500;

const AI_OPERATION_LABELS: Record<AiUsageOperation, string> = {
  'extrair-pdf': 'Extrair PDF / Ficha de Local',
  'redigir-item': 'Redigir Item do Laudo',
  'chat-laudo': 'Chat Assistido do Laudo',
  'legendar-fotos': 'Legendar Fotografias',
  'gerar-croqui': 'Gerar Croqui Editável',
  'gerar-croqui-realista': 'Gerar Croqui Realista',
};

function emptyAiTotals() {
  return {
    requests: 0,
    promptTokens: 0,
    outputTokens: 0,
    thoughtsTokens: 0,
    cachedTokens: 0,
    totalTokens: 0,
  };
}

function readAiUsageStore(): StoredAiUsageStore {
  try {
    if (fs.existsSync(AI_USAGE_FILE)) {
      const raw = JSON.parse(
        fs.readFileSync(AI_USAGE_FILE, 'utf-8')
      ) as Partial<StoredAiUsageStore>;
      return {
        dailyTokenLimit:
          typeof raw.dailyTokenLimit === 'number' && raw.dailyTokenLimit > 0
            ? Math.round(raw.dailyTokenLimit)
            : null,
        monthlyTokenLimit:
          typeof raw.monthlyTokenLimit === 'number' && raw.monthlyTokenLimit > 0
            ? Math.round(raw.monthlyTokenLimit)
            : null,
        textProvider: normalizeTextProvider(raw.textProvider),
        archivedTotals: {
          ...emptyAiTotals(),
          ...(raw.archivedTotals || {}),
        },
        events: Array.isArray(raw.events) ? raw.events : [],
      };
    }
  } catch {
    // fallback to clean store
  }
  return {
    dailyTokenLimit: null,
    monthlyTokenLimit: null,
    textProvider: 'auto',
    archivedTotals: emptyAiTotals(),
    events: [],
  };
}

function writeAiUsageStore(store: StoredAiUsageStore): void {
  writeJsonAtomic(AI_USAGE_FILE, store);
}

function localDateKey(dateInput: Date | string): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (!Number.isFinite(d.getTime())) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function recordAiUsageEvent(
  event: Omit<AiUsageEvent, 'id' | 'timestamp'>
): AiUsageEvent {
  const store = readAiUsageStore();
  const promptTokens = Math.max(0, Math.round(event.promptTokens || 0));
  const outputTokens = Math.max(0, Math.round(event.outputTokens || 0));
  const thoughtsTokens = Math.max(0, Math.round(event.thoughtsTokens || 0));
  const cachedTokens = Math.max(0, Math.round(event.cachedTokens || 0));
  const computedTotal = Math.max(
    0,
    Math.round(event.totalTokens || promptTokens + outputTokens + thoughtsTokens)
  );

  const entry: AiUsageEvent = {
    id: `ai_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    timestamp: new Date().toISOString(),
    operation: event.operation,
    label: event.label || AI_OPERATION_LABELS[event.operation] || event.operation,
    model: event.model || 'gemini',
    ...(event.demanda ? { demanda: event.demanda } : {}),
    promptTokens,
    outputTokens,
    thoughtsTokens,
    cachedTokens,
    totalTokens: computedTotal,
  };

  store.events.push(entry);
  if (store.events.length > MAX_STORED_AI_EVENTS) {
    const overflowCount = store.events.length - MAX_STORED_AI_EVENTS;
    const evicted = store.events.splice(0, overflowCount);
    for (const ev of evicted) {
      store.archivedTotals.requests += 1;
      store.archivedTotals.promptTokens += ev.promptTokens || 0;
      store.archivedTotals.outputTokens += ev.outputTokens || 0;
      store.archivedTotals.thoughtsTokens += ev.thoughtsTokens || 0;
      store.archivedTotals.cachedTokens += ev.cachedTokens || 0;
      store.archivedTotals.totalTokens += ev.totalTokens || 0;
    }
  }

  writeAiUsageStore(store);
  return entry;
}

export function getAiUsageSummary(): AiUsageSummary {
  const store = readAiUsageStore();
  const now = new Date();
  const todayKey = localDateKey(now);
  const monthKey = todayKey.slice(0, 7);

  const totals = { ...store.archivedTotals };
  const today = {
    date: todayKey,
    requests: 0,
    promptTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
  };
  const month = {
    monthKey,
    requests: 0,
    promptTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
  };

  const opMap = new Map<
    AiUsageOperation,
    {
      operation: AiUsageOperation;
      label: string;
      requests: number;
      promptTokens: number;
      outputTokens: number;
      totalTokens: number;
    }
  >();
  const modelMap = new Map<
    string,
    { model: string; requests: number; totalTokens: number }
  >();

  for (const ev of store.events) {
    totals.requests += 1;
    totals.promptTokens += ev.promptTokens || 0;
    totals.outputTokens += ev.outputTokens || 0;
    totals.thoughtsTokens += ev.thoughtsTokens || 0;
    totals.cachedTokens += ev.cachedTokens || 0;
    totals.totalTokens += ev.totalTokens || 0;

    const evDate = localDateKey(ev.timestamp);
    if (evDate === todayKey) {
      today.requests += 1;
      today.promptTokens += ev.promptTokens || 0;
      today.outputTokens += ev.outputTokens || 0;
      today.totalTokens += ev.totalTokens || 0;
    }
    if (evDate.slice(0, 7) === monthKey) {
      month.requests += 1;
      month.promptTokens += ev.promptTokens || 0;
      month.outputTokens += ev.outputTokens || 0;
      month.totalTokens += ev.totalTokens || 0;
    }

    const opEntry = opMap.get(ev.operation) || {
      operation: ev.operation,
      label: AI_OPERATION_LABELS[ev.operation] || ev.label || ev.operation,
      requests: 0,
      promptTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
    };
    opEntry.requests += 1;
    opEntry.promptTokens += ev.promptTokens || 0;
    opEntry.outputTokens += ev.outputTokens || 0;
    opEntry.totalTokens += ev.totalTokens || 0;
    opMap.set(ev.operation, opEntry);

    const modelKey = ev.model || 'gemini';
    const modelEntry = modelMap.get(modelKey) || {
      model: modelKey,
      requests: 0,
      totalTokens: 0,
    };
    modelEntry.requests += 1;
    modelEntry.totalTokens += ev.totalTokens || 0;
    modelMap.set(modelKey, modelEntry);
  }

  return {
    dailyTokenLimit: store.dailyTokenLimit,
    monthlyTokenLimit: store.monthlyTokenLimit,
    providerConfig: getAiProviderConfig(store),
    totals,
    today,
    month,
    byOperation: Array.from(opMap.values()).sort(
      (a, b) => b.totalTokens - a.totalTokens
    ),
    byModel: Array.from(modelMap.values()).sort(
      (a, b) => b.totalTokens - a.totalTokens
    ),
    recentEvents: store.events.slice(-60).reverse(),
  };
}

export function getAiProviderConfig(storeOverride?: StoredAiUsageStore): AiProviderConfig {
  const store = storeOverride || readAiUsageStore();
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const deepseekConfigured = Boolean(process.env.DEEPSEEK_API_KEY?.trim());
  const textProvider = normalizeTextProvider(store.textProvider);
  let effectiveTextProvider: AiProviderConfig['effectiveTextProvider'] = 'gemini';
  if (textProvider === 'deepseek-chat' || textProvider === 'deepseek-reasoner') {
    effectiveTextProvider = textProvider;
  } else if (textProvider === 'auto' && deepseekConfigured) {
    effectiveTextProvider = 'deepseek-chat';
  }
  return {
    textProvider,
    geminiConfigured,
    deepseekConfigured,
    effectiveTextProvider,
  };
}

export function updateAiProviderPreference(
  textProvider: AiTextProviderPreference
): AiProviderConfig {
  const store = readAiUsageStore();
  store.textProvider = normalizeTextProvider(textProvider);
  writeAiUsageStore(store);
  return getAiProviderConfig(store);
}

export function updateAiUsageLimits(limits: {
  dailyTokenLimit?: number | null;
  monthlyTokenLimit?: number | null;
}): AiUsageSummary {
  const store = readAiUsageStore();
  if (limits.dailyTokenLimit !== undefined) {
    store.dailyTokenLimit =
      typeof limits.dailyTokenLimit === 'number' && limits.dailyTokenLimit > 0
        ? Math.round(limits.dailyTokenLimit)
        : null;
  }
  if (limits.monthlyTokenLimit !== undefined) {
    store.monthlyTokenLimit =
      typeof limits.monthlyTokenLimit === 'number' && limits.monthlyTokenLimit > 0
        ? Math.round(limits.monthlyTokenLimit)
        : null;
  }
  writeAiUsageStore(store);
  return getAiUsageSummary();
}

export function resetAiUsageHistory(): AiUsageSummary {
  const store = readAiUsageStore();
  store.archivedTotals = emptyAiTotals();
  store.events = [];
  writeAiUsageStore(store);
  return getAiUsageSummary();
}


