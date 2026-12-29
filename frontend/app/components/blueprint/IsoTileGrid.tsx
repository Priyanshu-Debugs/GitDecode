import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface IsoLogoSlot {
  rc: string;
  bg?: string;
  pad?: boolean;
  label: string;
  content: ReactNode;
}

/**
 * Interactive isometric dashed-tile backdrop.
 * Uses `transform: rotate(-30deg) scaleY(0.87) skew(30deg)`.
 * Every tile lifts `translate(3.2px, -3px)` with `#f2f4f3` fill on fine-pointer hover.
 */
export function IsoTileGrid({
  rows = 6,
  cols = 8,
  cell = 96,
  gap = 0,
  dx = 0,
  dy = 56,
  spaced = false,
  logos,
  className,
}: {
  rows?: number;
  cols?: number;
  cell?: number;
  gap?: number;
  dx?: number;
  dy?: number;
  spaced?: boolean;
  logos?: Record<string, IsoLogoSlot>;
  className?: string;
}) {
  const rowWidth = cols * cell + Math.max(0, cols - 1) * gap;

  return (
    <div
      aria-hidden="true"
      className={cn("gf-iso", spaced && "gf-iso-spaced", className)}
      style={{
        ["--dx" as string]: `${dx}px`,
        ["--dy" as string]: `${dy}px`,
        ["--cell" as string]: `${cell}px`,
      }}
    >
      <div className="gf-isoT">
        <div
          className="gf-isoCol"
          style={{
            width: `${rowWidth}px`,
            ...(gap ? { rowGap: `${gap}px` } : {}),
          }}
        >
          {Array.from({ length: rows }, (_, r) => {
            const count = r % 2 === 1 && !spaced ? cols - 1 : cols;
            return (
              <div
                key={r}
                className="gf-isoRow"
                style={gap ? { columnGap: `${gap}px` } : undefined}
              >
                {Array.from({ length: count }, (_, c) => {
                  const rc = `${r}-${c}`;
                  const slot = logos?.[rc];
                  if (slot) {
                    return (
                      <i
                        key={rc}
                        data-rc={rc}
                        title={slot.label}
                        className={cn("gf-tile gf-tile-logo", slot.pad && "gf-tile-pad")}
                        style={slot.bg ? { backgroundColor: slot.bg } : undefined}
                      >
                        <span className="gf-tile-logo-inner">{slot.content}</span>
                      </i>
                    );
                  }
                  return <i key={rc} data-rc={rc} className="gf-tile" />;
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
