"use client";

import { useEffect, useRef } from "react";

type Seg = [[number, number, number], [number, number, number]];

const segKey = (s: Seg): [number, number, number] => {
  const mx = (s[0][0] + s[1][0]) / 2;
  const my = (s[0][1] + s[1][1]) / 2;
  const mz = (s[0][2] + s[1][2]) / 2;
  return [Math.atan2(my, mx), Math.hypot(mx, my), mz];
};

const finalize = (segs: Seg[]): Seg[] => {
  segs.sort((a, b) => {
    const ka = segKey(a);
    const kb = segKey(b);
    return ka[0] - kb[0] || ka[1] - kb[1] || ka[2] - kb[2];
  });
  const zero: [number, number, number] = [0, 0, 0];
  while (segs.length < 120) segs.push([zero, zero]);
  return segs.slice(0, 120);
};

const push = (segs: Seg[], a: [number, number, number], b: [number, number, number]) => {
  if (segs.length < 120) segs.push([a, b]);
};

/**
 * 3 × 120-segment parametric 3D figures:
 *   0 — Twisted stacked square prism tower (24 twisting slices)
 *   1 — Counter-rotating hyperboloid cage (2 × 24-vertex rings + struts)
 *   2 — Concentric radial ripple wave grid (8 × 8 surface)
 */
const FIGURES: ((t: number, size: number) => Seg[])[] = [
  // Figure 0: Twisted prism stack (24 slices × 4 edges = 96 segments)
  (t, s) => {
    const segs: Seg[] = [];
    const r = 0.86 * s;
    const twistMax = 0.42 + 0.3 * Math.sin(0.4 * t);
    for (let i = 0; i < 24; i++) {
      const u = i / 23 - 0.5;
      const z = u * s * 1.7;
      const ang = u * twistMax;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const corners: [number, number, number][] = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([x, y]) => {
        const px = x * r;
        const py = y * r;
        return [px * ca - py * sa, px * sa + py * ca, z];
      });
      for (let e = 0; e < 4; e++) push(segs, corners[e], corners[(e + 1) % 4]);
    }
    return finalize(segs);
  },

  // Figure 1: Twisting hyperboloid cooling-tower cage (96 segments)
  (t, s) => {
    const segs: Seg[] = [];
    const r = 0.62 * s;
    const h = 0.72 * s;
    const spin = 0.16 * t;
    const shear = 0.85 + 0.85 * Math.sin(0.32 * t);
    const ring = (y: number, phase: number): [number, number, number][] =>
      Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2 + phase;
        return [Math.cos(a) * r, y, Math.sin(a) * r];
      });
    const top = ring(h, spin + shear / 2);
    const bot = ring(-h, spin - shear / 2);
    for (let i = 0; i < 24; i++) {
      push(segs, top[i], top[(i + 1) % 24]);
      push(segs, bot[i], bot[(i + 1) % 24]);
    }
    for (let i = 0; i < 24; i++) {
      push(segs, top[i], bot[i]);
      push(segs, top[i], bot[(i + 22) % 24]);
    }
    return finalize(segs);
  },

  // Figure 2: Concentric radial ripple wave grid (112 segments)
  (t, s) => {
    const segs: Seg[] = [];
    const pt = (gx: number, gy: number): [number, number, number] => {
      const nx = (gx / 7 - 0.5) * 2;
      const nz = (gy / 7 - 0.5) * 2;
      const dist = Math.hypot(nx, nz);
      const y = Math.sin(3.4 * dist - 1.2 * t) * s * 0.26 * Math.max(0, 1 - 0.42 * dist);
      return [nx * s, y, nz * s];
    };
    for (let x = 0; x < 8; x++) {
      for (let z = 0; z < 7; z++) push(segs, pt(x, z), pt(x, z + 1));
    }
    for (let x = 0; x < 8; x++) {
      for (let z = 0; z < 7; z++) push(segs, pt(z, x), pt(z + 1, x));
    }
    return finalize(segs);
  },
];

/**
 * Morphing 120-segment 3D wireframe SVG.
 * Smoothly interpolates every segment endpoint over 650ms cubic ease-in-out
 * when `stepIndex` changes, marches `4 4` dashes (`-(11*s) % 8`), and responds
 * with damped pointer tilt on hover.
 */
export function MorphingBlueprintFigure({
  stepIndex,
  className,
}: {
  stepIndex: number;
  className?: string;
}) {
  const pathRef = useRef<SVGPathElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const stateRef = useRef({
    from: stepIndex,
    to: stepIndex,
    morphStart: 0,
    targetYaw: 0,
    targetPitch: 0,
    yaw: 0,
    pitch: 0,
  });

  useEffect(() => {
    const st = stateRef.current;
    if (st.to !== stepIndex) {
      st.from = st.to;
      st.to = stepIndex;
      st.morphStart = performance.now();
    }
  }, [stepIndex]);

  useEffect(() => {
    const path = pathRef.current;
    const svg = svgRef.current;
    if (!path || !svg) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;
    const view = 320;

    const render = (now: number) => {
      const st = stateRef.current;
      const t = reduced ? 0 : Math.max(0, now) / 1000;

      const rawMorph = reduced ? 1 : Math.max(0, Math.min(1, (now - st.morphStart) / 650));
      const w =
        rawMorph < 0.5
          ? 4 * rawMorph * rawMorph * rawMorph
          : 1 - Math.pow(-2 * rawMorph + 2, 3) / 2;

      const figA = FIGURES[st.from % FIGURES.length](t, 1);
      const figB = FIGURES[st.to % FIGURES.length](t, 1);

      st.yaw += (st.targetYaw - st.yaw) * 0.06;
      st.pitch += (st.targetPitch - st.pitch) * 0.06;

      const yaw = -0.62 + (reduced ? 0 : 0.13 * Math.sin(0.23 * t) + 0.42 * st.yaw);
      const pitch = 0.52 + (reduced ? 0 : 0.06 * Math.sin(0.17 * t) - 0.26 * st.pitch);
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);

      const proj = (p: [number, number, number]): [number, number] => {
        const x = p[0] * cy + p[2] * sy;
        const z1 = -p[0] * sy + p[2] * cy;
        const y = p[1] * cp - z1 * sp;
        const z = p[1] * sp + z1 * cp;
        const scale = 5 / (5 + z);
        return [x * scale, y * scale];
      };

      const projected: [[number, number], [number, number]][] = [];
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;

      for (let i = 0; i < 120; i++) {
        const a: [number, number, number] = [
          figA[i][0][0] + (figB[i][0][0] - figA[i][0][0]) * w,
          figA[i][0][1] + (figB[i][0][1] - figA[i][0][1]) * w,
          figA[i][0][2] + (figB[i][0][2] - figA[i][0][2]) * w,
        ];
        const b: [number, number, number] = [
          figA[i][1][0] + (figB[i][1][0] - figA[i][1][0]) * w,
          figA[i][1][1] + (figB[i][1][1] - figA[i][1][1]) * w,
          figA[i][1][2] + (figB[i][1][2] - figA[i][1][2]) * w,
        ];
        const pa = proj(a);
        const pb = proj(b);
        if (Math.hypot(pa[0] - pb[0], pa[1] - pb[1]) < 1e-4) continue;
        projected.push([pa, pb]);
        minX = Math.min(minX, pa[0], pb[0]);
        maxX = Math.max(maxX, pa[0], pb[0]);
        minY = Math.min(minY, pa[1], pb[1]);
        maxY = Math.max(maxY, pa[1], pb[1]);
      }

      if (!projected.length) {
        path.setAttribute("d", "");
        return;
      }

      const fit = 0.88 * Math.min(view / Math.max(0.001, maxX - minX), view / Math.max(0.001, maxY - minY));
      const ox = view / 2 - ((minX + maxX) / 2) * fit;
      const oy = view / 2 - ((minY + maxY) / 2) * fit;

      let d = "";
      for (const [pa, pb] of projected) {
        d += `M${(ox + pa[0] * fit).toFixed(1)} ${(oy + pa[1] * fit).toFixed(1)}L${(ox + pb[0] * fit).toFixed(1)} ${(oy + pb[1] * fit).toFixed(1)}`;
      }
      path.setAttribute("d", d);
      path.setAttribute("stroke-dashoffset", reduced ? "0" : String(-((11 * t) % 8)));
    };

    const onMove = (e: PointerEvent) => {
      const r = svg.getBoundingClientRect();
      stateRef.current.targetYaw = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2;
      stateRef.current.targetPitch = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2;
    };
    const onLeave = () => {
      stateRef.current.targetYaw = 0;
      stateRef.current.targetPitch = 0;
    };

    svg.addEventListener("pointermove", onMove);
    svg.addEventListener("pointerleave", onLeave);

    render(performance.now());
    if (!reduced) {
      const loop = (now: number) => {
        render(now);
        rafId = window.requestAnimationFrame(loop);
      };
      rafId = window.requestAnimationFrame(loop);
    }

    return () => {
      svg.removeEventListener("pointermove", onMove);
      svg.removeEventListener("pointerleave", onLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 320 320"
      className={className}
      aria-hidden="true"
    >
      <path
        ref={pathRef}
        fill="none"
        stroke="#062314"
        strokeWidth="1.05"
        strokeDasharray="4 4"
      />
    </svg>
  );
}
