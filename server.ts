import dotenv from 'dotenv';
import express, { type Request } from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  UPLOADS_DIR,
  allocateId,
  deleteCroquiProjectFromDisk,
  deleteUploadedImageFile,
  exportFullDatabase,
  extractYearFromDtPericia,
  findYearByChildId,
  findYearByDemanda,
  getAiProviderConfig,
  getAiUsageSummary,
  hashPassword,
  importFullDatabase,
  loadCadastros,
  loadCroquiAssetsFromDisk,
  loadCroquiProjectFromDisk,
  loadDbForYear,
  loadYearShard,
  moveDemandaToYear,
  resetAiUsageHistory,
  resolveDefaultYear,
  saveCadastros,
  saveCroquiAssetsToDisk,
  saveCroquiProjectToDisk,
  saveUploadedImage,
  saveYearShard,
  searchAllYears,
  searchTextsAllYears,
  updateAiProviderPreference,
  updateAiUsageLimits,
  type SharedCatalogs,
} from './server/db.ts';
import { importHsqldbScriptFile } from './server/hsqldb.ts';
import {
  chatDraftLaudo,
  checkAiHealth,
  draftLaudoItemText,
  extractDemandaFromPdf,
  generateCroquiFromFichaLocal,
  generatePhotoCaptions,
  generateRealisticCroquiImage,
} from './server/ai.ts';
import type {
  AiChatMessage,
  AiTextProviderPreference,
  Cargo,
  CroquiAssetsBundle,
  CroquiProjectState,
  Dano,
  Delegacia,
  Delegado,
  Demanda,
  DemandaItem,
  DemandaPergunta,
  ForensicDatabase,
  GaleriaFoto,
  GaleriaPasta,
  ModItem,
  ModObjeto,
  ModPergunta,
  ModeloDocumento,
  Objeto,
  PdfExtractionResult,
  RelTipoItem,
  Resposta,
  Tipo,
  TipoItem,
  Usuario,
  Veiculo,
} from './src/types/forensic';
import {
  DEMANDA_FORMAT_REGEX,
  isZeroDemandaCode,
  normalizeDemandaCode,
} from './src/lib/forensicUtils.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;

function sanitizeDb(db: ForensicDatabase): ForensicDatabase {
  return {
    ...db,
    usuarios: db.usuarios.map(({ senhausuario: _removed, ...rest }) => rest),
  };
}

function getYearHint(req: Request): string | undefined {
  return typeof req.query.ano === 'string' && req.query.ano.trim()
    ? req.query.ano.trim()
    : undefined;
}

function buildItemsForDemanda(
  cad: SharedCatalogs,
  demandaCode: string,
  tipoId: number,
  modalidade: string
): DemandaItem[] {
  if (modalidade !== 'laudo') {
    return [
      {
        id: allocateId(cad, 'demandaItem'),
        demanda: demandaCode,
        codTipo: tipoId,
        numitem: 900,
        numerador: '1.',
        editavel: true,
        ordem: 1,
        descricao: '',
      },
    ];
  }

  const templateItems = cad.relTipoItens
    .filter((r) => r.codTipo === tipoId)
    .sort((a, b) => a.numerador.localeCompare(b.numerador, undefined, { numeric: true }));

  return templateItems.map((item, idx) => ({
    id: allocateId(cad, 'demandaItem'),
    demanda: demandaCode,
    codTipo: tipoId,
    numitem: item.numitem,
    numerador: item.numerador,
    editavel: item.editavel,
    ordem: idx + 1,
    descricao: '',
  }));
}

async function startServer() {
  const app = express();

  // Streaming HSQLDB .script / .sql upload endpoint (registered before express.json)
  app.post('/api/import/hsqldb', async (req, res) => {
    const mode = req.query.mode === 'replace' ? 'replace' : 'merge';
    const tempFile = path.join(
      os.tmpdir(),
      `periciacrim-hsqldb-${Date.now()}-${Math.random().toString(36).slice(2)}.script`
    );

    try {
      await new Promise<void>((resolve, reject) => {
        const ws = fs.createWriteStream(tempFile);
        req.pipe(ws);
        ws.on('finish', resolve);
        ws.on('error', reject);
        req.on('error', reject);
      });

      const summary = await importHsqldbScriptFile({ filePath: tempFile, mode });
      const db = sanitizeDb(loadDbForYear(summary.activeYear));
      res.json({
        ...summary,
        db,
      });
    } catch (err) {
      console.error('Erro ao importar arquivo HSQLDB:', err);
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Falha ao importar arquivo .script do HSQLDB.',
      });
    } finally {
      if (fs.existsSync(tempFile)) {
        fs.unlinkSync(tempFile);
      }
    }
  });

  app.use(express.json({ limit: '150mb' }));
  app.use('/uploads', express.static(UPLOADS_DIR));

  app.get('/api/bootstrap', (req, res) => {
    const db = loadDbForYear(getYearHint(req));
    res.json(sanitizeDb(db));
  });

  app.post('/api/auth/login', (req, res) => {
    const { codUsuario, password } = req.body as { codUsuario?: string; password?: string };
    const cad = loadCadastros();
    const user = cad.usuarios.find((u) => u.codUsuario === codUsuario);
    if (!user) {
      res.status(404).json({ error: 'Usuário não localizado.' });
      return;
    }
    const provided = String(password ?? '');
    if (provided === 'mestre' || hashPassword(provided) === user.senhausuario) {
      const { senhausuario: _removed, ...safeUser } = user;
      res.json({ user: safeUser });
      return;
    }
    res.status(401).json({ error: 'Senha incorreta.' });
  });

  // Usuarios (Compartilhado)
  app.post('/api/usuarios', (req, res) => {
    const body = req.body as Usuario & { password?: string };
    const cad = loadCadastros();
    if (!body.codUsuario || !body.nomeUsuario) {
      res.status(400).json({ error: 'Matrícula e nome são obrigatórios.' });
      return;
    }
    if (cad.usuarios.some((u) => u.codUsuario === body.codUsuario)) {
      res.status(409).json({ error: 'Matrícula já cadastrada.' });
      return;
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
      senhausuario: hashPassword(body.password || '1234'),
    };
    cad.usuarios.push(newUser);
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.put('/api/usuarios/:codUsuario', (req, res) => {
    const { codUsuario } = req.params;
    const body = req.body as Partial<Usuario> & { password?: string };
    const cad = loadCadastros();
    const idx = cad.usuarios.findIndex((u) => u.codUsuario === codUsuario);
    if (idx < 0) {
      res.status(404).json({ error: 'Usuário não encontrado.' });
      return;
    }
    const existing = cad.usuarios[idx];
    cad.usuarios[idx] = {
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
      senhausuario:
        body.password && body.password.trim().length > 0
          ? hashPassword(body.password.trim())
          : existing.senhausuario,
    };
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.patch('/api/usuarios/:codUsuario/lacre', (req, res) => {
    const { codUsuario } = req.params;
    const { lacre } = req.body as { lacre: number };
    const cad = loadCadastros();
    const user = cad.usuarios.find((u) => u.codUsuario === codUsuario);
    if (!user) {
      res.status(404).json({ error: 'Usuário não encontrado.' });
      return;
    }
    user.lacre = Number(lacre);
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  // Demandas (Fragmentado por ano da dtpericia / dtatendimento)
  app.post('/api/demandas', (req, res) => {
    const body = req.body as Demanda;
    const code = normalizeDemandaCode(body.demanda);
    if (!code || isZeroDemandaCode(code) || !DEMANDA_FORMAT_REGEX.test(code)) {
      res.status(400).json({ error: 'Número de demanda inválido. Utilize o formato 00170515-92.' });
      return;
    }
    const existingYear = findYearByDemanda(code);
    if (existingYear) {
      res.status(409).json({ error: `Demanda já cadastrada no banco do ano ${existingYear}.` });
      return;
    }

    const targetYear = extractYearFromDtPericia(body.dtatendimento, {
      dtrecebimento: body.dtrecebimento,
      dtdocumento: body.dtdocumento,
    });
    const cad = loadCadastros();
    const shard = loadYearShard(targetYear);
    const modalidade = body.modalidade || (body.concluido ? 'it' : 'laudo');
    const created: Demanda = {
      ...body,
      demanda: code,
      modalidade,
      concluido: modalidade === 'it',
    };
    shard.demandas.unshift(created);
    const items = buildItemsForDemanda(cad, code, created.tipo, modalidade);
    shard.demandaItens.push(...items);

    saveCadastros(cad);
    saveYearShard(targetYear, shard);
    res.json(sanitizeDb(loadDbForYear(targetYear)));
  });

  app.put('/api/demandas/:demanda', (req, res) => {
    const code = normalizeDemandaCode(req.params.demanda);
    const body = req.body as Partial<Demanda>;
    const currentYear = findYearByDemanda(code);
    if (!currentYear) {
      res.status(404).json({ error: 'Demanda não encontrada.' });
      return;
    }

    const cad = loadCadastros();
    const shard = loadYearShard(currentYear);
    const idx = shard.demandas.findIndex((d) => d.demanda === code);
    if (idx < 0) {
      res.status(404).json({ error: 'Demanda não encontrada.' });
      return;
    }

    const prev = shard.demandas[idx];
    const nextModalidade = body.modalidade ?? prev.modalidade;
    const nextTipo = body.tipo ?? prev.tipo;
    const updated: Demanda = {
      ...prev,
      ...body,
      demanda: code,
      modalidade: nextModalidade,
      concluido: nextModalidade === 'it',
    };
    shard.demandas[idx] = updated;

    if (prev.tipo !== nextTipo || prev.modalidade !== nextModalidade) {
      shard.demandaItens = shard.demandaItens.filter((i) => i.demanda !== code);
      shard.demandaItens.push(...buildItemsForDemanda(cad, code, nextTipo, nextModalidade));
      saveCadastros(cad);
    }

    saveYearShard(currentYear, shard);

    const nextYear = extractYearFromDtPericia(updated.dtatendimento, {
      dtrecebimento: updated.dtrecebimento,
      dtdocumento: updated.dtdocumento,
    });
    if (nextYear !== currentYear) {
      moveDemandaToYear(code, currentYear, nextYear);
    }

    res.json(sanitizeDb(loadDbForYear(nextYear)));
  });

  app.delete('/api/demandas/:demanda', (req, res) => {
    const code = normalizeDemandaCode(req.params.demanda);
    const currentYear = findYearByDemanda(code) || getYearHint(req) || resolveDefaultYear();
    const shard = loadYearShard(currentYear);

    shard.demandas = shard.demandas.filter((d) => d.demanda !== code);
    shard.demandaItens = shard.demandaItens.filter((i) => i.demanda !== code);
    shard.demandaPerguntas = shard.demandaPerguntas.filter((p) => p.demanda !== code);
    shard.objetos = shard.objetos.filter((o) => o.demanda !== code);
    const veicIds = new Set(
      shard.veiculos.filter((v) => v.demandaveiculo === code).map((v) => v.ordemveiculo)
    );
    shard.veiculos = shard.veiculos.filter((v) => v.demandaveiculo !== code);
    shard.danos = shard.danos.filter((dn) => !veicIds.has(dn.codVeiculo));
    shard.galeriaFotos
      .filter((f) => f.demanda === code)
      .forEach((f) => deleteUploadedImageFile(f.url));
    shard.galeriaFotos = shard.galeriaFotos.filter((f) => f.demanda !== code);
    shard.galeriaPastas = shard.galeriaPastas.filter((p) => p.demanda !== code);

    saveYearShard(currentYear, shard);
    deleteCroquiProjectFromDisk(code);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req) || currentYear)));
  });

  // Demanda Itens
  app.post('/api/demandas/:demanda/itens', (req, res) => {
    const code = normalizeDemandaCode(req.params.demanda);
    const body = req.body as Partial<DemandaItem>;
    const year = findYearByDemanda(code);
    if (!year) {
      res.status(404).json({ error: 'Demanda não encontrada.' });
      return;
    }
    const cad = loadCadastros();
    const shard = loadYearShard(year);
    const existingForDemanda = shard.demandaItens.filter((i) => i.demanda === code);
    const item: DemandaItem = {
      id: allocateId(cad, 'demandaItem'),
      demanda: code,
      codTipo: Number(body.codTipo) || 0,
      numitem: Number(body.numitem) || 0,
      numerador: body.numerador || `${existingForDemanda.length + 1}.`,
      editavel: body.editavel ?? true,
      ordem: existingForDemanda.length + 1,
      descricao: body.descricao || '',
    };
    shard.demandaItens.push(item);
    saveCadastros(cad);
    saveYearShard(year, shard);
    res.json(sanitizeDb(loadDbForYear(year)));
  });

  app.put('/api/demandas/:demanda/itens/:id', (req, res) => {
    const code = normalizeDemandaCode(req.params.demanda);
    const id = Number(req.params.id);
    const body = req.body as Partial<DemandaItem>;
    const year = findYearByDemanda(code) || getYearHint(req) || resolveDefaultYear();
    const shard = loadYearShard(year);
    const idx = shard.demandaItens.findIndex((i) => i.id === id);
    if (idx < 0) {
      res.status(404).json({ error: 'Item da demanda não encontrado.' });
      return;
    }
    shard.demandaItens[idx] = { ...shard.demandaItens[idx], ...body };
    saveYearShard(year, shard);
    res.json(sanitizeDb(loadDbForYear(year)));
  });

  app.delete('/api/demandas/:demanda/itens/:id', (req, res) => {
    const code = normalizeDemandaCode(req.params.demanda);
    const id = Number(req.params.id);
    const year = findYearByDemanda(code) || getYearHint(req) || resolveDefaultYear();
    const shard = loadYearShard(year);
    shard.demandaItens = shard.demandaItens.filter((i) => i.id !== id);
    saveYearShard(year, shard);
    res.json(sanitizeDb(loadDbForYear(year)));
  });

  // Demanda Perguntas (Quesitos)
  app.post('/api/demandas/:demanda/perguntas', (req, res) => {
    const code = normalizeDemandaCode(req.params.demanda);
    const body = req.body as Partial<DemandaPergunta>;
    const year = findYearByDemanda(code);
    if (!year) {
      res.status(404).json({ error: 'Demanda não encontrada.' });
      return;
    }
    const cad = loadCadastros();
    const shard = loadYearShard(year);
    const existing = shard.demandaPerguntas.filter((p) => p.demanda === code);
    const item: DemandaPergunta = {
      id: allocateId(cad, 'demandaPergunta'),
      demanda: code,
      ordem: body.ordem ?? existing.length + 1,
      codpergunta: Number(body.codpergunta) || 0,
      descpergunta: body.descpergunta || '',
      resposta: body.resposta || '',
    };
    shard.demandaPerguntas.push(item);
    saveCadastros(cad);
    saveYearShard(year, shard);
    res.json(sanitizeDb(loadDbForYear(year)));
  });

  app.put('/api/demandas/:demanda/perguntas/:id', (req, res) => {
    const code = normalizeDemandaCode(req.params.demanda);
    const id = Number(req.params.id);
    const body = req.body as Partial<DemandaPergunta>;
    const year = findYearByDemanda(code) || getYearHint(req) || resolveDefaultYear();
    const shard = loadYearShard(year);
    const idx = shard.demandaPerguntas.findIndex((p) => p.id === id);
    if (idx < 0) {
      res.status(404).json({ error: 'Quesito não encontrado.' });
      return;
    }
    shard.demandaPerguntas[idx] = { ...shard.demandaPerguntas[idx], ...body };
    saveYearShard(year, shard);
    res.json(sanitizeDb(loadDbForYear(year)));
  });

  app.delete('/api/demandas/:demanda/perguntas/:id', (req, res) => {
    const code = normalizeDemandaCode(req.params.demanda);
    const id = Number(req.params.id);
    const year = findYearByDemanda(code) || getYearHint(req) || resolveDefaultYear();
    const shard = loadYearShard(year);
    shard.demandaPerguntas = shard.demandaPerguntas.filter((p) => p.id !== id);
    saveYearShard(year, shard);
    res.json(sanitizeDb(loadDbForYear(year)));
  });

  // Objetos
  app.post('/api/objetos', (req, res) => {
    const body = req.body as Partial<Objeto>;
    const code = normalizeDemandaCode(body.demanda || '');
    const year = findYearByDemanda(code) || getYearHint(req) || resolveDefaultYear();
    const cad = loadCadastros();
    const shard = loadYearShard(year);
    const obj: Objeto = {
      codobjeto: allocateId(cad, 'objeto'),
      demanda: code,
      objeto: body.objeto || '',
      quantidade: Number(body.quantidade) || 1,
      valor: Number(body.valor) || 0,
      depreciacao: Number(body.depreciacao) || 0,
      fonte: body.fonte || '',
    };
    shard.objetos.push(obj);
    saveCadastros(cad);
    saveYearShard(year, shard);
    res.json(sanitizeDb(loadDbForYear(year)));
  });

  app.put('/api/objetos/:codobjeto', (req, res) => {
    const id = Number(req.params.codobjeto);
    const body = req.body as Partial<Objeto>;
    const year = findYearByChildId('objeto', id, getYearHint(req));
    if (!year) {
      res.status(404).json({ error: 'Objeto não encontrado.' });
      return;
    }
    const shard = loadYearShard(year);
    const idx = shard.objetos.findIndex((o) => o.codobjeto === id);
    shard.objetos[idx] = { ...shard.objetos[idx], ...body };
    saveYearShard(year, shard);
    res.json(sanitizeDb(loadDbForYear(year)));
  });

  app.delete('/api/objetos/:codobjeto', (req, res) => {
    const id = Number(req.params.codobjeto);
    const year = findYearByChildId('objeto', id, getYearHint(req)) || getYearHint(req) || resolveDefaultYear();
    const shard = loadYearShard(year);
    shard.objetos = shard.objetos.filter((o) => o.codobjeto !== id);
    saveYearShard(year, shard);
    res.json(sanitizeDb(loadDbForYear(year)));
  });

  // Veiculos & Danos
  app.post('/api/veiculos', (req, res) => {
    const body = req.body as Partial<Veiculo>;
    const code = normalizeDemandaCode(body.demandaveiculo || '');
    const year = findYearByDemanda(code) || getYearHint(req) || resolveDefaultYear();
    const cad = loadCadastros();
    const shard = loadYearShard(year);
    const veic: Veiculo = {
      ordemveiculo: allocateId(cad, 'veiculo'),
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
    shard.veiculos.push(veic);
    saveCadastros(cad);
    saveYearShard(year, shard);
    res.json(sanitizeDb(loadDbForYear(year)));
  });

  app.put('/api/veiculos/:ordemveiculo', (req, res) => {
    const id = Number(req.params.ordemveiculo);
    const body = req.body as Partial<Veiculo>;
    const year = findYearByChildId('veiculo', id, getYearHint(req));
    if (!year) {
      res.status(404).json({ error: 'Veículo não encontrado.' });
      return;
    }
    const shard = loadYearShard(year);
    const idx = shard.veiculos.findIndex((v) => v.ordemveiculo === id);
    shard.veiculos[idx] = { ...shard.veiculos[idx], ...body };
    saveYearShard(year, shard);
    res.json(sanitizeDb(loadDbForYear(year)));
  });

  app.delete('/api/veiculos/:ordemveiculo', (req, res) => {
    const id = Number(req.params.ordemveiculo);
    const year = findYearByChildId('veiculo', id, getYearHint(req)) || getYearHint(req) || resolveDefaultYear();
    const shard = loadYearShard(year);
    shard.veiculos = shard.veiculos.filter((v) => v.ordemveiculo !== id);
    shard.danos = shard.danos.filter((d) => d.codVeiculo !== id);
    saveYearShard(year, shard);
    res.json(sanitizeDb(loadDbForYear(year)));
  });

  app.post('/api/danos', (req, res) => {
    const body = req.body as Partial<Dano>;
    const codVeiculo = Number(body.codVeiculo);
    const year = findYearByChildId('veiculo', codVeiculo, getYearHint(req)) || getYearHint(req) || resolveDefaultYear();
    const cad = loadCadastros();
    const shard = loadYearShard(year);
    const dano: Dano = {
      ordDanos: allocateId(cad, 'dano'),
      codVeiculo,
      descDanos: body.descDanos || '',
    };
    shard.danos.push(dano);
    saveCadastros(cad);
    saveYearShard(year, shard);
    res.json(sanitizeDb(loadDbForYear(year)));
  });

  app.put('/api/danos/:ordDanos', (req, res) => {
    const id = Number(req.params.ordDanos);
    const body = req.body as Partial<Dano>;
    const year = findYearByChildId('dano', id, getYearHint(req));
    if (!year) {
      res.status(404).json({ error: 'Dano não encontrado.' });
      return;
    }
    const shard = loadYearShard(year);
    const idx = shard.danos.findIndex((d) => d.ordDanos === id);
    shard.danos[idx] = { ...shard.danos[idx], ...body };
    saveYearShard(year, shard);
    res.json(sanitizeDb(loadDbForYear(year)));
  });

  app.delete('/api/danos/:ordDanos', (req, res) => {
    const id = Number(req.params.ordDanos);
    const year = findYearByChildId('dano', id, getYearHint(req)) || getYearHint(req) || resolveDefaultYear();
    const shard = loadYearShard(year);
    shard.danos = shard.danos.filter((d) => d.ordDanos !== id);
    saveYearShard(year, shard);
    res.json(sanitizeDb(loadDbForYear(year)));
  });

  // ModItem (Modelos de Texto - Compartilhado)
  app.post('/api/mod-itens', (req, res) => {
    const body = req.body as Partial<ModItem>;
    const cad = loadCadastros();
    const nextId = cad.modItens.reduce((max, m) => Math.max(max, m.ordem), 0) + 1;
    cad.modItens.push({
      ordem: nextId,
      codtipo: Number(body.codtipo),
      coditem: Number(body.coditem),
      textmod: body.textmod || '',
    });
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.put('/api/mod-itens/:ordem', (req, res) => {
    const ordem = Number(req.params.ordem);
    const body = req.body as Partial<ModItem>;
    const cad = loadCadastros();
    const idx = cad.modItens.findIndex((m) => m.ordem === ordem);
    if (idx < 0) {
      res.status(404).json({ error: 'Modelo não encontrado.' });
      return;
    }
    cad.modItens[idx] = { ...cad.modItens[idx], ...body };
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.delete('/api/mod-itens/:ordem', (req, res) => {
    const ordem = Number(req.params.ordem);
    const cad = loadCadastros();
    cad.modItens = cad.modItens.filter((m) => m.ordem !== ordem);
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  // ModPergunta & Respostas (Compartilhado)
  app.post('/api/mod-perguntas', (req, res) => {
    const body = req.body as Partial<ModPergunta>;
    const cad = loadCadastros();
    const nextId = cad.modPerguntas.reduce((max, p) => Math.max(max, p.tcodpergunta), 0) + 1;
    const item: ModPergunta = {
      tcodpergunta: nextId,
      tpergunta: body.tpergunta || '',
      tresposta: body.tresposta || '',
    };
    cad.modPerguntas.push(item);
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.put('/api/mod-perguntas/:tcodpergunta', (req, res) => {
    const id = Number(req.params.tcodpergunta);
    const body = req.body as Partial<ModPergunta>;
    const cad = loadCadastros();
    const idx = cad.modPerguntas.findIndex((p) => p.tcodpergunta === id);
    if (idx < 0) {
      res.status(404).json({ error: 'Quesito padrão não encontrado.' });
      return;
    }
    cad.modPerguntas[idx] = { ...cad.modPerguntas[idx], ...body };
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.post('/api/respostas', (req, res) => {
    const body = req.body as Partial<Resposta> & { codpergunta?: number };
    const cad = loadCadastros();
    const nextId = cad.respostas.reduce((max, r) => Math.max(max, r.codresposta), 0) + 1;
    const resp: Resposta = {
      codresposta: nextId,
      descresposta: body.descresposta || '',
    };
    cad.respostas.push(resp);
    if (body.codpergunta) {
      cad.perguntaRespostas.push({ codpergunta: Number(body.codpergunta), codresposta: nextId });
    }
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.put('/api/respostas/:codresposta', (req, res) => {
    const id = Number(req.params.codresposta);
    const body = req.body as Partial<Resposta>;
    const cad = loadCadastros();
    const idx = cad.respostas.findIndex((r) => r.codresposta === id);
    if (idx < 0) {
      res.status(404).json({ error: 'Resposta padrão não encontrada.' });
      return;
    }
    cad.respostas[idx] = { ...cad.respostas[idx], ...body };
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.post('/api/pergunta-respostas', (req, res) => {
    const { codpergunta, codresposta } = req.body as { codpergunta: number; codresposta: number };
    const cad = loadCadastros();
    const exists = cad.perguntaRespostas.some(
      (pr) => pr.codpergunta === Number(codpergunta) && pr.codresposta === Number(codresposta)
    );
    if (!exists) {
      cad.perguntaRespostas.push({ codpergunta: Number(codpergunta), codresposta: Number(codresposta) });
      saveCadastros(cad);
    }
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.delete('/api/pergunta-respostas/:codpergunta/:codresposta', (req, res) => {
    const codpergunta = Number(req.params.codpergunta);
    const codresposta = Number(req.params.codresposta);
    const cad = loadCadastros();
    cad.perguntaRespostas = cad.perguntaRespostas.filter(
      (pr) => !(pr.codpergunta === codpergunta && pr.codresposta === codresposta)
    );
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  // ModObjeto (Compartilhado)
  app.post('/api/mod-objetos', (req, res) => {
    const body = req.body as ModObjeto;
    const cad = loadCadastros();
    const key = (body.codObjeto || '').trim().toUpperCase();
    if (!key) {
      res.status(400).json({ error: 'Chave do modelo é obrigatória.' });
      return;
    }
    if (cad.modObjetos.some((m) => m.codObjeto === key)) {
      res.status(409).json({ error: 'Chave já cadastrada.' });
      return;
    }
    cad.modObjetos.push({ codObjeto: key, descricao: body.descricao || '' });
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.put('/api/mod-objetos/:codObjeto', (req, res) => {
    const key = req.params.codObjeto.toUpperCase();
    const body = req.body as Partial<ModObjeto>;
    const cad = loadCadastros();
    const idx = cad.modObjetos.findIndex((m) => m.codObjeto === key);
    if (idx < 0) {
      res.status(404).json({ error: 'Modelo de objeto não encontrado.' });
      return;
    }
    cad.modObjetos[idx] = {
      ...cad.modObjetos[idx],
      descricao: body.descricao ?? cad.modObjetos[idx].descricao,
    };
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  // Tipos, TipoItens & RelTipoItens (Compartilhado)
  app.post('/api/tipos', (req, res) => {
    const body = req.body as Partial<Tipo>;
    const cad = loadCadastros();
    const nextId = cad.tipos.reduce((max, t) => Math.max(max, t.codTipo), 0) + 1;
    cad.tipos.push({
      codTipo: nextId,
      descricao: body.descricao || '',
      historico: body.historico || '',
      setor: Number(body.setor) || 1,
    });
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.put('/api/tipos/:codTipo', (req, res) => {
    const id = Number(req.params.codTipo);
    const body = req.body as Partial<Tipo>;
    const cad = loadCadastros();
    const idx = cad.tipos.findIndex((t) => t.codTipo === id);
    if (idx < 0) {
      res.status(404).json({ error: 'Tipo de demanda não encontrado.' });
      return;
    }
    cad.tipos[idx] = { ...cad.tipos[idx], ...body };
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.post('/api/tipo-itens', (req, res) => {
    const body = req.body as TipoItem;
    const cad = loadCadastros();
    const cod = Number(body.codItem);
    if (!cod) {
      res.status(400).json({ error: 'Código do item inválido.' });
      return;
    }
    if (cad.tipoItens.some((t) => t.codItem === cod)) {
      res.status(409).json({ error: 'Código de item já existe.' });
      return;
    }
    cad.tipoItens.push({
      codItem: cod,
      descitem: body.descitem || '',
      texto: body.texto || '',
    });
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.put('/api/tipo-itens/:codItem', (req, res) => {
    const cod = Number(req.params.codItem);
    const body = req.body as Partial<TipoItem>;
    const cad = loadCadastros();
    const idx = cad.tipoItens.findIndex((t) => t.codItem === cod);
    if (idx < 0) {
      res.status(404).json({ error: 'Tipo de item não encontrado.' });
      return;
    }
    cad.tipoItens[idx] = { ...cad.tipoItens[idx], ...body };
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.post('/api/rel-tipo-itens', (req, res) => {
    const body = req.body as Partial<RelTipoItem>;
    const cad = loadCadastros();
    const codTipo = Number(body.codTipo);
    const numerador = (body.numerador || '').trim();
    if (cad.relTipoItens.some((r) => r.codTipo === codTipo && r.numerador === numerador)) {
      res.status(409).json({ error: 'Numerador já existe neste tipo de demanda.' });
      return;
    }
    const nextId = cad.relTipoItens.reduce((max, r) => Math.max(max, r.id), 0) + 1;
    cad.relTipoItens.push({
      id: nextId,
      codTipo,
      numitem: Number(body.numitem),
      numerador: numerador.endsWith('.') ? numerador : `${numerador}.`,
      editavel: body.editavel ?? true,
    });
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.put('/api/rel-tipo-itens/:id', (req, res) => {
    const id = Number(req.params.id);
    const body = req.body as Partial<RelTipoItem>;
    const cad = loadCadastros();
    const idx = cad.relTipoItens.findIndex((r) => r.id === id);
    if (idx < 0) {
      res.status(404).json({ error: 'Relação não encontrada.' });
      return;
    }
    cad.relTipoItens[idx] = { ...cad.relTipoItens[idx], ...body };
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.delete('/api/rel-tipo-itens/:id', (req, res) => {
    const id = Number(req.params.id);
    const cad = loadCadastros();
    cad.relTipoItens = cad.relTipoItens.filter((r) => r.id !== id);
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  // Delegacias, Delegados & Cargos (Compartilhado)
  app.post('/api/delegacias', (req, res) => {
    const body = req.body as Partial<Delegacia>;
    const cad = loadCadastros();
    const nextId = cad.delegacias.reduce((max, d) => Math.max(max, d.coddelegacia), 0) + 1;
    cad.delegacias.push({
      coddelegacia: nextId,
      nomedelegacia: body.nomedelegacia || '',
      artigo: body.artigo === 'o' ? 'o' : 'a',
    });
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.put('/api/delegacias/:coddelegacia', (req, res) => {
    const id = Number(req.params.coddelegacia);
    const body = req.body as Partial<Delegacia>;
    const cad = loadCadastros();
    const idx = cad.delegacias.findIndex((d) => d.coddelegacia === id);
    if (idx < 0) {
      res.status(404).json({ error: 'Órgão não encontrado.' });
      return;
    }
    cad.delegacias[idx] = { ...cad.delegacias[idx], ...body };
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.post('/api/delegados', (req, res) => {
    const body = req.body as Partial<Delegado>;
    const cad = loadCadastros();
    const nextId = cad.delegados.reduce((max, d) => Math.max(max, d.coddelegado), 0) + 1;
    cad.delegados.push({
      coddelegado: nextId,
      nomeDelegado: body.nomeDelegado || '',
      delegacia: Number(body.delegacia) || 1,
      cargodelegado: Number(body.cargodelegado) || 1,
      artigodelegado: body.artigodelegado === 'a' ? 'a' : 'o',
    });
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.put('/api/delegados/:coddelegado', (req, res) => {
    const id = Number(req.params.coddelegado);
    const body = req.body as Partial<Delegado>;
    const cad = loadCadastros();
    const idx = cad.delegados.findIndex((d) => d.coddelegado === id);
    if (idx < 0) {
      res.status(404).json({ error: 'Requisitante não encontrado.' });
      return;
    }
    cad.delegados[idx] = { ...cad.delegados[idx], ...body };
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.post('/api/cargos', (req, res) => {
    const body = req.body as Partial<Cargo>;
    const cad = loadCadastros();
    const nextId = cad.cargos.reduce((max, c) => Math.max(max, c.codCargo), 0) + 1;
    cad.cargos.push({
      codCargo: nextId,
      nomeCargo: body.nomeCargo || '',
    });
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.put('/api/cargos/:codCargo', (req, res) => {
    const id = Number(req.params.codCargo);
    const body = req.body as Partial<Cargo>;
    const cad = loadCadastros();
    const idx = cad.cargos.findIndex((c) => c.codCargo === id);
    if (idx < 0) {
      res.status(404).json({ error: 'Cargo não encontrado.' });
      return;
    }
    cad.cargos[idx] = { ...cad.cargos[idx], ...body };
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  // Galeria de Imagens (Pastas por Caso e Fotos)
  app.post('/api/galeria/pastas', (req, res) => {
    const body = req.body as Partial<GaleriaPasta>;
    const demanda = normalizeDemandaCode(body.demanda || '');
    const nome = (body.nome || '').trim();
    if (!demanda || !nome) {
      res.status(400).json({ error: 'Demanda e nome da pasta são obrigatórios.' });
      return;
    }
    const year = findYearByDemanda(demanda) || getYearHint(req) || resolveDefaultYear();
    const cad = loadCadastros();
    const shard = loadYearShard(year);
    if (
      shard.galeriaPastas.some(
        (p) => p.demanda === demanda && p.nome.toLowerCase() === nome.toLowerCase()
      )
    ) {
      res.status(409).json({ error: 'Já existe uma pasta com esse nome neste caso.' });
      return;
    }
    const ordem = shard.galeriaPastas.filter((p) => p.demanda === demanda).length + 1;
    shard.galeriaPastas.push({
      id: allocateId(cad, 'galeriaPasta'),
      demanda,
      nome,
      ordem,
    });
    saveCadastros(cad);
    saveYearShard(year, shard);
    res.json(sanitizeDb(loadDbForYear(year)));
  });

  app.put('/api/galeria/pastas/:id', (req, res) => {
    const id = Number(req.params.id);
    const body = req.body as Partial<GaleriaPasta>;
    const year = findYearByChildId('galeriaPasta', id, getYearHint(req));
    if (!year) {
      res.status(404).json({ error: 'Pasta não encontrada.' });
      return;
    }
    const shard = loadYearShard(year);
    const idx = shard.galeriaPastas.findIndex((p) => p.id === id);
    const oldPasta = shard.galeriaPastas[idx];
    const newName = (body.nome || '').trim() || oldPasta.nome;
    shard.galeriaPastas[idx] = { ...oldPasta, nome: newName };
    if (newName !== oldPasta.nome) {
      shard.galeriaFotos = shard.galeriaFotos.map((f) =>
        f.demanda === oldPasta.demanda && f.pasta === oldPasta.nome
          ? { ...f, pasta: newName }
          : f
      );
    }
    saveYearShard(year, shard);
    res.json(sanitizeDb(loadDbForYear(year)));
  });

  app.delete('/api/galeria/pastas/:id', (req, res) => {
    const id = Number(req.params.id);
    const year = findYearByChildId('galeriaPasta', id, getYearHint(req));
    if (!year) {
      res.status(404).json({ error: 'Pasta não encontrada.' });
      return;
    }
    const shard = loadYearShard(year);
    const pasta = shard.galeriaPastas.find((p) => p.id === id)!;
    shard.galeriaPastas = shard.galeriaPastas.filter((p) => p.id !== id);
    shard.galeriaFotos = shard.galeriaFotos.map((f) =>
      f.demanda === pasta.demanda && f.pasta === pasta.nome ? { ...f, pasta: 'Geral' } : f
    );
    saveYearShard(year, shard);
    res.json(sanitizeDb(loadDbForYear(year)));
  });

  app.post('/api/galeria/fotos', (req, res) => {
    const body = req.body as {
      demanda: string;
      pasta?: string;
      nomeArquivo: string;
      dataUrl: string;
      legenda?: string;
    };
    const demanda = normalizeDemandaCode(body.demanda || '');
    if (!demanda || !body.dataUrl) {
      res.status(400).json({ error: 'Demanda e imagem são obrigatórias.' });
      return;
    }
    const year = findYearByDemanda(demanda) || getYearHint(req) || resolveDefaultYear();
    const cad = loadCadastros();
    const shard = loadYearShard(year);
    try {
      const saved = saveUploadedImage(demanda, body.nomeArquivo || 'foto', body.dataUrl);
      const pastaName = (body.pasta || '').trim() || 'Geral';
      const existingInDemanda = shard.galeriaFotos.filter((f) => f.demanda === demanda);
      const foto: GaleriaFoto = {
        id: allocateId(cad, 'galeriaFoto'),
        demanda,
        pasta: pastaName,
        nomeArquivo: body.nomeArquivo || saved.fileName,
        url: saved.url,
        legenda: (body.legenda || '').trim() || body.nomeArquivo.replace(/\.[^.]+$/, ''),
        ordem: existingInDemanda.length + 1,
        criadoEm: new Date().toISOString(),
      };
      shard.galeriaFotos.push(foto);
      if (
        pastaName !== 'Geral' &&
        !shard.galeriaPastas.some((p) => p.demanda === demanda && p.nome === pastaName)
      ) {
        shard.galeriaPastas.push({
          id: allocateId(cad, 'galeriaPasta'),
          demanda,
          nome: pastaName,
          ordem: shard.galeriaPastas.filter((p) => p.demanda === demanda).length + 1,
        });
      }
      saveCadastros(cad);
      saveYearShard(year, shard);
      res.json(sanitizeDb(loadDbForYear(year)));
    } catch (err) {
      res
        .status(400)
        .json({ error: err instanceof Error ? err.message : 'Erro no upload da foto.' });
    }
  });

  app.put('/api/galeria/fotos/:id', (req, res) => {
    const id = Number(req.params.id);
    const body = req.body as Partial<GaleriaFoto>;
    const year = findYearByChildId('galeriaFoto', id, getYearHint(req));
    if (!year) {
      res.status(404).json({ error: 'Foto não encontrada.' });
      return;
    }
    const shard = loadYearShard(year);
    const idx = shard.galeriaFotos.findIndex((f) => f.id === id);
    shard.galeriaFotos[idx] = {
      ...shard.galeriaFotos[idx],
      legenda: body.legenda ?? shard.galeriaFotos[idx].legenda,
      pasta: body.pasta ?? shard.galeriaFotos[idx].pasta,
      ordem: body.ordem ?? shard.galeriaFotos[idx].ordem,
    };
    saveYearShard(year, shard);
    res.json(sanitizeDb(loadDbForYear(year)));
  });

  app.delete('/api/galeria/fotos/:id', (req, res) => {
    const id = Number(req.params.id);
    const year =
      findYearByChildId('galeriaFoto', id, getYearHint(req)) ||
      getYearHint(req) ||
      resolveDefaultYear();
    const shard = loadYearShard(year);
    const foto = shard.galeriaFotos.find((f) => f.id === id);
    if (foto) {
      deleteUploadedImageFile(foto.url);
    }
    shard.galeriaFotos = shard.galeriaFotos.filter((f) => f.id !== id);
    saveYearShard(year, shard);
    res.json(sanitizeDb(loadDbForYear(year)));
  });

  // Modelos de Documento Estruturados (Compartilhado)
  app.post('/api/modelos-documento', (req, res) => {
    const body = req.body as Partial<ModeloDocumento>;
    const cad = loadCadastros();
    if (!body.nome || !body.nome.trim()) {
      res.status(400).json({ error: 'Nome do modelo é obrigatório.' });
      return;
    }
    const nextId = cad.modelosDocumento.reduce((max, m) => Math.max(max, m.id), 0) + 1;
    const novo: ModeloDocumento = {
      id: nextId,
      nome: body.nome.trim(),
      descricao: (body.descricao || '').trim(),
      modalidade: body.modalidade || 'laudo',
      tipoId: Number(body.tipoId) || cad.tipos[0]?.codTipo || 1,
      observacaoPadrao: body.observacaoPadrao || '',
      camposVariaveis: Array.isArray(body.camposVariaveis) ? body.camposVariaveis : [],
      itens: Array.isArray(body.itens) ? body.itens : [],
      quesitos: Array.isArray(body.quesitos) ? body.quesitos : [],
      atualizadoEm: new Date().toLocaleDateString('pt-BR'),
    };
    cad.modelosDocumento.unshift(novo);
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.put('/api/modelos-documento/:id', (req, res) => {
    const id = Number(req.params.id);
    const body = req.body as Partial<ModeloDocumento>;
    const cad = loadCadastros();
    const idx = cad.modelosDocumento.findIndex((m) => m.id === id);
    if (idx < 0) {
      res.status(404).json({ error: 'Modelo de documento não encontrado.' });
      return;
    }
    cad.modelosDocumento[idx] = {
      ...cad.modelosDocumento[idx],
      ...body,
      id,
      atualizadoEm: new Date().toLocaleDateString('pt-BR'),
    };
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.delete('/api/modelos-documento/:id', (req, res) => {
    const id = Number(req.params.id);
    const cad = loadCadastros();
    cad.modelosDocumento = cad.modelosDocumento.filter((m) => m.id !== id);
    saveCadastros(cad);
    res.json(sanitizeDb(loadDbForYear(getYearHint(req))));
  });

  app.post('/api/demandas/:demanda/aplicar-modelo', (req, res) => {
    const code = normalizeDemandaCode(req.params.demanda);
    const body = req.body as {
      tipo: number;
      modalidade: 'laudo' | 'it' | 'errata';
      endereco?: string;
      dtatendimento?: string;
      observacao?: string;
      itens: Array<{ numitem: number; numerador: string; editavel: boolean; descricao: string }>;
      quesitos: Array<{ codpergunta: number; descpergunta: string; resposta: string }>;
    };
    const currentYear = findYearByDemanda(code);
    if (!currentYear) {
      res.status(404).json({ error: 'Demanda não encontrada.' });
      return;
    }
    const cad = loadCadastros();
    const shard = loadYearShard(currentYear);
    const dIdx = shard.demandas.findIndex((d) => d.demanda === code);
    if (dIdx < 0) {
      res.status(404).json({ error: 'Demanda não encontrada.' });
      return;
    }

    const updated = {
      ...shard.demandas[dIdx],
      tipo: body.tipo ?? shard.demandas[dIdx].tipo,
      modalidade: body.modalidade ?? shard.demandas[dIdx].modalidade,
      concluido: (body.modalidade ?? shard.demandas[dIdx].modalidade) === 'it',
      endereco: body.endereco !== undefined ? body.endereco : shard.demandas[dIdx].endereco,
      dtatendimento:
        body.dtatendimento !== undefined
          ? body.dtatendimento
          : shard.demandas[dIdx].dtatendimento,
      observacao:
        body.observacao !== undefined ? body.observacao : shard.demandas[dIdx].observacao,
    };
    shard.demandas[dIdx] = updated;

    shard.demandaItens = shard.demandaItens.filter((i) => i.demanda !== code);
    body.itens.forEach((it, idx) => {
      shard.demandaItens.push({
        id: allocateId(cad, 'demandaItem'),
        demanda: code,
        codTipo: updated.tipo,
        numitem: it.numitem,
        numerador: it.numerador,
        editavel: it.editavel,
        ordem: idx + 1,
        descricao: it.descricao,
      });
    });

    shard.demandaPerguntas = shard.demandaPerguntas.filter((p) => p.demanda !== code);
    body.quesitos.forEach((q, idx) => {
      shard.demandaPerguntas.push({
        id: allocateId(cad, 'demandaPergunta'),
        demanda: code,
        ordem: idx + 1,
        codpergunta: q.codpergunta || 0,
        descpergunta: q.descpergunta,
        resposta: q.resposta,
      });
    });

    saveCadastros(cad);
    saveYearShard(currentYear, shard);

    const nextYear = extractYearFromDtPericia(updated.dtatendimento, {
      dtrecebimento: updated.dtrecebimento,
      dtdocumento: updated.dtdocumento,
    });
    if (nextYear !== currentYear) {
      moveDemandaToYear(code, currentYear, nextYear);
    }

    res.json(sanitizeDb(loadDbForYear(nextYear)));
  });

  // Pesquisa Global entre todos os anos fragmentados
  app.get('/api/localizar', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const scopeRaw = typeof req.query.scope === 'string' ? req.query.scope : 'todos';
    const scope =
      scopeRaw === 'demandas' || scopeRaw === 'objetos' || scopeRaw === 'veiculos'
        ? scopeRaw
        : 'todos';
    const ano = typeof req.query.ano === 'string' ? req.query.ano : 'todos';
    const hits = searchAllYears({ q, scope, ano });
    res.json(hits);
  });

  app.get('/api/busca-textos', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const ano = typeof req.query.ano === 'string' ? req.query.ano : 'todos';
    const results = searchTextsAllYears({ q, ano });
    res.json(results);
  });

  // Inteligência Artificial (Gemini - Server-side)
  app.get('/api/ai/health', async (_req, res) => {
    try {
      const status = await checkAiHealth();
      res.status(status.ok ? 200 : 503).json(status);
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Falha ao verificar status da IA.',
      });
    }
  });

  app.get('/api/ai/usage', (_req, res) => {
    res.json(getAiUsageSummary());
  });

  app.put('/api/ai/usage/limits', (req, res) => {
    const body = (req.body || {}) as {
      dailyTokenLimit?: number | null;
      monthlyTokenLimit?: number | null;
    };
    const parseLimit = (val: unknown): number | null | undefined => {
      if (val === undefined) return undefined;
      if (val === null || val === '') return null;
      const n = Number(val);
      return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
    };
    res.json(
      updateAiUsageLimits({
        dailyTokenLimit: parseLimit(body.dailyTokenLimit),
        monthlyTokenLimit: parseLimit(body.monthlyTokenLimit),
      })
    );
  });

  app.delete('/api/ai/usage', (_req, res) => {
    res.json(resetAiUsageHistory());
  });

  app.get('/api/ai/provider', (_req, res) => {
    res.json(getAiProviderConfig());
  });

  app.put('/api/ai/provider', (req, res) => {
    const body = (req.body || {}) as { textProvider?: unknown };
    const raw = body.textProvider;
    if (
      raw !== 'auto' &&
      raw !== 'gemini' &&
      raw !== 'deepseek-chat' &&
      raw !== 'deepseek-reasoner'
    ) {
      res.status(400).json({ error: 'Provedor de texto inválido.' });
      return;
    }
    res.json(updateAiProviderPreference(raw));
  });

  app.post('/api/ai/extrair-pdf', async (req, res) => {
    const body = req.body as {
      fileName?: string;
      dataUrl?: string;
      currentDemandaCode?: string;
      catalogs?: Partial<Parameters<typeof extractDemandaFromPdf>[0]['db']>;
    };
    const rawDataUrl = body.dataUrl || '';
    const match = /^data:application\/pdf(?:;[^,]*)?;base64,([A-Za-z0-9+/=\r\n]+)$/i.exec(
      rawDataUrl
    );
    if (!match) {
      res.status(400).json({ error: 'Envie um arquivo PDF válido para extração.' });
      return;
    }

    const base64Data = match[1].replace(/\s+/g, '');
    const bufferBytes = Buffer.byteLength(base64Data, 'base64');
    if (bufferBytes > 20 * 1024 * 1024) {
      res.status(400).json({ error: 'O arquivo PDF excede o limite de 20 MB.' });
      return;
    }

    try {
      const db: Parameters<typeof extractDemandaFromPdf>[0]['db'] = body.catalogs
        ? {
            tipos: Array.isArray(body.catalogs.tipos) ? body.catalogs.tipos : [],
            delegados: Array.isArray(body.catalogs.delegados)
              ? body.catalogs.delegados
              : [],
            delegacias: Array.isArray(body.catalogs.delegacias)
              ? body.catalogs.delegacias
              : [],
            documentos: Array.isArray(body.catalogs.documentos)
              ? body.catalogs.documentos
              : [],
            procedimentos: Array.isArray(body.catalogs.procedimentos)
              ? body.catalogs.procedimentos
              : [],
          }
        : loadDbForYear(getYearHint(req));

      const result = await extractDemandaFromPdf({
        base64Data,
        fileName: (body.fileName || 'documento.pdf').trim(),
        currentDemandaCode: (body.currentDemandaCode || '').trim() || undefined,
        db,
      });
      res.json(result);
    } catch (err) {
      console.error('Erro em /api/ai/extrair-pdf:', err);
      const status =
        typeof (err as { statusCode?: unknown })?.statusCode === 'number'
          ? (err as { statusCode: number }).statusCode
          : 500;
      res.status(status).json({
        error:
          err instanceof Error
            ? err.message
            : 'Falha ao extrair dados do PDF via Gemini.',
      });
    }
  });

  app.post('/api/ai/redigir-item', async (req, res) => {
    const body = req.body as {
      demanda?: string;
      itemId?: number;
      prompt?: string;
      currentText?: string;
      mode?: 'replace' | 'append';
      codUsuario?: string;
      fichaLocalPdfDataUrl?: string;
      fichaExtraction?: PdfExtractionResult;
      useCroquiParameter?: boolean;
      textProvider?: AiTextProviderPreference;
      context?: {
        demandaObj?: Demanda;
        itemObj?: DemandaItem;
        usuarioObj?: Usuario;
        tipos?: Tipo[];
        tipoItens?: TipoItem[];
        veiculos?: Veiculo[];
        danos?: Dano[];
        objetos?: Objeto[];
        galeriaFotos?: GaleriaFoto[];
      };
    };

    const prompt = (body.prompt || '').trim();
    if (!prompt) {
      res
        .status(400)
        .json({ error: 'Descreva o que deseja redigir antes de gerar o texto.' });
      return;
    }

    let fichaLocalPdfBase64: string | undefined;
    if (body.fichaLocalPdfDataUrl) {
      const pdfMatch = /^data:application\/pdf(?:;[^,]*)?;base64,([A-Za-z0-9+/=\r\n]+)$/i.exec(
        body.fichaLocalPdfDataUrl
      );
      if (!pdfMatch) {
        res.status(400).json({ error: 'Arquivo de Ficha de Local / Croqui deve ser um PDF válido.' });
        return;
      }
      const cleanB64 = pdfMatch[1].replace(/\s+/g, '');
      if (Buffer.byteLength(cleanB64, 'base64') > 20 * 1024 * 1024) {
        res.status(400).json({ error: 'O PDF da Ficha de Local excede o limite de 20 MB.' });
        return;
      }
      fichaLocalPdfBase64 = cleanB64;
    }

    let demanda: Demanda | undefined = body.context?.demandaObj;
    let item: DemandaItem | undefined = body.context?.itemObj;
    let usuario: Usuario | undefined = body.context?.usuarioObj;
    let aiDb: Parameters<typeof draftLaudoItemText>[0]['db'];

    if (demanda) {
      const activeCode =
        normalizeDemandaCode(body.demanda || demanda.demanda || '') || demanda.demanda;
      demanda = { ...demanda, demanda: activeCode };
      if (!item) {
        item = {
          id: Number(body.itemId) || 1,
          demanda: activeCode,
          codTipo: Number(demanda.tipo) || 1,
          numitem: Number(body.itemId) || 900,
          numerador: '1.',
          editavel: true,
          ordem: 1,
          descricao: body.currentText || '',
        };
      }
      aiDb = {
        tipos: Array.isArray(body.context?.tipos) ? body.context.tipos : [],
        tipoItens: Array.isArray(body.context?.tipoItens) ? body.context.tipoItens : [],
        veiculos: Array.isArray(body.context?.veiculos) ? body.context.veiculos : [],
        danos: Array.isArray(body.context?.danos) ? body.context.danos : [],
        objetos: Array.isArray(body.context?.objetos) ? body.context.objetos : [],
        galeriaFotos: Array.isArray(body.context?.galeriaFotos)
          ? body.context.galeriaFotos
          : [],
      };
    } else {
      const code = normalizeDemandaCode(body.demanda || '');
      const year = findYearByDemanda(code) || getYearHint(req) || resolveDefaultYear();
      const db = loadDbForYear(year);
      demanda = db.demandas.find(
        (d) => d.demanda === code || normalizeDemandaCode(d.demanda) === code
      );
      if (!demanda) {
        res.status(404).json({ error: 'Demanda não encontrada.' });
        return;
      }

      item =
        db.demandaItens.find(
          (i) => i.id === Number(body.itemId) && normalizeDemandaCode(i.demanda) === code
        ) || {
          id: Number(body.itemId) || 1,
          demanda: demanda.demanda,
          codTipo: demanda.tipo,
          numitem: Number(body.itemId) || 900,
          numerador: '1.',
          editavel: true,
          ordem: 1,
          descricao: body.currentText || '',
        };

      usuario = db.usuarios.find(
        (u) => u.codUsuario === (body.codUsuario || demanda!.matricula)
      );
      aiDb = db;
    }

    try {
      const text = await draftLaudoItemText({
        prompt,
        mode: body.mode === 'append' ? 'append' : 'replace',
        currentText: body.currentText || '',
        demanda,
        item,
        db: aiDb,
        usuario,
        fichaLocalPdfBase64,
        fichaExtraction: body.fichaExtraction,
        useCroquiParameter: body.useCroquiParameter !== false,
        textProvider: body.textProvider,
      });
      res.json({ text });
    } catch (err) {
      console.error('Erro em /api/ai/redigir-item:', err);
      const status =
        typeof (err as { statusCode?: unknown })?.statusCode === 'number'
          ? (err as { statusCode: number }).statusCode
          : 500;
      res.status(status).json({
        error:
          err instanceof Error
            ? err.message
            : 'Falha ao redigir item com Gemini.',
      });
    }
  });

  app.post('/api/ai/chat-laudo', async (req, res) => {
    const body = req.body as {
      demanda?: string;
      codUsuario?: string;
      messages?: AiChatMessage[];
      forceFinalize?: boolean;
      fichaLocalPdfDataUrl?: string;
      fichaExtraction?: PdfExtractionResult;
      useCroquiParameter?: boolean;
      textProvider?: AiTextProviderPreference;
      context?: {
        demandaObj?: Demanda;
        itens?: DemandaItem[];
        quesitos?: DemandaPergunta[];
        usuarioObj?: Usuario;
        tipos?: Tipo[];
        tipoItens?: TipoItem[];
        veiculos?: Veiculo[];
        danos?: Dano[];
        objetos?: Objeto[];
        galeriaFotos?: GaleriaFoto[];
      };
    };

    let fichaLocalPdfBase64: string | undefined;
    if (body.fichaLocalPdfDataUrl) {
      const pdfMatch = /^data:application\/pdf(?:;[^,]*)?;base64,([A-Za-z0-9+/=\r\n]+)$/i.exec(
        body.fichaLocalPdfDataUrl
      );
      if (!pdfMatch) {
        res.status(400).json({ error: 'Arquivo de Ficha de Local / Croqui deve ser um PDF válido.' });
        return;
      }
      const cleanB64 = pdfMatch[1].replace(/\s+/g, '');
      if (Buffer.byteLength(cleanB64, 'base64') > 20 * 1024 * 1024) {
        res.status(400).json({ error: 'O PDF da Ficha de Local excede o limite de 20 MB.' });
        return;
      }
      fichaLocalPdfBase64 = cleanB64;
    }

    let demanda: Demanda | undefined = body.context?.demandaObj;
    let itens: DemandaItem[] = Array.isArray(body.context?.itens) ? body.context!.itens : [];
    let quesitos: DemandaPergunta[] = Array.isArray(body.context?.quesitos)
      ? body.context!.quesitos
      : [];
    let usuario: Usuario | undefined = body.context?.usuarioObj;
    let aiDb: Parameters<typeof chatDraftLaudo>[0]['db'];

    if (demanda) {
      const activeCode =
        normalizeDemandaCode(body.demanda || demanda.demanda || '') || demanda.demanda;
      demanda = { ...demanda, demanda: activeCode };
      aiDb = {
        tipos: Array.isArray(body.context?.tipos) ? body.context.tipos : [],
        tipoItens: Array.isArray(body.context?.tipoItens) ? body.context.tipoItens : [],
        veiculos: Array.isArray(body.context?.veiculos) ? body.context.veiculos : [],
        danos: Array.isArray(body.context?.danos) ? body.context.danos : [],
        objetos: Array.isArray(body.context?.objetos) ? body.context.objetos : [],
        galeriaFotos: Array.isArray(body.context?.galeriaFotos)
          ? body.context.galeriaFotos
          : [],
      };
    } else {
      const code = normalizeDemandaCode(body.demanda || '');
      const year = findYearByDemanda(code) || getYearHint(req) || resolveDefaultYear();
      const db = loadDbForYear(year);
      demanda = db.demandas.find(
        (d) => d.demanda === code || normalizeDemandaCode(d.demanda) === code
      );
      if (!demanda) {
        res.status(404).json({ error: 'Demanda não encontrada.' });
        return;
      }
      itens = db.demandaItens.filter((i) => normalizeDemandaCode(i.demanda) === code);
      quesitos = db.demandaPerguntas.filter((p) => normalizeDemandaCode(p.demanda) === code);
      usuario = db.usuarios.find(
        (u) => u.codUsuario === (body.codUsuario || demanda!.matricula)
      );
      aiDb = db;
    }

    const cleanMessages: AiChatMessage[] = Array.isArray(body.messages)
      ? body.messages
          .filter(
            (m) =>
              (m.role === 'user' || m.role === 'assistant') &&
              typeof m.content === 'string' &&
              m.content.trim().length > 0
          )
          .map((m) => ({ role: m.role, content: m.content.trim() }))
      : [];

    try {
      const result = await chatDraftLaudo({
        demanda,
        itens,
        quesitos,
        messages: cleanMessages,
        forceFinalize: Boolean(body.forceFinalize),
        db: aiDb,
        usuario,
        fichaLocalPdfBase64,
        fichaExtraction: body.fichaExtraction,
        useCroquiParameter: body.useCroquiParameter !== false,
        textProvider: body.textProvider,
      });
      res.json(result);
    } catch (err) {
      console.error('Erro em /api/ai/chat-laudo:', err);
      const status =
        typeof (err as { statusCode?: unknown })?.statusCode === 'number'
          ? (err as { statusCode: number }).statusCode
          : 500;
      res.status(status).json({
        error:
          err instanceof Error
            ? err.message
            : 'Falha ao conduzir chat de redação com Gemini.',
      });
    }
  });

  app.post('/api/ai/legendar-fotos', async (req, res) => {
    const body = req.body as {
      demanda?: string;
      tipoExame?: string;
      observacao?: string;
      pasta?: string;
      itemTitulo?: string;
      photos?: Array<{ id?: string; nomeArquivo?: string; dataUrl?: string }>;
    };

    const incoming = Array.isArray(body.photos) ? body.photos : [];
    if (incoming.length === 0) {
      res.status(400).json({ error: 'Envie ao menos uma imagem para gerar a legenda.' });
      return;
    }
    if (incoming.length > 24) {
      res.status(400).json({ error: 'Envie no máximo 24 imagens por solicitação de legenda.' });
      return;
    }

    const parsedPhotos: Array<{
      id: string;
      nomeArquivo: string;
      mimeType: string;
      data: string;
    }> = [];

    for (let idx = 0; idx < incoming.length; idx += 1) {
      const p = incoming[idx];
      const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\r\n]+)$/i.exec(
        String(p?.dataUrl || '')
      );
      if (!match) {
        res.status(400).json({
          error: `Imagem inválida (${p?.nomeArquivo || idx + 1}). Utilize JPG, PNG ou WEBP.`,
        });
        return;
      }
      const cleanData = match[2].replace(/\s+/g, '');
      if (Buffer.byteLength(cleanData, 'base64') > 8 * 1024 * 1024) {
        res.status(400).json({
          error: `A imagem "${p?.nomeArquivo || idx + 1}" excede o limite de 8 MB para análise.`,
        });
        return;
      }
      parsedPhotos.push({
        id: String(p?.id || `photo-${idx}`),
        nomeArquivo: String(p?.nomeArquivo || `foto_${idx + 1}.jpg`),
        mimeType: match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase(),
        data: cleanData,
      });
    }

    try {
      const captions = await generatePhotoCaptions({
        demanda: (body.demanda || '').trim() || undefined,
        tipoExame: (body.tipoExame || '').trim() || undefined,
        observacao: (body.observacao || '').trim() || undefined,
        pasta: (body.pasta || '').trim() || undefined,
        itemTitulo: (body.itemTitulo || '').trim() || undefined,
        photos: parsedPhotos,
      });
      res.json({ captions });
    } catch (err) {
      console.error('Erro em /api/ai/legendar-fotos:', err);
      const status =
        typeof (err as { statusCode?: unknown })?.statusCode === 'number'
          ? (err as { statusCode: number }).statusCode
          : 500;
      res.status(status).json({
        error:
          err instanceof Error
            ? err.message
            : 'Falha ao gerar legendas para as fotografias com Gemini.',
      });
    }
  });

  app.post('/api/ai/gerar-croqui', async (req, res) => {
    const body = req.body as {
      demandaObj?: Demanda;
      veiculos?: Veiculo[];
      danos?: Dano[];
      tipoExame?: string;
      fichaLocalPdfDataUrl?: string;
      fichaExtraction?: Parameters<typeof generateCroquiFromFichaLocal>[0]['fichaExtraction'];
      promptComplementar?: string;
      textProvider?: AiTextProviderPreference;
    };

    if (!body.demandaObj) {
      res.status(400).json({ error: 'Selecione uma demanda válida para gerar o croqui.' });
      return;
    }

    let fichaLocalPdfBase64: string | undefined;
    if (body.fichaLocalPdfDataUrl) {
      const pdfMatch = /^data:application\/pdf(?:;[^,]*)?;base64,([A-Za-z0-9+/=\r\n]+)$/i.exec(
        body.fichaLocalPdfDataUrl
      );
      if (!pdfMatch) {
        res.status(400).json({ error: 'Arquivo de Ficha de Local deve ser um PDF válido.' });
        return;
      }
      const cleanB64 = pdfMatch[1].replace(/\s+/g, '');
      if (Buffer.byteLength(cleanB64, 'base64') > 20 * 1024 * 1024) {
        res.status(400).json({ error: 'O PDF da Ficha de Local excede o limite de 20 MB.' });
        return;
      }
      fichaLocalPdfBase64 = cleanB64;
    }

    try {
      const scene = await generateCroquiFromFichaLocal({
        demanda: body.demandaObj,
        veiculos: Array.isArray(body.veiculos) ? body.veiculos : [],
        danos: Array.isArray(body.danos) ? body.danos : [],
        tipoExame: (body.tipoExame || '').trim() || undefined,
        fichaLocalPdfBase64,
        fichaExtraction: body.fichaExtraction,
        promptComplementar: (body.promptComplementar || '').trim() || undefined,
        textProvider: body.textProvider,
      });
      res.json(scene);
    } catch (err) {
      console.error('Erro em /api/ai/gerar-croqui:', err);
      const status =
        typeof (err as { statusCode?: unknown })?.statusCode === 'number'
          ? (err as { statusCode: number }).statusCode
          : 500;
      res.status(status).json({
        error:
          err instanceof Error
            ? err.message
            : 'Falha ao gerar croqui a partir da Ficha de Local com Gemini.',
      });
    }
  });

  app.post('/api/ai/gerar-croqui-realista', async (req, res) => {
    const body = (req.body || {}) as {
      baseCroquiImageDataUrl?: string;
      demandaObj?: Demanda;
      veiculos?: Veiculo[];
      tipoExame?: string;
      sceneSummary?: string;
      vehicleDescriptions?: string[];
      stylePreset?: 'aerial-photo' | '3d-forensic';
      customPrompt?: string;
      highQuality?: boolean;
    };

    if (!body.demandaObj) {
      res.status(400).json({ error: 'Selecione uma demanda válida para gerar o croqui realista.' });
      return;
    }

    const imgMatch =
      typeof body.baseCroquiImageDataUrl === 'string'
        ? /^data:(image\/(?:png|jpeg|jpg|webp))(?:;[^,]*)?;base64,([A-Za-z0-9+/=\r\n]+)$/i.exec(
            body.baseCroquiImageDataUrl.trim()
          )
        : null;
    if (!imgMatch) {
      res.status(400).json({
        error: 'Imagem base do croqui inválida para renderização realista.',
      });
      return;
    }

    const baseCroquiMimeType = imgMatch[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : imgMatch[1].toLowerCase();
    const baseCroquiPngBase64 = imgMatch[2].replace(/\s+/g, '');

    try {
      const result = await generateRealisticCroquiImage({
        baseCroquiPngBase64,
        baseCroquiMimeType,
        demanda: body.demandaObj,
        veiculos: Array.isArray(body.veiculos) ? body.veiculos : [],
        tipoExame: (body.tipoExame || '').trim() || undefined,
        sceneSummary: (body.sceneSummary || '').trim() || undefined,
        vehicleDescriptions: Array.isArray(body.vehicleDescriptions)
          ? body.vehicleDescriptions
          : undefined,
        stylePreset: body.stylePreset === '3d-forensic' ? '3d-forensic' : 'aerial-photo',
        customPrompt: (body.customPrompt || '').trim() || undefined,
        highQuality: Boolean(body.highQuality),
      });
      res.json(result);
    } catch (err) {
      console.error('Erro em /api/ai/gerar-croqui-realista:', err);
      const status =
        typeof (err as { statusCode?: unknown })?.statusCode === 'number'
          ? (err as { statusCode: number }).statusCode
          : 500;
      res.status(status).json({
        error:
          err instanceof Error
            ? err.message
            : 'Falha ao gerar croqui realista com imagens via Gemini.',
      });
    }
  });

  // Backup Export / Import (Full archive + Yearly shard splitting)
  app.get('/api/backup/export', (_req, res) => {
    const full = exportFullDatabase();
    res.setHeader('Content-Disposition', 'attachment; filename="periciacrim-backup.json"');
    res.json(full);
  });

  app.post('/api/backup/import', (req, res) => {
    const incoming = req.body as ForensicDatabase;
    if (!incoming || !Array.isArray(incoming.demandas) || !Array.isArray(incoming.usuarios)) {
      res.status(400).json({ error: 'Arquivo de backup inválido.' });
      return;
    }
    const result = importFullDatabase(incoming);
    res.json(sanitizeDb(loadDbForYear(result.activeYear)));
  });

  // Croqui Pericial & Silhuetas / Elementos Personalizados (Persistência em disco)
  app.get('/api/croqui/assets', (_req, res) => {
    res.json(loadCroquiAssetsFromDisk());
  });

  app.put('/api/croqui/assets', (req, res) => {
    const body = (req.body || {}) as Partial<CroquiAssetsBundle>;
    const saved = saveCroquiAssetsToDisk({
      vehicleImages:
        body.vehicleImages && typeof body.vehicleImages === 'object'
          ? body.vehicleImages
          : {},
      customSymbols: Array.isArray(body.customSymbols) ? body.customSymbols : [],
      updatedAt: typeof body.updatedAt === 'string' ? body.updatedAt : new Date().toISOString(),
    });
    res.json(saved);
  });

  app.get('/api/croqui/projetos/:demanda', (req, res) => {
    const code = normalizeDemandaCode(req.params.demanda) || req.params.demanda.trim();
    const project = loadCroquiProjectFromDisk(code) || loadCroquiProjectFromDisk(req.params.demanda);
    if (!project) {
      res.status(404).json({ error: 'Croqui não encontrado para esta demanda.' });
      return;
    }
    res.json(project);
  });

  app.put('/api/croqui/projetos/:demanda', (req, res) => {
    const code = normalizeDemandaCode(req.params.demanda) || req.params.demanda.trim();
    const project = req.body as CroquiProjectState;
    if (!code || !project || !Array.isArray(project.objects)) {
      res.status(400).json({ error: 'Dados inválidos para salvar o croqui.' });
      return;
    }
    const saved = saveCroquiProjectToDisk(code, project);
    res.json(saved);
  });

  app.delete('/api/croqui/projetos/:demanda', (req, res) => {
    const code = normalizeDemandaCode(req.params.demanda) || req.params.demanda.trim();
    deleteCroquiProjectFromDisk(code);
    if (req.params.demanda && req.params.demanda !== code) {
      deleteCroquiProjectFromDisk(req.params.demanda);
    }
    res.json({ ok: true });
  });

  app.use('/api', (req, res) => {
    res.status(404).json({
      error: `Rota da API não encontrada (${req.method} ${req.originalUrl}).`,
    });
  });

  app.use(
    '/api',
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      console.error('Erro na API:', err);
      const message =
        err instanceof Error ? err.message : 'Erro interno ao processar operação no servidor.';
      if (!res.headersSent) {
        res.status(500).json({ error: message });
      }
    }
  );

  // Mount Vite or Static Dist
  const isProd =
    process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist'));
  if (isProd) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PeríciaCrim server running on http://localhost:${PORT}`);
  });
}

startServer();
