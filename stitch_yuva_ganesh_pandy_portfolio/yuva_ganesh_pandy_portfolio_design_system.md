---
name: "Cupertino Pro — Apple & iOS Portfolio Design System"
description: "An Apple & iOS-inspired dark-mode portfolio design system pairing deep obsidian surfaces, frosted glass navigation, iOS System Blue & Indigo accents, and smooth spring animations."
---

## Overview

Cupertino Pro translates Apple's macOS/iOS design language into a high-craft engineering portfolio. It pairs deep obsidian surfaces (`#10131B`, `#1C2027`, `#262A32`) with translucent frosted-glass navigation bars, squircle bento cards (`rounded-xl` / `24px`), crisp `iOS System Blue` (`#3E90FF` / `#AAC7FF`) and `System Indigo` (`#C2C1FF`) accents, and fluid spring-curve motion.

## Colors

Deep neutral obsidian surfaces prevent eye strain and let the 3D portrait and project visuals pop, while iOS System Blue, Indigo, and System Green (`#47E266` for live availability) provide familiar Apple-grade clarity.

- **Primary (iOS System Blue):** Primary CTAs, active links, and interactive focus states.
- **Secondary (iOS System Indigo):** Technical stack pills, pipeline connectors, and secondary accents.
- **Tertiary (iOS System Green):** Live availability status and verified resume indicators.
- **Surface Tiers:** `surface-container-lowest` (`#0B0E15`) → `surface` (`#10131B`) → `surface-container` (`#1C2027`) → `surface-container-high` (`#262A32`).

```yaml
colors:
  primary: "#AAC7FF"
  on-primary: "#003064"
  primary-container: "#3E90FF"
  on-primary-container: "#001E43"
  secondary: "#C2C1FF"
  on-secondary: "#1800A7"
  secondary-container: "#3630BF"
  on-secondary-container: "#E2DFFF"
  tertiary: "#47E266"
  on-tertiary: "#003910"
  tertiary-container: "#00A73E"
  on-tertiary-container: "#002507"
  error: "#FFB4AB"
  on-error: "#690005"
  error-container: "#93000A"
  on-error-container: "#FFDAD6"
  background: "#10131B"
  on-background: "#E0E2ED"
  surface: "#10131B"
  surface-dim: "#10131B"
  surface-bright: "#363941"
  surface-container-lowest: "#0B0E15"
  surface-container-low: "#181C23"
  surface-container: "#1C2027"
  surface-container-high: "#262A32"
  surface-container-highest: "#31353D"
  on-surface: "#E0E2ED"
  surface-variant: "#414754"
  on-surface-variant: "#C0C6D6"
  outline: "#8B91A0"
  outline-variant: "#414754"
  inverse-surface: "#E0E2ED"
  inverse-on-surface: "#2D3038"
  inverse-primary: "#005DB8"
  shadow: "#000000"
  scrim: "#000000"
```

## Typography

A three-role typographic hierarchy pairs **Mulish** (geometric sans) for crisp, authoritative headlines with **Instrument Sans** (neo-grotesque) for high-legibility body copy and **Source Code Pro** for technical stack tags, architecture nodes, and metrics.

Every display and headline level above `32px` includes a `-mobile` counterpart for responsive scaling. Numeric values, CGPA, dates, and timelines use `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Mulish"
    fontSize: 52px
    fontWeight: 800
    lineHeight: 60px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Mulish"
    fontSize: 32px
    fontWeight: 800
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Mulish"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  headline-lg-mobile:
    fontFamily: "Mulish"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Mulish"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-sm:
    fontFamily: "Mulish"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 17px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Source Code Pro"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.4px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
```

## Layout & Spacing

The portfolio uses a **Fixed-Max-Width Grid** (`max-w-7xl`, 1280px) on desktop with a 12-column responsive layout and generous vertical breathing room between sections (`section: 80px`, `page-margin: 24px`). On mobile viewports, multi-column grids collapse cleanly to single-column stacks. Spacing adheres strictly to an `8px` base grid with a `4px` micro step.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  gutter-2xl: 48px
  section: 80px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is communicated through **Tonal Layers**, **Low-Contrast Ghost Outlines** (`border-outline-variant/40`), and **Subtle Glass Effects** on the sticky top navigation bar (`bg-surface/85 backdrop-blur-md`). Cards sit on `surface-container` (`#1F1F28`) or `surface-container-low` (`#1B1B24`) with crisp 1px borders rather than heavy drop shadows. Featured engineering project cards use subtle indigo/blue gradient border accents on hover without neon bloom.

## Shapes

Clean, architectural geometry with controlled corner radii: `12px` (`md`) for project and skill cards, `16px` (`lg`) for featured engineering panels and portrait frames, `8px` (`DEFAULT`) for buttons and inputs, and `full` (`9999px`) for compact technology tags.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Motion is restrained, crisp, and purposeful. Hover states and border transitions resolve within `150ms`, while tab or section transitions decelerate smoothly over `250ms`. Only `transform`, `opacity`, and `color` properties are animated; `prefers-reduced-motion` is respected, and no decorative looping animations are used.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 250ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Direct, technically credible, and grounded. Communicates real engineering work—pipelines, architectures, and solved problems—without hype or buzzwords.
- **Capitalisation:** Sentence case for descriptions and body copy; title case for project names, section headings, and primary action buttons (`View My Projects`, `Download Resume`, `View Details`).
- **Accuracy & Restraint:** Never invent skill proficiency percentages, performance metrics, scraping volumes, OCR engine names, or certificate IDs. Use clearly marked editable placeholders where user input is pending.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
