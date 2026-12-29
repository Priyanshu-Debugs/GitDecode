# GitDecode Design System (`DESIGN.md`)

**Polarity:** Light theme ONLY (`color-scheme: light`). Dark theme is explicitly disabled and removed.  
**Tone:** Minimal, architectural, trustworthy developer-intelligence SaaS. Zero snark, zero dev jokes, zero cartoon mascots, zero terminal roleplay.

## Colors

| Role | Token | Value | Notes |
| --- | --- | --- | --- |
| Canvas | `--bg-canvas` | `#F6F7F8` | Subtle neutral paper background & sidebar rail |
| Surface | `--bg-surface` | `#FFFFFF` | Primary cards, modals, workspace pane, white sections |
| Subtle | `--bg-subtle` | `#EFF1F3` | Table headers, inline code chips, muted segmented tracks |
| Hover / Active | `--bg-hover` / `--bg-active` | `#E7EAEE` / `#DFE3E8` | Neutral interactive states |
| Borders | `--border-subtle` / `--border-default` / `--border-strong` | `#E6E8EC` / `#D4D8DF` / `#B4BAC4` | Structural hairlines |
| Text | `--text-primary` / `--text-secondary` / `--text-tertiary` | `#0F1720` / `#4A5360` / `#636C79` | WCAG AA+ contrast verified on `#FFFFFF` and `#F6F7F8` |
| Brand Accent | `--accent` / `--accent-hover` / `--accent-subtle` | `#0F7A4D` / `#0B633E` / `#EAF5EF` | Architectural emerald (`#FFFFFF` text on solid) |
| Status | `success` / `warning` / `danger` / `info` | `#0F7A4D` / `#9A5B04` / `#B92E22` / `#145F96` | Semantic meaning only, never decorative |

## Typography

- **UI & Display Sans (`--font-sans`)**: `Geist` (`next/font/google`, `display: "swap"`).
- **Monospace (`--font-mono`)**: `Geist Mono` — strictly for code snippets, file paths, AST signatures, commit SHAs, and graph IDs.
- **Numerals**: `tabular-nums` on every metric, count, price, latency, table figure, and rate limit.
- **Casing**: Sentence case across navigation, headings, buttons, and labels (`GitDecode` brand casing preserved).

## Surfaces, Radii & Elevation

- Concentric radii: `--radius-xs: 6px`, `--radius-sm: 8px`, `--radius-md: 12px`, `--radius-lg: 16px`, `--radius-xl: 20px`.
- Elevation: `--shadow-xs`, `--shadow-sm`, `--shadow-md`, `--shadow-lg` (soft slate-tinted offset shadows, zero glow halos).
- Fixed z-index scale: `--z-base (0)`, `--z-sticky (20)`, `--z-topbar (40)`, `--z-popover (60)`, `--z-overlay (80)`, `--z-modal (100)`, `--z-toast (120)`.

## Motion & Accessibility

- Curves: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`, `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`.
- Durations: press `140ms`, micro `160ms`, UI `200ms`, overlay `240ms`, hero `540ms`.
- Compositor-only `transform`/`opacity` (zero `transition: all`, zero blur animations, zero `scale(0)`).
- Instant `0ms` open/close on `⌘K` Command Palette.
- All hover effects gated with `@media (hover: hover) and (pointer: fine)`; full `prefers-reduced-motion: reduce` fallback.
- Primitives: `@base-ui/react` via `@/components/ui/*`; icons: `lucide-react` exclusively (`strokeWidth={1.6}`).
