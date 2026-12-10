import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Gauge,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { AiTextProviderPreference, AiUsageSummary } from '../types/forensic';

interface AiUsageModalProps {
  isOpen: boolean;
  onClose: () => void;
  summary: AiUsageSummary | null;
  loading?: boolean;
  onRefresh: () => Promise<void>;
  onSaveLimits: (limits: {
    dailyTokenLimit: number | null;
    monthlyTokenLimit: number | null;
  }) => Promise<void>;
  onChangeProvider: (provider: AiTextProviderPreference) => Promise<void>;
  onReset: () => Promise<void>;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
}

function fmtInt(value: number | null | undefined): string {
  return Number(value || 0).toLocaleString('pt-BR');
}

function fmtCompact(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} mi`;
  }
  if (value >= 10_000) {
    return `${(value / 1_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`;
  }
  return value.toLocaleString('pt-BR');
}

function fmtDateTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function parsePositiveLimitInput(raw: string): number | null {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return null;
  const n = Number(digits);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

export const AiUsageModal: React.FC<AiUsageModalProps> = ({
  isOpen,
  onClose,
  summary,
  loading = false,
  onRefresh,
  onSaveLimits,
  onChangeProvider,
  onReset,
  onNotify,
}) => {
  const [dailyInput, setDailyInput] = useState('');
  const [monthlyInput, setMonthlyInput] = useState('');
  const [savingLimits, setSavingLimits] = useState(false);
  const [savingProvider, setSavingProvider] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setConfirmingReset(false);
      return;
    }
    setDailyInput(
      summary?.dailyTokenLimit && summary.dailyTokenLimit > 0
        ? String(summary.dailyTokenLimit)
        : ''
    );
    setMonthlyInput(
      summary?.monthlyTokenLimit && summary.monthlyTokenLimit > 0
        ? String(summary.monthlyTokenLimit)
        : ''
    );
  }, [isOpen, summary?.dailyTokenLimit, summary?.monthlyTokenLimit]);

  if (!isOpen) return null;

  const dailyLimit = summary?.dailyTokenLimit ?? null;
  const monthlyLimit = summary?.monthlyTokenLimit ?? null;
  const todayUsed = summary?.today.totalTokens ?? 0;
  const monthUsed = summary?.month.totalTokens ?? 0;

  const dailyPct = dailyLimit ? Math.min(100, (todayUsed / dailyLimit) * 100) : null;
  const monthlyPct = monthlyLimit ? Math.min(100, (monthUsed / monthlyLimit) * 100) : null;
  const dailyRemaining = dailyLimit !== null ? Math.max(0, dailyLimit - todayUsed) : null;
  const monthlyRemaining = monthlyLimit !== null ? Math.max(0, monthlyLimit - monthUsed) : null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLimits(true);
    try {
      await onSaveLimits({
        dailyTokenLimit: parsePositiveLimitInput(dailyInput),
        monthlyTokenLimit: parsePositiveLimitInput(monthlyInput),
      });
      onNotify('Metas de acompanhamento de tokens atualizadas.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Falha ao salvar metas de tokens.',
        'error'
      );
    } finally {
      setSavingLimits(false);
    }
  };

  const handleResetConfirmed = async () => {
    setResetting(true);
    try {
      await onReset();
      setConfirmingReset(false);
      onNotify('Histórico de consumo de tokens zerado.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Falha ao zerar histórico de consumo.',
        'error'
      );
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4 no-print">
      <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-[#004258]/10 text-[#004258] flex items-center justify-center shrink-0">
              <Gauge className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Consumo de IA e Tokens do App
              </h2>
              <p className="text-xs text-slate-500">
                Medição real dos tokens reportados em cada operação de IA executada pelo aplicativo.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void onRefresh()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Atualizar
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar janela de consumo"
              className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-md cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5">
         
          {/* KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div className="border border-slate-200 rounded-lg p-4 bg-white">
              <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                <span>Hoje ({summary?.today.date || '—'})</span>
                <span className="font-mono tabular-nums text-slate-600">
                  {fmtInt(summary?.today.requests)} req.
                </span>
              </div>
              <div className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                {fmtInt(todayUsed)}{' '}
                <span className="text-xs font-normal text-slate-500">tokens</span>
              </div>
              <div className="mt-2 flex items-center gap-3 text-[11px] text-slate-600 tabular-nums">
                <span>Entrada: {fmtCompact(summary?.today.promptTokens ?? 0)}</span>
                <span>•</span>
                <span>Saída: {fmtCompact(summary?.today.outputTokens ?? 0)}</span>
              </div>
              {dailyLimit !== null && dailyPct !== null && dailyRemaining !== null && (
                <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-600">
                      Restante hoje:{' '}
                      <strong className="font-mono tabular-nums text-slate-900">
                        {fmtInt(dailyRemaining)}
                      </strong>
                    </span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {dailyPct.toFixed(1)}%
                    </span>
                  </div>
                  <svg
                    viewBox="0 0 100 4"
                    preserveAspectRatio="none"
                    className="h-1.5 w-full rounded-full overflow-hidden block"
                    aria-hidden="true"
                  >
                    <rect width="100" height="4" className="fill-slate-100" />
                    <rect
                      width={Math.max(0, Math.min(100, dailyPct))}
                      height="4"
                      className={
                        dailyPct >= 100
                          ? 'fill-red-600'
                          : dailyPct >= 80
                          ? 'fill-amber-500'
                          : 'fill-[#004258]'
                      }
                    />
                  </svg>
                </div>
              )}
            </div>

            <div className="border border-slate-200 rounded-lg p-4 bg-white">
              <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                <span>Mês Atual ({summary?.month.monthKey || '—'})</span>
                <span className="font-mono tabular-nums text-slate-600">
                  {fmtInt(summary?.month.requests)} req.
                </span>
              </div>
              <div className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                {fmtInt(monthUsed)}{' '}
                <span className="text-xs font-normal text-slate-500">tokens</span>
              </div>
              <div className="mt-2 flex items-center gap-3 text-[11px] text-slate-600 tabular-nums">
                <span>Entrada: {fmtCompact(summary?.month.promptTokens ?? 0)}</span>
                <span>•</span>
                <span>Saída: {fmtCompact(summary?.month.outputTokens ?? 0)}</span>
              </div>
              {monthlyLimit !== null && monthlyPct !== null && monthlyRemaining !== null && (
                <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-600">
                      Restante no mês:{' '}
                      <strong className="font-mono tabular-nums text-slate-900">
                        {fmtInt(monthlyRemaining)}
                      </strong>
                    </span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {monthlyPct.toFixed(1)}%
                    </span>
                  </div>
                  <svg
                    viewBox="0 0 100 4"
                    preserveAspectRatio="none"
                    className="h-1.5 w-full rounded-full overflow-hidden block"
                    aria-hidden="true"
                  >
                    <rect width="100" height="4" className="fill-slate-100" />
                    <rect
                      width={Math.max(0, Math.min(100, monthlyPct))}
                      height="4"
                      className={
                        monthlyPct >= 100
                          ? 'fill-red-600'
                          : monthlyPct >= 80
                          ? 'fill-amber-500'
                          : 'fill-[#004258]'
                      }
                    />
                  </svg>
                </div>
              )}
            </div>

            <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/70">
              <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                <span>Total Acumulado</span>
                <span className="font-mono tabular-nums text-slate-600">
                  {fmtInt(summary?.totals.requests)} req.
                </span>
              </div>
              <div className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                {fmtInt(summary?.totals.totalTokens)}{' '}
                <span className="text-xs font-normal text-slate-500">tokens</span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] text-slate-600 tabular-nums">
                <span>Entrada: {fmtCompact(summary?.totals.promptTokens ?? 0)}</span>
                <span>Saída: {fmtCompact(summary?.totals.outputTokens ?? 0)}</span>
                <span>Raciocínio: {fmtCompact(summary?.totals.thoughtsTokens ?? 0)}</span>
                <span>Cache: {fmtCompact(summary?.totals.cachedTokens ?? 0)}</span>
              </div>
            </div>
          </div>

          {/* Optional Quota Estimator */}
          <form
            onSubmit={handleSave}
            className="border border-slate-200 rounded-lg p-4 bg-slate-50/50 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#004258]" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Estimativa de Cota / Limite (Opcional)
                </h3>
              </div>
              <p className="text-[11px] text-slate-500">
                Calcula o saldo restante apenas com base nos tokens consumidos por este app em relação ao limite que você definir.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Limite diário (tokens)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={dailyInput}
                  onChange={(e) => setDailyInput(e.target.value.replace(/[^\d]/g, ''))}
                  placeholder="Ex: 250000 (vazio = livre)"
                  className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Limite mensal (tokens)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={monthlyInput}
                  onChange={(e) => setMonthlyInput(e.target.value.replace(/[^\d]/g, ''))}
                  placeholder="Ex: 5000000 (vazio = livre)"
                  className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#004258]"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={savingLimits}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#004258] hover:bg-[#003344] disabled:opacity-50 text-white text-xs font-medium rounded-md cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingLimits ? 'Salvando...' : 'Salvar Metas'}
                </button>
                {(dailyInput || monthlyInput || dailyLimit !== null || monthlyLimit !== null) && (
                  <button
                    type="button"
                    disabled={savingLimits}
                    onClick={async () => {
                      setDailyInput('');
                      setMonthlyInput('');
                      setSavingLimits(true);
                      try {
                        await onSaveLimits({
                          dailyTokenLimit: null,
                          monthlyTokenLimit: null,
                        });
                        onNotify('Metas de limite removidas.');
                      } finally {
                        setSavingLimits(false);
                      }
                    }}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer"
                  >
                    Limpar
                  </button>
                )}
              </div>
            </div>

            {((dailyPct !== null && dailyPct >= 90) ||
              (monthlyPct !== null && monthlyPct >= 90)) && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  O consumo registrado no aplicativo atingiu 90% ou mais do limite configurado.
                </span>
              </div>
            )}
          </form>

          {/* Breakdown: By Operation & By Model */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Consumo por Funcionalidade
                </h3>
              </div>
              {summary && summary.byOperation.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50/70 text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="text-left font-medium px-3 py-2">Funcionalidade</th>
                        <th className="text-right font-medium px-3 py-2">Chamadas</th>
                        <th className="text-right font-medium px-3 py-2">Entrada</th>
                        <th className="text-right font-medium px-3 py-2">Saída</th>
                        <th className="text-right font-medium px-3 py-2">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {summary.byOperation.map((row) => (
                        <tr key={row.operation} className="hover:bg-slate-50/60">
                          <td className="px-3 py-2 font-medium text-slate-800">{row.label}</td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600">
                            {fmtInt(row.requests)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600">
                            {fmtInt(row.promptTokens)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600">
                            {fmtInt(row.outputTokens)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-slate-900">
                            {fmtInt(row.totalTokens)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-6 text-center text-xs text-slate-500">
                  Nenhuma chamada de IA registrada até o momento.
                </div>
              )}
            </div>

            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-slate-500" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Por Modelo
                </h3>
              </div>
              {summary && summary.byModel.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {summary.byModel.map((m) => (
                    <div
                      key={m.model}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-[11px] font-medium text-slate-800 truncate">
                          {m.model}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {fmtInt(m.requests)} chamada(s)
                        </div>
                      </div>
                      <div className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                        {fmtInt(m.totalTokens)}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-6 text-center text-xs text-slate-500">
                  Sem registros por modelo.
                </div>
              )}
            </div>
          </div>

          {/* Recent Events */}
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                Histórico Recente de Chamadas
              </h3>
              <span className="text-[11px] text-slate-500">
                Últimas {summary?.recentEvents.length || 0} operações
              </span>
            </div>

            {summary && summary.recentEvents.length > 0 ? (
              <div className="overflow-x-auto max-h-60">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50/70 text-slate-500 border-b border-slate-200 sticky top-0">
                    <tr>
                      <th className="text-left font-medium px-3 py-2">Data/Hora</th>
                      <th className="text-left font-medium px-3 py-2">Operação</th>
                      <th className="text-left font-medium px-3 py-2">Demanda</th>
                      <th className="text-left font-medium px-3 py-2">Modelo</th>
                      <th className="text-right font-medium px-3 py-2">Entrada</th>
                      <th className="text-right font-medium px-3 py-2">Saída</th>
                      <th className="text-right font-medium px-3 py-2">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summary.recentEvents.map((ev) => (
                      <tr key={ev.id} className="hover:bg-slate-50/60">
                        <td className="px-3 py-2 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                          {fmtDateTime(ev.timestamp)}
                        </td>
                        <td className="px-3 py-2 text-slate-800">{ev.label}</td>
                        <td className="px-3 py-2 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                          {ev.demanda || '—'}
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {ev.model}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600">
                          {fmtInt(ev.promptTokens)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600">
                          {fmtInt(ev.outputTokens)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {fmtInt(ev.totalTokens)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-slate-500">
                Execute uma ação com IA (extrair PDF, redigir item, legendar fotos ou gerar croqui) para visualizar o histórico detalhado.
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <div>
            {!confirmingReset ? (
              <button
                type="button"
                disabled={resetting || (summary?.totals.requests ?? 0) === 0}
                onClick={() => setConfirmingReset(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 border border-red-200 rounded-md disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Zerar Histórico
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs text-red-700 font-medium">
                  Confirmar limpeza dos registros?
                </span>
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() => void handleResetConfirmed()}
                  className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
                >
                  {resetting ? 'Limpando...' : 'Sim, zerar'}
                </button>
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() => setConfirmingReset(false)}
                  className="px-2.5 py-1 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
