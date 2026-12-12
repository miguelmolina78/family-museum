"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Books,
  PlusCircle,
  UsersThree,
  UserCircleGear,
  SignOut,
  FrameCorners,
  ArrowsLeftRight,
} from "@phosphor-icons/react";
import { createClient } from "@/lib/supabase/client";
import { useFamily } from "@/components/FamilyContext";

const NAV_ITEMS = [
  { href: "/museu", label: "Museu", icon: Books },
  { href: "/nova", label: "Guardar", icon: PlusCircle },
  { href: "/familiares", label: "Familiares", icon: UsersThree },
  { href: "/membros", label: "Membros", icon: UserCircleGear },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { context, memberships } = useFamily();
  const hasMuseum = Boolean(context);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
  }

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background text-on-surface">
      {/* Top Bar — clean, warm, single-line on desktop */}
      <header className="sticky top-0 z-30 h-[72px] bg-surface/95 backdrop-blur-sm border-b border-border">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <Link
            href="/museus"
            className="flex items-center gap-3 min-w-0 group"
            title="Ver ou trocar de museu"
          >
            <div className="h-11 w-11 shrink-0 rounded-[14px] bg-primary text-on-primary flex items-center justify-center shadow-sm">
              <FrameCorners size={24} weight="bold" />
            </div>
            <div className="min-w-0">
              <p className="font-display font-semibold text-lg sm:text-xl leading-tight text-on-surface truncate">
                Family Museum
              </p>
              <p className="text-xs sm:text-sm text-on-surface-muted truncate flex items-center gap-1">
                <span className="truncate">
                  {context?.family.name ?? "Escolher ou criar museu"}
                </span>
                {memberships.length > 0 && (
                  <ArrowsLeftRight
                    size={14}
                    weight="bold"
                    className="shrink-0 text-primary"
                  />
                )}
              </p>
            </div>
          </Link>

          {/* Desktop Navigation */}
          {hasMuseum && (
            <nav
              aria-label="Navegação principal"
              className="hidden md:flex items-center gap-1.5"
            >
              {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
                const active =
                  pathname === href || pathname.startsWith(`${href}/`);
                const isPrimaryAction = href === "/nova";

                return (
                  <Link
                    key={href}
                    href={href}
                    className={
                      isPrimaryAction
                        ? "h-12 px-4 rounded-[14px] bg-primary hover:bg-primary-hover text-on-primary font-bold text-base flex items-center gap-2 transition whitespace-nowrap"
                        : active
                        ? "h-12 px-3.5 rounded-[14px] bg-surface-muted text-on-surface font-bold text-base flex items-center gap-2 border border-border whitespace-nowrap"
                        : "h-12 px-3.5 rounded-[14px] text-on-surface-muted hover:text-on-surface hover:bg-surface-muted/60 font-bold text-base flex items-center gap-2 transition whitespace-nowrap"
                    }
                  >
                    <Icon
                      size={21}
                      weight={active || isPrimaryAction ? "fill" : "regular"}
                    />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </nav>
          )}

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/museus"
              className={`h-11 px-3 rounded-[12px] border text-sm font-bold hidden sm:inline-flex items-center gap-1.5 transition whitespace-nowrap ${
                pathname === "/museus"
                  ? "bg-surface-muted border-primary text-primary"
                  : "bg-background border-border text-on-surface-muted hover:text-on-surface hover:bg-surface-muted"
              }`}
            >
              <ArrowsLeftRight size={18} weight="bold" />
              <span>Meus Museus</span>
            </Link>

            <button
              type="button"
              onClick={handleSignOut}
              className="h-11 px-3 sm:px-4 rounded-[12px] border border-border bg-background hover:bg-surface-muted text-on-surface-muted hover:text-on-surface text-sm sm:text-base font-bold flex items-center gap-2 transition cursor-pointer shrink-0"
              title="Sair da conta"
            >
              <SignOut size={20} weight="bold" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:pb-12">
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      {hasMuseum && (
        <nav
          aria-label="Menu inferior"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t-2 border-border shadow-[0_-4px_16px_rgba(46,36,31,0.08)]"
        >
          <div className="grid grid-cols-4 h-[78px] max-w-lg mx-auto px-1.5 gap-1">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active =
                pathname === href || pathname.startsWith(`${href}/`);
              const isCapture = href === "/nova";

              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex flex-col items-center justify-center gap-1 rounded-[14px] my-1.5 transition active:scale-[0.97] ${
                    isCapture
                      ? "bg-primary text-on-primary shadow-sm"
                      : active
                      ? "bg-surface-muted text-primary font-bold"
                      : "text-on-surface-muted"
                  }`}
                >
                  <Icon
                    size={26}
                    weight={active || isCapture ? "fill" : "regular"}
                  />
                  <span className="text-xs font-bold leading-none">
                    {label}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
