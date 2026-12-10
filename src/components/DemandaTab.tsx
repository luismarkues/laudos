import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Compass,
  FilePlus2,
  FileText,
  FileUp,
  Images,
  Layers,
  ListChecks,
  Loader2,
  Package,
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Demanda,
  ExtractedVeiculoFicha,
  FichaLocalPdfAttachment,
  ForensicDatabase,
  ModalidadeLaudo,
  PdfExtractionResult,
  Usuario,
} from '../types/forensic';
import { api } from '../lib/api';
import {
  DEMANDA_FORMAT_REGEX,
  calculateObjetosTotals,
  compareDemandasAno,
  convertCoordsToGMS,
  formatCurrencyBRL,
  formatTitleCasePT,
  formatTodayBR,
  getModalityLabel,
  isZeroDemandaCode,
  maskDateBR,
  maskDemandaInput,
  maskTimeBR,
  normalizeDateBR,
  normalizeDemandaCode,
  normalizeSearchText,
  normalizeTimeBR,
  shiftDateBR,
} from '../lib/forensicUtils';
import { SearchableSelect } from './SearchableSelect';

interface DemandaTabProps {
  db: ForensicDatabase;
  usuario: Usuario;
  selectedDemandaCode: string | null;
  onSelectDemanda: (code: string) => void;
  onCreateDemanda: (payload: Demanda) => Promise<void>;
  onUpdateDemanda: (code: string, payload: Partial<Demanda>) => Promise<void>;
  onDeleteDemanda: (code: string) => Promise<void>;
  onImportQuesitos: (code: string, perguntas: string[]) => Promise<void>;
  onImportVeiculos: (code: string, veiculos: ExtractedVeiculoFicha[]) => Promise<void>;
  onSaveFichaLocalItems?: (
    code: string,
    payload: {
      dinamicaTexto?: string;
      conclusaoTexto?: string;
      overwriteExisting?: boolean;
    }
  ) => Promise<{ savedNames: string[]; skippedNames: string[] }>;
  onNotify: (text: string, kind?: 'success' | 'error') => void;
  onOpenObjetos: () => void;
  onOpenVeiculos: () => void;
  onOpenGaleria: () => void;
  onOpenModelosDocumento: () => void;
  onOpenItensDemanda: () => void;
  onOpenLocalizar: () => void;
  onGerarLaudo: () => void;
  onGoToEditor: () => void;
  onFichaLocalLoaded?: (demandaCode: string, attachment: FichaLocalPdfAttachment) => void;
}

function buildEmptyForm(usuario: Usuario, demandaCode = ''): Demanda {
  return {
    demanda: demandaCode,
    tipo: 0,
    delegado: 0,
    delegRequisitante: 0,
    delegLaudo: 0,
    endereco: '',
    bairro: '',
    numero: '',
    tipodoc: 0,
    documento: '',
    tipoproc: 0,
    procedimento: '',
    dtdocumento: '',
    dtrecebimento: '',
    dtatendimento: '',
    dtEntrega: '',
    horaPericia: '',
    coordenadas: '',
    matricula: usuario.codUsuario,
    observacao: '',
    ematendimento: false,
    cobranca: false,
    concluido: false,
    modalidade: 'laudo',
    lacre: usuario.lacre,
  };
}

export const DemandaTab: React.FC<DemandaTabProps> = ({
  db,
  usuario,
  selectedDemandaCode,
  onSelectDemanda,
  onCreateDemanda,
  onUpdateDemanda,
  onDeleteDemanda,
  onImportQuesitos,
  onImportVeiculos,
  onSaveFichaLocalItems,
  onNotify,
  onOpenObjetos,
  onOpenVeiculos,
  onOpenGaleria,
  onOpenModelosDocumento,
  onOpenItensDemanda,
  onOpenLocalizar,
  onGerarLaudo,
  onGoToEditor,
  onFichaLocalLoaded,
}) => {
  const activeDemanda = useMemo(
    () => db.demandas.find((d) => d.demanda === selectedDemandaCode) || null,
    [db.demandas, selectedDemandaCode]
  );

  const initialNewFormRef = useRef<Demanda | null>(
    !activeDemanda ? buildEmptyForm(usuario) : null
  );
  const [form, setForm] = useState<Demanda>(() =>
    activeDemanda ? { ...activeDemanda } : initialNewFormRef.current || buildEmptyForm(usuario)
  );
  const [isNewMode, setIsNewMode] = useState<boolean>(!activeDemanda);
  const [tableFilter, setTableFilter] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [extractingPdf, setExtractingPdf] = useState(false);
  const [pdfExtraction, setPdfExtraction] = useState<{
    fileName: string;
    dataUrl?: string;
    data: PdfExtractionResult;
    savedItemsStatus?: { savedNames: string[]; skippedNames: string[] };
  } | null>(null);
  const [includeExtractedQuesitos, setIncludeExtractedQuesitos] = useState(true);
  const [includeExtractedVeiculos, setIncludeExtractedVeiculos] = useState(true);
  const [importingVeiculos, setImportingVeiculos] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [isDraggingPdf, setIsDraggingPdf] = useState(false);
  const [novaDemandaModalOpen, setNovaDemandaModalOpen] = useState(false);
  const [novaDemandaInput, setNovaDemandaInput] = useState('');
  const [novaDemandaError, setNovaDemandaError] = useState<string | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const novaDemandaInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (activeDemanda) {
      setForm({ ...activeDemanda });
      setIsNewMode(false);
      initialNewFormRef.current = null;
      setConfirmDelete(false);
      setPdfExtraction(null);
      setPdfError(null);
    }
  }, [activeDemanda]);

  useEffect(() => {
    if (!novaDemandaModalOpen) return;
    const timer = window.setTimeout(() => {
      novaDemandaInputRef.current?.focus();
    }, 30);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNovaDemandaModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [novaDemandaModalOpen]);

  const handleNovo = () => {
    setNovaDemandaInput('');
    setNovaDemandaError(null);
    setNovaDemandaModalOpen(true);
  };

  const confirmNovaDemanda = (openPdfAfter = false) => {
    const code = normalizeDemandaCode(novaDemandaInput);
    if (!code || isZeroDemandaCode(code)) {
      setNovaDemandaError('Informe o número da demanda (ex: 00170515-92).');
      novaDemandaInputRef.current?.focus();
      return;
    }
    if (!DEMANDA_FORMAT_REGEX.test(code)) {
      setNovaDemandaError(
        'Formato inválido. Utilize 8 dígitos, hífen e 2 dígitos (ex: 00170515-92).'
      );
      novaDemandaInputRef.current?.focus();
      return;
    }
    if (db.demandas.some((d) => d.demanda === code)) {
      setNovaDemandaError(`A demanda nº ${code} já está cadastrada neste ano.`);
      novaDemandaInputRef.current?.focus();
      return;
    }

    const fresh = buildEmptyForm(usuario, code);
    initialNewFormRef.current = fresh;
    setForm(fresh);
    setIsNewMode(true);
    setConfirmDelete(false);
    setPdfExtraction(null);
    setPdfError(null);
    setNovaDemandaModalOpen(false);
    setNovaDemandaError(null);

    if (openPdfAfter) {
      window.setTimeout(() => {
        pdfInputRef.current?.click();
      }, 60);
    }
  };

  const buildEmptyFieldsFromExtraction = (
    base: Demanda,
    extracted: PdfExtractionResult,
    forceNewMode: boolean
  ): Partial<Demanda> => {
    const def = forceNewMode ? initialNewFormRef.current : null;
    const isEmptyStr = (v: unknown) => !String(v ?? '').trim();
    const isDefaultNewVal = <K extends keyof Demanda>(k: K, val: Demanda[K]) =>
      Boolean(forceNewMode && def && val === def[k]);
    const canFillStr = (k: keyof Demanda, curr: unknown) =>
      isEmptyStr(curr) || isDefaultNewVal(k, curr as never);
    const canFillId = (k: keyof Demanda, curr: number) =>
      !curr || isDefaultNewVal(k, curr as never);

    const patch: Partial<Demanda> = {};
    const cleanCode = extracted.demanda ? normalizeDemandaCode(extracted.demanda) : '';
    if (forceNewMode && cleanCode && isEmptyStr(base.demanda)) {
      patch.demanda = cleanCode;
    }

    if (
      extracted.tipo &&
      db.tipos.some((t) => t.codTipo === extracted.tipo) &&
      canFillId('tipo', base.tipo)
    ) {
      patch.tipo = extracted.tipo;
    }

    if (
      extracted.modalidade &&
      isDefaultNewVal('modalidade', base.modalidade) &&
      extracted.modalidade !== base.modalidade
    ) {
      patch.modalidade = extracted.modalidade;
      patch.concluido = extracted.modalidade === 'it';
    }

    if (
      extracted.delegado &&
      db.delegados.some((d) => d.coddelegado === extracted.delegado) &&
      canFillId('delegado', base.delegado)
    ) {
      patch.delegado = extracted.delegado;
    }
    if (
      extracted.delegRequisitante &&
      db.delegacias.some((d) => d.coddelegacia === extracted.delegRequisitante) &&
      canFillId('delegRequisitante', base.delegRequisitante)
    ) {
      patch.delegRequisitante = extracted.delegRequisitante;
    }
    if (
      extracted.delegLaudo &&
      db.delegacias.some((d) => d.coddelegacia === extracted.delegLaudo) &&
      canFillId('delegLaudo', base.delegLaudo)
    ) {
      patch.delegLaudo = extracted.delegLaudo;
    } else if (
      extracted.delegRequisitante &&
      db.delegacias.some((d) => d.coddelegacia === extracted.delegRequisitante) &&
      canFillId('delegLaudo', base.delegLaudo)
    ) {
      patch.delegLaudo = extracted.delegRequisitante;
    }

    if (
      extracted.tipodoc &&
      db.documentos.some((d) => d.coddocumento === extracted.tipodoc) &&
      canFillId('tipodoc', base.tipodoc)
    ) {
      patch.tipodoc = extracted.tipodoc;
    }
    if (extracted.documento && isEmptyStr(base.documento)) {
      patch.documento = extracted.documento;
    }

    if (
      extracted.tipoproc &&
      db.procedimentos.some((p) => p.codprocedimento === extracted.tipoproc) &&
      canFillId('tipoproc', base.tipoproc)
    ) {
      patch.tipoproc = extracted.tipoproc;
    }
    if (extracted.procedimento && isEmptyStr(base.procedimento)) {
      patch.procedimento = extracted.procedimento;
    }

    if (extracted.dtdocumento) {
      const docNorm = normalizeDateBR(extracted.dtdocumento);
      if (canFillStr('dtdocumento', base.dtdocumento)) {
        patch.dtdocumento = docNorm;
      }
      if (canFillStr('dtrecebimento', base.dtrecebimento)) {
        patch.dtrecebimento = docNorm;
      }
    } else if (extracted.dtrecebimento && canFillStr('dtrecebimento', base.dtrecebimento)) {
      patch.dtrecebimento = normalizeDateBR(extracted.dtrecebimento);
    }

    if (extracted.dtatendimento && canFillStr('dtatendimento', base.dtatendimento)) {
      patch.dtatendimento = normalizeDateBR(extracted.dtatendimento);
    }
    if (extracted.horaPericia && isEmptyStr(base.horaPericia)) {
      patch.horaPericia = normalizeTimeBR(extracted.horaPericia);
    }
    if (extracted.coordenadas && isEmptyStr(base.coordenadas)) {
      patch.coordenadas = extracted.coordenadas.trim();
    }
    if (extracted.endereco && isEmptyStr(base.endereco)) {
      patch.endereco = extracted.endereco;
    }
    if (extracted.bairro && isEmptyStr(base.bairro)) {
      patch.bairro = extracted.bairro;
    }
    if (extracted.numero && isEmptyStr(base.numero)) {
      patch.numero = extracted.numero;
    }
    if (extracted.observacao && isEmptyStr(base.observacao)) {
      patch.observacao = extracted.observacao;
    }
    if (!base.cobranca && extracted.cobranca) {
      patch.cobranca = true;
    }

    return patch;
  };

  const applyExtractionToForm = (
    extracted: PdfExtractionResult,
    forceNewMode: boolean,
    freshBase?: Demanda
  ) => {
    setForm((prev) => {
      const base = freshBase ?? prev;
      const patch = buildEmptyFieldsFromExtraction(base, extracted, forceNewMode);
      return { ...base, ...patch };
    });
  };

  const handlePdfFile = async (file: File | null | undefined) => {
    if (!file) return;
    if (file.type && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setPdfError('Selecione um arquivo no formato PDF (.pdf).');
      return;
    }

    setExtractingPdf(true);
    setPdfError(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Falha ao ler arquivo PDF local.'));
        reader.readAsDataURL(file);
      });

      const currentCode = !isNewMode && form.demanda ? form.demanda : undefined;
      const extracted = await api.extrairPdfDemanda({
        fileName: file.name,
        dataUrl,
        currentDemandaCode: currentCode,
      });

      applyExtractionToForm(extracted, isNewMode);

      let savedItemsStatus: { savedNames: string[]; skippedNames: string[] } | undefined;
      if (!isNewMode && form.demanda) {
        const emptyPatch = buildEmptyFieldsFromExtraction(form, extracted, false);
        if (Object.keys(emptyPatch).length > 0) {
          await onUpdateDemanda(form.demanda, emptyPatch);
        }
        if (
          onSaveFichaLocalItems &&
          (extracted.dinamicaTexto || extracted.conclusaoTexto)
        ) {
          savedItemsStatus = await onSaveFichaLocalItems(form.demanda, {
            dinamicaTexto: extracted.dinamicaTexto,
            conclusaoTexto: extracted.conclusaoTexto,
          });
        }
      }

      setPdfExtraction({ fileName: file.name, dataUrl, data: extracted, savedItemsStatus });
      const targetCode = normalizeDemandaCode(form.demanda || extracted.demanda || '');
      if (targetCode && onFichaLocalLoaded) {
        onFichaLocalLoaded(targetCode, {
          fileName: file.name,
          dataUrl,
          extraction: extracted,
        });
      }
      setIncludeExtractedQuesitos(extracted.quesitosDetectados.length > 0);
      setIncludeExtractedVeiculos((extracted.veiculosDetectados?.length || 0) > 0);

      if (savedItemsStatus && savedItemsStatus.savedNames.length > 0) {
        onNotify(
          `Campos vazios preenchidos e itens salvos (${savedItemsStatus.savedNames.join(', ')}) a partir de "${file.name}".`
        );
      } else {
        onNotify(`Campos vazios preenchidos a partir de "${file.name}" sem alterar dados já informados.`);
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Erro ao processar arquivo PDF com IA.';
      setPdfError(msg);
      onNotify(msg, 'error');
    } finally {
      setExtractingPdf(false);
      if (pdfInputRef.current) pdfInputRef.current.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = normalizeDemandaCode(form.demanda);
    if (!code || isZeroDemandaCode(code)) {
      onNotify('Informe o número da demanda no formato 00170515-92.', 'error');
      return;
    }
    if (isNewMode && !DEMANDA_FORMAT_REGEX.test(code)) {
      onNotify('Número de demanda inválido. Utilize o formato 00170515-92.', 'error');
      return;
    }
    if (isNewMode && db.demandas.some((d) => d.demanda === code)) {
      onNotify(`A demanda nº ${code} já está cadastrada.`, 'error');
      return;
    }
    if (!form.tipo || !db.tipos.some((t) => t.codTipo === form.tipo)) {
      onNotify('Selecione o Tipo de Exame Pericial antes de gravar.', 'error');
      return;
    }
    setSaving(true);
    try {
      const normalizedDocDate = normalizeDateBR(form.dtdocumento);
      const normalizedRecDate = normalizeDateBR(form.dtrecebimento) || normalizedDocDate;
      const payload: Demanda = {
        ...form,
        demanda: code,
        dtdocumento: normalizedDocDate,
        dtrecebimento: normalizedRecDate,
        dtatendimento: normalizeDateBR(form.dtatendimento),
        dtEntrega: normalizeDateBR(form.dtEntrega),
        horaPericia: normalizeTimeBR(form.horaPericia || ''),
        coordenadas: (form.coordenadas || '').trim(),
        matricula: form.matricula || usuario.codUsuario,
      };
      if (isNewMode) {
        await onCreateDemanda(payload);
        if (
          includeExtractedQuesitos &&
          pdfExtraction &&
          pdfExtraction.data.quesitosDetectados.length > 0
        ) {
          await onImportQuesitos(code, pdfExtraction.data.quesitosDetectados);
        }
        if (
          includeExtractedVeiculos &&
          pdfExtraction?.data.veiculosDetectados &&
          pdfExtraction.data.veiculosDetectados.length > 0
        ) {
          await onImportVeiculos(code, pdfExtraction.data.veiculosDetectados);
        }
        if (
          onSaveFichaLocalItems &&
          pdfExtraction &&
          (pdfExtraction.data.dinamicaTexto || pdfExtraction.data.conclusaoTexto)
        ) {
          await onSaveFichaLocalItems(code, {
            dinamicaTexto: pdfExtraction.data.dinamicaTexto,
            conclusaoTexto: pdfExtraction.data.conclusaoTexto,
          });
        }
        if (pdfExtraction?.dataUrl && onFichaLocalLoaded) {
          onFichaLocalLoaded(code, {
            fileName: pdfExtraction.fileName,
            dataUrl: pdfExtraction.dataUrl,
            extraction: pdfExtraction.data,
          });
        }
        onSelectDemanda(code);
        setIsNewMode(false);
        initialNewFormRef.current = null;
        setPdfExtraction(null);
      } else {
        await onUpdateDemanda(code, payload);
      }
    } finally {
      setSaving(false);
    }
  };

  const updateDtDocumento = (rawValue: string, finalize = false) => {
    setForm((prev) => {
      const nextDoc = finalize ? normalizeDateBR(rawValue) : maskDateBR(rawValue);
      const shouldSyncRec =
        !prev.dtrecebimento ||
        prev.dtrecebimento === prev.dtdocumento ||
        isNewMode;
      return {
        ...prev,
        dtdocumento: nextDoc,
        dtrecebimento: shouldSyncRec ? nextDoc : prev.dtrecebimento,
      };
    });
  };

  const handleDateKeyDown = (
    field: 'dtdocumento' | 'dtrecebimento' | 'dtatendimento' | 'dtEntrega',
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const delta = e.key === 'ArrowUp' ? 1 : -1;
      setForm((prev) => {
        const shifted = shiftDateBR(prev[field], delta);
        if (field === 'dtdocumento') {
          const shouldSyncRec =
            !prev.dtrecebimento ||
            prev.dtrecebimento === prev.dtdocumento ||
            isNewMode;
          return {
            ...prev,
            dtdocumento: shifted,
            dtrecebimento: shouldSyncRec ? shifted : prev.dtrecebimento,
          };
        }
        return { ...prev, [field]: shifted };
      });
    }
  };

  const handleFieldF3 = (
    field: 'endereco' | 'bairro' | 'observacao',
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === 'F3') {
      e.preventDefault();
      setForm((prev) => ({ ...prev, [field]: formatTitleCasePT(prev[field]) }));
    }
  };

  const handleConvertCoordsToGMS = () => {
    const raw = (form.coordenadas || '').trim();
    if (!raw) {
      onNotify('Informe primeiro as coordenadas decimais (ex: -5.08921, -42.8016).', 'error');
      return;
    }
    const converted = convertCoordsToGMS(raw);
    if (converted === raw && !raw.includes('°')) {
      onNotify(
        'Formato não reconhecido. Utilize latitude e longitude separadas por vírgula (ex: -5.08921, -42.8016).',
        'error'
      );
      return;
    }
    setForm((prev) => ({ ...prev, coordenadas: converted }));
    onNotify('Coordenada convertida para o padrão GMS.');
  };

  const objetosDemanda = useMemo(
    () => db.objetos.filter((o) => o.demanda === form.demanda),
    [db.objetos, form.demanda]
  );
  const objTotals = useMemo(() => calculateObjetosTotals(objetosDemanda), [objetosDemanda]);

  const veiculosDemanda = useMemo(
    () => db.veiculos.filter((v) => v.demandaveiculo === form.demanda),
    [db.veiculos, form.demanda]
  );
  const danosCount = useMemo(() => {
    const ids = new Set(veiculosDemanda.map((v) => v.ordemveiculo));
    return db.danos.filter((dn) => ids.has(dn.codVeiculo)).length;
  }, [db.danos, veiculosDemanda]);

  const quesitosCount = useMemo(
    () => db.demandaPerguntas.filter((p) => p.demanda === form.demanda).length,
    [db.demandaPerguntas, form.demanda]
  );

  const itensDemanda = useMemo(() => {
    const norm = normalizeDemandaCode(form.demanda);
    return db.demandaItens.filter(
      (i) => i.demanda === form.demanda || (norm && normalizeDemandaCode(i.demanda) === norm)
    );
  }, [db.demandaItens, form.demanda]);

  const fotosCount = useMemo(
    () => db.galeriaFotos.filter((f) => f.demanda === form.demanda).length,
    [db.galeriaFotos, form.demanda]
  );

  const tipoOptions = useMemo(
    () =>
      [...db.tipos]
        .sort((a, b) => a.descricao.localeCompare(b.descricao, 'pt-BR', { sensitivity: 'base' }))
        .map((t) => ({
          value: t.codTipo,
          label: `${t.descricao}`,
          sublabel: `Código ${t.codTipo}`,
        })),
    [db.tipos]
  );

  const delegaciaOptions = useMemo(
    () =>
      [...db.delegacias]
        .sort((a, b) =>
          a.nomedelegacia.localeCompare(b.nomedelegacia, 'pt-BR', { sensitivity: 'base' })
        )
        .map((d) => ({
          value: d.coddelegacia,
          label: d.nomedelegacia,
        })),
    [db.delegacias]
  );

  const delegadoOptions = useMemo(
    () =>
      [...db.delegados]
        .sort((a, b) =>
          a.nomeDelegado.localeCompare(b.nomeDelegado, 'pt-BR', { sensitivity: 'base' })
        )
        .map((d) => {
          const orgName =
            db.delegacias.find((org) => org.coddelegacia === d.delegacia)?.nomedelegacia || '';
          return {
            value: d.coddelegado,
            label: d.nomeDelegado,
            sublabel: orgName || undefined,
          };
        }),
    [db.delegados, db.delegacias]
  );

  const sortedDocumentos = useMemo(
    () =>
      [...db.documentos].sort((a, b) =>
        a.nomedocumento.localeCompare(b.nomedocumento, 'pt-BR', { sensitivity: 'base' })
      ),
    [db.documentos]
  );

  const sortedProcedimentos = useMemo(
    () =>
      [...db.procedimentos].sort((a, b) =>
        a.nomeprocedimento.localeCompare(b.nomeprocedimento, 'pt-BR', { sensitivity: 'base' })
      ),
    [db.procedimentos]
  );

  // Exibe TODAS as demandas do ano selecionado, ordenadas por:
  // 1) sem data de entrega, 2) data da perícia, 3) data de recebimento/requisição, 4) número da demanda
  const visibleDemandas = useMemo(() => {
    const query = normalizeSearchText(tableFilter);
    const base = query
      ? db.demandas.filter((d) => {
          const tipoDesc = db.tipos.find((t) => t.codTipo === d.tipo)?.descricao || '';
          const delNome =
            db.delegados.find((del) => del.coddelegado === d.delegado)?.nomeDelegado || '';
          const orgNome =
            db.delegacias.find((org) => org.coddelegacia === d.delegRequisitante)
              ?.nomedelegacia || '';
          const haystack = normalizeSearchText(
            `${d.demanda} ${tipoDesc} ${delNome} ${orgNome} ${d.endereco} ${d.bairro} ${d.observacao} ${d.documento} ${d.procedimento} ${d.coordenadas || ''}`
          );
          return haystack.includes(query);
        })
      : db.demandas;

    return [...base].sort(compareDemandasAno);
  }, [db.delegacias, db.delegados, db.demandas, db.tipos, tableFilter]);

  return (
    <div className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-5">
      {/* Main Form + Context Rail */}
      <div
        className="grid gap-5 items-start"
        style={{ gridTemplateColumns: 'minmax(0, 75fr) minmax(0, 25fr)' }}
      >
        {/* Form Card */}
        <form
          onSubmit={handleSave}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('Files')) {
              e.preventDefault();
              setIsDraggingPdf(true);
            }
          }}
          onDragLeave={() => setIsDraggingPdf(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingPdf(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void handlePdfFile(file);
          }}
          className={`min-w-0 bg-white border rounded-lg p-5 space-y-4 transition-colors ${
            isDraggingPdf ? 'border-[#004258] ring-2 ring-[#004258]/20' : 'border-slate-200'
          }`}
        >
          <input
            ref={pdfInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => void handlePdfFile(e.target.files?.[0])}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {isNewMode ? 'Nova Demanda Pericial' : `Demanda nº ${form.demanda}`}
              </h2>
              <p className="text-xs text-slate-500">
                Arraste ou importe um PDF (requisição / ficha de local) para auto-preencher · ↑/↓ ajusta datas
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={extractingPdf}
                onClick={() => pdfInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#004258] bg-[#004258]/10 hover:bg-[#004258]/15 disabled:opacity-60 border border-[#004258]/25 rounded-md cursor-pointer whitespace-nowrap shrink-0"
              >
                {extractingPdf ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileUp className="w-3.5 h-3.5" />
                )}
                {extractingPdf ? 'Lendo PDF...' : 'Preencher via PDF'}
              </button>
              <button
                type="button"
                onClick={handleNovo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md cursor-pointer whitespace-nowrap shrink-0"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                Novo
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#004258] hover:bg-[#003344] disabled:opacity-50 rounded-md cursor-pointer whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                {isNewMode ? 'Gravar Demanda' : 'Salvar Alterações'}
              </button>
            </div>
          </div>

          {pdfError && (
            <div className="flex items-start justify-between gap-3 px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{pdfError}</span>
              </div>
              <button
                type="button"
                onClick={() => setPdfError(null)}
                className="text-red-600 hover:text-red-800 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {pdfExtraction && (
            <div className="px-3.5 py-2.5 bg-sky-50/70 border border-sky-200 rounded-md text-xs text-slate-700 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#004258] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-slate-900">
                      Dados extraídos de {pdfExtraction.fileName}:
                    </span>{' '}
                    {pdfExtraction.data.resumoExtracao}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPdfExtraction(null)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {(pdfExtraction.data.tipoDetectado ||
                pdfExtraction.data.delegadoDetectado ||
                pdfExtraction.data.orgaoDetectado) && (
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600 pl-6">
                  {pdfExtraction.data.tipoDetectado && !pdfExtraction.data.tipo && (
                    <span>
                      Tipo no PDF: <strong>{pdfExtraction.data.tipoDetectado}</strong>
                    </span>
                  )}
                  {pdfExtraction.data.delegadoDetectado && !pdfExtraction.data.delegado && (
                    <span>
                      Autoridade no PDF:{' '}
                      <strong>{pdfExtraction.data.delegadoDetectado}</strong>
                    </span>
                  )}
                  {pdfExtraction.data.orgaoDetectado &&
                    !pdfExtraction.data.delegRequisitante && (
                      <span>
                        Órgão no PDF: <strong>{pdfExtraction.data.orgaoDetectado}</strong>
                      </span>
                    )}
                </div>
              )}

              {!isNewMode &&
                pdfExtraction.data.demanda &&
                normalizeDemandaCode(pdfExtraction.data.demanda) !== form.demanda && (
                  <div className="pl-6 flex items-center gap-3 text-[11px]">
                    <span>
                      O PDF indica a demanda nº{' '}
                      <strong className="font-mono">
                        {normalizeDemandaCode(pdfExtraction.data.demanda)}
                      </strong>
                      .
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const fresh = buildEmptyForm(usuario);
                        initialNewFormRef.current = fresh;
                        setIsNewMode(true);
                        applyExtractionToForm(pdfExtraction.data, true, fresh);
                      }}
                      className="text-[#004258] font-semibold hover:underline cursor-pointer"
                    >
                      Usar como Nova Demanda
                    </button>
                  </div>
                )}

              {isNewMode &&
                pdfExtraction.data.demanda &&
                form.demanda &&
                normalizeDemandaCode(pdfExtraction.data.demanda) !== form.demanda && (
                  <div className="pl-6 text-[11px] text-slate-600">
                    O PDF indica a demanda nº{' '}
                    <strong className="font-mono">
                      {normalizeDemandaCode(pdfExtraction.data.demanda)}
                    </strong>
                    ; mantido o nº{' '}
                    <strong className="font-mono">{form.demanda}</strong> informado na abertura da ficha.
                  </div>
                )}

              {(pdfExtraction.data.dinamicaTexto || pdfExtraction.data.conclusaoTexto) && (
                <div className="pl-6 pt-1 border-t border-sky-200/70 text-[11px] text-slate-700 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <strong>Análise da Dinâmica e Croqui:</strong>{' '}
                      {isNewMode
                        ? 'Dinâmica e Conclusão serão gravadas ao salvar a nova demanda.'
                        : pdfExtraction.savedItemsStatus &&
                          pdfExtraction.savedItemsStatus.savedNames.length > 0
                        ? `Salvos automaticamente: ${pdfExtraction.savedItemsStatus.savedNames.join(', ')}.`
                        : pdfExtraction.savedItemsStatus &&
                          pdfExtraction.savedItemsStatus.skippedNames.length > 0
                        ? `Itens já preenchidos preservados (${pdfExtraction.savedItemsStatus.skippedNames.join(', ')}).`
                        : 'Análise pronta para aplicação nos itens do laudo.'}
                    </span>
                    {!isNewMode &&
                      onSaveFichaLocalItems &&
                      pdfExtraction.savedItemsStatus &&
                      pdfExtraction.savedItemsStatus.skippedNames.length > 0 && (
                        <button
                          type="button"
                          onClick={async () => {
                            const updatedStatus = await onSaveFichaLocalItems(form.demanda, {
                              dinamicaTexto: pdfExtraction.data.dinamicaTexto,
                              conclusaoTexto: pdfExtraction.data.conclusaoTexto,
                              overwriteExisting: true,
                            });
                            setPdfExtraction((prev) =>
                              prev ? { ...prev, savedItemsStatus: updatedStatus } : prev
                            );
                            onNotify('Itens de Dinâmica e Conclusão atualizados pela Ficha de Local.');
                          }}
                          className="text-[#004258] font-semibold hover:underline cursor-pointer"
                        >
                          Sobrescrever itens já preenchidos
                        </button>
                      )}
                  </div>
                </div>
              )}

              {pdfExtraction.data.quesitosDetectados.length > 0 && (
                <div className="pl-6 pt-1 border-t border-sky-200/70 flex flex-wrap items-center justify-between gap-2">
                  {isNewMode ? (
                    <label className="inline-flex items-center gap-2 text-[11px] font-medium text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeExtractedQuesitos}
                        onChange={(e) => setIncludeExtractedQuesitos(e.target.checked)}
                        className="rounded border-slate-300 text-[#004258] focus:ring-[#004258]"
                      />
                      Importar {pdfExtraction.data.quesitosDetectados.length} quesito(s)
                      detectado(s) ao gravar demanda
                    </label>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        void onImportQuesitos(
                          form.demanda,
                          pdfExtraction.data.quesitosDetectados
                        )
                      }
                      className="text-[11px] font-semibold text-[#004258] hover:underline cursor-pointer"
                    >
                      + Importar {pdfExtraction.data.quesitosDetectados.length} quesito(s)
                      detectado(s) para Demanda {form.demanda}
                    </button>
                  )}
                </div>
              )}

              {pdfExtraction.data.veiculosDetectados &&
                pdfExtraction.data.veiculosDetectados.length > 0 && (
                  <div className="pl-6 pt-1.5 border-t border-sky-200/70 space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-800">
                      Veículos e Condutores na Ficha de Local (
                      {pdfExtraction.data.veiculosDetectados.length}):
                    </div>
                    <ul className="space-y-0.5 text-[11px] text-slate-600">
                      {pdfExtraction.data.veiculosDetectados.map((v, idx) => (
                        <li key={idx}>
                          <span className="font-mono font-semibold text-[#004258]">
                            V{idx + 1}
                          </span>{' '}
                          {v.tipo} {v.descricao}
                          {v.placa ? ` · Placa ${v.placa}` : ''}
                          {v.condutor ? ` · Condutor: ${v.condutor}` : ''}
                          {v.danos.length > 0 ? ` (${v.danos.length} dano(s))` : ''}
                        </li>
                      ))}
                    </ul>
                    {isNewMode ? (
                      <label className="inline-flex items-center gap-2 text-[11px] font-medium text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeExtractedVeiculos}
                          onChange={(e) => setIncludeExtractedVeiculos(e.target.checked)}
                          className="rounded border-slate-300 text-[#004258] focus:ring-[#004258]"
                        />
                        Importar veículo(s) e condutor(es) ao gravar demanda
                      </label>
                    ) : (
                      <button
                        type="button"
                        disabled={importingVeiculos}
                        onClick={async () => {
                          setImportingVeiculos(true);
                          try {
                            await onImportVeiculos(
                              form.demanda,
                              pdfExtraction.data.veiculosDetectados || []
                            );
                          } finally {
                            setImportingVeiculos(false);
                          }
                        }}
                        className="text-[11px] font-semibold text-[#004258] hover:underline cursor-pointer disabled:opacity-50"
                      >
                        {importingVeiculos
                          ? 'Importando veículos...'
                          : `+ Importar ${pdfExtraction.data.veiculosDetectados.length} veículo(s) e condutor(es) para Demanda ${form.demanda}`}
                      </button>
                    )}
                  </div>
                )}
            </div>
          )}

          {/* Row 1: Código, Tipo, Modalidade */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Nº Demanda (00170515-92)
              </label>
              <input
                type="text"
                required
                disabled={!isNewMode}
                maxLength={isNewMode ? 11 : undefined}
                value={form.demanda}
                onChange={(e) =>
                  setForm({
                    ...form,
                    demanda: isNewMode ? maskDemandaInput(e.target.value) : e.target.value,
                  })
                }
                onBlur={() => {
                  if (!isNewMode) return;
                  setForm((prev) => {
                    const normalized = prev.demanda ? normalizeDemandaCode(prev.demanda) : '';
                    return {
                      ...prev,
                      demanda: isZeroDemandaCode(normalized) ? '' : normalized,
                    };
                  });
                }}
                placeholder="Ex: 00170515-92"
                className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white disabled:bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
              />
            </div>

            <div className="md:col-span-5">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Tipo de Exame Pericial
              </label>
              <SearchableSelect
                value={form.tipo}
                options={tipoOptions}
                onChange={(val) => setForm({ ...form, tipo: Number(val) })}
                searchPlaceholder="Buscar tipo de exame..."
              />
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Modalidade do Documento
              </label>
              <div className="grid grid-cols-3 border border-slate-300 rounded-md overflow-hidden text-xs">
                {(['laudo', 'it', 'errata'] as ModalidadeLaudo[]).map((mod) => (
                  <button
                    key={mod}
                    type="button"
                    onClick={() =>
                      setForm({ ...form, modalidade: mod, concluido: mod === 'it' })
                    }
                    className={`py-1.5 px-2 font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      form.modalidade === mod
                        ? 'bg-[#004258] text-white'
                        : 'bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {mod === 'laudo' ? 'Laudo' : mod === 'it' ? 'Inf. Téc.' : 'Errata'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Row 2: Delegado, Delegacia Req, Delegacia Laudo (ordem alfabética) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Autoridade Requisitante (Delegado)
              </label>
              <SearchableSelect
                value={form.delegado}
                options={delegadoOptions}
                onChange={(val) => {
                  const cod = Number(val);
                  const del = db.delegados.find((d) => d.coddelegado === cod);
                  setForm((prev) => ({
                    ...prev,
                    delegado: cod,
                    delegRequisitante: del?.delegacia || prev.delegRequisitante,
                    delegLaudo:
                      prev.delegLaudo === prev.delegRequisitante || !prev.delegLaudo
                        ? del?.delegacia || prev.delegRequisitante
                        : prev.delegLaudo,
                  }));
                }}
                searchPlaceholder="Buscar delegado pelo nome..."
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Órgão / Delegacia Requisitante
              </label>
              <SearchableSelect
                value={form.delegRequisitante}
                options={delegaciaOptions}
                onChange={(val) => {
                  const codOrg = Number(val);
                  setForm((prev) => ({
                    ...prev,
                    delegRequisitante: codOrg,
                    delegLaudo:
                      prev.delegLaudo === prev.delegRequisitante || !prev.delegLaudo
                        ? codOrg
                        : prev.delegLaudo,
                  }));
                }}
                searchPlaceholder="Buscar delegacia requisitante..."
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Destinatário do Laudo
              </label>
              <SearchableSelect
                value={form.delegLaudo}
                options={delegaciaOptions}
                onChange={(val) =>
                  setForm((prev) => ({ ...prev, delegLaudo: Number(val) }))
                }
                searchPlaceholder="Buscar delegacia destinatária..."
              />
            </div>
          </div>

          {/* Row 3: Documento & Procedimento (ordenados alfabeticamente) */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Documento
              </label>
              <select
                value={form.tipodoc}
                onChange={(e) => setForm({ ...form, tipodoc: Number(e.target.value) })}
                className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
              >
                <option value={0}>Selecione...</option>
                {sortedDocumentos.map((doc) => (
                  <option key={doc.coddocumento} value={doc.coddocumento}>
                    {doc.nomedocumento}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Nº Documento
              </label>
              <input
                type="text"
                value={form.documento}
                onChange={(e) => setForm({ ...form, documento: e.target.value })}
                placeholder="Ex: 142/2026"
                className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Procedimento
              </label>
              <select
                value={form.tipoproc}
                onChange={(e) => setForm({ ...form, tipoproc: Number(e.target.value) })}
                className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
              >
                <option value={0}>Selecione...</option>
                {sortedProcedimentos.map((proc) => (
                  <option key={proc.codprocedimento} value={proc.codprocedimento}>
                    {proc.nomeprocedimento}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Nº Procedimento
              </label>
              <input
                type="text"
                value={form.procedimento}
                onChange={(e) => setForm({ ...form, procedimento: e.target.value })}
                placeholder="Ex: 008941/2026"
                className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
              />
            </div>
          </div>

          {/* Row 4: Datas */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
            <div>
              <label className="flex items-center gap-1 text-xs font-medium text-slate-600 mb-1">
                <Calendar className="w-3 h-3 text-slate-400" />
                Dt. Documento
              </label>
              <input
                type="text"
                maxLength={10}
                value={form.dtdocumento}
                onChange={(e) => updateDtDocumento(e.target.value, false)}
                onBlur={(e) => updateDtDocumento(e.target.value, true)}
                onKeyDown={(e) => handleDateKeyDown('dtdocumento', e)}
                placeholder="dd/mm/aaaa"
                className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
              />
            </div>

            <div>
              <label className="flex items-center justify-between text-xs font-medium text-slate-600 mb-1">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-slate-400" />
                  Dt. Recebimento
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      dtrecebimento: normalizeDateBR(prev.dtdocumento),
                    }))
                  }
                  className="text-[11px] text-[#004258] hover:underline cursor-pointer"
                  title="Igualar à Data do Documento"
                >
                  = Dt. Doc
                </button>
              </label>
              <input
                type="text"
                maxLength={10}
                value={form.dtrecebimento}
                onFocus={() => {
                  if (!form.dtrecebimento && form.dtdocumento) {
                    setForm((prev) => ({ ...prev, dtrecebimento: prev.dtdocumento }));
                  }
                }}
                onChange={(e) =>
                  setForm({ ...form, dtrecebimento: maskDateBR(e.target.value) })
                }
                onBlur={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    dtrecebimento:
                      normalizeDateBR(e.target.value) || normalizeDateBR(prev.dtdocumento),
                  }))
                }
                onKeyDown={(e) => handleDateKeyDown('dtrecebimento', e)}
                placeholder="dd/mm/aaaa"
                className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
              />
            </div>

            <div>
              <label className="flex items-center gap-1 text-xs font-medium text-slate-600 mb-1">
                <Calendar className="w-3 h-3 text-slate-400" />
                Dt. Perícia
              </label>
              <input
                type="text"
                maxLength={10}
                value={form.dtatendimento}
                onFocus={() => {
                  if (!form.dtatendimento && form.dtrecebimento) {
                    setForm((prev) => ({ ...prev, dtatendimento: prev.dtrecebimento }));
                  }
                }}
                onChange={(e) =>
                  setForm({ ...form, dtatendimento: maskDateBR(e.target.value) })
                }
                onBlur={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    dtatendimento: normalizeDateBR(e.target.value),
                  }))
                }
                onKeyDown={(e) => handleDateKeyDown('dtatendimento', e)}
                placeholder="dd/mm/aaaa"
                className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
              />
            </div>

            <div>
              <label className="flex items-center justify-between text-xs font-medium text-slate-600 mb-1">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-slate-400" />
                  Dt. Entrega
                </span>
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, dtEntrega: formatTodayBR() }))}
                  className="text-[11px] text-[#004258] hover:underline cursor-pointer"
                >
                  Hoje
                </button>
              </label>
              <input
                type="text"
                maxLength={10}
                value={form.dtEntrega}
                onChange={(e) =>
                  setForm({ ...form, dtEntrega: maskDateBR(e.target.value) })
                }
                onBlur={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    dtEntrega: normalizeDateBR(e.target.value),
                  }))
                }
                onKeyDown={(e) => handleDateKeyDown('dtEntrega', e)}
                placeholder="Em aberto"
                className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
              />
            </div>
          </div>

          {/* Row 4b: Horário da Perícia & Coordenadas Geográficas (com conversor GMS) */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
            <div className="md:col-span-3">
              <label className="flex items-center gap-1 text-xs font-medium text-slate-600 mb-1">
                <Clock className="w-3 h-3 text-slate-400" />
                Horário da Perícia
              </label>
              <input
                type="text"
                maxLength={5}
                value={form.horaPericia || ''}
                onChange={(e) =>
                  setForm({ ...form, horaPericia: maskTimeBR(e.target.value) })
                }
                onBlur={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    horaPericia: normalizeTimeBR(e.target.value),
                  }))
                }
                placeholder="HH:mm"
                className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
              />
            </div>

            <div className="md:col-span-9">
              <label className="flex items-center gap-1 text-xs font-medium text-slate-600 mb-1">
                <Compass className="w-3 h-3 text-slate-400" />
                Coordenadas Geográficas
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={form.coordenadas || ''}
                  onChange={(e) => setForm({ ...form, coordenadas: e.target.value })}
                  placeholder={`Ex: -5.08921, -42.8016 ou 05°05'21,16"S  42°48'05,76"O`}
                  className="flex-1 min-w-0 px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
                />
                <button
                  type="button"
                  onClick={handleConvertCoordsToGMS}
                  title="Converter coordenadas decimais (Lat, Lon) para Graus, Minutos e Segundos (GMS)"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#004258] bg-[#004258]/10 hover:bg-[#004258]/15 border border-[#004258]/25 rounded-md cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Compass className="w-3.5 h-3.5" />
                  Converter GMS
                </button>
              </div>
            </div>
          </div>

          {/* Row 5: Endereço, Bairro, Número */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
            <div className="md:col-span-6">
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-600">
                  Local / Endereço da Perícia
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, endereco: formatTitleCasePT(prev.endereco) }))
                  }
                  className="text-[11px] text-[#004258] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" /> F3 Capitalizar
                </button>
              </div>
              <input
                type="text"
                value={form.endereco}
                onChange={(e) => setForm({ ...form, endereco: e.target.value })}
                onKeyDown={(e) => handleFieldF3('endereco', e)}
                placeholder="Logradouro, cruzamento ou local do fato"
                className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
              />
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Bairro
              </label>
              <input
                type="text"
                value={form.bairro}
                onChange={(e) => setForm({ ...form, bairro: e.target.value })}
                onKeyDown={(e) => handleFieldF3('bairro', e)}
                className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Número
              </label>
              <input
                type="text"
                value={form.numero}
                onChange={(e) => setForm({ ...form, numero: e.target.value })}
                className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
              />
            </div>
          </div>

          {/* Row 6: Observação + Flags */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
            <div className="md:col-span-8">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Observação / Envolvidos / Vítima
              </label>
              <input
                type="text"
                value={form.observacao}
                onChange={(e) => setForm({ ...form, observacao: e.target.value })}
                onKeyDown={(e) => handleFieldF3('observacao', e)}
                placeholder="Ex: Vítima: Fulano de Tal"
                className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
              />
            </div>

            <div className="md:col-span-4 flex items-center gap-5 py-1.5">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.ematendimento}
                  onChange={(e) => setForm({ ...form, ematendimento: e.target.checked })}
                  className="rounded border-slate-300 text-[#004258] focus:ring-[#004258]"
                />
                Requisitada
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.cobranca}
                  onChange={(e) => setForm({ ...form, cobranca: e.target.checked })}
                  className="rounded border-slate-300 text-[#004258] focus:ring-[#004258]"
                />
                Com Cobrança
              </label>
            </div>
          </div>

          {/* Bottom Delete Row if editing */}
          {!isNewMode && activeDemanda && (
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                Perito responsável: <strong className="text-slate-700">{form.matricula}</strong> ·{' '}
                {getModalityLabel(form.modalidade)}
              </span>
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Excluir Demanda
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-red-700">Confirmar exclusão?</span>
                  <button
                    type="button"
                    onClick={() => onDeleteDemanda(activeDemanda.demanda)}
                    className="px-2.5 py-1 text-xs font-medium bg-red-600 text-white rounded hover:bg-red-700 cursor-pointer"
                  >
                    Confirmar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2.5 py-1 text-xs font-medium text-slate-600 border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              )}
            </div>
          )}
        </form>

        {/* Right Side: Active Demand Summary & Quick Actions */}
        <aside className="min-w-0 space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Módulos da Demanda
              </h3>
              {!isNewMode && (
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {itensDemanda.length} itens
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                disabled={isNewMode}
                onClick={onGoToEditor}
                className="w-full flex items-center justify-between px-3 py-2 text-sm font-medium text-white bg-[#004258] hover:bg-[#003344] disabled:opacity-40 rounded-md cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <FileText className="w-4 h-4" />
                  Redigir Itens e Quesitos
                </span>
                <span className="text-xs font-mono tabular-nums opacity-85">
                  {quesitosCount} Q
                </span>
              </button>

              <button
                type="button"
                disabled={isNewMode}
                onClick={onOpenObjetos}
                className="w-full flex items-center justify-between px-3 py-2 text-sm font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 border border-slate-200 rounded-md cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Package className="w-4 h-4 text-[#004258]" />
                  Objetos
                </span>
                <span className="text-xs font-mono tabular-nums text-slate-600">
                  {objetosDemanda.length} ({formatCurrencyBRL(objTotals.valorFinal)})
                </span>
              </button>

              <button
                type="button"
                disabled={isNewMode}
                onClick={onOpenVeiculos}
                className="w-full flex items-center justify-between px-3 py-2 text-sm font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 border border-slate-200 rounded-md cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Car className="w-4 h-4 text-[#004258]" />
                  Veículos
                </span>
                <span className="text-xs font-mono tabular-nums text-slate-600">
                  {veiculosDemanda.length} V · {danosCount} D
                </span>
              </button>

              <button
                type="button"
                disabled={isNewMode}
                onClick={onOpenGaleria}
                className="w-full flex items-center justify-between px-3 py-2 text-sm font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 border border-slate-200 rounded-md cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Images className="w-4 h-4 text-[#004258]" />
                  Galeria Fotog.
                </span>
                <span className="text-xs font-mono tabular-nums text-slate-600">
                  {fotosCount} fotos
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenModelosDocumento}
                className="w-full flex items-center justify-between px-3 py-2 text-sm font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#004258]" />
                  Modelos Estruturados
                </span>
                <span className="text-xs font-mono tabular-nums text-slate-600">
                  {db.modelosDocumento.length}
                </span>
              </button>

              <button
                type="button"
                disabled={isNewMode}
                onClick={onOpenItensDemanda}
                className="w-full flex items-center justify-between px-3 py-2 text-sm font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 border border-slate-200 rounded-md cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <ListChecks className="w-4 h-4 text-[#004258]" />
                  Estrutura de Itens
                </span>
                <span className="text-xs font-mono tabular-nums text-slate-600">
                  {itensDemanda.length}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenLocalizar}
                className="w-full flex items-center justify-between px-3 py-2 text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-md cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Search className="w-4 h-4 text-slate-500" />
                  Pesquisa Global
                </span>
                <span className="text-xs text-slate-400">Flocalizar</span>
              </button>
            </div>

            {!isNewMode && (
              <div className="pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onGerarLaudo}
                  className="w-full py-2 px-3 text-xs font-semibold uppercase tracking-wide text-[#004258] bg-[#004258]/10 hover:bg-[#004258]/15 rounded-md cursor-pointer"
                >
                  Visualizar e Gerar .DOCX
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Bottom Demandas Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-sm font-semibold text-slate-900">
              {tableFilter.trim()
                ? `Resultados da Busca — Ano ${db.activeYear || ''} (${visibleDemandas.length})`
                : `Todas as Demandas do Ano ${db.activeYear || ''} (${visibleDemandas.length})`}
            </h3>
            <span className="text-[11px] text-slate-500">
              Ordenação: Sem entrega → Dt. Perícia → Dt. Recebimento → Nº Demanda
            </span>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={tableFilter}
              onChange={(e) => setTableFilter(e.target.value)}
              placeholder="Filtrar demanda, local, delegado, ofício..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:bg-white focus:border-[#004258]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-3 whitespace-nowrap">Nº da Demanda</th>
                <th className="py-2.5 px-3 whitespace-nowrap w-36">Tipo</th>
                <th className="py-2.5 px-3">Local / Observação</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Recebimento</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Data da Perícia</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Data da Entrega</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleDemandas.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-slate-500">
                    Nenhuma demanda encontrada neste filtro.
                  </td>
                </tr>
              ) : (
                visibleDemandas.map((d) => {
                  const tipoDesc =
                    db.tipos.find((t) => t.codTipo === d.tipo)?.descricao || `Tipo ${d.tipo}`;
                  const localObs =
                    [d.endereco, d.observacao].filter(Boolean).join(' — ') || '—';
                  const isSelected = d.demanda === selectedDemandaCode && !isNewMode;
                  return (
                    <tr
                      key={d.demanda}
                      onClick={() => {
                        if (d.demanda === selectedDemandaCode && isNewMode && activeDemanda) {
                          setForm({ ...activeDemanda });
                          setIsNewMode(false);
                          initialNewFormRef.current = null;
                          setConfirmDelete(false);
                          setPdfExtraction(null);
                          setPdfError(null);
                        } else {
                          onSelectDemanda(d.demanda);
                        }
                      }}
                      onDoubleClick={() => {
                        onSelectDemanda(d.demanda);
                        onGoToEditor();
                      }}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-[#004258]/8' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2.5 px-3 font-mono tabular-nums font-medium text-[#004258] whitespace-nowrap">
                        {d.demanda}
                      </td>
                      <td
                        className="py-2.5 px-3 text-slate-800 max-w-[144px] truncate"
                        title={tipoDesc}
                      >
                        {tipoDesc}
                      </td>
                      <td
                        className="py-2.5 px-3 text-slate-600 max-w-xs truncate"
                        title={localObs}
                      >
                        {localObs}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {d.dtrecebimento || d.dtdocumento || '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {d.dtatendimento || '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {d.dtEntrega || 'Em aberto'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {novaDemandaModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setNovaDemandaModalOpen(false);
            }
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              confirmNovaDemanda(false);
            }}
            className="w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Nova Demanda Pericial
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Informe o número da demanda. Todos os campos da ficha serão limpos para preenchimento manual ou via PDF.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNovaDemandaModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer p-1"
                title="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nº da Demanda (formato 00170515-92)
                </label>
                <input
                  ref={novaDemandaInputRef}
                  type="text"
                  maxLength={11}
                  value={novaDemandaInput}
                  onChange={(e) => {
                    setNovaDemandaInput(maskDemandaInput(e.target.value));
                    if (novaDemandaError) setNovaDemandaError(null);
                  }}
                  onBlur={() => {
                    if (!novaDemandaInput.trim()) return;
                    const normalized = normalizeDemandaCode(novaDemandaInput);
                    setNovaDemandaInput(isZeroDemandaCode(normalized) ? '' : normalized);
                  }}
                  placeholder="Ex: 00170515-92"
                  className="w-full px-3 py-2 text-base font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
                />
              </div>

              {novaDemandaError && (
                <div className="flex items-start gap-2 px-3 py-2 bg-red-50 border border-red-200 rounded-md text-xs text-red-700">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{novaDemandaError}</span>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setNovaDemandaModalOpen(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-md cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => confirmNovaDemanda(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#004258] bg-[#004258]/10 hover:bg-[#004258]/15 border border-[#004258]/25 rounded-md cursor-pointer"
              >
                <FileUp className="w-3.5 h-3.5" />
                Abrir Limpa e Selecionar PDF
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#004258] hover:bg-[#003344] rounded-md cursor-pointer"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                Abrir Ficha Limpa
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
