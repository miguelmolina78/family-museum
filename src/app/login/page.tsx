"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  FrameCorners,
  EnvelopeSimple,
  LockSimple,
  SignIn,
  UserPlus,
  WarningCircle,
} from "@phosphor-icons/react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");
  const safeNext =
    nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
      ? nextParam
      : "/museu";

  const configured = isSupabaseConfigured();

  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!configured) {
      setError(
        "Configure primeiro as chaves do Supabase no arquivo .env.local."
      );
      return;
    }

    setLoading(true);
    setError(null);
    setInfo(null);

    try {
      const supabase = createClient();

      if (mode === "login") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (signInError) {
          setError(
            "E-mail ou senha incorretos. Confira os dados e tente novamente."
          );
          return;
        }

        router.replace(safeNext);
        router.refresh();
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });

        if (signUpError) {
          setError(signUpError.message);
          return;
        }

        if (data.session) {
          router.replace(safeNext);
          router.refresh();
        } else {
          setInfo(
            "Conta criada! Verifique seu e-mail para confirmar o acesso e depois entre com sua senha."
          );
          setMode("login");
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Ocorreu um erro ao entrar."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-background flex items-center justify-center p-5">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-3">
          <div className="mx-auto h-16 w-16 rounded-[20px] bg-primary text-on-primary flex items-center justify-center shadow-[var(--shadow-album)]">
            <FrameCorners size={36} weight="bold" />
          </div>
          <div className="space-y-1">
            <h1 className="text-3xl sm:text-4xl font-semibold text-on-surface tracking-tight">
              Family Museum
            </h1>
            <p className="text-lg font-bold text-primary">
              Eternizando memórias
            </p>
            <p className="text-base text-on-surface-muted italic font-display">
              “Conhecer o passado para vivenciar o futuro”
            </p>
          </div>
        </div>

        {!configured && (
          <div className="rounded-[18px] bg-warning-bg border border-primary/30 p-4 flex items-start gap-3 text-warning-text">
            <WarningCircle size={26} weight="fill" className="shrink-0 mt-0.5" />
            <div className="text-sm space-y-1">
              <p className="font-bold">Conexão com Supabase pendente</p>
              <p>
                Copie <code>.env.local.example</code> para{" "}
                <code>.env.local</code>, adicione sua URL e Chave Anon do
                Supabase e execute as migrations em <code>supabase/migrations/</code>.
              </p>
            </div>
          </div>
        )}

        <div className="rounded-[22px] bg-surface border border-border p-6 sm:p-8 shadow-[var(--shadow-album-lg)]">
          <h2 className="text-2xl font-semibold text-on-surface mb-1">
            {mode === "login" ? "Entrar no Museu" : "Criar Nova Conta"}
          </h2>
          <p className="text-base text-on-surface-muted mb-6">
            {mode === "login"
              ? "Use seu e-mail e senha. Seu acesso ficará salvo neste aparelho."
              : "Crie sua conta para criar um museu ou entrar em um museu da família."}
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <label
                htmlFor="email"
                className="flex items-center gap-2 text-base font-bold text-on-surface"
              >
                <EnvelopeSimple size={20} weight="bold" className="text-primary" />
                E-mail
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="familia@exemplo.com"
                required
                className="w-full h-14 px-4 rounded-[16px] bg-background border-[1.5px] border-border text-lg text-on-surface placeholder:text-on-surface-muted/60"
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="password"
                className="flex items-center gap-2 text-base font-bold text-on-surface"
              >
                <LockSimple size={20} weight="bold" className="text-primary" />
                Senha
              </label>
              <input
                id="password"
                type="password"
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo de 6 caracteres"
                required
                className="w-full h-14 px-4 rounded-[16px] bg-background border-[1.5px] border-border text-lg text-on-surface placeholder:text-on-surface-muted/60"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-[14px] bg-recording/10 border border-recording/30 px-4 py-3 text-base font-bold text-recording"
              >
                {error}
              </div>
            )}

            {info && (
              <div
                role="status"
                className="rounded-[14px] bg-success/10 border border-success/30 px-4 py-3 text-base font-bold text-success"
              >
                {info}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-[60px] rounded-[16px] bg-primary hover:bg-primary-hover active:scale-[0.98] text-on-primary font-bold text-lg flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer"
            >
              {mode === "login" ? (
                <>
                  <SignIn size={24} weight="bold" />
                  <span>{loading ? "Entrando..." : "Entrar"}</span>
                </>
              ) : (
                <>
                  <UserPlus size={24} weight="bold" />
                  <span>{loading ? "Criando conta..." : "Criar Conta"}</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-border text-center">
            <button
              type="button"
              onClick={() => {
                setMode(mode === "login" ? "signup" : "login");
                setError(null);
                setInfo(null);
              }}
              className="text-base font-bold text-secondary hover:text-secondary-hover underline underline-offset-4 cursor-pointer"
            >
              {mode === "login"
                ? "Primeira vez aqui? Criar nova conta"
                : "Já tem conta? Entrar com e-mail e senha"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100dvh] bg-background flex items-center justify-center p-6" />
      }
    >
      <LoginForm />
    </Suspense>
  );
}
