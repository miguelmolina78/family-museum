"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  PlusCircle,
  MagnifyingGlass,
  User,
  Books,
  HardDrive,
} from "@phosphor-icons/react";
import { createClient } from "@/lib/supabase/client";
import { useFamily } from "@/components/FamilyContext";
import { ItemCard } from "@/components/ItemCard";
import { createSignedMediaUrls, formatBytes } from "@/lib/media";
import type { ItemMedia, MemoryItem, Relative } from "@/types/database";

export default function MuseuPage() {
  const { context } = useFamily();
  const [items, setItems] = useState<MemoryItem[]>([]);
  const [relatives, setRelatives] = useState<Relative[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRelative, setSelectedRelative] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [usedBytes, setUsedBytes] = useState(0);

  const loadMuseum = useCallback(async () => {
    if (!context) return;
    setLoading(true);

    try {
      const supabase = createClient();

      const [relativesRes, itemsRes, mediaRes, storiesRes] = await Promise.all([
        supabase
          .from("relatives")
          .select("*")
          .eq("family_id", context.family.id)
          .order("name", { ascending: true }),
        supabase
          .from("items")
          .select("*")
          .eq("family_id", context.family.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("item_media")
          .select("*")
          .eq("family_id", context.family.id)
          .order("sort_order", { ascending: true }),
        supabase
          .from("item_stories")
          .select("file_size_bytes")
          .eq("family_id", context.family.id),
      ]);

      const rawRelatives = (relativesRes.data ?? []) as Relative[];
      const rawItems = (itemsRes.data ?? []) as MemoryItem[];
      const rawMedia = (mediaRes.data ?? []) as ItemMedia[];
      const rawStoryBytes = (storiesRes.data ?? []).reduce(
        (sum, s) => sum + (Number(s.file_size_bytes) || 0),
        0
      );

      const totalBytes =
        rawMedia.reduce(
          (sum, m) => sum + (Number(m.file_size_bytes) || 0),
          0
        ) + rawStoryBytes;
      setUsedBytes(totalBytes);

      const allPaths = [
        ...rawRelatives
          .map((r) => r.photo_path)
          .filter((p): p is string => Boolean(p)),
        ...rawMedia.map((m) => m.storage_path).filter(Boolean),
      ];

      const signedUrls = await createSignedMediaUrls(supabase, allPaths);

      const enrichedRelatives: Relative[] = rawRelatives.map((r) => ({
        ...r,
        photo_url: r.photo_path ? signedUrls[r.photo_path] ?? null : null,
      }));

      const relativeById = new Map(enrichedRelatives.map((r) => [r.id, r]));
      const mediaByItem = new Map<string, ItemMedia[]>();

      for (const m of rawMedia) {
        const list = mediaByItem.get(m.item_id) ?? [];
        list.push({
          ...m,
          signed_url: signedUrls[m.storage_path] ?? null,
        });
        mediaByItem.set(m.item_id, list);
      }

      const enrichedItems: MemoryItem[] = rawItems.map((item) => ({
        ...item,
        relative: item.relative_id
          ? relativeById.get(item.relative_id) ?? null
          : null,
        media: mediaByItem.get(item.id) ?? [],
      }));

      setRelatives(enrichedRelatives);
      setItems(enrichedItems);
    } finally {
      setLoading(false);
    }
  }, [context]);

  useEffect(() => {
    void loadMuseum();
  }, [loadMuseum]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (selectedRelative === "unassigned" && item.relative_id !== null) {
        return false;
      }
      if (
        selectedRelative !== "all" &&
        selectedRelative !== "unassigned" &&
        item.relative_id !== selectedRelative
      ) {
        return false;
      }

      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const inTitle = item.title.toLowerCase().includes(q);
        const inDesc = (item.description ?? "").toLowerCase().includes(q);
        const inRel = (item.relative?.name ?? "").toLowerCase().includes(q);
        return inTitle || inDesc || inRel;
      }

      return true;
    });
  }, [items, selectedRelative, search]);

  const quotaBytes = context?.family.storage_quota_bytes ?? 1073741824;
  const usedPercent = Math.min(100, Math.round((usedBytes / quotaBytes) * 100));

  return (
    <div className="space-y-7">
      {/* Warm Museum Header */}
      <section className="rounded-[24px] bg-surface border border-border p-6 sm:p-8 shadow-[var(--shadow-album)] flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div className="space-y-1.5">
          <h1 className="text-3xl sm:text-4xl font-semibold text-on-surface leading-tight">
            {context?.family.name ?? "Family Museum"}
          </h1>
          <p className="text-base sm:text-lg text-on-surface-muted italic font-display">
            “Conhecer o passado para vivenciar o futuro”
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-1 text-sm text-on-surface-muted">
            <span className="font-bold text-on-surface">
              {items.length}{" "}
              {items.length === 1 ? "lembrança guardada" : "lembranças guardadas"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <HardDrive size={16} weight="bold" className="text-secondary" />
              Espaço usado: {formatBytes(usedBytes)} de {formatBytes(quotaBytes)}{" "}
              ({usedPercent}%)
            </span>
          </div>
        </div>

        <Link
          href="/nova"
          className="h-[60px] px-6 rounded-[16px] bg-primary hover:bg-primary-hover active:scale-[0.98] text-on-primary font-bold text-lg flex items-center justify-center gap-2.5 shadow-sm transition shrink-0 whitespace-nowrap"
        >
          <PlusCircle size={26} weight="fill" />
          <span>Guardar Lembrança</span>
        </Link>
      </section>

      {/* Relative Portrait Filter Strip + Search */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-xl font-semibold text-on-surface">
            Filtrar por familiar
          </h2>
          <div className="relative w-full sm:w-72">
            <MagnifyingGlass
              size={20}
              weight="bold"
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-muted"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar peça ou familiar..."
              aria-label="Buscar peça ou familiar"
              className="w-full h-12 pl-11 pr-4 rounded-[14px] bg-surface border-[1.5px] border-border text-base text-on-surface placeholder:text-on-surface-muted/70"
            />
          </div>
        </div>

        <div className="flex gap-2.5 overflow-x-auto pb-2">
          <button
            type="button"
            onClick={() => setSelectedRelative("all")}
            className={`h-14 px-5 rounded-full border-2 font-bold text-base shrink-0 transition cursor-pointer ${
              selectedRelative === "all"
                ? "bg-primary text-on-primary border-primary"
                : "bg-surface text-on-surface border-border hover:border-primary/50"
            }`}
          >
            Todas ({items.length})
          </button>

          {relatives.map((rel) => {
            const count = items.filter((i) => i.relative_id === rel.id).length;
            const active = selectedRelative === rel.id;
            return (
              <button
                key={rel.id}
                type="button"
                onClick={() => setSelectedRelative(rel.id)}
                className={`h-14 pl-2 pr-4 rounded-full border-2 font-bold text-base flex items-center gap-2.5 shrink-0 transition cursor-pointer ${
                  active
                    ? "bg-primary text-on-primary border-primary"
                    : "bg-surface text-on-surface border-border hover:border-primary/50"
                }`}
              >
                <span className="h-10 w-10 rounded-full overflow-hidden bg-surface-muted flex items-center justify-center border border-border/60 shrink-0">
                  {rel.photo_url ? (
                    <img
                      src={rel.photo_url}
                      alt={rel.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <User size={20} className="text-on-surface-muted" />
                  )}
                </span>
                <span>
                  {rel.name} ({count})
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setSelectedRelative("unassigned")}
            className={`h-14 px-4 rounded-full border-2 font-bold text-base shrink-0 transition cursor-pointer ${
              selectedRelative === "unassigned"
                ? "bg-secondary text-on-secondary border-secondary"
                : "bg-surface text-on-surface-muted border-border hover:border-secondary/50"
            }`}
          >
            Sem dono definido
          </button>
        </div>
      </section>

      {/* Gallery Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="rounded-[22px] bg-surface border border-border overflow-hidden animate-pulse"
            >
              <div className="aspect-[4/3] bg-surface-muted" />
              <div className="p-5 space-y-3">
                <div className="h-6 w-3/4 rounded bg-surface-muted" />
                <div className="h-4 w-1/2 rounded bg-surface-muted" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-[24px] bg-surface border border-border p-10 text-center space-y-4 shadow-[var(--shadow-album)]">
          <div className="mx-auto h-16 w-16 rounded-full bg-surface-muted text-primary flex items-center justify-center">
            <Books size={34} weight="fill" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-2xl font-semibold text-on-surface">
              {items.length === 0
                ? "O museu está pronto para a primeira lembrança"
                : "Nenhuma lembrança encontrada neste filtro"}
            </h2>
            <p className="text-base text-on-surface-muted">
              {items.length === 0
                ? "Tire uma foto de um objeto querido e grave um áudio contando a história dele."
                : "Tente escolher outro familiar ou limpar a busca acima."}
            </p>
          </div>
          {items.length === 0 && (
            <div className="pt-2">
              <Link
                href="/nova"
                className="inline-flex h-[58px] px-7 rounded-[16px] bg-primary hover:bg-primary-hover text-on-primary font-bold text-lg items-center gap-2 transition"
              >
                <PlusCircle size={24} weight="fill" />
                <span>Guardar Primeira Lembrança</span>
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredItems.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
