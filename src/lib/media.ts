import type { SupabaseClient } from "@supabase/supabase-js";
import type { StorageProvider } from "@/types/database";

export const MEDIA_BUCKET = "museum-media";
export const MAX_VIDEO_BYTES = 45 * 1024 * 1024; // 45 MB safeguard for 1 GB free tier

/**
 * Compresses an image client-side using Canvas so each photo stays ~150-300 KB
 * instead of 4-8 MB, making the 1 GB Supabase Free Tier hold thousands of photos.
 */
export async function compressImageFile(
  file: File,
  maxDimension = 1600,
  quality = 0.82
): Promise<Blob> {
  if (!file.type.startsWith("image/")) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;

      if (width > maxDimension || height > maxDimension) {
        if (width >= height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");

      if (!ctx) {
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => resolve(blob ?? file),
        "image/jpeg",
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

function getExtensionFromMime(mimeType: string, fallback: string): string {
  if (mimeType.includes("jpeg") || mimeType.includes("jpg")) return "jpg";
  if (mimeType.includes("png")) return "png";
  if (mimeType.includes("webp")) return "webp";
  if (mimeType.includes("mp4")) return "mp4";
  if (mimeType.includes("quicktime")) return "mov";
  if (mimeType.includes("webm")) return "webm";
  if (mimeType.includes("ogg")) return "ogg";
  if (mimeType.includes("mpeg")) return "mp3";
  return fallback;
}

export interface UploadMediaResult {
  storage_provider: StorageProvider;
  storage_path: string;
  mime_type: string;
  file_size_bytes: number;
}

/**
 * Decoupled upload helper. Today writes to Supabase Storage under {familyId}/{folder}/.
 * Tomorrow can route to Cloudflare R2 without changing calling components.
 */
export async function uploadFamilyMedia(
  supabase: SupabaseClient,
  familyId: string,
  folder: "relatives" | "photos" | "videos" | "audios" | "stories",
  blob: Blob,
  mimeType?: string
): Promise<UploadMediaResult> {
  const resolvedMime = mimeType || blob.type || "application/octet-stream";
  const defaultExt =
    folder === "audios" || folder === "stories"
      ? "webm"
      : folder === "videos"
      ? "mp4"
      : "jpg";
  const ext = getExtensionFromMime(resolvedMime, defaultExt);
  const fileName = `${crypto.randomUUID()}.${ext}`;
  const storagePath = `${familyId}/${folder}/${fileName}`;

  const { error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(storagePath, blob, {
      contentType: resolvedMime,
      upsert: false,
    });

  if (error) {
    throw new Error(`Não foi possível enviar o arquivo: ${error.message}`);
  }

  return {
    storage_provider: "supabase",
    storage_path: storagePath,
    mime_type: resolvedMime,
    file_size_bytes: blob.size,
  };
}

/**
 * Batch-creates temporary signed URLs for private family media.
 */
export async function createSignedMediaUrls(
  supabase: SupabaseClient,
  paths: string[],
  expiresInSeconds = 3600
): Promise<Record<string, string>> {
  const uniquePaths = Array.from(new Set(paths.filter(Boolean)));
  if (uniquePaths.length === 0) return {};

  const { data, error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .createSignedUrls(uniquePaths, expiresInSeconds);

  if (error || !data) {
    return {};
  }

  const map: Record<string, string> = {};
  for (const entry of data) {
    if (entry.path && entry.signedUrl) {
      map[entry.path] = entry.signedUrl;
    }
  }
  return map;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
