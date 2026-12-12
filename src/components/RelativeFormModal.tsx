"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, X, Check, User } from "@phosphor-icons/react";
import { createClient } from "@/lib/supabase/client";
import { compressImageFile, uploadFamilyMedia } from "@/lib/media";
import { RELATIONSHIP_OPTIONS, type Relative } from "@/types/database";

interface RelativeFormModalProps {
  open: boolean;
  familyId: string;
  userId: string;
  editingRelative?: Relative | null;
  onClose: () => void;
  onSaved: (relative: Relative) => void;
}

export function RelativeFormModal({
  open,
  familyId,
  userId,
  editingRelative = null,
  onClose,
  onSaved,
}: RelativeFormModalProps) {
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState<string>("Tio");
  const [notes, setNotes] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(editingRelative?.name ?? "");
    setRelationship(editingRelative?.relationship ?? "Tio");
    setNotes(editingRelative?.notes ?? "");
    setPhotoFile(null);
    setPhotoPreview(editingRelative?.photo_url ?? null);
    setError(null);
  }, [open, editingRelative]);

  useEffect(() => {
    if (!photoFile) return;
    const url = URL.createObjectURL(photoFile);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photoFile]);

  if (!open) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Digite o nome ou apelido do familiar.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const supabase = createClient();
      let photoPath = editingRelative?.photo_path ?? null;

      if (photoFile) {
        const compressed = await compressImageFile(photoFile, 800, 0.84);
        const uploaded = await uploadFamilyMedia(
          supabase,
          familyId,
          "relatives",
          compressed,
          "image/jpeg"
        );
        photoPath = uploaded.storage_path;
      }

      if (editingRelative) {
        const { data, error: updateError } = await supabase
          .from("relatives")
          .update({
            name: name.trim(),
            relationship,
            notes: notes.trim() || null,
            photo_path: photoPath,
          })
          .eq("id", editingRelative.id)
          .select("*")
          .single();

        if (updateError) throw updateError;

        onSaved({
          ...(data as Relative),
          photo_url: photoPreview,
        });
      } else {
        const { data, error: insertError } = await supabase
          .from("relatives")
          .insert({
            family_id: familyId,
            name: name.trim(),
            relationship,
            notes: notes.trim() || null,
            photo_path: photoPath,
            storage_provider: "supabase",
            created_by: userId,
          })
          .select("*")
          .single();

        if (insertError) throw insertError;

        onSaved({
          ...(data as Relative),
          photo_url: photoPreview,
        });
      }

      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao salvar familiar."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingRelative ? "Editar familiar" : "Novo familiar"}
      className="fixed inset-0 z-50 bg-on-surface/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-[26px] sm:rounded-[24px] bg-surface border border-border p-6 sm:p-7 shadow-[var(--shadow-album-lg)]">
        <div className="flex items-center justify-between gap-3 mb-5">
          <h2 className="text-2xl font-semibold text-on-surface">
            {editingRelative ? "Editar Familiar" : "Cadastrar Familiar"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="h-11 w-11 rounded-full bg-surface-muted hover:bg-border flex items-center justify-center text-on-surface cursor-pointer"
            aria-label="Fechar"
          >
            <X size={22} weight="bold" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          {/* Face Photo Picker */}
          <div className="flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="relative h-28 w-28 rounded-full overflow-hidden border-[3px] border-primary bg-surface-muted flex items-center justify-center cursor-pointer group"
            >
              {photoPreview ? (
                <img
                  src={photoPreview}
                  alt="Foto do familiar"
                  className="h-full w-full object-cover"
                />
              ) : (
                <User size={46} className="text-on-surface-muted" />
              )}
              <span className="absolute bottom-0 inset-x-0 bg-on-surface/70 text-on-primary text-xs font-bold py-1 flex items-center justify-center gap-1">
                <Camera size={14} weight="fill" />
                Foto
              </span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-base font-bold text-secondary hover:text-secondary-hover underline underline-offset-4 cursor-pointer"
            >
              {photoPreview
                ? "Trocar foto do rosto"
                : "Tirar ou escolher foto do rosto"}
            </button>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="relative-name"
              className="block text-base font-bold text-on-surface"
            >
              Nome ou apelido
            </label>
            <input
              id="relative-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Tio Zé, Bisavó Ana..."
              required
              className="w-full h-14 px-4 rounded-[16px] bg-background border-[1.5px] border-border text-lg text-on-surface placeholder:text-on-surface-muted/60"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-base font-bold text-on-surface">
              Parentesco
            </label>
            <div className="flex flex-wrap gap-2">
              {RELATIONSHIP_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setRelationship(option)}
                  className={`h-11 px-4 rounded-full font-bold text-base border transition cursor-pointer ${
                    relationship === option
                      ? "bg-primary text-on-primary border-primary"
                      : "bg-background text-on-surface border-border hover:border-primary/50"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="relative-notes"
              className="block text-base font-bold text-on-surface"
            >
              Pequena lembrança sobre essa pessoa (opcional)
            </label>
            <textarea
              id="relative-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex.: Morava no sítio, adorava ouvir rádio..."
              className="w-full p-4 rounded-[16px] bg-background border-[1.5px] border-border text-base text-on-surface placeholder:text-on-surface-muted/60"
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
            className="w-full h-[58px] rounded-[16px] bg-primary hover:bg-primary-hover active:scale-[0.98] text-on-primary font-bold text-lg flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer"
          >
            <Check size={24} weight="bold" />
            <span>{saving ? "Salvando..." : "Salvar Familiar"}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
