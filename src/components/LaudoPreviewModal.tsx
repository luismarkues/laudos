import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  FileText,
  Printer,
  Settings2,
  X,
} from 'lucide-react';
import type {
  BuiltForensicReport,
  OfficialDocumentTitle,
  ReportFormatOptions,
  ReportTextSpan,
  SignatureMode,
} from '../lib/docxReport';
import {
  BRASAO_ASSET_URL,
  OFFICIAL_DOCUMENT_TITLES,
  RODAPE_ASSINATURA_URL,
  buildForensicReport,
  defaultDocTitleForDemanda,
  generateDocxBlob,
  shouldInsertBlankParagraphAfterSection,
  supportsCompactPreambulo,
  tokenizeForeignWords,
} from '../lib/docxReport';
import {
  formatCurrencyBRL,
  formatTodayBR,
  maskDateBR,
  normalizeDateBR,
} from '../lib/forensicUtils';
import type { Demanda, ForensicDatabase, Usuario } from '../types/forensic';
import { CroquiParamModal } from './CroquiParamModal';

interface LaudoPreviewModalProps {
  isOpen: boolean;
  report: BuiltForensicReport | null;
  demanda?: Demanda | null;
  usuario?: Usuario | null;
  db?: ForensicDatabase | null;
  onClose: () => void;
  onMarkDelivered?: () => Promise<void>;
}

function parsePagesCsv(raw: string): number[] {
  return raw
    .split(/[,;\s]+/)
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0)
    .map((n) => Math.floor(n));
}

const RenderSpans: React.FC<{ spans: ReportTextSpan[] }> = ({ spans }) => (
  <>
    {spans.map((sp, i) => {
      let node: React.ReactNode = sp.text;
      if (sp.italic) node = <em>{node}</em>;
      if (sp.bold) node = <strong className="font-bold">{node}</strong>;
      return <React.Fragment key={i}>{node}</React.Fragment>;
    })}
  </>
);

export const LaudoPreviewModal: React.FC<LaudoPreviewModalProps> = ({
  isOpen,
  report,
  demanda,
  usuario,
  db,
  onClose,
  onMarkDelivered,
}) => {
  const [downloading, setDownloading] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [showCroquiParam, setShowCroquiParam] = useState(false);

  const [docTitle, setDocTitle] = useState<OfficialDocumentTitle>('LAUDO DE EXAME PERICIAL');
  const [signatureMode, setSignatureMode] = useState<SignatureMode>('impresso');
  const [ocorrencia, setOcorrencia] = useState('');
  const [protocolo, setProtocolo] = useState('');
  const [laudoNumero, setLaudoNumero] = useState('');
  const [dataRedacao, setDataRedacao] = useState(formatTodayBR());
  const [totalPagesInput, setTotalPagesInput] = useState('');
  const [apendicesInput, setApendicesInput] = useState('');
  const [anexosInput, setAnexosInput] = useState('');
  const [useCompactPreambulo, setUseCompactPreambulo] = useState(false);
  const [compactTipoServico, setCompactTipoServico] = useState('');
  const [compactLocalColeta, setCompactLocalColeta] = useState('');
  const [compactDataHoraColeta, setCompactDataHoraColeta] = useState('');
  const [compactDataHoraExame, setCompactDataHoraExame] = useState('');
  const [hasSegundoPerito, setHasSegundoPerito] = useState(false);
  const [segundoNome, setSegundoNome] = useState('');
  const [segundoCargo, setSegundoCargo] = useState('PERITO CRIMINAL');
  const [segundoMatricula, setSegundoMatricula] = useState('');

  useEffect(() => {
    if (!isOpen || !report) return;
    setDocTitle(
      demanda ? defaultDocTitleForDemanda(demanda) : report.docTitle
    );
    setSignatureMode(report.optionsUsed.signatureMode);
    setOcorrencia(report.optionsUsed.ocorrencia);
    setProtocolo(report.optionsUsed.protocolo);
    setLaudoNumero(report.optionsUsed.laudoNumero);
    setDataRedacao(report.optionsUsed.dataRedacao || formatTodayBR());
    setTotalPagesInput(
      report.optionsUsed.totalPagesOverride
        ? String(report.optionsUsed.totalPagesOverride)
        : ''
    );
    setApendicesInput(report.optionsUsed.apendicesPages.join(', '));
    setAnexosInput(report.optionsUsed.anexosPages.join(', '));
    setUseCompactPreambulo(report.optionsUsed.useCompactPreambulo);
    setCompactTipoServico(report.optionsUsed.compactTipoServico);
    setCompactLocalColeta(report.optionsUsed.compactLocalColeta);
    setCompactDataHoraColeta(report.optionsUsed.compactDataHoraColeta);
    setCompactDataHoraExame(report.optionsUsed.compactDataHoraExame);
    setHasSegundoPerito(Boolean(report.optionsUsed.segundoPerito?.nome));
    setSegundoNome(report.optionsUsed.segundoPerito?.nome || '');
    setSegundoCargo(report.optionsUsed.segundoPerito?.cargo || 'PERITO CRIMINAL');
    setSegundoMatricula(report.optionsUsed.segundoPerito?.matricula || '');
  }, [isOpen, demanda?.demanda]);

  const activeReport = useMemo(() => {
    if (!report) return null;
    if (!demanda || !usuario || !db) return report;

    const parsedManualPages = Number(totalPagesInput);
    const options: ReportFormatOptions = {
      docTitle,
      signatureMode,
      ocorrencia,
      protocolo,
      laudoNumero,
      dataRedacao,
      totalPagesOverride:
        totalPagesInput.trim() && Number.isFinite(parsedManualPages) && parsedManualPages > 0
          ? Math.floor(parsedManualPages)
          : null,
      apendicesPages: parsePagesCsv(apendicesInput),
      anexosPages: parsePagesCsv(anexosInput),
      useCompactPreambulo,
      compactTipoServico,
      compactLocalColeta,
      compactDataHoraColeta,
      compactDataHoraExame,
      segundoPerito:
        hasSegundoPerito && segundoNome.trim()
          ? {
              nome: segundoNome,
              cargo: segundoCargo,
              matricula: segundoMatricula,
            }
          : null,
    };

    return buildForensicReport({ demanda, usuario, db, options });
  }, [
    report,
    demanda,
    usuario,
    db,
    docTitle,
    signatureMode,
    ocorrencia,
    protocolo,
    laudoNumero,
    dataRedacao,
    totalPagesInput,
    apendicesInput,
    anexosInput,
    useCompactPreambulo,
    compactTipoServico,
    compactLocalColeta,
    compactDataHoraColeta,
    compactDataHoraExame,
    hasSegundoPerito,
    segundoNome,
    segundoCargo,
    segundoMatricula,
  ]);

  if (!isOpen || !activeReport) return null;

  const canCompact = supportsCompactPreambulo(docTitle);
  const otherPeritos = (db?.usuarios || []).filter(
    (u) => u.codUsuario !== usuario?.codUsuario
  );

  const handleDownloadDocx = async () => {
    setDownloading(true);
    try {
      const blob = await generateDocxBlob(activeReport);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = activeReport.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      if (onMarkDelivered) {
        await onMarkDelivered();
      }
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    const prevTitle = document.title;
    const safeDemandaTitle = (activeReport.demandaCode || 'laudo')
      .trim()
      .replace(/[\\/:*?"<>|]+/g, '_');
    document.title = safeDemandaTitle;
    const restore = () => {
      document.title = prevTitle;
      window.removeEventListener('afterprint', restore);
    };
    window.addEventListener('afterprint', restore);
    window.print();
    setTimeout(restore, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 flex items-center justify-center p-3 md:p-5 print-modal-root">
      <div className="w-full max-w-6xl bg-slate-200 border border-slate-300 rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[95vh] print-modal-card">
        {/* Top Action Bar */}
        <div className="bg-[#004258] px-4 py-2.5 text-white flex flex-wrap items-center justify-between gap-2 no-print">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-sky-200" />
            <div>
              <h2 className="text-sm font-semibold leading-tight">
                Documento DPTC-PI — {activeReport.filename}
              </h2>
              <p className="text-[11px] text-sky-100/80">
                A4 (Sup/Inf 1,0 cm · Esq 3,0 cm · Dir 1,5 cm) · Times New Roman 12 pt · Texto preto
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {demanda && (
              <button
                type="button"
                onClick={() => setShowConfig((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white/15 hover:bg-white/25 rounded-md cursor-pointer"
              >
                <Settings2 className="w-3.5 h-3.5" />
                Formatação DPTC
                {showConfig ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowCroquiParam(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white/15 hover:bg-white/25 rounded-md cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              Parâmetro Croqui (.PDF)
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white/15 hover:bg-white/25 rounded-md cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir / PDF
            </button>
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadDocx}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#004258] bg-white hover:bg-sky-50 rounded-md cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              {downloading ? 'Gerando .DOCX...' : 'Baixar .DOCX'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded hover:bg-white/15 cursor-pointer"
              title="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Official DPTC Config Panel */}
        {showConfig && demanda && (
          <div className="bg-white border-b border-slate-300 px-4 py-3 text-xs text-slate-800 space-y-3 no-print overflow-y-auto max-h-64">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block font-semibold text-[11px] text-slate-600 mb-1">
                  Título Oficial (Item 3.1)
                </label>
                <select
                  value={docTitle}
                  onChange={(e) => {
                    const next = e.target.value as OfficialDocumentTitle;
                    setDocTitle(next);
                    if (!supportsCompactPreambulo(next)) {
                      setUseCompactPreambulo(false);
                    }
                  }}
                  className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs bg-white"
                >
                  {OFFICIAL_DOCUMENT_TITLES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[11px] text-slate-600 mb-1">
                  Modalidade de Assinatura (Itens 7 / 8)
                </label>
                <select
                  value={signatureMode}
                  onChange={(e) => setSignatureMode(e.target.value as SignatureMode)}
                  className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs bg-white"
                >
                  <option value="impresso">Documento Impresso (Assinatura Física)</option>
                  <option value="digital">Documento Assinado Digitalmente (Rótulo Institucional)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[11px] text-slate-600 mb-1">
                  Data de Redação / Fecho
                </label>
                <input
                  type="text"
                  maxLength={10}
                  value={dataRedacao}
                  onChange={(e) => setDataRedacao(maskDateBR(e.target.value))}
                  onBlur={(e) => setDataRedacao(normalizeDateBR(e.target.value))}
                  placeholder="dd/mm/aaaa"
                  className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-[11px] text-slate-600 mb-1">
                  Nº de Páginas (Auto: {activeReport.estimatedPages})
                </label>
                <input
                  type="number"
                  min={1}
                  value={totalPagesInput}
                  onChange={(e) => setTotalPagesInput(e.target.value)}
                  placeholder={`Automático (${activeReport.estimatedPages})`}
                  className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-[11px] text-slate-600 mb-1">
                  Ocorrência / Procedimento (Item 3.2)
                </label>
                <input
                  type="text"
                  value={ocorrencia}
                  onChange={(e) => setOcorrencia(e.target.value)}
                  placeholder="Ex: 0552/2016"
                  className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-[11px] text-slate-600 mb-1">
                  Protocolo (Item 3.2)
                </label>
                <input
                  type="text"
                  value={protocolo}
                  onChange={(e) => setProtocolo(e.target.value)}
                  placeholder="Ex: ITC0323/2017"
                  className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-[11px] text-slate-600 mb-1">
                  Apêndices — págs. separadas por vírgula (Item 6.2)
                </label>
                <input
                  type="text"
                  value={apendicesInput}
                  onChange={(e) => setApendicesInput(e.target.value)}
                  placeholder="Ex: 2, 5"
                  className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-[11px] text-slate-600 mb-1">
                  Anexos — págs. separadas por vírgula (Item 6.2)
                </label>
                <input
                  type="text"
                  value={anexosInput}
                  onChange={(e) => setAnexosInput(e.target.value)}
                  placeholder="Ex: 18, 13, 20"
                  className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1 border-t border-slate-200">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasSegundoPerito}
                  onChange={(e) => setHasSegundoPerito(e.target.checked)}
                />
                <span className="font-semibold">Incluir 2º Perito (Item 6.4)</span>
              </label>

              {canCompact && (
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useCompactPreambulo}
                    onChange={(e) => setUseCompactPreambulo(e.target.checked)}
                  />
                  <span className="font-semibold">
                    Usar Informações Objetivas no Preâmbulo (Item 3.4)
                  </span>
                </label>
              )}

              <div className="ml-auto flex items-center gap-2">
                <span className="text-[11px] text-slate-500">Laudo Nº (opcional):</span>
                <input
                  type="text"
                  value={laudoNumero}
                  onChange={(e) => setLaudoNumero(e.target.value)}
                  placeholder="Ex: AT 0264/2016"
                  className="px-2 py-1 border border-slate-300 rounded text-xs w-36"
                />
              </div>
            </div>

            {hasSegundoPerito && (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 bg-slate-50 p-2 rounded border border-slate-200">
                {otherPeritos.length > 0 && (
                  <select
                    value=""
                    onChange={(e) => {
                      const picked = otherPeritos.find((u) => u.codUsuario === e.target.value);
                      if (picked) {
                        setSegundoNome(picked.nomeUsuario);
                        setSegundoCargo(picked.cargoUsuario);
                        setSegundoMatricula(picked.codUsuario);
                      }
                    }}
                    className="px-2 py-1 border border-slate-300 rounded text-xs bg-white"
                  >
                    <option value="">Selecionar cadastrado...</option>
                    {otherPeritos.map((u) => (
                      <option key={u.codUsuario} value={u.codUsuario}>
                        {u.nomeUsuario} ({u.codUsuario})
                      </option>
                    ))}
                  </select>
                )}
                <input
                  type="text"
                  value={segundoNome}
                  onChange={(e) => setSegundoNome(e.target.value)}
                  placeholder="Nome do 2º Perito"
                  className="px-2 py-1 border border-slate-300 rounded text-xs"
                />
                <input
                  type="text"
                  value={segundoCargo}
                  onChange={(e) => setSegundoCargo(e.target.value)}
                  placeholder="Cargo (ex: PERITO CRIMINAL)"
                  className="px-2 py-1 border border-slate-300 rounded text-xs"
                />
                <input
                  type="text"
                  value={segundoMatricula}
                  onChange={(e) => setSegundoMatricula(e.target.value)}
                  placeholder="Matrícula"
                  className="px-2 py-1 border border-slate-300 rounded text-xs"
                />
              </div>
            )}

            {canCompact && useCompactPreambulo && (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 bg-slate-50 p-2 rounded border border-slate-200">
                <input
                  type="text"
                  value={compactTipoServico}
                  onChange={(e) => setCompactTipoServico(e.target.value)}
                  placeholder="Tipo de serviço"
                  className="px-2 py-1 border border-slate-300 rounded text-xs"
                />
                <input
                  type="text"
                  value={compactLocalColeta}
                  onChange={(e) => setCompactLocalColeta(e.target.value)}
                  placeholder="Local do exame / coleta"
                  className="px-2 py-1 border border-slate-300 rounded text-xs"
                />
                <input
                  type="text"
                  value={compactDataHoraColeta}
                  onChange={(e) => setCompactDataHoraColeta(e.target.value)}
                  placeholder="Data e hora da coleta"
                  className="px-2 py-1 border border-slate-300 rounded text-xs"
                />
                <input
                  type="text"
                  value={compactDataHoraExame}
                  onChange={(e) => setCompactDataHoraExame(e.target.value)}
                  placeholder="Data e hora do exame"
                  className="px-2 py-1 border border-slate-300 rounded text-xs"
                />
              </div>
            )}
          </div>
        )}

        {/* Running header reference for Pages 2+ */}
        <div className="bg-slate-100 border-b border-slate-300 px-4 py-1.5 text-[11px] text-slate-700 flex items-center justify-between no-print">
          <span>
            <strong>Cabeçalho das páginas 2+ (Item 2.3):</strong>{' '}
            <span className="report-times-doc text-[11px]">{activeReport.runningHeaderLeft}</span>
          </span>
          <span className="report-times-doc text-[11px]">
            Página 2 de {activeReport.resolvedPagesCount}
          </span>
        </div>

        {/* A4 Document Surface */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8 print-scroll-body">
          <article
            className="mx-auto bg-white border border-slate-300 shadow-md report-times-doc text-black print-a4-sheet"
            style={{
              width: '210mm',
              minHeight: '297mm',
              padding: '10mm 15mm 10mm 30mm',
              color: '#000000',
              fontFamily: '"Times New Roman", Times, Georgia, serif',
              fontSize: '12pt',
              lineHeight: 1.15,
            }}
          >
            {/* 2.1 Brasão left + left-aligned institutional text + 2.2 medium black bottom line */}
            <header className="flex items-center gap-3 pb-2 border-b-[1.5pt] border-black">
              <img
                src={BRASAO_ASSET_URL}
                alt="Brasão da Polícia Civil do Estado do Piauí"
                className="shrink-0 object-contain"
                style={{ width: '17mm', height: '22mm' }}
              />
              <div
                className="text-left leading-tight"
                style={{ fontSize: '10pt', color: '#000000' }}
              >
                {activeReport.institutionalLines.map((line, idx) => (
                  <div
                    key={idx}
                    className={idx === 0 || idx === 4 ? 'font-bold' : 'font-normal'}
                  >
                    {line}
                  </div>
                ))}
              </div>
            </header>

            <div className="h-[1em]" />

            {/* 3.1 Centered bold uppercase 16pt Title + (SETOR) */}
            <div className="text-center font-bold uppercase" style={{ fontSize: '16pt' }}>
              <div>{activeReport.docTitle}</div>
              <div>{activeReport.setorLine}</div>
            </div>

            <div className="h-[1em]" />

            {/* 3.2 Left-aligned bold uppercase origin numbers */}
            <div className="text-left font-bold uppercase" style={{ fontSize: '12pt' }}>
              {activeReport.originLine}
            </div>

            <div className="h-[1em]" />

            {/* 3.3 / 3.4 Preamble */}
            <div className="space-y-1">
              {activeReport.preambuloBlocks.map((block, idx) =>
                block.kind === 'paragraph' ? (
                  <p
                    key={idx}
                    className={
                      activeReport.isCompactPreambulo ? 'text-left' : 'text-justify'
                    }
                    style={{
                      fontSize: '12pt',
                      color: '#000000',
                      textIndent: block.noIndent ? '0mm' : '20mm',
                    }}
                  >
                    <RenderSpans spans={block.spans} />
                  </p>
                ) : (
                  <figure
                    key={idx}
                    className="my-3 text-center space-y-1.5 break-inside-avoid"
                  >
                    <img
                      src={block.foto.url}
                      alt={block.foto.legenda}
                      className="mx-auto max-h-72 object-contain"
                    />
                    <figcaption style={{ fontSize: '11pt', color: '#000000' }}>
                      <strong className="font-bold">Figura {block.figNum} – </strong>
                      <RenderSpans
                        spans={tokenizeForeignWords(
                          `${block.foto.legenda}${
                            block.foto.pasta ? ` (${block.foto.pasta})` : ''
                          }`
                        )}
                      />
                    </figcaption>
                  </figure>
                )
              )}
            </div>

            <div className="h-[1em]" />

            {/* 4.1 Numbered Hierarchical Sections */}
            <div>
              {activeReport.sections.map((section, idx) => {
                const addBlankAfter = shouldInsertBlankParagraphAfterSection(
                  section,
                  activeReport.sections[idx + 1],
                  activeReport
                );
                return (
                  <section key={idx}>
                    <h2
                      className="font-bold text-left uppercase"
                      style={{
                        fontSize: '12pt',
                        color: '#000000',
                        textIndent: '0mm',
                        marginLeft: 0,
                        paddingLeft: 0,
                      }}
                    >
                      {section.numerador ? `${section.numerador} ${section.titulo}` : section.titulo}
                    </h2>

                    {section.blocks.map((block, bIdx) =>
                      block.kind === 'paragraph' ? (
                        <p
                          key={bIdx}
                          className="text-justify mb-1 last:mb-0"
                          style={{
                            fontSize: '12pt',
                            color: '#000000',
                            textIndent: block.noIndent ? '0mm' : '20mm',
                          }}
                        >
                          <RenderSpans spans={block.spans} />
                        </p>
                      ) : (
                        <figure
                          key={bIdx}
                          className="my-3 text-center space-y-1.5 break-inside-avoid"
                        >
                          <img
                            src={block.foto.url}
                            alt={block.foto.legenda}
                            className="mx-auto max-h-72 object-contain"
                          />
                          <figcaption style={{ fontSize: '11pt', color: '#000000' }}>
                            <strong className="font-bold">Figura {block.figNum} – </strong>
                            <RenderSpans
                              spans={tokenizeForeignWords(
                                `${block.foto.legenda}${
                                  block.foto.pasta ? ` (${block.foto.pasta})` : ''
                                }`
                              )}
                            />
                          </figcaption>
                        </figure>
                      )
                    )}

                    {section.hasVeiculosSection && (
                      <div className="space-y-1" style={{ fontSize: '12pt', color: '#000000' }}>
                        {activeReport.veiculos.map((v, vIdx) => (
                          <div key={v.ordemveiculo} className="space-y-0.5 text-justify">
                            <p style={{ textIndent: '20mm' }}>
                              <strong>Veículo V{vIdx + 1}: </strong>
                              <RenderSpans
                                spans={tokenizeForeignWords(
                                  `${v.tipo} ${v.descricao}, cor ${
                                    v.cor || 'não informada'
                                  }, placa ${v.placa || 'S/P'} (${v.cidadeplaca || '-'}/${
                                    v.estadoplaca || '-'
                                  }), chassi/NIV ${v.niv || 'não verificado'}.`
                                )}
                              />
                            </p>
                            {(v.condutor || v.proprietario) && (
                              <p style={{ textIndent: '20mm' }}>
                                Proprietário: {v.proprietario || 'não informado'}; Condutor:{' '}
                                {v.condutor || 'não informado'}
                                {v.registro
                                  ? `; CNH: ${v.registro} (Cat. ${v.categoria || '-'})`
                                  : ''}
                                .
                              </p>
                            )}
                            {v.danos.length > 0 && (
                              <div className="space-y-0.5">
                                {v.danos.map((d, dIdx) => (
                                  <p key={dIdx} style={{ textIndent: '20mm' }}>
                                    - <RenderSpans spans={tokenizeForeignWords(d)} />
                                  </p>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {section.hasObjetosTable && (
                      <div className="overflow-x-auto pt-1">
                        <table
                          className="w-full border border-black border-collapse"
                          style={{ fontSize: '11pt', color: '#000000' }}
                        >
                          <thead>
                            <tr>
                              <th className="border border-black p-1.5 text-left font-bold">
                                Item / Descrição
                              </th>
                              <th className="border border-black p-1.5 text-right font-bold">
                                Qtd.
                              </th>
                              <th className="border border-black p-1.5 text-right font-bold">
                                Valor Unit.
                              </th>
                              <th className="border border-black p-1.5 text-right font-bold">
                                Deprec.
                              </th>
                              <th className="border border-black p-1.5 text-right font-bold">
                                Subtotal Líq.
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {activeReport.objetos.map((obj) => {
                              const liq =
                                obj.quantidade * obj.valor * (1 - obj.depreciacao / 100);
                              return (
                                <tr key={obj.codobjeto}>
                                  <td className="border border-black p-1.5">
                                    <RenderSpans
                                      spans={tokenizeForeignWords(
                                        `${obj.objeto}${
                                          obj.fonte ? ` (Fonte: ${obj.fonte})` : ''
                                        }`
                                      )}
                                    />
                                  </td>
                                  <td className="border border-black p-1.5 text-right">
                                    {obj.quantidade}
                                  </td>
                                  <td className="border border-black p-1.5 text-right">
                                    {formatCurrencyBRL(obj.valor)}
                                  </td>
                                  <td className="border border-black p-1.5 text-right">
                                    {obj.depreciacao}%
                                  </td>
                                  <td className="border border-black p-1.5 text-right">
                                    {formatCurrencyBRL(liq)}
                                  </td>
                                </tr>
                              );
                            })}
                            <tr className="font-bold">
                              <td className="border border-black p-1.5" colSpan={2}>
                                TOTAL AVALIADO
                              </td>
                              <td className="border border-black p-1.5 text-right">
                                {formatCurrencyBRL(activeReport.objetosTotals.valorTotal)}
                              </td>
                              <td className="border border-black p-1.5 text-right">
                                -{formatCurrencyBRL(activeReport.objetosTotals.depreciacaoTotal)}
                              </td>
                              <td className="border border-black p-1.5 text-right">
                                {formatCurrencyBRL(activeReport.objetosTotals.valorFinal)}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* 5.1 Quesitos */}
                    {section.hasQuesitosList && activeReport.quesitos.length > 0 && (
                      <div className="space-y-1" style={{ fontSize: '12pt', color: '#000000' }}>
                        <p className="text-justify" style={{ textIndent: '20mm' }}>
                          {activeReport.quesitosIntro}
                        </p>
                        <div className="space-y-1">
                          {activeReport.quesitos.map((q, qIdx) => (
                            <div key={q.id} className="text-justify space-y-0.5">
                              <p style={{ textIndent: '20mm' }}>
                                <strong>Quesito {qIdx + 1}: </strong>
                                <RenderSpans spans={tokenizeForeignWords(q.descpergunta)} />
                              </p>
                              <p style={{ textIndent: '20mm' }}>
                                <strong>Resposta: </strong>
                                <RenderSpans
                                  spans={tokenizeForeignWords(q.resposta || 'Prejudicado.')}
                                />
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {addBlankAfter && <div className="h-[1em]" aria-hidden="true" />}
                  </section>
                );
              })}
            </div>

            {(activeReport.sections.length === 0 ||
              !shouldInsertBlankParagraphAfterSection(
                activeReport.sections[activeReport.sections.length - 1],
                undefined,
                activeReport
              )) && <div className="h-[1em]" aria-hidden="true" />}

            {/* 6.1 / 6.2 Fecho */}
            <p
              className="text-justify"
              style={{ fontSize: '12pt', color: '#000000', textIndent: '20mm' }}
            >
              <RenderSpans spans={tokenizeForeignWords(activeReport.fechoText)} />
            </p>

            {/* 6.3 / 6.4 / 8.2 Assinaturas (3 saltos de linha antes de cada assinatura) */}
            <div>
              {activeReport.signatures.map((sig, idx) => (
                <div key={idx} className="text-center break-inside-avoid">
                  <div className="h-[3em]" />
                  {activeReport.signatureMode === 'digital' ? (
                    <div className="uppercase" style={{ fontSize: '8pt', color: '#000000' }}>
                      DOCUMENTO ASSINADO DIGITALMENTE
                    </div>
                  ) : (
                    <div style={{ fontSize: '12pt', color: '#000000' }}>
                      ____________________________________________________
                    </div>
                  )}
                  <div className="font-bold uppercase" style={{ fontSize: '12pt' }}>
                    {sig.nome}
                  </div>
                  <div className="uppercase" style={{ fontSize: '12pt' }}>
                    {sig.cargo}
                  </div>
                  <div style={{ fontSize: '12pt' }}>Matrícula: {sig.matricula}</div>
                </div>
              ))}
            </div>

            {/* Rodapé da primeira página */}
            <footer className="mt-8 pt-2 break-inside-avoid">
              <img
                src={RODAPE_ASSINATURA_URL}
                alt="Instruções para conferência da assinatura digital"
                className="w-full h-auto object-contain"
              />
            </footer>
          </article>
        </div>
      </div>

      <CroquiParamModal
        isOpen={showCroquiParam}
        currentDemandaCode={activeReport.demandaCode}
        onClose={() => setShowCroquiParam(false)}
      />
    </div>
  );
};
