---
version: "1.0"
name: Family Museum — Retrato Sépia
description: Warm, comforting, elderly-accessible visual system inspired by heirloom photo albums and sepia portraits.
colors:
  background: "#F5EFE6"
  surface: "#FCF9F4"
  surface-muted: "#EDE4D6"
  border: "#DDD1BE"
  on-surface: "#2E241F"
  on-surface-muted: "#615046"
  primary: "#9A5B2C"
  primary-hover: "#7E4820"
  on-primary: "#FFFDF9"
  secondary: "#3A5A6B"
  secondary-hover: "#2D4755"
  on-secondary: "#FFFDF9"
  recording: "#B84A39"
  recording-hover: "#993A2B"
  on-recording: "#FFFDF9"
  success: "#4A6B4E"
  on-success: "#FFFDF9"
  warning-bg: "#F8EAD8"
  warning-text: "#7A4419"
typography:
  headline-display:
    fontFamily: Lora
    fontSize: 36px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Lora
    fontSize: 28px
    fontWeight: 600
    lineHeight: 1.25
  headline-md:
    fontFamily: Lora
    fontSize: 22px
    fontWeight: 600
    lineHeight: 1.3
  body-lg:
    fontFamily: Atkinson Hyperlegible
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.55
  body-md:
    fontFamily: Atkinson Hyperlegible
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.55
  body-sm:
    fontFamily: Atkinson Hyperlegible
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.5
  label-lg:
    fontFamily: Atkinson Hyperlegible
    fontSize: 18px
    fontWeight: 700
    lineHeight: 1.2
  label-md:
    fontFamily: Atkinson Hyperlegible
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.2
rounded:
  sm: 10px
  md: 16px
  lg: 22px
  full: 9999px
spacing:
  xs: 8px
  sm: 12px
  md: 20px
  lg: 28px
  xl: 40px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    height: 60px
    padding: 16px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    height: 56px
    padding: 14px
  button-recording:
    backgroundColor: "{colors.recording}"
    textColor: "{colors.on-recording}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.full}"
    height: 72px
    padding: 20px
  card-memory:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: 20px
---

# Family Museum — Retrato Sépia

## Overview
**Family Museum** (*"Eternizando memórias"* · *"Conhecer o passado para vivenciar o futuro"*) is a comforting, nostalgia-rich family heritage archive designed first for **elderly memory keepers** on smartphones and second for **family curators** on desktop browsers.

Every visual decision prioritizes **eye comfort (zero glare)**, **high legibility**, **emotional warmth**, and **zero cognitive overload**.

## Colors
- **Background (`#F5EFE6` — Areia/Pergaminho):** Warm parchment base that eliminates the harsh glare of pure white screens.
- **Surface (`#FCF9F4` — Marfim Quente):** Elevated paper surface for memory cards, forms, and photo frames, paired with warm sepia borders (`#DDD1BE`).
- **On-Surface (`#2E241F` — Mogno Escuro):** Deep mahogany ink achieving AAA contrast against parchment and ivory surfaces without feeling sterile.
- **Primary (`#9A5B2C` — Caramelo / Mel Queimado):** Warm heirloom caramel for the primary action on each screen (Save, New Memory, Continue).
- **Secondary (`#3A5A6B` — Azul Petróleo Suave):** Calm slate-petrol for secondary navigation, filters, and desktop curation actions.
- **Recording (`#B84A39` — Tijolo Quente):** Warm terracotta-brick reserved exclusively for audio/video recording states and destructive confirmations.
- **Success (`#4A6B4E` — Verde Musgo Suave):** Gentle confirmation feedback when a memory is safely preserved.

## Typography
- **Headlines (`Lora`):** A warm, bookish heritage serif used exclusively for brand headers, museum titles, and memory names.
- **Body & Controls (`Atkinson Hyperlegible`):** Engineered by the Braille Institute specifically to distinguish similar letterforms (`I/l/1`, `O/0`) for older eyes and low-vision readers.
- **Minimum readable size:** Body text defaults to `18px`; primary buttons use `18px–20px` bold; helper labels stay at `15px` minimum.

## Layout
- **Mobile-first Capture Mode:** Single-column layout (`max-w-lg mx-auto`), generous vertical breathing room (`gap-5` / `gap-6`), one clear decision per step, and a fixed bottom navigation bar with 3 large icon+text tabs (`Museu`, `Guardar`, `Familiares`).
- **Desktop Curation Mode:** Centered container (`max-w-6xl mx-auto`), top single-line navigation (`72px` height), horizontal relative filter strip with circular face portraits, and a 2–3 column memory album grid.

## Elevation & Depth
- Avoid heavy black drop shadows or frosted glassmorphism.
- Communicate hierarchy using **warm sepia borders (`1px solid #DDD1BE`)**, subtle warm tonal contrast (`#F5EFE6` → `#FCF9F4`), and soft warm shadows (`0 4px 16px rgba(46, 36, 31, 0.06)`).

## Shapes
- **Consistent soft-album geometry:**
  - Cards & photo frames: `22px` (`rounded-lg`)
  - Primary/secondary buttons & inputs: `16px` (`rounded-md`)
  - Relative portraits & recording buttons: `9999px` (`rounded-full`)

## Components
- **Buttons:** Minimum height `56px–60px` on mobile, always combining a `@phosphor-icons/react` icon + clear Portuguese label on a single line. Tactile press feedback (`active:scale-[0.98]`).
- **Inputs:** Label strictly ABOVE input (`16px` bold), clear `1.5px` sepia border, generous `52px` height, high-contrast focus ring in `primary` (`#9A5B2C`).
- **Relative Portrait Cards:** Large circular photo (`80px–96px`), clear name underneath, subtle kinship badge, selected state highlighted with thick `3px` caramel ring + checkmark badge.
- **Audio Recorder:** Large circular warm-brick record button with live elapsed timer, immediate playback preview, and simple "Gravar de novo" option.

## Do's and Don'ts
- **Do** keep one primary action per mobile screen so the elderly user never wonders where to tap.
- **Do** preserve warm tones throughout every screen (never invert to dark tech or pure white).
- **Do** allow saving a memory with zero typed text (photo/video + audio is enough).
- **Don't** use purple, neon accents, tiny icon-only buttons, or placeholder-as-label inputs.
- **Don't** use raw emojis as UI icons; use `@phosphor-icons/react` consistently with `weight="regular"` or `weight="fill"`.
