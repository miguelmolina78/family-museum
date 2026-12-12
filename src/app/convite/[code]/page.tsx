"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  FrameCorners,
  CheckCircle,
  SignIn,
  WarningCircle,
} from "@phosphor-icons/react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { ACTIVE_FAMILY_STORAGE_KEY } from "@/lib/family";

interface InvitePreview {
  family_id: string;
  family_name: string;
  role: string;
  valid: boolean;
}

export default function InviteRedeemPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const code = decodeURIComponent(params.code ?? "");

  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [loggedIn, setLoggedIn] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      if (!isSupabaseConfigured()) {
        setLoading(false);
        return;
      }

      const supabase = createClient();
      const [userRes, previewRes] = await Promise.all([
        supabase.auth.getUser(),
        supabase.rpc("get_invite_preview", { invite_code: code }),
      ]);

      setLoggedIn(Boolean(userRes.data.user));
      const row = Array.isArray(previewRes.data)
        ? previewRes.data[0]
        : previewRes.data;
      if (row) {
        setPreview(row as InvitePreview);
      }
      setLoading(false);
    }

    void load();
  }, [code]);

  async function handleAccept(e: React.FormEvent) {
    e.preventDefault();
    setJoining(true);
    setError(null);

    try {
      const supabase = createClient();
      const { data, error: rpcError } = await supabase.rpc(
        "redeem_family_invite",
        {
          invite_code: code,
          member_display_name: displayName.trim() || null,
        }
      );

      if (rpcError) {
        setError(rpcError.message);
        return;
      }

      if (typeof data === "string" && typeof window !== "undefined") {
        window.localStorage.setItem(ACTIVE_FAMILY_STORAGE_KEY, data);
      }

      router.replace("/museu");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao aceitar convite."
      );
    } finally {
      setJoining(false);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-background flex items-center justify-center p-5">
      <div className="w-full max-w-md rounded-[24px] bg-surface border border-border p-7 sm:p-9 shadow-[var(--shadow-album-lg)] space-y-6 text-center">
        <div className="mx-auto h-16 w-16 rounded-[20px] bg-primary text-on-primary flex items-center justify-center">
          <FrameCorners size={34} weight="bold" />
        </div>

        {loading ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-7 w-2/3 mx-auto rounded bg-surface-muted" />
            <div className="h-5 w-1/2 mx-auto rounded bg-surface-muted" />
          </div>
        ) : !preview || !preview.valid ? (
          <div className="space-y-4">
            <div className="mx-auto h-14 w-14 rounded-full bg-recording/15 text-recording flex items-center justify-center">
              <WarningCircle size={32} weight="fill" />
            </div>
            <h1 className="text-2xl font-semibold text-on-surface">
              Convite indisponível
            </h1>
            <p className="text-base text-on-surface-muted">
              Este link de convite foi desativado, expirou ou já atingiu o
              limite de usos. Peça um novo link ao responsável pelo museu.
            </p>
            <Link
              href="/login"
              className="inline-flex h-14 px-6 rounded-[14px] bg-primary text-on-primary font-bold text-base items-center justify-center"
            >
              Ir para o Family Museum
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <p className="text-sm font-bold text-primary">
                Convite Privado — Family Museum
              </p>
              <h1 className="text-3xl font-semibold text-on-surface">
                {preview.family_name}
              </h1>
              <p className="text-base text-on-surface-muted">
                Você foi convidado(a) para participar como{" "}
                <strong className="text-on-surface">
                  {preview.role === "owner"
                    ? "Responsável pela Família"
                    : "Membro da Família"}
                </strong>
                .
              </p>
            </div>

            {!loggedIn ? (
              <div className="space-y-3 pt-2">
                <p className="text-sm text-on-surface-muted">
                  Entre com sua conta (ou crie uma em segundos) para acessar
                  este museu privado.
                </p>
                <Link
                  href={`/login?next=${encodeURIComponent(`/convite/${code}`)}`}
                  className="w-full h-[58px] rounded-[16px] bg-primary hover:bg-primary-hover text-on-primary font-bold text-lg flex items-center justify-center gap-2 transition"
                >
                  <SignIn size={24} weight="bold" />
                  <span>Entrar ou Criar Conta</span>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleAccept} className="space-y-4 text-left">
                <div className="space-y-1.5">
                  <label
                    htmlFor="member-name"
                    className="block text-base font-bold text-on-surface"
                  >
                    Seu nome (como aparecerá nas histórias)
                  </label>
                  <input
                    id="member-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ex.: Primo Carlos, Tia Lúcia..."
                    required
                    className="w-full h-14 px-4 rounded-[14px] bg-background border-[1.5px] border-border text-lg text-on-surface"
                  />
                </div>

                {error && (
                  <p className="rounded-[12px] bg-recording/10 border border-recording/30 px-4 py-3 text-base font-bold text-recording">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={joining}
                  className="w-full h-[58px] rounded-[16px] bg-primary hover:bg-primary-hover text-on-primary font-bold text-lg flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle size={24} weight="fill" />
                  <span>
                    {joining ? "Entrando..." : "Aceitar Convite e Entrar"}
                  </span>
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
