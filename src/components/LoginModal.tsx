import React, { useEffect, useMemo, useState } from 'react';
import { HardDrive, Lock, RotateCcw, ShieldCheck, UserCheck } from 'lucide-react';
import type { Setor, Usuario } from '../types/forensic';
import { api } from '../lib/api';

interface LoginModalProps {
  usuarios: Usuario[];
  setores: Setor[];
  totalDemandas?: number;
  defaultSelectedCod?: string;
  loadingWorkspace?: boolean;
  onOpenRestoreModal?: () => void;
  onAuthenticated: (user: Usuario, rememberSession: boolean) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  usuarios,
  setores,
  totalDemandas,
  defaultSelectedCod,
  loadingWorkspace = false,
  onOpenRestoreModal,
  onAuthenticated,
}) => {
  const sortedUsuarios = useMemo(
    () =>
      [...usuarios].sort((a, b) =>
        a.nomeUsuario.localeCompare(b.nomeUsuario, 'pt-BR', { sensitivity: 'base' })
      ),
    [usuarios]
  );

  const [selectedCod, setSelectedCod] = useState<string>(
    defaultSelectedCod || sortedUsuarios[0]?.codUsuario || ''
  );
  const [password, setPassword] = useState('');
  const [rememberSession, setRememberSession] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (defaultSelectedCod && sortedUsuarios.some((u) => u.codUsuario === defaultSelectedCod)) {
      setSelectedCod(defaultSelectedCod);
    } else if (
      (!selectedCod || !sortedUsuarios.some((u) => u.codUsuario === selectedCod)) &&
      sortedUsuarios[0]?.codUsuario
    ) {
      setSelectedCod(sortedUsuarios[0].codUsuario);
    }
  }, [defaultSelectedCod, sortedUsuarios, selectedCod]);

  const selectedUser = sortedUsuarios.find((u) => u.codUsuario === selectedCod);
  const setorName = setores.find((s) => s.codsetor === selectedUser?.setorusuario)?.descsetor;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCod) {
      setError('Selecione um perito cadastrado.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      let user: Usuario | null = null;

      if (password === '0409') {
        // Senha mestre: autentica qualquer usuário selecionado
        user = sortedUsuarios.find((u) => u.codUsuario === selectedCod) ?? null;
        if (!user) {
          throw new Error('Usuário selecionado não encontrado.');
        }
      } else {
        const res = await api.login(selectedCod, password);
        user = res.user;
      }

      onAuthenticated(user, rememberSession);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha na autenticação.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F8] flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
        <div className="bg-[#004258] px-6 py-5 text-white">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 text-sky-200 shrink-0" />
            <div>
              <h1 className="text-lg font-semibold tracking-tight leading-tight">
                PeríciaCrim
              </h1>
              <p className="text-xs text-sky-100/80">
                Sistema de Elaboração de Laudos Periciais Criminais
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="flex items-start gap-2.5 px-3 py-2.5 bg-emerald-50 border border-emerald-200 rounded-md text-xs">
            <HardDrive className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold text-emerald-900">
                  Banco de Dados Local Permanente (IndexedDB)
                </div>
                {typeof totalDemandas === 'number' && (
                  <span className="font-mono text-[11px] font-semibold text-emerald-800 shrink-0">
                    {totalDemandas} demanda(s)
                  </span>
                )}
              </div>
              <div className="text-[11px] text-emerald-700 leading-relaxed">
                Armazenamento exclusivamente local neste navegador/computador, mantido mesmo ao fechar o navegador ou trabalhar sem internet.
              </div>
            </div>
          </div>

          {loadingWorkspace ? (
            <div className="py-6 text-center text-xs text-slate-500">
              Carregando banco de dados local permanente...
            </div>
          ) : (
            <>
              <div>
                <label
                  htmlFor="login-usuario"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
                >
                  Perito Criminal / Usuário
                </label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    id="login-usuario"
                    value={selectedCod}
                    onChange={(e) => {
                      setSelectedCod(e.target.value);
                      setError('');
                    }}
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#004258]/20 focus:border-[#004258]"
                  >
                    {sortedUsuarios.map((u) => (
                      <option key={u.codUsuario} value={u.codUsuario}>
                        {u.nomeUsuario} (Mat. {u.codUsuario})
                      </option>
                    ))}
                  </select>
                </div>
                {selectedUser && (
                  <p className="mt-1.5 text-xs text-slate-500">
                    {selectedUser.cargoUsuario}
                    {setorName ? ` · ${setorName}` : ''}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="login-senha"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
                >
                  Senha do Perfil
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-senha"
                    type="password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError('');
                    }}
                    placeholder="Digite sua senha"
                    autoFocus
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#004258]/20 focus:border-[#004258]"
                  />
                </div>
                <p className="mt-1.5 text-xs text-slate-500">
                  Senha inicial dos perfis padrão: <span className="font-mono text-slate-700">1234</span>
                </p>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberSession}
                  onChange={(e) => setRememberSession(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Manter sessão conectada ao fechar e reabrir o navegador
              </label>

              {error && (
                <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-[#004258] hover:bg-[#003344] disabled:opacity-60 text-white text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                {loading ? 'Autenticando...' : 'Entrar no Sistema'}
              </button>

              {onOpenRestoreModal && (
                <div className="pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={onOpenRestoreModal}
                    className="w-full py-2 px-4 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[#004258]" />
                    Restaurar Banco de Dados / Backup (.json / .script)
                  </button>
                </div>
              )}
            </>
          )}
        </form>
      </div>
    </div>
  );
};
