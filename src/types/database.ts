export type FamilyRole = "owner" | "contributor" | "viewer";
export type MediaType = "photo" | "video" | "audio";
export type StorageProvider = "supabase" | "r2";

export interface Family {
  id: string;
  name: string;
  plan: string;
  storage_quota_bytes: number;
  created_by: string | null;
  created_at: string;
}

export interface FamilyMember {
  id: string;
  family_id: string;
  user_id: string;
  role: FamilyRole;
  display_name: string | null;
  created_at: string;
  families?: Family;
}

export interface Relative {
  id: string;
  family_id: string;
  name: string;
  relationship: string;
  photo_path: string | null;
  storage_provider: StorageProvider;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  photo_url?: string | null;
}

export interface ItemMedia {
  id: string;
  family_id: string;
  item_id: string;
  media_type: MediaType;
  storage_provider: StorageProvider;
  storage_path: string;
  mime_type: string | null;
  file_size_bytes: number;
  duration_seconds: number | null;
  sort_order: number;
  created_at: string;
  signed_url?: string | null;
}

export interface MemoryItem {
  id: string;
  family_id: string;
  relative_id: string | null;
  title: string;
  description: string | null;
  era_estimate: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  relative?: Relative | null;
  media?: ItemMedia[];
}

export const RELATIONSHIP_OPTIONS = [
  "Avó",
  "Avô",
  "Bisavó",
  "Bisavô",
  "Mãe",
  "Pai",
  "Tia",
  "Tio",
  "Irmã",
  "Irmão",
  "Prima",
  "Primo",
  "Outro Familiar",
] as const;
