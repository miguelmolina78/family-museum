import type { SupabaseClient } from "@supabase/supabase-js";
import type { Family, FamilyRole } from "@/types/database";

export interface ActiveFamilyContext {
  family: Family;
  role: FamilyRole;
  displayName: string | null;
  userId: string;
  userEmail: string | null;
}

/**
 * Loads the authenticated user's primary family context.
 * Returns null if the user has not created/joined a family yet.
 */
export async function getActiveFamilyContext(
  supabase: SupabaseClient
): Promise<ActiveFamilyContext | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data, error } = await supabase
    .from("family_members")
    .select(
      "role, display_name, family_id, families ( id, name, plan, storage_quota_bytes, created_by, created_at )"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error || !data || !data.families) {
    return null;
  }

  const familyRecord = Array.isArray(data.families)
    ? data.families[0]
    : data.families;

  if (!familyRecord) return null;

  return {
    family: familyRecord as Family,
    role: data.role as FamilyRole,
    displayName: data.display_name,
    userId: user.id,
    userEmail: user.email ?? null,
  };
}
