import type { ForensicDatabase } from '../types/forensic';

// Pure TypeScript synchronous SHA-256 (returns lowercase hex matching Node's crypto.createHash('sha256'))
export function sha256Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLen = bytes.length * 8;
  const padLen = ((bytes.length + 8) >> 6 << 6) + 64;
  const padded = new Uint8Array(padLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(padLen - 4, bitLen >>> 0, false);

  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  const w = new Uint32Array(64);

  for (let i = 0; i < padLen; i += 64) {
    for (let t = 0; t < 16; t++) {
      w[t] = view.getUint32(i + t * 4, false);
    }
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
      const s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[t] + w[t]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((n) => n.toString(16).padStart(8, '0'))
    .join('');
}

export function createInitialModelosDocumento(): ForensicDatabase['modelosDocumento'] {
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

export function createInitialSeed(): ForensicDatabase {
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
        senhausuario: sha256Hex('1234'),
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
        senhausuario: sha256Hex('1234'),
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
      { id: 1, demanda: '00010248-51', codTipo: 1, numitem: 1, numerador: '1.', editavel: false, ordem: 1, descricao: '' },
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
      { id: 3, demanda: '00010248-51', codTipo: 1, numitem: 10, numerador: '3.', editavel: true, ordem: 3, descricao: '' },
      { id: 4, demanda: '00010248-51', codTipo: 1, numitem: 250, numerador: '4.', editavel: true, ordem: 4, descricao: '' },
      { id: 5, demanda: '00010248-51', codTipo: 1, numitem: 700, numerador: '5.', editavel: true, ordem: 5, descricao: '' },
      { id: 6, demanda: '00010248-51', codTipo: 1, numitem: 800, numerador: '6.', editavel: false, ordem: 6, descricao: '' },
      { id: 7, demanda: '00010248-51', codTipo: 1, numitem: 850, numerador: '7.', editavel: true, ordem: 7, descricao: '' },
      { id: 8, demanda: '00010248-99', codTipo: 2, numitem: 1, numerador: '1.', editavel: false, ordem: 1, descricao: '' },
      { id: 9, demanda: '00010248-99', codTipo: 2, numitem: 2, numerador: '2.', editavel: true, ordem: 2, descricao: '' },
      { id: 10, demanda: '00010248-99', codTipo: 2, numitem: 500, numerador: '3.', editavel: true, ordem: 3, descricao: '' },
      { id: 11, demanda: '00010248-99', codTipo: 2, numitem: 800, numerador: '4.', editavel: false, ordem: 4, descricao: '' },
      { id: 12, demanda: '00010248-99', codTipo: 2, numitem: 850, numerador: '5.', editavel: true, ordem: 5, descricao: '' },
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
    galeriaPastas: [
      { id: 1, demanda: '00010248-51', nome: 'Visão Geral do Local', ordem: 1 },
      { id: 2, demanda: '00010248-51', nome: 'Veículos e Avarias', ordem: 2 },
      { id: 3, demanda: '00010248-51', nome: 'Vestígios na Pista', ordem: 3 },
      { id: 4, demanda: '00010248-99', nome: 'Objetos Lacrados', ordem: 1 },
    ],
    galeriaFotos: [],
    modelosDocumento: createInitialModelosDocumento(),
  };
}
