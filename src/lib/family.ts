import type { SupabaseClient } from "@supabase/supabase-js";
import type { Family, FamilyRole } from "@/types/database";

export interface ActiveFamilyContext {
  family: Family;
  role: FamilyRole;
  displayName: string | null;
  userId: string;
  userEmail: string | null;
}

export const ACTIVE_FAMILY_STORAGE_KEY = "family-museum-active-id";

/**
 * Loads ALL museums (families) the authenticated user belongs to.
 */
export async function getUserFamilyContexts(
  supabase: SupabaseClient
): Promise<{
  userId: string;
  userEmail: string | null;
  memberships: ActiveFamilyContext[];
} | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data, error } = await supabase
    .from("family_members")
    .select(
      "role, display_name, family_id, families ( id, name, plan, storage_quota_bytes, allow_access_requests, created_by, created_at )"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(`Erro ao carregar museus: ${error.message}`);
  }

  const memberships: ActiveFamilyContext[] = [];
  for (const row of data ?? []) {
    const familyRecord = Array.isArray(row.families)
      ? row.families[0]
      : row.families;
    if (!familyRecord) continue;

    memberships.push({
      family: familyRecord as Family,
      role: row.role as FamilyRole,
      displayName: row.display_name,
      userId: user.id,
      userEmail: user.email ?? null,
    });
  }

  return {
    userId: user.id,
    userEmail: user.email ?? null,
    memberships,
  };
}
