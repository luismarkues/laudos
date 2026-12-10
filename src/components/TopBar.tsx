import React from 'react';
import {
  Calendar,
  Database,
  Download,
  DraftingCompass,
  FileCheck2,
  FileText,
  FolderCog,
  Gauge,
  HardDrive,
  Images,
  Layers,
  LogOut,
  RotateCcw,
  Search,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { AiUsageSummary, Usuario, YearShardInfo } from '../types/forensic';

export type MainWorkspaceTab = 'demanda' | 'item' | 'croqui';

interface TopBarProps {
  usuario: Usuario;
  activeTab: MainWorkspaceTab;
  hasActiveDemanda: boolean;
  activeYear: string;
  availableYears: YearShardInfo[];
  restoring?: boolean;
  aiUsage?: AiUsageSummary | null;
  onChangeYear: (year: string) => void;
  onChangeTab: (tab: MainWorkspaceTab) => void;
  onOpenLocalizar: () => void;
  onOpenCadastros: () => void;
  onOpenGaleria: () => void;
  onOpenModelosDocumento: () => void;
  onGerarLaudo: () => void;
  onExportBackup: () => void;
  onOpenImportModal: () => void;
  onOpenRestoreModal: () => void;
  onOpenAiUsage?: () => void;
  onLogout: () => void;
}

function formatCompactTokens(tokens: number): string {
  if (tokens >= 1_000_000) {
    return `${(tokens / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}M`;
  }
  if (tokens >= 1_000) {
    return `${(tokens / 1_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k`;
  }
  return tokens.toLocaleString('pt-BR');
}

export const TopBar: React.FC<TopBarProps> = ({
  usuario,
  activeTab,
  hasActiveDemanda,
  activeYear,
  availableYears,
  restoring = false,
  aiUsage = null,
  onChangeYear,
  onChangeTab,
  onOpenLocalizar,
  onOpenCadastros,
  onOpenGaleria,
  onOpenModelosDocumento,
  onGerarLaudo,
  onExportBackup,
  onOpenImportModal,
  onOpenRestoreModal,
  onOpenAiUsage,
  onLogout,
}) => {
  const todayTokens = aiUsage?.today.totalTokens ?? 0;
  const totalTokens = aiUsage?.totals.totalTokens ?? 0;
  const dailyPct =
    aiUsage?.dailyTokenLimit && aiUsage.dailyTokenLimit > 0
      ? (todayTokens / aiUsage.dailyTokenLimit) * 100
      : null;
  const monthlyPct =
    aiUsage?.monthlyTokenLimit && aiUsage.monthlyTokenLimit > 0
      ? ((aiUsage.month.totalTokens ?? 0) / aiUsage.monthlyTokenLimit) * 100
      : null;
  const maxPct = Math.max(dailyPct ?? 0, monthlyPct ?? 0);
  const usageBadgeTone =
    maxPct >= 100
      ? 'border-red-300 bg-red-50 text-red-700 hover:bg-red-100'
      : maxPct >= 80
      ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';
  return (
    <header className="min-h-14 py-2 bg-white border-b border-slate-200 px-4 lg:px-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 no-print">
      {/* Zone 1: Brand + Year Selector + Active Storage Mode */}
      <div className="flex flex-wrap items-center gap-2.5 min-w-0">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-md bg-[#004258] text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <span className="font-semibold text-sm text-slate-900 tracking-tight whitespace-nowrap">
            PeríciaCrim
          </span>
        </div>

        <div
          className="inline-flex items-center gap-1 px-2 py-1 bg-slate-50 border border-slate-200 rounded-md"
          title="Banco permanente organizado por ano da Dt. Perícia (dtatendimento)"
        >
          <Calendar className="w-3.5 h-3.5 text-[#004258]" />
          <select
            aria-label="Ano da Dt. Perícia"
            value={activeYear}
            onChange={(e) => onChangeYear(e.target.value)}
            className="text-xs font-mono font-semibold text-[#004258] bg-transparent focus:outline-none cursor-pointer"
          >
            {availableYears.map((y) => (
              <option key={y.year} value={y.year}>
                {y.year === 'sem-data' ? 'Sem data' : y.year} ({y.count})
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onOpenRestoreModal}
          title="Banco Local Permanente (IndexedDB neste navegador/PC). Clique para gerenciar ou vincular arquivo no disco."
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium cursor-pointer whitespace-nowrap bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100"
        >
          <HardDrive className="w-3 h-3" />
          BD Local
        </button>

        <span className="hidden 2xl:inline text-slate-300">|</span>
        <span className="hidden 2xl:inline text-xs text-slate-600 truncate">
          {usuario.nomeUsuario} · Mat.{' '}
          <span className="font-mono tabular-nums">{usuario.codUsuario}</span> · Lacre{' '}
          <span className="font-mono tabular-nums">{usuario.lacre}</span>
        </span>
      </div>

      {/* Zone 2: Primary Navigation (wraps gracefully onto multiple lines when space is constrained) */}
      <nav className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          onClick={() => onChangeTab('demanda')}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs lg:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'demanda'
              ? 'bg-[#004258]/10 text-[#004258]'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <FileText className="w-4 h-4" />
          Demanda
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('item')}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs lg:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'item'
              ? 'bg-[#004258]/10 text-[#004258]'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <FileCheck2 className="w-4 h-4" />
          Item do Laudo
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('croqui')}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs lg:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'croqui'
              ? 'bg-[#004258]/10 text-[#004258]'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <DraftingCompass className="w-4 h-4" />
          Croqui
        </button>

        <button
          type="button"
          onClick={onOpenGaleria}
          disabled={!hasActiveDemanda}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs lg:text-sm font-medium rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Images className="w-4 h-4" />
          Galeria
        </button>

        <button
          type="button"
          onClick={onOpenModelosDocumento}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs lg:text-sm font-medium rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Layers className="w-4 h-4" />
          Modelos Doc.
        </button>

        <button
          type="button"
          onClick={onOpenLocalizar}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs lg:text-sm font-medium rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Search className="w-4 h-4" />
          Localizar
        </button>

        <button
          type="button"
          onClick={onOpenCadastros}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs lg:text-sm font-medium rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
        >
          <FolderCog className="w-4 h-4" />
          Cadastros
        </button>
      </nav>

      {/* Zone 3: Actions & Session */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap items-center border border-slate-200 rounded-md overflow-hidden">
          <button
            type="button"
            onClick={onExportBackup}
            title="Exportar backup completo JSON"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 border-r border-slate-200 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            Exportar
          </button>
          <button
            type="button"
            onClick={onOpenImportModal}
            title="Importar HSQLDB (.script) ou backup JSON"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 border-r border-slate-200 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5 text-slate-500" />
            Importar
          </button>
          <button
            type="button"
            onClick={onOpenRestoreModal}
            disabled={restoring}
            title="Restaurar banco de dados local permanente (IndexedDB ou arquivo de backup)"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#004258] bg-[#004258]/5 hover:bg-[#004258]/10 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${restoring ? 'animate-spin' : ''}`} />
            Restaurar BD
          </button>
        </div>

        {onOpenAiUsage && (
          <button
            type="button"
            onClick={onOpenAiUsage}
            title={`Consumo e Motor de IA (${
              aiUsage?.providerConfig?.effectiveTextProvider === 'deepseek-reasoner'
                ? 'DeepSeek R1'
                : aiUsage?.providerConfig?.effectiveTextProvider === 'deepseek-chat'
                ? 'DeepSeek Chat'
                : 'Gemini'
            }) — Hoje: ${todayTokens.toLocaleString('pt-BR')} tokens · Total: ${totalTokens.toLocaleString('pt-BR')} tokens`}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border rounded-md transition-colors cursor-pointer whitespace-nowrap ${usageBadgeTone}`}
          >
            <Gauge className="w-3.5 h-3.5 text-[#004258]" />
            <span>
              {aiUsage?.providerConfig?.effectiveTextProvider?.startsWith('deepseek')
                ? 'IA · DeepSeek'
                : 'IA'}
            </span>
            {totalTokens > 0 && (
              <span className="font-mono tabular-nums text-[11px] opacity-85">
                · {formatCompactTokens(todayTokens > 0 ? todayTokens : totalTokens)}
              </span>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onGerarLaudo}
          disabled={!hasActiveDemanda}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#004258] hover:bg-[#003344] disabled:opacity-40 text-white text-xs lg:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap"
        >
          <Database className="w-4 h-4" />
          Gerar Laudo
        </button>

        <button
          type="button"
          onClick={onLogout}
          title="Trocar de perito"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 border border-slate-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sair
        </button>
      </div>
    </header>
  );
};
