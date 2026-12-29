"use client";

import { useEffect, useRef } from "react";

/**
 * Real HTML5 <canvas> emerald-grain hero backdrop.
 * Renders a smooth vertical/radial emerald-to-obsidian field with subtle live
 * film grain, drifting pixel squares, and faint twinkle asterisks.
 * Respects prefers-reduced-motion cleanly (draws one crisp static frame).
 */
export function EmeraldCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;
    let width = 0;
    let height = 0;

    // Deterministic floating pixel field
    const pixels = Array.from({ length: 34 }, (_, i) => {
      const s = (i * 9301 + 49297) % 233280;
      const r1 = s / 233280;
      const r2 = ((s * 7 + 131) % 233280) / 233280;
      const r3 = ((s * 13 + 73) % 233280) / 233280;
      return {
        x: r1,
        y: r2 * 0.88,
        size: i % 5 === 0 ? 4 : i % 3 === 0 ? 3 : 2,
        speed: 0.008 + r3 * 0.016,
        phase: r2 * Math.PI * 2,
        spark: i % 9 === 0,
      };
    });

    // Small offscreen grain tile for fast composite blitting (60fps smooth)
    const noiseCanvas = document.createElement("canvas");
    noiseCanvas.width = 160;
    noiseCanvas.height = 160;
    const nctx = noiseCanvas.getContext("2d");
    if (nctx) {
      const img = nctx.createImageData(160, 160);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.random() > 0.5 ? 255 : 0;
        img.data[i] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = v;
        img.data[i + 3] = 16;
      }
      nctx.putImageData(img, 0, 0);
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (timeSec: number) => {
      // Base emerald-to-obsidian radial + vertical wash
      const grad = ctx.createRadialGradient(
        width * 0.5,
        height * -0.05,
        width * 0.04,
        width * 0.5,
        height * 0.35,
        Math.max(width, height) * 0.85
      );
      grad.addColorStop(0, "#A9F2CD");
      grad.addColorStop(0.28, "#45C484");
      grad.addColorStop(0.58, "#107B47");
      grad.addColorStop(0.84, "#083A21");
      grad.addColorStop(1, "#062314");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Subtle drifting diagonal light band
      const shift = reduced ? 0.5 : 0.5 + Math.sin(timeSec * 0.28) * 0.14;
      const beam = ctx.createRadialGradient(
        width * shift,
        height * 0.14,
        0,
        width * shift,
        height * 0.14,
        width * 0.42
      );
      beam.addColorStop(0, "rgba(134, 242, 189, 0.22)");
      beam.addColorStop(1, "rgba(6, 35, 20, 0)");
      ctx.fillStyle = beam;
      ctx.fillRect(0, 0, width, height);

      // Tiled film grain
      const pattern = ctx.createPattern(noiseCanvas, "repeat");
      if (pattern) {
        ctx.save();
        ctx.globalAlpha = 0.65;
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      // Floating pixel squares & tiny sparkles
      for (const p of pixels) {
        const dy = reduced ? 0 : ((timeSec * p.speed) % 1) * 0.12;
        const px = p.x * width;
        const py = ((p.y - dy + 1) % 0.92) * height;
        const twinkle = reduced ? 0.36 : 0.16 + 0.32 * (0.5 + 0.5 * Math.sin(timeSec * 1.4 + p.phase));

        ctx.fillStyle = `rgba(255, 255, 255, ${twinkle.toFixed(3)})`;
        if (p.spark) {
          ctx.fillRect(px - p.size * 1.2, py - 0.5, p.size * 2.4, 1);
          ctx.fillRect(px - 0.5, py - p.size * 1.2, 1, p.size * 2.4);
        } else {
          ctx.fillRect(Math.round(px), Math.round(py), p.size, p.size);
        }
      }
    };

    resize();
    draw(0);

    const onResize = () => {
      resize();
      if (reduced) draw(0);
    };
    window.addEventListener("resize", onResize);

    if (!reduced) {
      const start = performance.now();
      const loop = (now: number) => {
        draw((now - start) / 1000);
        rafId = window.requestAnimationFrame(loop);
      };
      rafId = window.requestAnimationFrame(loop);
    }

    return () => {
      window.removeEventListener("resize", onResize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}

/**
 * Crisp tiled inline SVG math/logic symbol overlay (`.symfield`).
 */
export function MathSymbolField() {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='900' height='525' viewBox='0 0 900 525'><g font-family='ui-monospace,SFMono-Regular,Menlo,monospace' font-size='13' fill='%23f4f8f6'><text x='42' y='64' opacity='.18'>∀</text><text x='186' y='44' opacity='.15'>dy/dx</text><text x='362' y='88' opacity='.21'>∅</text><text x='540' y='52' opacity='.16'>≡</text><text x='710' y='96' opacity='.19'>n→∞</text><text x='832' y='60' opacity='.15'>⊕</text><text x='118' y='168' opacity='.16'>○→○</text><text x='284' y='152' opacity='.20'>⊢</text><text x='466' y='184' opacity='.15'>∑AST</text><text x='642' y='164' opacity='.22'>⊂</text><text x='792' y='210' opacity='.16'>⇒</text><text x='64' y='296' opacity='.20'>BFS</text><text x='218' y='276' opacity='.15'>≅</text><text x='392' y='312' opacity='.18'>lim</text><text x='578' y='282' opacity='.16'>≠</text><text x='734' y='324' opacity='.20'>∝</text><text x='146' y='412' opacity='.15'>∞</text><text x='314' y='398' opacity='.21'>∎</text><text x='496' y='432' opacity='.16'>⊙</text><text x='674' y='406' opacity='.18'>θ</text><text x='824' y='452' opacity='.15'>∉</text></g></svg>`;
  const encoded = `url("data:image/svg+xml;utf8,${encodeURIComponent(svg).replace(/%20/g, " ")}")`;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
      style={{
        backgroundImage: encoded,
        backgroundRepeat: "repeat",
        backgroundSize: "900px 525px",
      }}
    />
  );
}

/**
 * Exact 7-row crisp `4×4px` stepped pixel-dither edge (`shapeRendering="crispEdges"`)
 * transitioning cleanly from the emerald hero canvas to `#FFFFFF`.
 */
export function HeroPixelEdge({ fill = "#FFFFFF" }: { fill?: string }) {
  const cols = 320;
  const rows = 7;
  // Deterministic non-repeating pseudo-random dither density per row (0% top -> 100% bottom)
  const densities = [0.07, 0.19, 0.36, 0.56, 0.76, 0.91, 1];
  const rects: string[] = [];

  for (let r = 0; r < rows; r++) {
    const threshold = densities[r];
    for (let c = 0; c < cols; c++) {
      // Integer hash for crisp organic pixel scatter with zero visible tiling
      let h = (c * 374761393 + r * 668265263) ^ 0x5bd1e995;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      const val = ((h ^ (h >>> 16)) >>> 0) / 4294967296;
      if (val < threshold) {
        rects.push(`M${c * 4} ${r * 4}h4v4h-4z`);
      }
    }
  }

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${cols * 4} ${rows * 4}`}
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      className="pointer-events-none block h-[28px] w-full sm:h-[32px]"
    >
      <path fill={fill} d={rects.join("")} />
    </svg>
  );
}
