import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LogIn,
  Mail,
  RefreshCw,
  UserPlus,
  X,
} from 'lucide-react';
import { getAuthRedirectUrl, isSupabaseConfigured, supabase } from '../lib/supabaseClient';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'signup';
  onClose: () => void;
  onAuthSuccess?: () => void;
}

const GoogleIcon: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
    />
    <path
      fill="#34A853"
      d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
    />
    <path
      fill="#EA4335"
      d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
    />
  </svg>
);

function mapAuthErrorMessage(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'E-mail ou palavra-passe incorretos.';
  }
  if (lower.includes('email not confirmed')) {
    return 'O seu e-mail ainda não foi confirmado. Verifique a sua caixa de entrada ou reenvie o link abaixo.';
  }
  if (lower.includes('user already registered')) {
    return 'Este e-mail já está registado. Tente iniciar sessão.';
  }
  if (lower.includes('password should be at least')) {
    return 'A palavra-passe deve ter pelo menos 6 caracteres.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Demasiadas tentativas. Aguarde alguns minutos e tente novamente.';
  }
  return message;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'login',
  onClose,
  onAuthSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [needsConfirmationEmail, setNeedsConfirmationEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setErrorMsg(null);
    setSuccessMsg(null);
    setNeedsConfirmationEmail(null);
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const switchMode = (nextMode: 'login' | 'signup') => {
    setMode(nextMode);
    setErrorMsg(null);
    setSuccessMsg(null);
    setNeedsConfirmationEmail(null);
  };

  const handleGoogleSignIn = async () => {
    if (!supabase || !isSupabaseConfigured) {
      setErrorMsg('A ligação ao Supabase ainda não está configurada neste ambiente.');
      return;
    }
    setGoogleLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: getAuthRedirectUrl(),
        },
      });
      if (error) {
        setErrorMsg(mapAuthErrorMessage(error.message));
        setGoogleLoading(false);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? mapAuthErrorMessage(err.message) : 'Erro ao ligar com Google.'
      );
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !isSupabaseConfigured) {
      setErrorMsg('A ligação ao Supabase ainda não está configurada neste ambiente.');
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setErrorMsg('Preencha o seu e-mail e a palavra-passe.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setNeedsConfirmationEmail(null);

    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) {
          if (error.message.toLowerCase().includes('email not confirmed')) {
            setNeedsConfirmationEmail(cleanEmail);
          }
          setErrorMsg(mapAuthErrorMessage(error.message));
          return;
        }
        onAuthSuccess?.();
        onClose();
      } else {
        const cleanName = displayName.trim() || cleanEmail.split('@')[0] || 'Player';
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: getAuthRedirectUrl(),
            data: {
              display_name: cleanName,
              full_name: cleanName,
            },
          },
        });
        if (error) {
          setErrorMsg(mapAuthErrorMessage(error.message));
          return;
        }
        if (data.session) {
          onAuthSuccess?.();
          onClose();
        } else {
          setNeedsConfirmationEmail(cleanEmail);
          setSuccessMsg(
            `Conta criada! Enviámos um e-mail de confirmação para ${cleanEmail}. Abra o link recebido para activar a sua conta e iniciar sessão.`
          );
          setPassword('');
        }
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? mapAuthErrorMessage(err.message) : 'Ocorreu um erro inesperado.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    const targetEmail = (needsConfirmationEmail || email).trim().toLowerCase();
    if (!supabase || !targetEmail) return;
    setResending(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: targetEmail,
        options: {
          emailRedirectTo: getAuthRedirectUrl(),
        },
      });
      if (error) {
        setErrorMsg(mapAuthErrorMessage(error.message));
      } else {
        setSuccessMsg(`Novo e-mail de confirmação enviado para ${targetEmail}.`);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? mapAuthErrorMessage(err.message) : 'Não foi possível reenviar o e-mail.'
      );
    } finally {
      setResending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-reconstruct relative w-full max-w-md rounded-[16px] bg-[#161233] border border-[#5a3fd1] shadow-[0_24px_60px_rgba(0,0,0,0.85)] overflow-hidden"
      >
        {/* Top gradient header */}
        <div className="px-5 pt-5 pb-4 bg-gradient-to-r from-[#5a32e3] via-[#6d45f5] to-[#4124a8] relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de autenticação"
            className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-black/30 hover:bg-black/50 text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
          <h2 className="text-[20px] font-bold text-white leading-tight">
            {mode === 'login' ? 'Entrar na OGGAMES' : 'Criar conta na OGGAMES'}
          </h2>
          <p className="text-[12.5px] text-white/85 mt-1">
            {mode === 'login'
              ? 'Aceda aos seus pedidos e ao seu perfil.'
              : 'Registe-se com confirmação de e-mail ou com Google.'}
          </p>
        </div>

        <div className="p-5 space-y-4">
          {/* Tabs: Entrar | Criar conta */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[10px] bg-[#100c29] border border-[#352778]">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`h-9 rounded-[8px] text-[13px] font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                mode === 'login'
                  ? 'bg-[#623be6] text-white shadow'
                  : 'text-[#bfb7eb] hover:text-white'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Entrar</span>
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`h-9 rounded-[8px] text-[13px] font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                mode === 'signup'
                  ? 'bg-[#623be6] text-white shadow'
                  : 'text-[#bfb7eb] hover:text-white'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Criar conta</span>
            </button>
          </div>

          {!isSupabaseConfigured && (
            <div className="flex items-start gap-2.5 p-3 rounded-[10px] bg-[#f5a623]/12 border border-[#f5a623]/50 text-[12px] text-[#ffe1a6]">
              <AlertCircle className="w-4 h-4 text-[#f5a623] shrink-0 mt-0.5" />
              <p>
                Configure <strong>VITE_SUPABASE_URL</strong> e{' '}
                <strong>VITE_SUPABASE_ANON_KEY</strong> nas variáveis de ambiente para activar o
                login.
              </p>
            </div>
          )}

          {/* Google OAuth Button (available in BOTH Entrar & Criar conta) */}
          <button
            type="button"
            disabled={googleLoading || loading || !isSupabaseConfigured}
            onClick={() => void handleGoogleSignIn()}
            className="w-full h-10 rounded-[10px] bg-white hover:bg-[#f2f2f7] text-[#1f1f29] text-[13.5px] font-semibold flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60 shadow-sm"
          >
            {googleLoading ? <Loader2 className="w-4 h-4 animate-spin text-[#5a32e3]" /> : <GoogleIcon />}
            <span>Continuar com Google</span>
          </button>

          <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-[#9087c7]">
            <span className="flex-1 h-px bg-[#2f2563]" />
            <span>ou com e-mail</span>
            <span className="flex-1 h-px bg-[#2f2563]" />
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3 rounded-[10px] bg-red-500/12 border border-red-400/50 text-[12.5px] text-red-100">
              <AlertCircle className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
              <p>{errorMsg}</p>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2.5 p-3 rounded-[10px] bg-[#28c79c]/15 border border-[#28c79c]/60 text-[12.5px] text-[#c2f7e7]">
              <CheckCircle2 className="w-4 h-4 text-[#28c79c] shrink-0 mt-0.5" />
              <p>{successMsg}</p>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
            {mode === 'signup' && (
              <div>
                <label
                  htmlFor="og-auth-name"
                  className="block text-[12px] font-medium text-[#c5bdeb] mb-1"
                >
                  Nome de utilizador
                </label>
                <input
                  id="og-auth-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={40}
                  placeholder="Ex.: GamerPT"
                  className="w-full h-10 px-3 rounded-[9px] bg-[#100c29] border border-[#42328f] focus:border-[#f5a623] text-[13px] text-white placeholder-[#7f76b3] outline-none"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="og-auth-email"
                className="block text-[12px] font-medium text-[#c5bdeb] mb-1"
              >
                E-mail
              </label>
              <input
                id="og-auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seuemail@exemplo.com"
                className="w-full h-10 px-3 rounded-[9px] bg-[#100c29] border border-[#42328f] focus:border-[#f5a623] text-[13px] text-white placeholder-[#7f76b3] outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="og-auth-password"
                className="block text-[12px] font-medium text-[#c5bdeb] mb-1"
              >
                Palavra-passe
              </label>
              <input
                id="og-auth-password"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'login' ? 'A sua palavra-passe' : 'Mínimo 6 caracteres'}
                className="w-full h-10 px-3 rounded-[9px] bg-[#100c29] border border-[#42328f] focus:border-[#f5a623] text-[13px] text-white placeholder-[#7f76b3] outline-none"
              />
            </div>

            {mode === 'signup' && (
              <p className="text-[11.5px] text-[#a59cd2] flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#f5a623] shrink-0" />
                <span>Será enviado um e-mail de confirmação para validar a sua conta.</span>
              </p>
            )}

            <button
              type="submit"
              disabled={loading || googleLoading || !isSupabaseConfigured}
              className="w-full h-10 rounded-full bg-gradient-to-r from-[#f5a623] to-[#f8b93a] hover:brightness-105 disabled:opacity-60 text-[#140f30] text-[13.5px] font-bold flex items-center justify-center gap-2 transition-all shadow-[0_6px_18px_rgba(245,166,35,0.28)]"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{mode === 'login' ? 'A entrar...' : 'A criar conta...'}</span>
                </>
              ) : (
                <span>{mode === 'login' ? 'Entrar' : 'Criar conta'}</span>
              )}
            </button>
          </form>

          {needsConfirmationEmail && (
            <button
              type="button"
              disabled={resending}
              onClick={() => void handleResendConfirmation()}
              className="w-full h-9 rounded-[9px] bg-[#241b54] hover:bg-[#312573] border border-[#5239c4] text-[#e2dcff] text-[12px] font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
            >
              {resending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>Reenviar e-mail de confirmação</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
