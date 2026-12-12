"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ChatsCircle,
  PlusCircle,
  Trash,
  FloppyDisk,
  Waveform,
  UserCircle,
  X,
} from "@phosphor-icons/react";
import { createClient } from "@/lib/supabase/client";
import { useFamily } from "@/components/FamilyContext";
import { AudioRecorder } from "@/components/AudioRecorder";
import {
  MEDIA_BUCKET,
  createSignedMediaUrls,
  uploadFamilyMedia,
} from "@/lib/media";
import type { ItemStory } from "@/types/database";

interface ItemStoriesSectionProps {
  itemId: string;
}

export function ItemStoriesSection({ itemId }: ItemStoriesSectionProps) {
  const { context } = useFamily();
  const [stories, setStories] = useState<ItemStory[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const [authorName, setAuthorName] = useState(
    context?.displayName || "Membro da Família"
  );
  const [storyText, setStoryText] = useState("");
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioDuration, setAudioDuration] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (context?.displayName) {
      setAuthorName(context.displayName);
    }
  }, [context?.displayName]);

  const loadStories = useCallback(async () => {
    if (!context) return;
    setLoading(true);

    try {
      const supabase = createClient();
      const { data } = await supabase
        .from("item_stories")
        .select("*")
        .eq("item_id", itemId)
        .eq("family_id", context.family.id)
        .order("created_at", { ascending: true });

      const raw = (data ?? []) as ItemStory[];
      const audioPaths = raw
        .map((s) => s.audio_path)
        .filter((p): p is string => Boolean(p));

      const signedUrls = await createSignedMediaUrls(supabase, audioPaths);

      setStories(
        raw.map((s) => ({
          ...s,
          audio_url: s.audio_path ? signedUrls[s.audio_path] ?? null : null,
        }))
      );
    } finally {
      setLoading(false);
    }
  }, [context, itemId]);

  useEffect(() => {
    void loadStories();
  }, [loadStories]);

  async function handleSaveStory(e: React.FormEvent) {
    e.preventDefault();
    if (!context) return;

    if (!storyText.trim() && !audioBlob) {
      setError("Grave um áudio ou escreva a sua lembrança antes de salvar.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const supabase = createClient();
      let audioPath: string | null = null;
      let mimeType: string | null = null;
      let fileSizeBytes = 0;

      if (audioBlob) {
        const uploaded = await uploadFamilyMedia(
          supabase,
          context.family.id,
          "stories",
          audioBlob,
          audioBlob.type || "audio/webm"
        );
        audioPath = uploaded.storage_path;
        mimeType = uploaded.mime_type;
        fileSizeBytes = uploaded.file_size_bytes;
      }

      const { error: insertErr } = await supabase.from("item_stories").insert({
        family_id: context.family.id,
        item_id: itemId,
        author_user_id: context.userId,
        author_name: authorName.trim() || "Membro da Família",
        story_text: storyText.trim() || null,
        audio_path: audioPath,
        storage_provider: "supabase",
        mime_type: mimeType,
        file_size_bytes: fileSizeBytes,
        duration_seconds: audioBlob ? audioDuration || null : null,
      });

      if (insertErr) throw insertErr;

      setStoryText("");
      setAudioBlob(null);
      setAudioDuration(0);
      setShowForm(false);
      await loadStories();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao salvar sua história."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteStory(story: ItemStory) {
    const confirmed = window.confirm("Deseja apagar esta história?");
    if (!confirmed) return;

    const supabase = createClient();
    if (story.audio_path) {
      await supabase.storage.from(MEDIA_BUCKET).remove([story.audio_path]);
    }
    await supabase.from("item_stories").delete().eq("id", story.id);
    await loadStories();
  }

  if (!context) return null;

  return (
    <section className="rounded-[24px] bg-surface border border-border p-6 sm:p-8 shadow-[var(--shadow-album)] space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-on-surface">
            <ChatsCircle size={26} weight="fill" className="text-primary" />
            <h2 className="text-2xl font-semibold">
              Histórias da Família ({stories.length})
            </h2>
          </div>
          <p className="text-base text-on-surface-muted">
            Cada membro da família pode contar a sua lembrança com esta peça —
            em áudio ou por escrito.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowForm((v) => !v);
            setError(null);
          }}
          className="h-14 px-5 rounded-[16px] bg-primary hover:bg-primary-hover text-on-primary font-bold text-base inline-flex items-center justify-center gap-2 transition cursor-pointer shrink-0 whitespace-nowrap"
        >
          {showForm ? (
            <>
              <X size={20} weight="bold" />
              <span>Fechar</span>
            </>
          ) : (
            <>
              <PlusCircle size={22} weight="fill" />
              <span>Contar minha história</span>
            </>
          )}
        </button>
      </div>

      {/* Add Collective Story Form */}
      {showForm && (
        <form
          onSubmit={handleSaveStory}
          className="rounded-[20px] bg-background border-[1.5px] border-primary/40 p-5 space-y-5"
        >
          <div className="space-y-1.5">
            <label
              htmlFor="story-author"
              className="block text-base font-bold text-on-surface"
            >
              Quem está contando esta história?
            </label>
            <input
              id="story-author"
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="Ex.: Primo Carlos, Tia Ana..."
              required
              className="w-full h-13 px-4 rounded-[14px] bg-surface border-[1.5px] border-border text-base text-on-surface"
            />
          </div>

          <AudioRecorder
            audioBlob={audioBlob}
            audioDuration={audioDuration}
            onAudioReady={(blob, duration) => {
              setAudioBlob(blob);
              setAudioDuration(duration);
            }}
          />

          <div className="space-y-1.5">
            <label
              htmlFor="story-text"
              className="block text-base font-bold text-on-surface"
            >
              Ou escreva sua lembrança (opcional se gravou áudio)
            </label>
            <textarea
              id="story-text"
              rows={3}
              value={storyText}
              onChange={(e) => setStoryText(e.target.value)}
              placeholder="Ex.: Uma vez derrubei café nesse rádio e o vô ficou bravo..."
              className="w-full p-4 rounded-[14px] bg-surface border-[1.5px] border-border text-base text-on-surface placeholder:text-on-surface-muted/60"
            />
          </div>

          {error && (
            <p className="rounded-[12px] bg-recording/10 border border-recording/30 px-4 py-3 text-base font-bold text-recording">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto h-14 px-7 rounded-[14px] bg-primary hover:bg-primary-hover text-on-primary font-bold text-lg inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
          >
            <FloppyDisk size={22} weight="fill" />
            <span>{saving ? "Guardando história..." : "Guardar minha história"}</span>
          </button>
        </form>
      )}

      {/* Stories List */}
      {loading ? (
        <div className="h-24 rounded-[16px] bg-surface-muted animate-pulse" />
      ) : stories.length === 0 ? (
        <p className="text-base text-on-surface-muted bg-background rounded-[16px] p-5 border border-border">
          Ainda não há relatos extras nesta peça. Seja o primeiro membro da
          família a contar uma memória sobre ela!
        </p>
      ) : (
        <div className="space-y-4">
          {stories.map((story) => {
            const canDelete =
              context.role === "owner" ||
              story.author_user_id === context.userId;

            return (
              <div
                key={story.id}
                className="rounded-[18px] bg-background border border-border p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <UserCircle
                      size={32}
                      weight="fill"
                      className="text-secondary shrink-0"
                    />
                    <div>
                      <p className="font-bold text-base text-on-surface leading-tight">
                        {story.author_name}
                      </p>
                      <p className="text-xs text-on-surface-muted">
                        {new Date(story.created_at).toLocaleDateString("pt-BR", {
                          day: "2-digit",
                          month: "long",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                  </div>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDeleteStory(story)}
                      aria-label="Apagar história"
                      className="h-10 w-10 rounded-[10px] border border-recording/30 bg-recording/10 text-recording flex items-center justify-center cursor-pointer"
                    >
                      <Trash size={18} weight="bold" />
                    </button>
                  )}
                </div>

                {story.audio_url && (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-sm font-bold text-primary inline-flex items-center gap-1.5">
                      <Waveform size={18} weight="bold" />
                      <span>Relato em áudio</span>
                    </p>
                    <audio controls src={story.audio_url} />
                  </div>
                )}

                {story.story_text && (
                  <p className="text-lg text-on-surface leading-relaxed whitespace-pre-wrap">
                    {story.story_text}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
