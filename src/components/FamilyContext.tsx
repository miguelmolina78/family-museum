"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  ACTIVE_FAMILY_STORAGE_KEY,
  getUserFamilyContexts,
  type ActiveFamilyContext,
} from "@/lib/family";

interface FamilyContextValue {
  context: ActiveFamilyContext | null;
  memberships: ActiveFamilyContext[];
  userId: string | null;
  userEmail: string | null;
  loading: boolean;
  error: string | null;
  selectFamily: (familyId: string) => void;
  refreshFamily: (preferredFamilyId?: string) => Promise<void>;
}

const FamilyContext = createContext<FamilyContextValue>({
  context: null,
  memberships: [],
  userId: null,
  userEmail: null,
  loading: true,
  error: null,
  selectFamily: () => {},
  refreshFamily: async () => {},
});

export function useFamily() {
  return useContext(FamilyContext);
}

export function FamilyProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [memberships, setMemberships] = useState<ActiveFamilyContext[]>([]);
  const [activeFamilyId, setActiveFamilyId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadFamilies = useCallback(
    async (preferredFamilyId?: string) => {
      if (!isSupabaseConfigured()) {
        setLoading(false);
        router.replace("/login");
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const supabase = createClient();
        const result = await getUserFamilyContexts(supabase);

        if (!result) {
          router.replace("/login");
          return;
        }

        setUserId(result.userId);
        setUserEmail(result.userEmail);
        setMemberships(result.memberships);

        const storedId =
          typeof window !== "undefined"
            ? window.localStorage.getItem(ACTIVE_FAMILY_STORAGE_KEY)
            : null;

        const targetId = preferredFamilyId ?? storedId;
        const matched = result.memberships.find(
          (m) => m.family.id === targetId
        );
        const chosen = matched ?? result.memberships[0] ?? null;

        if (chosen) {
          setActiveFamilyId(chosen.family.id);
          if (typeof window !== "undefined") {
            window.localStorage.setItem(
              ACTIVE_FAMILY_STORAGE_KEY,
              chosen.family.id
            );
          }
        } else {
          setActiveFamilyId(null);
        }
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Erro ao carregar seus museus."
        );
      } finally {
        setLoading(false);
      }
    },
    [router]
  );

  useEffect(() => {
    void loadFamilies();
  }, [loadFamilies]);

  const context =
    memberships.find((m) => m.family.id === activeFamilyId) ??
    memberships[0] ??
    null;

  // If authenticated user has no museum yet and tries to visit a museum-scoped route, guide them to /museus
  useEffect(() => {
    if (loading || !userId) return;
    if (memberships.length === 0 && pathname !== "/museus") {
      router.replace("/museus");
    }
  }, [loading, userId, memberships.length, pathname, router]);

  function selectFamily(familyId: string) {
    setActiveFamilyId(familyId);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(ACTIVE_FAMILY_STORAGE_KEY, familyId);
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

  return (
    <FamilyContext.Provider
      value={{
        context,
        memberships,
        userId,
        userEmail,
        loading,
        error,
        selectFamily,
        refreshFamily: loadFamilies,
      }}
    >
      {children}
    </FamilyContext.Provider>
  );
}
