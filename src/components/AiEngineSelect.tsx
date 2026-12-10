import React, { useCallback, useEffect, useState } from 'react';
import { Cpu } from 'lucide-react';
import type { AiProviderConfig, AiTextProviderPreference } from '../types/forensic';
import { api } from '../lib/api';

interface AiEngineSelectProps {
  compact?: boolean;
  dark?: boolean;
  onNotify?: (text: string, kind?: 'success' | 'error') => void;
}

export const AiEngineSelect: React.FC<AiEngineSelectProps> = ({
  compact = false,
  dark = false,
  onNotify,
}) => {
  const [config, setConfig] = useState<AiProviderConfig | null>(null);
  const [saving, setSaving] = useState(false);

  const loadConfig = useCallback(async () => {
    try {
      const res = await api.getAiProvider();
      setConfig(res);
    } catch {
      // ignore silent fetch failure
    }
  }, []);

  useEffect(() => {
    void loadConfig();
    const onUpdate = () => {
      void loadConfig();
    };
    window.addEventListener('periciacrim:ai-usage-updated', onUpdate);
    return () => {
      window.removeEventListener('periciacrim:ai-usage-updated', onUpdate);
    };
  }, [loadConfig]);

  const currentValue: AiTextProviderPreference = config?.textProvider ?? 'auto';
  const deepseekReady = Boolean(config?.deepseekConfigured);

  const handleChange = async (next: AiTextProviderPreference) => {
    setSaving(true);
    try {
      const updated = await api.updateAiProvider(next);
      setConfig(updated);
      if (
        (next === 'deepseek-chat' || next === 'deepseek-reasoner') &&
        !updated.deepseekConfigured
      ) {
        onNotify?.(
          'Motor salvo como DeepSeek. Para utilizá-lo, adicione DEEPSEEK_API_KEY nos Secrets do servidor.',
          'error'
        );
      } else if (next === 'auto') {
        onNotify?.(
          updated.deepseekConfigured
            ? 'Modo Híbrido ativo: DeepSeek para texto e Gemini para PDF/imagens.'
            : 'Modo Híbrido ativo: usando Gemini (adicione DEEPSEEK_API_KEY nos Secrets para ativar DeepSeek no texto).'
        );
      } else {
        onNotify?.(
          `Motor de texto alterado para ${
            next === 'gemini'
              ? 'Gemini'
              : next === 'deepseek-chat'
              ? 'DeepSeek Chat'
              : 'DeepSeek Reasoner (R1)'
          }.`
        );
      }
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'Falha ao alterar o motor de IA.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <label
      className={`inline-flex items-center gap-1.5 text-[11px] ${
        dark ? 'text-sky-100' : 'text-slate-600'
      }`}
      title="Seleciona o motor de IA usado nas funções de texto (PDF, fotos e croqui realista continuam usando Gemini multimodal)."
    >
      <Cpu className={`w-3.5 h-3.5 shrink-0 ${dark ? 'text-sky-200' : 'text-[#004258]'}`} />
      {!compact && <span className="font-medium">Motor:</span>}
      <select
        aria-label="Motor de IA para textos"
        disabled={saving}
        value={currentValue}
        onChange={(e) => void handleChange(e.target.value as AiTextProviderPreference)}
        className={`px-2 py-1 rounded border text-[11px] font-medium focus:outline-none cursor-pointer disabled:opacity-60 ${
          dark
            ? 'bg-white/10 border-white/25 text-white [&>option]:text-slate-900'
            : 'bg-white border-slate-300 text-slate-800 focus:border-[#004258]'
        }`}
      >
        <option value="auto">
          {deepseekReady ? 'Híbrido (DeepSeek + Gemini)' : 'Híbrido (Auto)'}
        </option>
        <option value="gemini">Gemini (Multimodal)</option>
        <option value="deepseek-chat">
          DeepSeek Chat{deepseekReady ? '' : ' (sem chave)'}
        </option>
        <option value="deepseek-reasoner">
          DeepSeek R1{deepseekReady ? '' : ' (sem chave)'}
        </option>
      </select>
    </label>
  );
};
