"use client";

import Link from "next/link";
import {
  Waveform,
  VideoCamera,
  Image as ImageIcon,
  User,
} from "@phosphor-icons/react";
import type { MemoryItem } from "@/types/database";

interface ItemCardProps {
  item: MemoryItem;
}

export function ItemCard({ item }: ItemCardProps) {
  const media = item.media ?? [];
  const firstPhoto = media.find((m) => m.media_type === "photo");
  const firstVideo = media.find((m) => m.media_type === "video");
  const hasAudio = media.some((m) => m.media_type === "audio");
  const hasVideo = Boolean(firstVideo);

  const dateFormatted = new Date(item.created_at).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <Link
      href={`/museu/${item.id}`}
      className="group flex flex-col rounded-[22px] bg-surface border border-border overflow-hidden shadow-[var(--shadow-album)] hover:shadow-[var(--shadow-album-lg)] hover:border-primary/50 transition active:scale-[0.99]"
    >
      {/* Visual Preview */}
      <div className="relative aspect-[4/3] bg-surface-muted overflow-hidden flex items-center justify-center">
        {firstPhoto?.signed_url ? (
          <img
            src={firstPhoto.signed_url}
            alt={item.title}
            className="h-full w-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
          />
        ) : firstVideo?.signed_url ? (
          <video
            src={firstVideo.signed_url}
            className="h-full w-full object-cover"
            muted
            playsInline
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-on-surface-muted p-6 text-center">
            {hasAudio ? (
              <Waveform size={44} weight="bold" className="text-primary" />
            ) : (
              <ImageIcon size={44} className="text-on-surface-muted/60" />
            )}
            <span className="text-sm font-bold">
              {hasAudio ? "História em áudio" : "Sem foto"}
            </span>
          </div>
        )}

        {/* Media Type Pills */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {hasAudio && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface/95 text-primary text-xs font-bold border border-border shadow-sm">
              <Waveform size={15} weight="bold" />
              Áudio
            </span>
          )}
          {hasVideo && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface/95 text-secondary text-xs font-bold border border-border shadow-sm">
              <VideoCamera size={15} weight="fill" />
              Vídeo
            </span>
          )}
        </div>
      </div>

      {/* Card Body */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-display font-semibold text-xl text-on-surface leading-snug line-clamp-2">
            {item.title}
          </h3>
          {item.description && (
            <p className="text-base text-on-surface-muted line-clamp-2">
              {item.description}
            </p>
          )}
        </div>

        {/* Relative Owner Footer */}
        <div className="flex items-center justify-between gap-2 pt-3 border-t border-border/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-full overflow-hidden border border-border bg-surface-muted flex items-center justify-center shrink-0">
              {item.relative?.photo_url ? (
                <img
                  src={item.relative.photo_url}
                  alt={item.relative.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <User size={18} className="text-on-surface-muted" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-on-surface truncate">
                {item.relative ? item.relative.name : "Dono a definir"}
              </p>
              {item.relative && (
                <p className="text-xs text-on-surface-muted truncate">
                  {item.relative.relationship}
                </p>
              )}
            </div>
          </div>

          <span className="text-xs text-on-surface-muted shrink-0">
            {item.era_estimate || dateFormatted}
          </span>
        </div>
      </div>
    </Link>
  );
}
