"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  Images,
  VideoCamera,
  Trash,
  ArrowRight,
  ArrowLeft,
  CheckCircle,
  UserPlus,
  Question,
  FloppyDisk,
  Sparkle,
} from "@phosphor-icons/react";
import { createClient } from "@/lib/supabase/client";
import { useFamily } from "@/components/FamilyContext";
import { AudioRecorder } from "@/components/AudioRecorder";
import { RelativeAvatar } from "@/components/RelativeAvatar";
import { RelativeFormModal } from "@/components/RelativeFormModal";
import {
  MAX_VIDEO_BYTES,
  compressImageFile,
  createSignedMediaUrls,
  formatBytes,
  uploadFamilyMedia,
} from "@/lib/media";
import type { Relative } from "@/types/database";

interface PendingMedia {
  id: string;
  type: "photo" | "video";
  file: File;
  previewUrl: string;
}

export default function NovaLembrancaPage() {
  const { context } = useFamily();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Photos & Videos
  const [mediaList, setMediaList] = useState<PendingMedia[]>([]);
  const [mediaWarning, setMediaWarning] = useState<string | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  // Step 2: Audio & optional title
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioDuration, setAudioDuration] = useState(0);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  // Step 3: Relative picker
  const [relatives, setRelatives] = useState<Relative[]>([]);
  const [selectedRelativeId, setSelectedRelativeId] = useState<string | null>(
    null
  );
  const [showRelativeModal, setShowRelativeModal] = useState(false);

  // Submission state
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedItemId, setSavedItemId] = useState<string | null>(null);

  const loadRelatives = useCallback(async () => {
    if (!context) return;
    const supabase = createClient();
    const { data } = await supabase
      .from("relatives")
      .select("*")
      .eq("family_id", context.family.id)
      .order("name", { ascending: true });

    if (!data) return;
    const paths = data
      .map((r) => r.photo_path)
      .filter((p): p is string => Boolean(p));
    const urlMap = await createSignedMediaUrls(supabase, paths);

    setRelatives(
      data.map((r) => ({
        ...(r as Relative),
        photo_url: r.photo_path ? urlMap[r.photo_path] ?? null : null,
      }))
    );
  }, [context]);

  useEffect(() => {
    void loadRelatives();
  }, [loadRelatives]);

  function handleAddPhotos(files: FileList | null) {
    if (!files || files.length === 0) return;
    setMediaWarning(null);
    const added: PendingMedia[] = Array.from(files).map((file) => ({
      id: crypto.randomUUID(),
      type: "photo",
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setMediaList((prev) => [...prev, ...added]);
  }

  function handleAddVideo(files: FileList | null) {
    if (!files || files.length === 0) return;
    setMediaWarning(null);
    const file = files[0];
    if (file.size > MAX_VIDEO_BYTES) {
      setMediaWarning(
        `Esse vídeo tem ${formatBytes(file.size)} e é muito grande para o plano gratuito (máximo 45 MB). Tente gravar um vídeo mais curtinho de até 1 minuto.`
      );
      return;
    }
    setMediaList((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        type: "video",
        file,
        previewUrl: URL.createObjectURL(file),
      },
    ]);
  }

  function removeMedia(id: string) {
    setMediaList((prev) => {
      const target = prev.find((m) => m.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((m) => m.id !== id);
    });
  }

  async function handleSaveMemory() {
    if (!context) return;

    if (mediaList.length === 0 && !audioBlob && !title.trim()) {
      setSaveError(
        "Adicione pelo menos uma foto, vídeo ou áudio antes de guardar."
      );
      return;
    }

    setSaving(true);
    setSaveError(null);
    setSaveStatus("Criando registro da lembrança...");

    try {
      const supabase = createClient();
      const selectedRelative = relatives.find(
        (r) => r.id === selectedRelativeId
      );
      const fallbackTitle = selectedRelative
        ? `Lembrança de ${selectedRelative.name}`
        : `Lembrança de ${new Date().toLocaleDateString("pt-BR")}`;

      const { data: item, error: itemError } = await supabase
        .from("items")
        .insert({
          family_id: context.family.id,
          relative_id: selectedRelativeId,
          title: title.trim() || fallbackTitle,
          description: description.trim() || null,
          created_by: context.userId,
        })
        .select("id")
        .single();

      if (itemError || !item) {
        throw new Error(itemError?.message ?? "Erro ao criar lembrança.");
      }

      let sortOrder = 0;

      // Upload photos & videos
      for (const media of mediaList) {
        setSaveStatus(
          media.type === "photo"
            ? `Guardando foto ${sortOrder + 1}...`
            : "Guardando vídeo (pode levar alguns segundos)..."
        );

        const payload =
          media.type === "photo"
            ? await compressImageFile(media.file)
            : media.file;

        const uploaded = await uploadFamilyMedia(
          supabase,
          context.family.id,
          media.type === "photo" ? "photos" : "videos",
          payload,
          media.type === "photo" ? "image/jpeg" : media.file.type
        );

        const { error: mediaErr } = await supabase.from("item_media").insert({
          family_id: context.family.id,
          item_id: item.id,
          media_type: media.type,
          storage_provider: uploaded.storage_provider,
          storage_path: uploaded.storage_path,
          mime_type: uploaded.mime_type,
          file_size_bytes: uploaded.file_size_bytes,
          sort_order: sortOrder++,
        });

        if (mediaErr) throw mediaErr;
      }

      // Upload audio story
      if (audioBlob) {
        setSaveStatus("Guardando o áudio da sua história...");
        const uploadedAudio = await uploadFamilyMedia(
          supabase,
          context.family.id,
          "audios",
          audioBlob,
          audioBlob.type || "audio/webm"
        );

        const { error: audioErr } = await supabase.from("item_media").insert({
          family_id: context.family.id,
          item_id: item.id,
          media_type: "audio",
          storage_provider: uploadedAudio.storage_provider,
          storage_path: uploadedAudio.storage_path,
          mime_type: uploadedAudio.mime_type,
          file_size_bytes: uploadedAudio.file_size_bytes,
          duration_seconds: audioDuration || null,
          sort_order: sortOrder++,
        });

        if (audioErr) throw audioErr;
      }

      setSavedItemId(item.id);
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : "Não foi possível guardar a lembrança. Tente novamente."
      );
    } finally {
      setSaving(false);
      setSaveStatus("");
    }
  }

  function resetWizard() {
    mediaList.forEach((m) => URL.revokeObjectURL(m.previewUrl));
    setMediaList([]);
    setAudioBlob(null);
    setAudioDuration(0);
    setTitle("");
    setDescription("");
    setSelectedRelativeId(null);
    setSavedItemId(null);
    setSaveError(null);
    setStep(1);
  }

  if (savedItemId) {
    return (
      <div className="max-w-lg mx-auto py-8">
        <div className="rounded-[24px] bg-surface border border-border p-8 text-center shadow-[var(--shadow-album-lg)] space-y-6">
          <div className="mx-auto h-20 w-20 rounded-full bg-success/15 text-success flex items-center justify-center">
            <CheckCircle size={48} weight="fill" />
          </div>
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold text-on-surface">
              Lembrança guardada!
            </h1>
            <p className="text-lg text-on-surface-muted">
              Essa memória já está protegida no acervo da família para sempre.
            </p>
          </div>
          <div className="space-y-3 pt-2">
            <button
              type="button"
              onClick={resetWizard}
              className="w-full h-[60px] rounded-[16px] bg-primary hover:bg-primary-hover text-on-primary font-bold text-lg flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Sparkle size={24} weight="fill" />
              <span>Guardar Outra Lembrança</span>
            </button>
            <Link
              href={`/museu/${savedItemId}`}
              className="w-full h-[56px] rounded-[16px] bg-secondary hover:bg-secondary-hover text-on-secondary font-bold text-lg flex items-center justify-center gap-2 transition"
            >
              <span>Ver Lembrança Guardada</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto space-y-6">
      {/* Step Progress Header */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl sm:text-3xl font-semibold text-on-surface">
            Guardar Nova Lembrança
          </h1>
          <span className="px-3.5 py-1 rounded-full bg-surface-muted border border-border text-sm font-bold text-on-surface">
            Passo {step} de 3
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={`h-2.5 rounded-full transition-colors ${
                s <= step ? "bg-primary" : "bg-surface-muted"
              }`}
            />
          ))}
        </div>
      </div>

      {/* STEP 1: PHOTO OR VIDEO */}
      {step === 1 && (
        <section className="space-y-5">
          <div className="rounded-[22px] bg-surface border border-border p-6 shadow-[var(--shadow-album)] space-y-4">
            <h2 className="text-xl sm:text-2xl font-semibold text-on-surface">
              1. Fotografe ou filme a peça
            </h2>
            <p className="text-base text-on-surface-muted">
              Você pode tirar uma ou várias fotos, ou fazer um vídeo curtinho
              mostrando os detalhes.
            </p>

            {/* Hidden Native Inputs */}
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => {
                handleAddPhotos(e.target.files);
                e.target.value = "";
              }}
              className="hidden"
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => {
                handleAddPhotos(e.target.files);
                e.target.value = "";
              }}
              className="hidden"
            />
            <input
              ref={videoInputRef}
              type="file"
              accept="video/*"
              capture="environment"
              onChange={(e) => {
                handleAddVideo(e.target.files);
                e.target.value = "";
              }}
              className="hidden"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="h-[68px] rounded-[16px] bg-primary hover:bg-primary-hover active:scale-[0.98] text-on-primary font-bold text-lg flex items-center justify-center gap-3 transition cursor-pointer"
              >
                <Camera size={28} weight="fill" />
                <span>Tirar Foto</span>
              </button>

              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                className="h-[68px] rounded-[16px] bg-secondary hover:bg-secondary-hover active:scale-[0.98] text-on-secondary font-bold text-lg flex items-center justify-center gap-3 transition cursor-pointer"
              >
                <VideoCamera size={28} weight="fill" />
                <span>Gravar Vídeo</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              className="w-full h-14 rounded-[16px] bg-background hover:bg-surface-muted border-[1.5px] border-border text-on-surface font-bold text-base flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Images size={22} weight="bold" className="text-primary" />
              <span>Escolher foto já salva no celular</span>
            </button>

            <p className="text-sm text-on-surface-muted bg-warning-bg/70 rounded-[12px] px-4 py-2.5">
              Dica: vídeos curtinhos (até 1 minuto) enviam mais rápido e cabem
              muito mais lembranças no museu.
            </p>

            {mediaWarning && (
              <p className="rounded-[12px] bg-recording/10 border border-recording/30 px-4 py-3 text-base font-bold text-recording">
                {mediaWarning}
              </p>
            )}
          </div>

          {/* Selected Media Previews */}
          {mediaList.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              {mediaList.map((m) => (
                <div
                  key={m.id}
                  className="relative rounded-[18px] overflow-hidden border border-border bg-surface aspect-square"
                >
                  {m.type === "photo" ? (
                    <img
                      src={m.previewUrl}
                      alt="Prévia da lembrança"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <video
                      src={m.previewUrl}
                      controls
                      className="h-full w-full object-cover bg-on-surface"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => removeMedia(m.id)}
                    aria-label="Remover mídia"
                    className="absolute top-2.5 right-2.5 h-10 w-10 rounded-full bg-recording text-on-recording flex items-center justify-center shadow-md cursor-pointer"
                  >
                    <Trash size={20} weight="bold" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => setStep(2)}
            className="w-full h-[60px] rounded-[16px] bg-primary hover:bg-primary-hover active:scale-[0.98] text-on-primary font-bold text-lg flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <span>
              {mediaList.length > 0
                ? "Continuar para o Áudio"
                : "Pular foto e ir para o Áudio"}
            </span>
            <ArrowRight size={24} weight="bold" />
          </button>
        </section>
      )}

      {/* STEP 2: AUDIO STORY + OPTIONAL TITLE */}
      {step === 2 && (
        <section className="space-y-5">
          <AudioRecorder
            audioBlob={audioBlob}
            audioDuration={audioDuration}
            onAudioReady={(blob, duration) => {
              setAudioBlob(blob);
              setAudioDuration(duration);
            }}
          />

          {/* Optional Text Fields (Zero mandatory typing for elderly) */}
          <div className="rounded-[20px] bg-surface border border-border p-5 space-y-4">
            <p className="text-base font-bold text-on-surface-muted">
              Se quiser escrever algo (não é obrigatório):
            </p>

            <div className="space-y-1.5">
              <label
                htmlFor="item-title"
                className="block text-base font-bold text-on-surface"
              >
                Nome da peça (opcional)
              </label>
              <input
                id="item-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Rádio de pilha, Prato antigo..."
                className="w-full h-14 px-4 rounded-[14px] bg-background border-[1.5px] border-border text-lg text-on-surface placeholder:text-on-surface-muted/60"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="item-desc"
                className="block text-base font-bold text-on-surface"
              >
                Anotação extra (opcional)
              </label>
              <textarea
                id="item-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Pode deixar em branco se já contou no áudio"
                className="w-full p-4 rounded-[14px] bg-background border-[1.5px] border-border text-base text-on-surface placeholder:text-on-surface-muted/60"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="h-[58px] rounded-[16px] bg-surface border border-border hover:bg-surface-muted text-on-surface font-bold text-lg flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <ArrowLeft size={22} weight="bold" />
              <span>Voltar</span>
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="h-[58px] rounded-[16px] bg-primary hover:bg-primary-hover text-on-primary font-bold text-lg flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <span>Escolher Dono</span>
              <ArrowRight size={22} weight="bold" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 3: PICK RELATIVE BY FACE PHOTO */}
      {step === 3 && (
        <section className="space-y-5">
          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-semibold text-on-surface">
              3. De quem era esta lembrança?
            </h2>
            <p className="text-base text-on-surface-muted">
              Toque na foto da pessoa. Se não lembrar agora, pode salvar assim
              mesmo.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {relatives.map((relative) => (
              <RelativeAvatar
                key={relative.id}
                relative={relative}
                selected={selectedRelativeId === relative.id}
                onClick={() => setSelectedRelativeId(relative.id)}
              />
            ))}

            {/* Escape option: Don't remember */}
            <button
              type="button"
              onClick={() => setSelectedRelativeId(null)}
              className={`flex flex-col items-center justify-center gap-2.5 p-4 rounded-[20px] border-2 text-center transition cursor-pointer min-h-[168px] ${
                selectedRelativeId === null
                  ? "bg-secondary/10 border-secondary"
                  : "bg-surface border-border hover:border-secondary/50"
              }`}
            >
              <div className="h-20 w-20 rounded-full bg-surface-muted flex items-center justify-center text-secondary">
                <Question size={38} weight="bold" />
              </div>
              <p className="font-bold text-base text-on-surface leading-tight">
                Não lembro / Vários
              </p>
            </button>

            {/* Quick Add Relative */}
            <button
              type="button"
              onClick={() => setShowRelativeModal(true)}
              className="flex flex-col items-center justify-center gap-2.5 p-4 rounded-[20px] border-2 border-dashed border-primary/60 bg-primary/5 hover:bg-primary/10 text-center transition cursor-pointer min-h-[168px]"
            >
              <div className="h-20 w-20 rounded-full bg-primary/15 flex items-center justify-center text-primary">
                <UserPlus size={36} weight="bold" />
              </div>
              <p className="font-bold text-base text-primary leading-tight">
                + Novo Familiar
              </p>
            </button>
          </div>

          {saveError && (
            <p className="rounded-[14px] bg-recording/10 border border-recording/30 px-4 py-3 text-base font-bold text-recording">
              {saveError}
            </p>
          )}

          {saving && saveStatus && (
            <p className="rounded-[14px] bg-warning-bg px-4 py-3 text-base font-bold text-warning-text text-center">
              {saveStatus}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => setStep(2)}
              className="h-[58px] rounded-[16px] bg-surface border border-border hover:bg-surface-muted text-on-surface font-bold text-lg flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
            >
              <ArrowLeft size={22} weight="bold" />
              <span>Voltar</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveMemory}
              className="h-[62px] rounded-[16px] bg-primary hover:bg-primary-hover active:scale-[0.98] text-on-primary font-bold text-lg flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
            >
              <FloppyDisk size={24} weight="fill" />
              <span>{saving ? "Guardando..." : "Guardar Lembrança"}</span>
            </button>
          </div>
        </section>
      )}

      {context && (
        <RelativeFormModal
          open={showRelativeModal}
          familyId={context.family.id}
          userId={context.userId}
          onClose={() => setShowRelativeModal(false)}
          onSaved={(newRelative) => {
            setRelatives((prev) =>
              [...prev, newRelative].sort((a, b) =>
                a.name.localeCompare(b.name)
              )
            );
            setSelectedRelativeId(newRelative.id);
          }}
        />
      )}
    </div>
  );
}
