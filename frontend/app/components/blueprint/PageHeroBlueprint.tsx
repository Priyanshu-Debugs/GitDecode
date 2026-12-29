"use client";

import { useState, type ReactNode } from "react";
import { CornerBrackets, EyebrowChip } from "./BlueprintPrimitives";
import { HeroPixelEdge } from "./EmeraldCanvas";
import { IsometricKeyboard } from "./IsometricKeyboard";
import { MorphingBlueprintFigure } from "./MorphingBlueprintFigure";
import { RotatingWireframe } from "./RotatingWireframe";
import { ScrambleLabel } from "./ScrambleLabel";
import { ScrollReveal } from "./ScrollReveal";
import { cn } from "@/lib/utils";

type WireVariant = "cube" | "sphere" | "helix" | "icosahedron" | "wave" | "cloud";

/**
 * Inner-page blueprint emerald-wash hero:
 *   - Full-width emerald wash + masked film-grain overlay
 *   - Stacked `#062314` highlight-strip H1 with chromatic `heroGlitch`
 *   - Large live 3D wireframe or 120-segment morphing figure inside L-brackets
 *   - Stepped `HeroPixelEdge` bottom transition to the body surface below
 */
export function PageHeroBlueprint({
  eyebrow,
  eyebrowTone = "default",
  titleLines,
  subtitle,
  actions,
  figure,
  morphStep = 0,
  activeKeyLabel,
  keyboardMode = "pages",
  figureLabel,
  edgeFill = "#FFFFFF",
  compact = false,
}: {
  eyebrow: string;
  eyebrowTone?: "default" | "green" | "dark";
  titleLines: string[];
  subtitle: string;
  actions?: ReactNode;
  figure: "morph" | "keyboard" | WireVariant;
  morphStep?: number;
  activeKeyLabel?: string;
  keyboardMode?: "pages" | "languages";
  figureLabel: string;
  edgeFill?: string;
  compact?: boolean;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <section className="gf-pg-head gf-hero-scope flex flex-col justify-between">
      <div
        className={cn(
          "mx-auto grid w-full max-w-[1220px] flex-1 items-center gap-8 px-4 sm:px-8 lg:grid-cols-[0.95fr_1.05fr] lg:gap-10",
          compact ? "py-10 sm:py-14" : "py-12 sm:py-16 lg:min-h-[calc(100svh-var(--navbar-height)-32px)] lg:max-h-[680px]"
        )}
      >
        {/* Left Copy */}
        <div className="flex flex-col items-start">
          <ScrollReveal immediate delay={0}>
            <EyebrowChip tone={eyebrowTone}>
              <ScrambleLabel text={eyebrow} hoverScramble />
            </EyebrowChip>
          </ScrollReveal>

          <h1 className="mt-5 flex flex-col items-start gap-1.5 text-[clamp(2rem,4vw,3.2rem)] leading-[1.12] font-normal tracking-[-0.032em]">
            {titleLines.map((line, i) => (
              <ScrollReveal
                key={line}
                as="span"
                immediate
                delay={0.04 + i * 0.06}
                className="inline-block"
              >
                <span
                  className="gf-hero-line-on-in inline-block"
                  style={{ ["--d" as string]: `${0.04 + i * 0.06}s` }}
                >
                  {line}
                </span>
              </ScrollReveal>
            ))}
          </h1>

          <ScrollReveal immediate delay={0.16}>
            <p className="mt-5 max-w-[540px] text-[16px] leading-[1.6] text-[rgba(6,35,20,0.68)]">
              {subtitle}
            </p>
          </ScrollReveal>

          {actions && (
            <ScrollReveal immediate delay={0.22}>
              <div className="mt-7 flex flex-wrap items-center gap-3">{actions}</div>
            </ScrollReveal>
          )}
        </div>

        {/* Right Live 3D Blueprint Figure */}
        <ScrollReveal immediate delay={0.12} className="w-full">
          {figure === "keyboard" ? (
            <div className="relative mx-auto flex w-full max-w-[620px] items-center justify-center lg:-mr-10">
              <IsometricKeyboard
                activeLabel={activeKeyLabel || figureLabel.toUpperCase()}
                mode={keyboardMode}
              />
            </div>
          ) : (
            <div
              onMouseEnter={() => setHovered(true)}
              onMouseLeave={() => setHovered(false)}
              className={cn(
                "relative mx-auto flex w-full flex-col items-center justify-center border border-dashed border-[rgba(6,35,20,0.2)] bg-white/65 backdrop-blur-[4px]",
                compact ? "max-w-[300px] aspect-[4/3] p-5" : "max-w-[380px] aspect-square p-6"
              )}
            >
              <CornerBrackets color="#118D4F" size={16} stroke={1.5} />

              <span className="absolute top-3 left-3.5 font-mono text-[10.5px] text-[rgba(6,35,20,0.48)]">
                [ {figureLabel.toUpperCase()} ]
              </span>
              <span className="absolute top-3 right-3.5 font-mono text-[10.5px] text-[#118D4F]">
                LIVE 3D
              </span>

              {figure === "morph" ? (
                <MorphingBlueprintFigure
                  stepIndex={morphStep}
                  className="h-full w-full max-w-[290px] cursor-crosshair"
                />
              ) : (
                <RotatingWireframe
                  variant={figure}
                  size={compact ? 176 : 260}
                  speed={0.52}
                  speedBoost={hovered}
                />
              )}
            </div>
          )}
        </ScrollReveal>
      </div>

      {/* Stepped Pixel-Dither Bottom Transition */}
      <HeroPixelEdge fill={edgeFill} />
    </section>
  );
}
