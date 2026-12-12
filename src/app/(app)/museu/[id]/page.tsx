"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  PencilSimple,
  Trash,
  Check,
  X,
  User,
  Waveform,
  CalendarBlank,
} from "@phosphor-icons/react";
import { createClient } from "@/lib/supabase/client";
import { useFamily } from "@/components/FamilyContext";
import { ItemStoriesSection } from "@/components/ItemStoriesSection";
import { MEDIA_BUCKET, createSignedMediaUrls } from "@/lib/media";
import type { ItemMedia, MemoryItem, Relative } from "@/types/database";

export default function MemoryDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { context } = useFamily();

  const [item, setItem] = useState<MemoryItem | null>(null);
  const [relatives, setRelatives] = useState<Relative[]>([]);
  const [loading, setLoading] = useState(true);

  // Edit mode (desktop/family curation)
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [eraEstimate, setEraEstimate] = useState("");
  const [relativeId, setRelativeId] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadItem = useCallback(async () => {
    if (!context || !params.id) return;
    setLoading(true);

    try {
      const supabase = createClient();

      const [itemRes, mediaRes, relsRes] = await Promise.all([
        supabase
          .from("items")
          .select("*")
          .eq("id", params.id)
          .eq("family_id", context.family.id)
          .maybeSingle(),
        supabase
          .from("item_media")
          .select("*")
          .eq("item_id", params.id)
          .order("sort_order", { ascending: true }),
        supabase
          .from("relatives")
          .select("*")
          .eq("family_id", context.family.id)
          .order("name", { ascending: true }),
      ]);

      if (!itemRes.data) {
        setItem(null);
        return;
      }

      const rawItem = itemRes.data as MemoryItem;
      const rawMedia = (mediaRes.data ?? []) as ItemMedia[];
      const rawRels = (relsRes.data ?? []) as Relative[];

      const paths = [
        ...rawMedia.map((m) => m.storage_path),
        ...rawRels
          .map((r) => r.photo_path)
          .filter((p): p is string => Boolean(p)),
      ];

      const signedUrls = await createSignedMediaUrls(supabase, paths);

      const enrichedRels = rawRels.map((r) => ({
        ...r,
        photo_url: r.photo_path ? signedUrls[r.photo_path] ?? null : null,
      }));

      const matchedRel =
        enrichedRels.find((r) => r.id === rawItem.relative_id) ?? null;

      const enrichedMedia = rawMedia.map((m) => ({
        ...m,
        signed_url: signedUrls[m.storage_path] ?? null,
      }));

      setRelatives(enrichedRels);
      setItem({
        ...rawItem,
        relative: matchedRel,
        media: enrichedMedia,
      });

      setTitle(rawItem.title);
      setDescription(rawItem.description ?? "");
      setEraEstimate(rawItem.era_estimate ?? "");
      setRelativeId(rawItem.relative_id ?? "");
    } finally {
      setLoading(false);
    }
  }, [context, params.id]);

  useEffect(() => {
    void loadItem();
  }, [loadItem]);

  async function handleSaveEdits(e: React.FormEvent) {
    e.preventDefault();
    if (!item) return;

    setSaving(true);
    setError(null);

    try {
      const supabase = createClient();
      const { error: updateErr } = await supabase
        .from("items")
        .update({
          title: title.trim() || "Lembrança da Família",
          description: description.trim() || null,
          era_estimate: eraEstimate.trim() || null,
          relative_id: relativeId || null,
        })
        .eq("id", item.id);

      if (updateErr) throw updateErr;

      setEditing(false);
      await loadItem();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao salvar alterações."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteItem() {
    if (!item) return;
    const confirmed = window.confirm(
      "Tem certeza que deseja apagar esta lembrança e todas as fotos/áudios dela? Essa ação não pode ser desfeita."
    );
    if (!confirmed) return;

    setDeleting(true);
    try {
      const supabase = createClient();
      const paths = (item.media ?? []).map((m) => m.storage_path).filter(Boolean);
      if (paths.length > 0) {
        await supabase.storage.from(MEDIA_BUCKET).remove(paths);
      }
      await supabase.from("items").delete().eq("id", item.id);
      router.replace("/museu");
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto space-y-5 animate-pulse">
        <div className="h-10 w-36 rounded-lg bg-surface-muted" />
        <div className="h-80 rounded-[24px] bg-surface-muted" />
        <div className="h-32 rounded-[24px] bg-surface-muted" />
      </div>
    );
  }

  if (!item) {
    return (
      <div className="max-w-lg mx-auto rounded-[24px] bg-surface border border-border p-8 text-center space-y-4">
        <h1 className="text-2xl font-semibold text-on-surface">
          Lembrança não encontrada
        </h1>
        <Link
          href="/museu"
          className="inline-flex h-14 px-6 rounded-[14px] bg-primary text-on-primary font-bold items-center gap-2"
        >
          <ArrowLeft size={20} weight="bold" />
          <span>Voltar ao Museu</span>
        </Link>
      </div>
    );
  }

  const photos = (item.media ?? []).filter((m) => m.media_type === "photo");
  const videos = (item.media ?? []).filter((m) => m.media_type === "video");
  const audios = (item.media ?? []).filter((m) => m.media_type === "audio");

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/museu"
          className="h-12 px-4 rounded-[14px] bg-surface border border-border hover:bg-surface-muted font-bold text-base text-on-surface inline-flex items-center gap-2 transition"
        >
          <ArrowLeft size={20} weight="bold" />
          <span>Voltar</span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="h-12 px-4 rounded-[14px] bg-secondary hover:bg-secondary-hover text-on-secondary font-bold text-base inline-flex items-center gap-2 transition cursor-pointer"
          >
            {editing ? (
              <>
                <X size={20} weight="bold" />
                <span>Cancelar</span>
              </>
            ) : (
              <>
                <PencilSimple size={20} weight="bold" />
                <span>Organizar</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={deleting}
            onClick={handleDeleteItem}
            className="h-12 w-12 rounded-[14px] border border-recording/30 bg-recording/10 hover:bg-recording/20 text-recording flex items-center justify-center transition cursor-pointer disabled:opacity-60"
            title="Apagar lembrança"
            aria-label="Apagar lembrança"
          >
            <Trash size={20} weight="bold" />
          </button>
        </div>
      </div>

      {/* Main Content Card */}
      <article className="rounded-[24px] bg-surface border border-border p-6 sm:p-8 shadow-[var(--shadow-album)] space-y-6">
        {editing ? (
          <form onSubmit={handleSaveEdits} className="space-y-4">
            <h2 className="text-2xl font-semibold text-on-surface">
              Organizar detalhes da lembrança
            </h2>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-title"
                className="block text-base font-bold text-on-surface"
              >
                Nome da peça
              </label>
              <input
                id="edit-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full h-14 px-4 rounded-[14px] bg-background border-[1.5px] border-border text-lg text-on-surface"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="edit-relative"
                  className="block text-base font-bold text-on-surface"
                >
                  Dono da peça (Familiar)
                </label>
                <select
                  id="edit-relative"
                  value={relativeId}
                  onChange={(e) => setRelativeId(e.target.value)}
                  className="w-full h-14 px-4 rounded-[14px] bg-background border-[1.5px] border-border text-base text-on-surface"
                >
                  <option value="">Sem dono definido</option>
                  {relatives.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.relationship})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="edit-era"
                  className="block text-base font-bold text-on-surface"
                >
                  Época aproximada (opcional)
                </label>
                <input
                  id="edit-era"
                  type="text"
                  value={eraEstimate}
                  onChange={(e) => setEraEstimate(e.target.value)}
                  placeholder="Ex.: Anos 1960, 1982..."
                  className="w-full h-14 px-4 rounded-[14px] bg-background border-[1.5px] border-border text-base text-on-surface"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-desc"
                className="block text-base font-bold text-on-surface"
              >
                História escrita / Transcrição (opcional)
              </label>
              <textarea
                id="edit-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Anote detalhes da história contada no áudio..."
                className="w-full p-4 rounded-[14px] bg-background border-[1.5px] border-border text-base text-on-surface"
              />
            </div>

            {error && (
              <p className="rounded-[12px] bg-recording/10 px-4 py-3 text-base font-bold text-recording">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="h-14 px-6 rounded-[14px] bg-primary hover:bg-primary-hover text-on-primary font-bold text-lg inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Check size={22} weight="bold" />
              <span>{saving ? "Salvando..." : "Salvar Alterações"}</span>
            </button>
          </form>
        ) : (
          <>
            <div className="space-y-3">
              <h1 className="text-3xl sm:text-4xl font-semibold text-on-surface leading-tight">
                {item.title}
              </h1>

              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center gap-2.5 pr-4 pl-2 py-1.5 rounded-full bg-background border border-border">
                  <div className="h-10 w-10 rounded-full overflow-hidden bg-surface-muted flex items-center justify-center border border-border">
                    {item.relative?.photo_url ? (
                      <img
                        src={item.relative.photo_url}
                        alt={item.relative.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <User size={20} className="text-on-surface-muted" />
                    )}
                  </div>
                  <div className="leading-tight">
                    <p className="text-base font-bold text-on-surface">
                      {item.relative ? item.relative.name : "Dono a definir"}
                    </p>
                    {item.relative && (
                      <p className="text-xs text-on-surface-muted">
                        {item.relative.relationship}
                      </p>
                    )}
                  </div>
                </div>

                {item.era_estimate && (
                  <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-warning-bg text-warning-text text-sm font-bold">
                    <CalendarBlank size={18} weight="bold" />
                    {item.era_estimate}
                  </span>
                )}
              </div>
            </div>

            {/* Audio Stories — Front and Center */}
            {audios.length > 0 && (
              <div className="rounded-[20px] bg-background border border-border p-5 space-y-3">
                <div className="flex items-center gap-2 text-primary font-bold text-lg">
                  <Waveform size={24} weight="bold" />
                  <span>História contada em áudio</span>
                </div>
                {audios.map((audio) =>
                  audio.signed_url ? (
                    <audio key={audio.id} controls src={audio.signed_url} />
                  ) : null
                )}
              </div>
            )}

            {/* Description */}
            {item.description && (
              <p className="text-lg text-on-surface leading-relaxed whitespace-pre-wrap">
                {item.description}
              </p>
            )}
          </>
        )}

        {/* Photos */}
        {photos.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            {photos.map((photo) =>
              photo.signed_url ? (
                <a
                  key={photo.id}
                  href={photo.signed_url}
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded-[18px] overflow-hidden border border-border bg-surface-muted"
                >
                  <img
                    src={photo.signed_url}
                    alt={item.title}
                    className="w-full h-auto object-cover"
                  />
                </a>
              ) : null
            )}
          </div>
        )}

        {/* Videos */}
        {videos.length > 0 && (
          <div className="space-y-4 pt-2">
            {videos.map((video) =>
              video.signed_url ? (
                <video
                  key={video.id}
                  controls
                  playsInline
                  src={video.signed_url}
                  className="w-full rounded-[18px] border border-border bg-on-surface max-h-[520px]"
                />
              ) : null
            )}
          </div>
        )}
      </article>

      {/* Collective Family Stories Section */}
      <ItemStoriesSection itemId={item.id} />
    </div>
  );
}
