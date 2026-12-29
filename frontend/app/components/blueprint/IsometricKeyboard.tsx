"use client";

import { useId } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

interface KeyEntry {
  row: number;
  col: number;
  label: string;
  kind: "solid" | "extra" | "active";
  href?: string;
  delay: number;
}

/* 40-key staggered isometric keyboard geometry */
const VIEWBOX = "-148 -46 536 372";
const COL_DX = 45.03;
const COL_DY = 26;
const ROW_DX = -28.405;
const ROW_DY = 16.4;
const LID_W_DX = 36.37;
const LID_W_DY = 21;
const LID_H_DX = -19.75;
const LID_H_DY = 11.4;
const SKIRT_H = 6;

const keyOrigin = (row: number, col: number): [number, number] => [
  col * COL_DX + row * ROW_DX,
  -13 + col * COL_DY + row * ROW_DY,
];

const pt = (x: number, y: number) => `${x.toFixed(2)},${y.toFixed(2)}`;

function keyGeometry(ox: number, oy: number) {
  const trX = ox + LID_W_DX;
  const trY = oy + LID_W_DY;
  const blX = ox + LID_H_DX;
  const blY = oy + LID_H_DY;
  const brX = ox + LID_W_DX + LID_H_DX;
  const brY = oy + LID_W_DY + LID_H_DY;

  return {
    lid: `${pt(ox, oy)} ${pt(trX, trY)} ${pt(brX, brY)} ${pt(blX, blY)}`,
    sideL: `${pt(blX, blY)} ${pt(brX, brY)} ${pt(brX, brY + SKIRT_H)} ${pt(blX, blY + SKIRT_H)}`,
    sideR: `${pt(trX, trY)} ${pt(brX, brY)} ${pt(brX, brY + SKIRT_H)} ${pt(trX, trY + SKIRT_H)}`,
    rim: `M${blX.toFixed(2)} ${blY.toFixed(2)}L${brX.toFixed(2)} ${brY.toFixed(2)}L${trX.toFixed(2)} ${trY.toFixed(2)}M${brX.toFixed(2)} ${brY.toFixed(2)}L${brX.toFixed(2)} ${(brY + SKIRT_H).toFixed(2)}`,
    rimExtra: `M${blX.toFixed(2)} ${(blY + SKIRT_H).toFixed(2)}L${brX.toFixed(2)} ${(brY + SKIRT_H).toFixed(2)}L${trX.toFixed(2)} ${(trY + SKIRT_H).toFixed(2)}`,
    clip: `${pt(blX - 1, blY + 5.42)} ${pt(brX, brY + SKIRT_H)} ${pt(trX + 1, trY + 5.42)} ${pt(trX + 1, oy - 33)} ${pt(blX - 1, oy - 42.6)}`,
    hit: `${pt(ox, oy)} ${pt(trX, trY)} ${pt(trX, trY + SKIRT_H)} ${pt(brX, brY + SKIRT_H)} ${pt(blX, blY + SKIRT_H)} ${pt(blX, blY)}`,
  };
}

/* Dashed isometric floor grid (cell half-dims 24.25 × 14) */
const FLOOR_TILE_DX_C = 24.25;
const FLOOR_TILE_DY_C = 14;
const FLOOR_TILE_DX_R = -24.25;
const FLOOR_TILE_DY_R = 14;

const FLOOR_CELLS: [number, number][] = [];
for (let r = -7; r <= 11; r++) {
  for (let c = -6; c <= 14; c++) {
    const cx = c * FLOOR_TILE_DX_C + r * FLOOR_TILE_DX_R;
    const cy = c * FLOOR_TILE_DY_C + r * FLOOR_TILE_DY_R;
    if (cx > -210 && cx < 450 && cy > -110 && cy < 380) {
      FLOOR_CELLS.push([cx, cy]);
    }
  }
}

const LANG_KEY_SPEC: { label: string; href?: string; extra?: boolean }[] = [
  // Row 0
  { label: ".py" }, { label: ".js" }, { label: ".ts" }, { label: ".go" },
  { label: ".jsx" }, { label: ".tsx" }, { label: ".rs" }, { label: ".c" },
  // Row 1
  { label: ".cpp" }, { label: ".swift" }, { label: ".zig" }, { label: ".m" },
  { label: ".v" }, { label: ".pas" }, { label: ".sol", extra: true }, { label: ".java" },
  // Row 2
  { label: ".kt" }, { label: ".scala" }, { label: ".groovy" }, { label: ".cs" },
  { label: ".vb", extra: true }, { label: ".rb" }, { label: ".php" }, { label: ".lua" },
  // Row 3
  { label: ".ps1" }, { label: ".ex" }, { label: ".erl", extra: true }, { label: ".ml", extra: true },
  { label: ".lisp", extra: true }, { label: ".sh" }, { label: ".dm", extra: true }, { label: ".jl" },
  // Row 4
  { label: ".f90" }, { label: ".r", extra: true }, { label: ".sql", extra: true }, { label: ".json" },
  { label: ".tf", extra: true }, { label: ".dart" }, { label: ".cob" }, { label: ".mdx", extra: true },
];

const PAGE_KEY_SPEC: { label: string; href?: string; extra?: boolean }[] = [
  // Row 0
  { label: "HOME", href: "/" }, { label: ".ts", href: "/languages" }, { label: ".py", href: "/languages" }, { label: ".go", href: "/languages" },
  { label: ".rs", href: "/languages" }, { label: "AST", href: "/how-it-works" }, { label: "BFS", href: "/how-it-works" }, { label: "GRAPH", href: "/dashboard" },
  // Row 1
  { label: "DOCS", href: "/how-it-works" }, { label: "LANGS", href: "/languages" }, { label: "PRICING", href: "/pricing" }, { label: "JSONB", href: "/how-it-works" },
  { label: "DIFF", href: "/dashboard" }, { label: "AUDIT", href: "/dashboard" }, { label: "MCP", extra: true }, { label: "TLS", href: "/security" },
  // Row 2 (slot index 18 = center hero key, always highlighted with activeLabel!)
  { label: "TRUST", href: "/security" }, { label: "TEAM", href: "/developers" }, { label: "PAGE" }, { label: "BYOK", href: "/security" },
  { label: "RLS", extra: true }, { label: "JWT", href: "/security" }, { label: "PING", href: "/feedback" }, { label: "ASK", href: "/auth/sign-in" },
  // Row 3
  { label: ".cpp", href: "/languages" }, { label: ".java", href: "/languages" }, { label: ".rb", extra: true }, { label: ".php", extra: true },
  { label: ".swift", extra: true }, { label: "NODE", href: "/dashboard" }, { label: "EDGE", extra: true }, { label: "REPO", href: "/dashboard" },
  // Row 4
  { label: "SYNC", href: "/dashboard" }, { label: ".sql", extra: true }, { label: "ENV", extra: true }, { label: "API", href: "/how-it-works" },
  { label: "CLI", extra: true }, { label: "PRO", href: "/pricing" }, { label: "FREE", href: "/pricing" }, { label: "LOG", extra: true },
];

/**
 * 40-Key Staggered 3D Isometric Mechanical Keyboard.
 *   - Solid beveled `#0D4327` / `#0B301E` / `#062314` chassis deck (`14px` skirt)
 *   - 40 low-profile (`6px` skirt) staggered keycaps with per-key `<clipPath>`
 *   - 349 gradient-masked dashed isometric floor tiles (`translateY(-3.5px)` hover)
 *   - Exact `12s` sequential wave (`0.80s -> 8.32s`, `0.16s` stagger, `0.80s` row gap)
 *   - Vivid mint/emerald highlighted active key displaying the current open page name
 */
export function IsometricKeyboard({
  activeLabel,
  mode = "pages",
  className,
}: {
  activeLabel: string;
  mode?: "pages" | "languages";
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const router = useRouter();

  const keys: KeyEntry[] = [];
  const activeIdx = mode === "languages" ? 2 : 18; // .ts/LANGS slot on /languages, center slot on inner pages
  const spec = mode === "languages" ? LANG_KEY_SPEC : PAGE_KEY_SPEC;

  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 8; c++) {
      const i = r * 8 + c;
      const item = spec[i];
      const delay = 0.8 + r * 1.6 + c * 0.16;
      const isActive = i === activeIdx;
      keys.push({
        row: r,
        col: c,
        label: isActive ? activeLabel : item.label,
        kind: isActive ? "active" : item.extra ? "extra" : "solid",
        href: isActive ? undefined : item.href,
        delay: Number(delay.toFixed(2)),
      });
    }
  }

  return (
    <svg
      viewBox={VIEWBOX}
      style={{ aspectRatio: "536 / 372" }}
      className={cn("gf-kbd-svg block h-auto w-full select-none", className)}
      role="img"
      aria-label={`Interactive 3D isometric mechanical keyboard highlighting ${activeLabel}`}
    >
      <defs>
        <linearGradient id={`${uid}-fx`} gradientUnits="userSpaceOnUse" x1="-218" y1="0" x2="458" y2="0">
          <stop offset="0" stopColor="#000" />
          <stop offset="0.2" stopColor="#fff" />
          <stop offset="0.8" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <linearGradient id={`${uid}-fy`} gradientUnits="userSpaceOnUse" x1="0" y1="-96" x2="0" y2="376">
          <stop offset="0" stopColor="#000" />
          <stop offset="0.22" stopColor="#fff" />
          <stop offset="0.78" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <mask id={`${uid}-mx`} maskUnits="userSpaceOnUse" x="-218" y="-96" width="676" height="472">
          <rect x="-218" y="-96" width="676" height="472" fill={`url(#${uid}-fx)`} />
        </mask>
        <mask id={`${uid}-my`} maskUnits="userSpaceOnUse" x="-218" y="-96" width="676" height="472">
          <rect x="-218" y="-96" width="676" height="472" fill={`url(#${uid}-fy)`} />
        </mask>
        {keys.map((k, idx) => {
          const [ox, oy] = keyOrigin(k.row, k.col);
          const geo = keyGeometry(ox, oy);
          return (
            <clipPath key={`cp-${idx}`} id={`${uid}-k${idx}`} clipPathUnits="userSpaceOnUse">
              <polygon points={geo.clip} />
            </clipPath>
          );
        })}
      </defs>

      {/* Gradient-masked isometric dashed ground floor */}
      <g mask={`url(#${uid}-mx)`}>
        <g mask={`url(#${uid}-my)`}>
          {FLOOR_CELLS.map(([cx, cy], idx) => {
            const poly = `${cx.toFixed(1)},${(cy - 14).toFixed(1)} ${(cx + 24.25).toFixed(1)},${cy.toFixed(1)} ${cx.toFixed(1)},${(cy + 14).toFixed(1)} ${(cx - 24.25).toFixed(1)},${cy.toFixed(1)}`;
            return (
              <g key={idx} className="gf-kbd-cell">
                <polygon points={poly} className="gf-kbd-ground" />
                <polygon points={poly} className="gf-kbd-tile" />
              </g>
            );
          })}
        </g>
      </g>

      {/* Solid Dark Forest-Emerald Keyboard Chassis Deck (14px bevel) */}
      <polygon points="0,-14 363.73,196 218.24,280 -145.49,70" className="gf-kbd-homeT" />
      <polygon points="-145.49,70 218.24,280 218.24,294 -145.49,84" className="gf-kbd-homeL" />
      <polygon points="363.73,196 218.24,280 218.24,294 363.73,210" className="gf-kbd-homeR" />

      {/* 40 Staggered Low-Profile Isometric Keycaps */}
      {keys.map((k, idx) => {
        const [ox, oy] = keyOrigin(k.row, k.col);
        const geo = keyGeometry(ox, oy);
        const isActive = k.kind === "active";
        const isExtra = k.kind === "extra";
        const fontSize = k.label.length >= 7 ? 7.2 : k.label.length >= 5 ? 8.4 : 9.6;

        return (
          <g
            key={idx}
            className={cn(
              "gf-kbd-key",
              isActive ? "gf-kbd-active" : isExtra ? "gf-kbd-extra" : "gf-kbd-solid",
              k.href && "cursor-pointer"
            )}
            style={!isActive ? ({ ["--d" as string]: `${k.delay}s` } as React.CSSProperties) : undefined}
            onClick={k.href ? () => router.push(k.href!) : undefined}
            role={k.href ? "link" : undefined}
            aria-label={k.href ? `Go to ${k.label}` : isActive ? `Current page: ${k.label}` : undefined}
          >
            {isExtra && <path className="gf-kbd-rim" d={geo.rimExtra} />}
            <g clipPath={`url(#${uid}-k${idx})`}>
              <g className="gf-kbd-cap">
                <g className={cn(!isActive && "gf-kbd-press")}>
                  <polygon className="gf-kbd-sideL" points={geo.sideL} />
                  <polygon className="gf-kbd-sideR" points={geo.sideR} />
                  <polygon className="gf-kbd-lid" points={geo.lid} />
                  <polygon className="gf-kbd-flash" points={geo.lid} />
                  <path className="gf-kbd-rim" d={geo.rim} />
                  <text
                    x="21"
                    y="14.4"
                    textAnchor="middle"
                    fontSize={fontSize}
                    fontWeight={isActive ? 700 : 520}
                    fontFamily="var(--font-mono), ui-monospace, monospace"
                    fill={
                      isActive
                        ? "#062314"
                        : isExtra
                          ? "#FFFFFF"
                          : "rgba(6, 35, 20, 0.84)"
                    }
                    transform={`matrix(0.87 0.5 -0.87 0.5 ${ox.toFixed(2)} ${oy.toFixed(2)})`}
                    className="pointer-events-none"
                  >
                    {k.label}
                  </text>
                </g>
              </g>
            </g>
            <polygon points={geo.hit} fill="transparent" stroke="none" />
          </g>
        );
      })}
    </svg>
  );
}
