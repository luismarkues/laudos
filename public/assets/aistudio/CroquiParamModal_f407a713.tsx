import React from 'react';
import { FileText, X } from 'lucide-react';

export const CROQUI_PARAMETER_PDF_URL =
  '/assets/aistudio/Laudo_Croqui_Pericial_1796261659588_d1dc9463.pdf';

interface CroquiParamModalProps {
  isOpen: boolean;
  currentDemandaCode?: string;
  onClose: () => void;
}

export const CroquiParamModal: React.FC<CroquiParamModalProps> = ({
  isOpen,
  currentDemandaCode,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[70] bg-slate-900/60 flex items-center justify-center p-4 no-print">
      <div className="w-full max-w-5xl bg-white border border-slate-200 rounded-lg shadow-2xl overflow-hidden flex flex-col h-[88vh]">
        <div className="bg-[#004258] px-5 py-3 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-sky-200 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-semibold truncate">
                Arquivo Parâmetro do Laudo (Croqui Pericial Modelo)
              </h3>
              <p className="text-[11px] text-sky-100/85 truncate">
                {currentDemandaCode
                  ? `Utilizado como referência técnica de formatação e legenda para a Demanda atual ${currentDemandaCode}`
                  : 'Utilizado como referência técnica e estrutural de laudos de trânsito'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-white/15 cursor-pointer shrink-0"
            title="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 bg-slate-100">
          <iframe
            src={CROQUI_PARAMETER_PDF_URL}
            title="Parâmetro Croqui Pericial"
            className="w-full h-full border-0"
          />
        </div>
      </div>
    </div>
  );
};
