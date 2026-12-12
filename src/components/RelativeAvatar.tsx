"use client";

import { CheckCircle, User } from "@phosphor-icons/react";
import type { Relative } from "@/types/database";

interface RelativeAvatarProps {
  relative: Relative;
  selected?: boolean;
  onClick?: () => void;
  size?: "md" | "lg";
}

export function RelativeAvatar({
  relative,
  selected = false,
  onClick,
  size = "lg",
}: RelativeAvatarProps) {
  const avatarSize = size === "lg" ? "h-24 w-24" : "h-16 w-16";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative flex flex-col items-center gap-2.5 p-4 rounded-[20px] border-2 text-center transition active:scale-[0.98] cursor-pointer w-full ${
        selected
          ? "bg-primary/10 border-primary shadow-[var(--shadow-album)]"
          : "bg-surface border-border hover:border-primary/50"
      }`}
    >
      {selected && (
        <span className="absolute top-3 right-3 text-primary">
          <CheckCircle size={26} weight="fill" />
        </span>
      )}

      <div
        className={`${avatarSize} rounded-full overflow-hidden border-[3px] flex items-center justify-center bg-surface-muted shrink-0 ${
          selected ? "border-primary" : "border-border"
        }`}
      >
        {relative.photo_url ? (
          <img
            src={relative.photo_url}
            alt={relative.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <User size={size === "lg" ? 42 : 28} className="text-on-surface-muted" />
        )}
      </div>

      <div className="min-w-0 w-full">
        <p className="font-bold text-lg text-on-surface leading-tight truncate">
          {relative.name}
        </p>
        <p className="text-sm text-on-surface-muted truncate">
          {relative.relationship}
        </p>
      </div>
    </button>
  );
}
