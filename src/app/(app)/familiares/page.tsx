"use client";

import { useCallback, useEffect, useState } from "react";
import {
  UserPlus,
  PencilSimple,
  Trash,
  User,
  UsersThree,
} from "@phosphor-icons/react";
import { createClient } from "@/lib/supabase/client";
import { useFamily } from "@/components/FamilyContext";
import { RelativeFormModal } from "@/components/RelativeFormModal";
import { MEDIA_BUCKET, createSignedMediaUrls } from "@/lib/media";
import type { Relative } from "@/types/database";

export default function FamiliaresPage() {
  const { context } = useFamily();
  const [relatives, setRelatives] = useState<Relative[]>([]);
  const [itemCounts, setItemCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Relative | null>(null);

  const loadRelatives = useCallback(async () => {
    if (!context) return;
    setLoading(true);

    try {
      const supabase = createClient();
      const [relsRes, itemsRes] = await Promise.all([
        supabase
          .from("relatives")
          .select("*")
          .eq("family_id", context.family.id)
          .order("name", { ascending: true }),
        supabase
          .from("items")
          .select("relative_id")
          .eq("family_id", context.family.id),
      ]);

      const rawRels = (relsRes.data ?? []) as Relative[];
      const paths = rawRels
        .map((r) => r.photo_path)
        .filter((p): p is string => Boolean(p));

      const signedUrls = await createSignedMediaUrls(supabase, paths);

      const counts: Record<string, number> = {};
      for (const row of itemsRes.data ?? []) {
        if (row.relative_id) {
          counts[row.relative_id] = (counts[row.relative_id] ?? 0) + 1;
        }
      }

      setItemCounts(counts);
      setRelatives(
        rawRels.map((r) => ({
          ...r,
          photo_url: r.photo_path ? signedUrls[r.photo_path] ?? null : null,
        }))
      );
    } finally {
      setLoading(false);
    }
  }, [context]);

  useEffect(() => {
    void loadRelatives();
  }, [loadRelatives]);

  async function handleDelete(relative: Relative) {
    const confirmed = window.confirm(
      `Remover ${relative.name} da lista de familiares? As lembranças dele(a) continuarão guardadas no museu.`
    );
    if (!confirmed) return;

    const supabase = createClient();
    if (relative.photo_path) {
      await supabase.storage.from(MEDIA_BUCKET).remove([relative.photo_path]);
    }
    await supabase.from("relatives").delete().eq("id", relative.id);
    await loadRelatives();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold text-on-surface">Familiares</h1>
          <p className="text-base text-on-surface-muted">
            Cadastre cada tio, avó, bisavó ou primo com foto para facilitar a
            escolha na hora de guardar as lembranças.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
          className="h-[58px] px-6 rounded-[16px] bg-primary hover:bg-primary-hover active:scale-[0.98] text-on-primary font-bold text-lg flex items-center justify-center gap-2 shrink-0 cursor-pointer transition"
        >
          <UserPlus size={24} weight="fill" />
          <span>Cadastrar Familiar</span>
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-44 rounded-[22px] bg-surface border border-border animate-pulse"
            />
          ))}
        </div>
      ) : relatives.length === 0 ? (
        <div className="rounded-[24px] bg-surface border border-border p-10 text-center space-y-4 shadow-[var(--shadow-album)]">
          <div className="mx-auto h-16 w-16 rounded-full bg-surface-muted text-primary flex items-center justify-center">
            <UsersThree size={36} weight="fill" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-2xl font-semibold text-on-surface">
              Nenhum familiar cadastrado ainda
            </h2>
            <p className="text-base text-on-surface-muted">
              Adicione fotos dos avós, tios, irmãos e primos. Assim fica fácil
              identificar o dono de cada peça tocando no rosto da pessoa.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="inline-flex h-[56px] px-6 rounded-[16px] bg-primary hover:bg-primary-hover text-on-primary font-bold text-lg items-center gap-2 cursor-pointer"
          >
            <UserPlus size={24} weight="fill" />
            <span>Adicionar Primeiro Familiar</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {relatives.map((rel) => {
            const count = itemCounts[rel.id] ?? 0;
            return (
              <div
                key={rel.id}
                className="rounded-[22px] bg-surface border border-border p-5 shadow-[var(--shadow-album)] flex flex-col justify-between gap-4"
              >
                <div className="flex items-center gap-4">
                  <div className="h-20 w-20 rounded-full overflow-hidden border-[3px] border-border bg-surface-muted flex items-center justify-center shrink-0">
                    {rel.photo_url ? (
                      <img
                        src={rel.photo_url}
                        alt={rel.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <User size={36} className="text-on-surface-muted" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display font-semibold text-xl text-on-surface truncate">
                      {rel.name}
                    </h2>
                    <p className="text-base font-bold text-primary">
                      {rel.relationship}
                    </p>
                    <p className="text-sm text-on-surface-muted">
                      {count} {count === 1 ? "lembrança" : "lembranças"}
                    </p>
                  </div>
                </div>

                {rel.notes && (
                  <p className="text-base text-on-surface-muted line-clamp-2">
                    {rel.notes}
                  </p>
                )}

                <div className="flex items-center gap-2 pt-3 border-t border-border/70">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(rel);
                      setModalOpen(true);
                    }}
                    className="flex-1 h-12 rounded-[12px] bg-background hover:bg-surface-muted border border-border text-on-surface font-bold text-base flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <PencilSimple size={18} weight="bold" />
                    <span>Editar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(rel)}
                    aria-label={`Remover ${rel.name}`}
                    className="h-12 w-12 rounded-[12px] border border-recording/30 bg-recording/10 hover:bg-recording/20 text-recording flex items-center justify-center transition cursor-pointer"
                  >
                    <Trash size={18} weight="bold" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {context && (
        <RelativeFormModal
          open={modalOpen}
          familyId={context.family.id}
          userId={context.userId}
          editingRelative={editing}
          onClose={() => {
            setModalOpen(false);
            setEditing(null);
          }}
          onSaved={() => {
            void loadRelatives();
          }}
        />
      )}
    </div>
  );
}
