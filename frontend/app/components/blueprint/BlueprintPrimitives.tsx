import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Crisp emerald L-bracket corner ticks (`┌ ┐ └ ┘`) framing spotlighted
 * blueprint elements, active FAQ items, comparison columns, and Pro pricing.
 */
export function CornerBrackets({
  color = "#118D4F",
  size = 11,
  stroke = 1.25,
  topOnly = false,
  className,
}: {
  color?: string;
  size?: number;
  stroke?: number;
  topOnly?: boolean;
  className?: string;
}) {
  const s = `${size}px`;
  const b = `${stroke}px solid ${color}`;

  return (
    <span
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 z-10", className)}
    >
      <span
        style={{ width: s, height: s, borderTop: b, borderLeft: b }}
        className="absolute -top-px -left-px"
      />
      <span
        style={{ width: s, height: s, borderTop: b, borderRight: b }}
        className="absolute -top-px -right-px"
      />
      {!topOnly && (
        <>
          <span
            style={{ width: s, height: s, borderBottom: b, borderLeft: b }}
            className="absolute -bottom-px -left-px"
          />
          <span
            style={{ width: s, height: s, borderBottom: b, borderRight: b }}
            className="absolute -bottom-px -right-px"
          />
        </>
      )}
    </span>
  );
}

/**
 * Monospace eyebrow chip (`rgba(6,35,20,0.05)` bg, `2px` radius).
 */
export function EyebrowChip({
  children,
  tone = "default",
  className,
}: {
  children: React.ReactNode;
  tone?: "default" | "green" | "dark";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-[2px] px-2.5 py-1 font-mono text-[12.5px] leading-none font-normal tracking-[-0.01em]",
        tone === "green"
          ? "bg-[rgba(17,141,79,0.10)] text-[#118D4F]"
          : tone === "dark"
            ? "bg-[rgba(255,255,255,0.12)] text-[#86F2BD]"
            : "bg-[rgba(6,35,20,0.05)] text-[rgba(6,35,20,0.62)]",
        className
      )}
    >
      {children}
    </span>
  );
}

/**
 * Pixel-dithered stepped bottom edge transitioning cleanly from the emerald
 * hero canvas into the crisp `#FFFFFF` page surface.
 */
export function PixelDitherEdge({ fill = "#FFFFFF" }: { fill?: string }) {
  // Deterministic crisp stepped pixel matrix (zero Math.random → SSR-safe)
  const cols = 48;
  const rows = [
    "001000100001000010010000010001000010001000010010",
    "010101010010100100101001010010100100101001010010",
    "101101101011010110110101101011010110110101101011",
    "111011111110111110111111101111101111111011111110",
    "111111111111111111111111111111111111111111111111",
  ];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative w-full overflow-hidden leading-none"
    >
      <svg
        viewBox={`0 0 ${cols * 10} ${rows.length * 10}`}
        preserveAspectRatio="none"
        className="block h-[36px] w-full sm:h-[46px]"
      >
        {rows.map((row, rIdx) =>
          row.split("").map((cell, cIdx) =>
            cell === "1" ? (
              <rect
                key={`${rIdx}-${cIdx}`}
                x={cIdx * 10}
                y={rIdx * 10}
                width={10.5}
                height={10.5}
                fill={fill}
              />
            ) : null
          )
        )}
      </svg>
    </div>
  );
}

/**
 * Geometric comparison state glyph (`yes`, `partial`, `no`).
 */
export function StateGlyph({ state }: { state: "yes" | "partial" | "no" }) {
  if (state === "yes") {
    return (
      <span
        aria-label="Supported"
        className="inline-flex size-5 items-center justify-center rounded-[2px] bg-[#118D4F] text-white"
      >
        <Check className="size-3.5" strokeWidth={2.5} aria-hidden="true" />
      </span>
    );
  }
  if (state === "partial") {
    return (
      <span
        aria-label="Partial"
        className="relative inline-flex size-5 items-center justify-center overflow-hidden rounded-[2px] border border-[rgba(6,35,20,0.28)] bg-white"
      >
        <span
          className="absolute inset-y-0 left-0 w-1/2 bg-[rgba(6,35,20,0.45)]"
          aria-hidden="true"
        />
      </span>
    );
  }
  return (
    <span
      aria-label="Not supported"
      className="inline-flex size-5 items-center justify-center rounded-[2px] border border-[rgba(6,35,20,0.14)] text-[rgba(6,35,20,0.34)]"
    >
      <X className="size-3" strokeWidth={2} aria-hidden="true" />
    </span>
  );
}

/**
 * Minimalist dashed-wireframe 3D geometric SVGs for Trust row and How It Works.
 */
export function WireframeIcon({
  variant,
  size = 56,
  className,
}: {
  variant: "sphere" | "helix" | "cube" | "wave";
  size?: number;
  className?: string;
}) {
  if (variant === "sphere") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
        <circle cx="32" cy="32" r="22" stroke="#062314" strokeWidth="1.2" strokeDasharray="3 3" />
        <ellipse cx="32" cy="32" rx="22" ry="9" stroke="#118D4F" strokeWidth="1.2" />
        <ellipse cx="32" cy="32" rx="9" ry="22" stroke="#062314" strokeWidth="1.1" strokeOpacity="0.6" strokeDasharray="2 3" />
        <circle cx="32" cy="32" r="2.2" fill="#118D4F" />
      </svg>
    );
  }
  if (variant === "helix") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
        <path d="M18 12C46 18 18 32 46 38C18 44 46 52 18 54" stroke="#062314" strokeWidth="1.2" strokeDasharray="3 3" />
        <path d="M46 12C18 18 46 32 18 38C46 44 18 52 46 54" stroke="#118D4F" strokeWidth="1.2" />
        <line x1="22" y1="20" x2="42" y2="20" stroke="#062314" strokeWidth="1" strokeOpacity="0.4" />
        <line x1="22" y1="32" x2="42" y2="32" stroke="#062314" strokeWidth="1" strokeOpacity="0.4" />
        <line x1="22" y1="45" x2="42" y2="45" stroke="#062314" strokeWidth="1" strokeOpacity="0.4" />
      </svg>
    );
  }
  if (variant === "cube") {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
        <polygon points="32,10 52,21 52,43 32,54 12,43 12,21" stroke="#062314" strokeWidth="1.2" strokeDasharray="3 3" />
        <polyline points="12,21 32,32 52,21" stroke="#118D4F" strokeWidth="1.2" />
        <line x1="32" y1="32" x2="32" y2="54" stroke="#118D4F" strokeWidth="1.2" />
        <circle cx="32" cy="32" r="2.5" fill="#118D4F" />
        <circle cx="32" cy="10" r="2" fill="#062314" />
        <circle cx="52" cy="43" r="2" fill="#062314" />
        <circle cx="12" cy="43" r="2" fill="#062314" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
      <path d="M8 26C16 14 24 38 32 26C40 14 48 38 56 26" stroke="#118D4F" strokeWidth="1.3" />
      <path d="M8 34C16 22 24 46 32 34C40 22 48 46 56 34" stroke="#062314" strokeWidth="1.15" strokeDasharray="3 3" />
      <path d="M8 42C16 30 24 54 32 42C40 30 48 54 56 42" stroke="#062314" strokeWidth="1.05" strokeOpacity="0.55" strokeDasharray="2 3" />
    </svg>
  );
}
