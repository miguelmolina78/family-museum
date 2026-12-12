# Family Museum — MVP Plan

> **Tagline:** "Eternizando memórias" · *"Conhecer o passado para vivenciar o futuro"*

## Overview
**Family Museum** is an accessibility-first Progressive Web App (PWA) designed to help elderly family members preserve physical heirlooms (radios, old phones, photos, prayer cards, plates, razors, etc.) by capturing **photos, short videos, and voice stories**, linking each memory to a **family member (owner)** with a recognizable face photo.

The MVP is 100% free to host and validate (**Vercel + Supabase Free Tier**), while being architected from Day 1 as a **multi-family (multi-tenant) SaaS-ready** product with decoupled storage metadata so it can later scale to Cloudflare R2 / paid family plans without rewriting the core.

## Project Type
**WEB (PWA)** — Next.js App Router + TypeScript + Tailwind CSS v4 + Supabase (Auth, PostgreSQL + RLS, Storage).

## Success Criteria
- Installable as a PWA on Android/iOS home screens (`manifest.ts`, service worker, custom icons).
- Simple email/password login with persistent session (elderly user logs in once and stays logged in).
- Elderly-friendly 3-step capture flow on mobile: **1) Photo/Video → 2) Record Audio Story → 3) Pick Relative by Photo → Save** (zero mandatory typing).
- Client-side image compression before upload + friendly 60s video guidance to maximize Supabase 1 GB free tier.
- Relatives directory with face photos, nickname, and kinship role (can be added from mobile or desktop).
- Desktop/Browser curation gallery: filter by relative, search, play audio/video, edit title/story/notes/owner.
- Multi-tenant database schema (`families`, `family_members`, `relatives`, `items`, `item_media`) protected by Supabase Row Level Security (RLS), with `storage_provider` and `file_size_bytes` tracked per media file.
- Passes TypeScript check, ESLint, and production `npm run build` cleanly.

## Tech Stack
| Layer | Technology | Rationale |
|-------|------------|-----------|
| Framework | Next.js 15 (App Router, React 19, TypeScript) | Native Vercel hosting, SSR/CSR split, `next/font`, built-in `manifest.ts` |
| Styling | Tailwind CSS v4 + Retrato Sépia tokens (`DESIGN.md`) | Fast, zero-runtime CSS, consistent elderly-accessible tokens |
| Icons | `@phosphor-icons/react` | Clean, legible, consistent stroke weights; no hand-rolled SVGs |
| Backend & Auth | Supabase (`@supabase/supabase-js`, `@supabase/ssr`) | 1 GB free storage, 500 MB Postgres, Email Auth, RLS multi-tenancy |
| PWA | `app/manifest.ts` + `public/sw.js` + SVG/PNG icons | Installable without Play Store |
| Media Handling | HTML5 Canvas image compression + `MediaRecorder` API (Audio) + Native `<input capture>` (Photo/Video) | Works natively on Android Chrome & iOS Safari, preserves 1 GB quota |

## File Structure
```text
e:\agyprojects\MuseuVL\
├── DESIGN.md
├── family-museum-mvp.md
├── .env.local.example
├── next.config.ts
├── package.json
├── public/
│   ├── sw.js
│   ├── icon-192.png
│   └── icon-512.png
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql
└── src/
    ├── app/
    │   ├── layout.tsx
    │   ├── globals.css
    │   ├── manifest.ts
    │   ├── page.tsx                  # Redirects to /museu or /login
    │   ├── login/page.tsx            # Simple email login + family setup
    │   ├── (app)/
    │   │   ├── layout.tsx            # Authenticated shell (responsive nav)
    │   │   ├── museu/page.tsx        # Gallery & curation (filter by relative)
    │   │   ├── museu/[id]/page.tsx   # Item detail, audio/video player, edit
    │   │   ├── nova/page.tsx         # Elderly 3-step memory capture wizard
    │   │   └── familiares/page.tsx   # Relatives directory & add/edit with photo
    ├── components/
    │   ├── AppShell.tsx              # Mobile bottom bar + desktop top bar
    │   ├── AudioRecorder.tsx         # Large hold/tap WhatsApp-style recorder
    │   ├── RelativeAvatar.tsx        # Large accessible face photo card
    │   ├── RelativeFormModal.tsx     # Quick add/edit relative with photo
    │   ├── ItemCard.tsx              # Warm album-style memory card
    │   └── PwaRegistrar.tsx          # Service worker registration
    ├── lib/
    │   ├── supabase/
    │   │   ├── client.ts             # Browser Supabase client
    │   │   ├── server.ts             # Server Supabase client
    │   │   └── middleware.ts         # Session refresh helper
    │   ├── media.ts                  # Client-side photo compression + storage adapter
    │   └── family.ts                 # Multi-tenant family bootstrap & queries
    ├── types/
    │   └── database.ts               # Domain TypeScript types
    └── middleware.ts                 # Auth route protection
```

## Task Breakdown

| ID | Task | Agent & Skills | Dependencies | INPUT → OUTPUT → VERIFY |
|----|------|----------------|--------------|-------------------------|
| T1 | Author `DESIGN.md` with Retrato Sépia tokens | `frontend-specialist` (`design-spec`, `frontend-design`) | None | Brief → `DESIGN.md` → Valid YAML front-matter + canonical sections |
| T2 | Scaffold Next.js + Tailwind v4 + Phosphor Icons + PWA manifest/SW | `frontend-specialist` (`app-builder`, `tailwind-patterns`) | T1 | Empty repo → `package.json`, `globals.css`, `manifest.ts`, `sw.js` → `npm run build` succeeds |
| T3 | Create Supabase SQL migration (multi-family schema + RLS + Storage policies) + TS types & client helpers | `backend-specialist` (`database-design`, `clean-code`) | T2 | Multi-tenant spec → `001_initial_schema.sql`, `src/lib/supabase/*`, `src/lib/media.ts` → SQL valid & TS compiles |
| T4 | Build simple email Login + First-Family Onboarding + Middleware | `frontend-specialist` (`frontend-design`, `nextjs-react-expert`) | T3 | Auth helpers → `/login`, `src/middleware.ts`, `AppShell.tsx` → Auth routes compile & render cleanly |
| T5 | Build Elderly 3-Step Capture Wizard (`/nova`) with Photo/Video, AudioRecorder, and Relative Picker | `frontend-specialist` (`frontend-design`, `clean-code`) | T4 | Media utils + Relative picker → `/nova`, `AudioRecorder.tsx` → All 3 steps work & handle empty/error states |
| T6 | Build Relatives Directory (`/familiares`) & Museum Gallery + Detail/Edit (`/museu`, `/museu/[id]`) | `frontend-specialist` (`frontend-design`, `clean-code`) | T4 | Queries + ItemCard → `/familiares`, `/museu`, `/museu/[id]` → Filter, audio/video playback, edit & delete work |
| T7 | Final Verification (TypeScript, ESLint, Production Build, Runtime check) | `test-engineer` (`verify-changes`, `lint-and-validate`) | T5, T6 | Complete app → `tsc`, `eslint`, `npm run build`, dev server check → Zero errors |

## Phase X: Verification Checklist
- [x] `npx tsc --noEmit` passes with zero errors
- [x] `npm run lint` passes
- [x] `npm run build` succeeds cleanly
- [x] Security scan (`security_scan.py`) reports `[OK] SECURE` (0 findings)
- [x] UX audit (`ux_audit.py`) reports `STATUS: PASS`
- [x] No purple/violet hex codes; Retrato Sépia tokens strictly applied
- [x] Elderly accessibility verified (large tap targets >= 56px, high contrast, clear labels)

## ✅ PHASE X COMPLETE
- Lint: ✅ Pass
- Security: ✅ No critical issues (`[OK] SECURE`)
- Build: ✅ Success (`next build` — 9/9 pages + Middleware)
- Date: 2026-12-11
