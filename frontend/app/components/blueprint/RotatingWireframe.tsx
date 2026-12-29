"use client";

import { useEffect, useRef } from "react";

type WireVariant = "cube" | "sphere" | "helix" | "icosahedron" | "wave" | "cloud";

/**
 * Live JS-projected 3D dashed wireframe SVG for blueprint feature frames,
 * `#features` frame, `#trust` 96×96 icons, mega-menu cube, and `#feat` tall
 * 3D node-cloud graph. Updates `<path d="...">` smoothly every frame and
 * respects prefers-reduced-motion cleanly.
 */
export function RotatingWireframe({
  variant,
  size = 180,
  className,
  speed = 0.65,
  speedBoost = false,
}: {
  variant: WireVariant;
  size?: number;
  className?: string;
  speed?: number;
  speedBoost?: boolean;
}) {
  const mainPathRef = useRef<SVGPathElement>(null);
  const accentPathRef = useRef<SVGPathElement>(null);
  const nodesRef = useRef<SVGGElement>(null);
  const boostRef = useRef(speedBoost);

  useEffect(() => {
    boostRef.current = speedBoost;
  }, [speedBoost]);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;
    const cx = 100;
    const cy = 100;

    const proj = (x: number, y: number, z: number, ax: number, ay: number, scale: number) => {
      // Rotate Y
      const cy1 = Math.cos(ay);
      const sy1 = Math.sin(ay);
      const x1 = x * cy1 - z * sy1;
      const z1 = x * sy1 + z * cy1;
      // Rotate X
      const cx1 = Math.cos(ax);
      const sx1 = Math.sin(ax);
      const y2 = y * cx1 - z1 * sx1;
      const z2 = y * sx1 + z1 * cx1;
      const persp = 3.2 / (3.2 - z2 * 0.48);
      return {
        x: cx + x1 * scale * persp,
        y: cy + y2 * scale * persp,
        z: z2,
      };
    };

    const drawFrame = (t: number) => {
      const ay = t * speed;
      const ax = 0.48 + Math.sin(t * 0.45) * 0.14;

      let mainD = "";
      let accentD = "";

      if (variant === "cube") {
        const v: [number, number, number][] = [
          [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
          [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
        ];
        const pts = v.map(([x, y, z]) => proj(x, y, z, ax, ay, 48));
        const edges: [number, number][] = [
          [0, 1], [1, 2], [2, 3], [3, 0],
          [4, 5], [5, 6], [6, 7], [7, 4],
          [0, 4], [1, 5], [2, 6], [3, 7],
        ];
        edges.forEach(([a, b], i) => {
          const seg = `M${pts[a].x.toFixed(1)} ${pts[a].y.toFixed(1)}L${pts[b].x.toFixed(1)} ${pts[b].y.toFixed(1)}`;
          if (i < 4 || i === 8 || i === 10) accentD += seg;
          else mainD += seg;
        });
        // Inner core diagonal
        accentD += `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}L${pts[6].x.toFixed(1)} ${pts[6].y.toFixed(1)}`;
      } else if (variant === "sphere") {
        const r = 1.0;
        for (let lat = -2; lat <= 2; lat++) {
          const phi = (lat / 3) * (Math.PI / 2);
          let seg = "";
          for (let i = 0; i <= 28; i++) {
            const th = (i / 28) * Math.PI * 2;
            const p = proj(
              r * Math.cos(phi) * Math.cos(th),
              r * Math.sin(phi),
              r * Math.cos(phi) * Math.sin(th),
              ax,
              ay,
              64
            );
            seg += `${i === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
          }
          if (lat === 0) accentD += seg;
          else mainD += seg;
        }
        for (let lon = 0; lon < 4; lon++) {
          const th = (lon / 4) * Math.PI;
          let seg = "";
          for (let i = 0; i <= 28; i++) {
            const phi = (i / 28) * Math.PI * 2;
            const p = proj(
              r * Math.sin(phi) * Math.cos(th),
              r * Math.cos(phi),
              r * Math.sin(phi) * Math.sin(th),
              ax,
              ay,
              64
            );
            seg += `${i === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
          }
          mainD += seg;
        }
      } else if (variant === "helix") {
        let s1 = "";
        let s2 = "";
        for (let i = 0; i <= 28; i++) {
          const u = i / 28;
          const y = (u - 0.5) * 2.1;
          const ang = u * Math.PI * 3 + ay;
          const p1 = proj(Math.cos(ang) * 0.72, y, Math.sin(ang) * 0.72, 0.25, 0.2, 62);
          const p2 = proj(Math.cos(ang + Math.PI) * 0.72, y, Math.sin(ang + Math.PI) * 0.72, 0.25, 0.2, 62);
          s1 += `${i === 0 ? "M" : "L"}${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
          s2 += `${i === 0 ? "M" : "L"}${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
          if (i % 4 === 0) {
            mainD += `M${p1.x.toFixed(1)} ${p1.y.toFixed(1)}L${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
          }
        }
        mainD += s2;
        accentD = s1;
      } else if (variant === "icosahedron") {
        const g = 1.15;
        const pts3: [number, number, number][] = [
          [0, g, 0], [0, -g, 0],
          [1, 0.35, 0], [-1, 0.35, 0], [0, 0.35, 1], [0, 0.35, -1],
          [0.7, -0.4, 0.7], [-0.7, -0.4, 0.7], [0.7, -0.4, -0.7], [-0.7, -0.4, -0.7],
        ];
        const pts = pts3.map(([x, y, z]) => proj(x, y, z, ax, ay, 56));
        const ring1 = [0, 2, 4, 3, 5, 2];
        const ring2 = [1, 6, 7, 9, 8, 6];
        const cross: [number, number][] = [
          [0, 4], [0, 3], [0, 5], [2, 6], [2, 8], [4, 6], [4, 7], [3, 7], [3, 9], [5, 8], [5, 9], [1, 7], [1, 8], [1, 9],
        ];
        for (let i = 0; i < ring1.length - 1; i++) {
          accentD += `M${pts[ring1[i]].x.toFixed(1)} ${pts[ring1[i]].y.toFixed(1)}L${pts[ring1[i + 1]].x.toFixed(1)} ${pts[ring1[i + 1]].y.toFixed(1)}`;
        }
        for (let i = 0; i < ring2.length - 1; i++) {
          mainD += `M${pts[ring2[i]].x.toFixed(1)} ${pts[ring2[i]].y.toFixed(1)}L${pts[ring2[i + 1]].x.toFixed(1)} ${pts[ring2[i + 1]].y.toFixed(1)}`;
        }
        cross.forEach(([a, b]) => {
          mainD += `M${pts[a].x.toFixed(1)} ${pts[a].y.toFixed(1)}L${pts[b].x.toFixed(1)} ${pts[b].y.toFixed(1)}`;
        });
      } else if (variant === "wave") {
        const grid = 6;
        for (let row = 0; row < grid; row++) {
          let seg = "";
          for (let col = 0; col < grid; col++) {
            const x = (col / (grid - 1) - 0.5) * 2.1;
            const z = (row / (grid - 1) - 0.5) * 2.1;
            const y = Math.sin(x * 2.1 + t * 1.4) * Math.cos(z * 1.8 + t * 0.9) * 0.42;
            const p = proj(x, y, z, 0.58, 0.35 + Math.sin(t * 0.25) * 0.16, 56);
            seg += `${col === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
          }
          if (row === 2 || row === 3) accentD += seg;
          else mainD += seg;
        }
        for (let col = 0; col < grid; col++) {
          let seg = "";
          for (let row = 0; row < grid; row++) {
            const x = (col / (grid - 1) - 0.5) * 2.1;
            const z = (row / (grid - 1) - 0.5) * 2.1;
            const y = Math.sin(x * 2.1 + t * 1.4) * Math.cos(z * 1.8 + t * 0.9) * 0.42;
            const p = proj(x, y, z, 0.58, 0.35 + Math.sin(t * 0.25) * 0.16, 56);
            seg += `${row === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
          }
          mainD += seg;
        }
      } else {
        // Tall 3D dotted node-cloud graph (Bento Card 1)
        const count = 18;
        const pts3: [number, number, number][] = [];
        for (let i = 0; i < count; i++) {
          const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
          const th = Math.PI * (1 + Math.sqrt(5)) * i;
          pts3.push([
            Math.sin(phi) * Math.cos(th),
            Math.cos(phi) * 1.15,
            Math.sin(phi) * Math.sin(th),
          ]);
        }
        const pts = pts3.map(([x, y, z]) => proj(x, y, z, ax * 0.7, ay * 0.65, 62));
        for (let i = 0; i < pts.length; i++) {
          const j1 = (i + 3) % pts.length;
          const j2 = (i + 5) % pts.length;
          mainD += `M${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)}L${pts[j1].x.toFixed(1)} ${pts[j1].y.toFixed(1)}`;
          if (i % 3 === 0) {
            accentD += `M${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)}L${pts[j2].x.toFixed(1)} ${pts[j2].y.toFixed(1)}`;
          }
        }
        if (nodesRef.current) {
          const circles = nodesRef.current.children;
          for (let i = 0; i < circles.length && i < pts.length; i++) {
            const el = circles[i] as SVGCircleElement;
            el.setAttribute("cx", pts[i].x.toFixed(1));
            el.setAttribute("cy", pts[i].y.toFixed(1));
            el.setAttribute("r", (2.4 + (pts[i].z + 1.2) * 1.2).toFixed(1));
            el.setAttribute("opacity", Math.max(0.28, Math.min(1, 0.5 + pts[i].z * 0.4)).toFixed(2));
          }
        }
      }

      mainPathRef.current?.setAttribute("d", mainD);
      accentPathRef.current?.setAttribute("d", accentD);
    };

    drawFrame(0.3);
    if (!reduced) {
      let last = performance.now();
      let phase = 0.3;
      const tick = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        phase += dt * (boostRef.current ? 1.85 : 1);
        drawFrame(phase);
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [variant, speed]);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        ref={mainPathRef}
        stroke="#062314"
        strokeWidth="1.15"
        strokeOpacity="0.58"
        strokeDasharray="3.5 3.5"
      />
      <path
        ref={accentPathRef}
        stroke="#118D4F"
        strokeWidth="1.4"
      />
      {variant === "cloud" && (
        <g ref={nodesRef}>
          {Array.from({ length: 18 }, (_, i) => (
            <circle
              key={i}
              cx="100"
              cy="100"
              r="3"
              fill={i % 3 === 0 ? "#118D4F" : "#062314"}
            />
          ))}
        </g>
      )}
    </svg>
  );
}
