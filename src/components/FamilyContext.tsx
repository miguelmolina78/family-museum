"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { HouseLine, Sparkle } from "@phosphor-icons/react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  getActiveFamilyContext,
  type ActiveFamilyContext,
} from "@/lib/family";

interface FamilyContextValue {
  context: ActiveFamilyContext | null;
  loading: boolean;
  refreshFamily: () => Promise<void>;
}

const FamilyContext = createContext<FamilyContextValue>({
  context: null,
  loading: true,
  refreshFamily: async () => {},
});

export function useFamily() {
  return useContext(FamilyContext);
}

export function FamilyProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [context, setContext] = useState<ActiveFamilyContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsFamilySetup, setNeedsFamilySetup] = useState(false);
  const [familyName, setFamilyName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [creating, setCreating] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);

  const loadFamily = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      router.replace("/login");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      const active = await getActiveFamilyContext(supabase);
      if (!active) {
        setContext(null);
        setNeedsFamilySetup(true);
      } else {
        setContext(active);
        setNeedsFamilySetup(false);
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadFamily();
  }, [loadFamily]);

  async function handleCreateFamily(e: React.FormEvent) {
    e.preventDefault();
    if (!familyName.trim()) {
      setSetupError("Digite um nome para o museu da sua família.");
      return;
    }

    setCreating(true);
    setSetupError(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("create_family_with_owner", {
        family_name: familyName.trim(),
        owner_display_name: ownerName.trim() || null,
      });

      if (error) {
        setSetupError(error.message);
        return;
      }

      await loadFamily();
    } catch (err) {
      setSetupError(
        err instanceof Error ? err.message : "Erro ao criar o museu da família."
      );
    } finally {
      setCreating(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-background flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-[22px] bg-surface border border-border p-8 text-center shadow-[var(--shadow-album)] space-y-4">
          <div className="mx-auto h-14 w-14 rounded-full bg-surface-muted animate-pulse" />
          <div className="h-6 w-2/3 mx-auto rounded-lg bg-surface-muted animate-pulse" />
          <div className="h-4 w-1/2 mx-auto rounded-lg bg-surface-muted animate-pulse" />
        </div>
      </div>
    );
  }

  if (needsFamilySetup) {
    return (
      <div className="min-h-[100dvh] bg-background flex items-center justify-center p-5">
        <div className="w-full max-w-lg rounded-[22px] bg-surface border border-border p-7 sm:p-9 shadow-[var(--shadow-album-lg)]">
          <div className="flex items-center gap-3 mb-4">
            <div className="h-12 w-12 rounded-full bg-primary/15 text-primary flex items-center justify-center">
              <HouseLine size={28} weight="fill" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-semibold text-on-surface">
                Criar Museu da Família
              </h1>
              <p className="text-base text-on-surface-muted">
                Primeiro acesso — dê um nome ao acervo
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateFamily} className="space-y-5 mt-6">
            <div className="space-y-2">
              <label
                htmlFor="family-name"
                className="block text-base font-bold text-on-surface"
              >
                Nome do Museu ou da Família
              </label>
              <input
                id="family-name"
                type="text"
                value={familyName}
                onChange={(e) => setFamilyName(e.target.value)}
                placeholder="Ex.: Museu da Família Silva"
                className="w-full h-14 px-4 rounded-[16px] bg-background border-[1.5px] border-border text-lg text-on-surface placeholder:text-on-surface-muted/70"
                required
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="owner-name"
                className="block text-base font-bold text-on-surface"
              >
                Seu nome (opcional)
              </label>
              <input
                id="owner-name"
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Ex.: Vó Maria ou João"
                className="w-full h-14 px-4 rounded-[16px] bg-background border-[1.5px] border-border text-lg text-on-surface placeholder:text-on-surface-muted/70"
              />
            </div>

            {setupError && (
              <p className="rounded-[12px] bg-recording/10 border border-recording/30 px-4 py-3 text-base text-recording font-bold">
                {setupError}
              </p>
            )}

            <button
              type="submit"
              disabled={creating}
              className="w-full h-[60px] rounded-[16px] bg-primary hover:bg-primary-hover active:scale-[0.98] text-on-primary font-bold text-lg flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer"
            >
              <Sparkle size={22} weight="fill" />
              {creating ? "Preparando museu..." : "Começar a Guardar Memórias"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <FamilyContext.Provider
      value={{ context, loading, refreshFamily: loadFamily }}
    >
      {children}
    </FamilyContext.Provider>
  );
}
