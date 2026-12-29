"use client";

import { useState, useEffect, useRef } from "react";
import { EyebrowChip } from "../blueprint/BlueprintPrimitives";
import { IsoTileGrid, type IsoLogoSlot } from "../blueprint/IsoTileGrid";
import { ScrambleLabel } from "../blueprint/ScrambleLabel";
import { ScrollReveal } from "../blueprint/ScrollReveal";
import { TypewriterHeading } from "../blueprint/TypewriterHeading";
import { ProviderIcon } from "../ProviderIcon";
import { cn } from "@/lib/utils";

/* ── Shared Helpers ── */
const fmt = (n: number) => n.toFixed(1);
const easeOutCubic = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const replayTear = (el: Element | null) => {
  if (!el) return;
  el.classList.remove("gf-tear");
  void (el as HTMLElement).offsetWidth;
  el.classList.add("gf-tear");
};

/* ── Card 1: 26-Node Rotating 3D Cluster Cloud ── */
function NodeCloudSvg({ speedBoost }: { speedBoost: boolean }) {
  const edgePathRef = useRef<SVGPathElement>(null);
  const dotPathRef = useRef<SVGPathElement>(null);
  const boostRef = useRef(speedBoost);

  useEffect(() => {
    boostRef.current = speedBoost;
  }, [speedBoost]);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const count = 26;
    const pts3: [number, number, number][] = [];
    for (let i = 0; i < count; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      const th = Math.PI * (1 + Math.sqrt(5)) * i;
      const rad = i % 3 === 0 ? 1.05 : i % 2 === 0 ? 0.86 : 0.68;
      pts3.push([
        Math.sin(phi) * Math.cos(th) * rad,
        Math.cos(phi) * rad * 1.08,
        Math.sin(phi) * Math.sin(th) * rad,
      ]);
    }
    const edges: [number, number][] = [];
    for (let i = 0; i < count; i++) {
      edges.push([i, (i + 2) % count]);
      if (i % 2 === 0) edges.push([i, (i + 5) % count]);
      if (i % 4 === 0) edges.push([i, (i + 9) % count]);
    }

    const draw = (t: number) => {
      const ay = t * 0.36;
      const ax = 0.42 + Math.sin(t * 0.25) * 0.14;
      const cy1 = Math.cos(ay);
      const sy1 = Math.sin(ay);
      const cx1 = Math.cos(ax);
      const sx1 = Math.sin(ax);

      const proj = pts3.map(([x, y, z]) => {
        const x1 = x * cy1 - z * sy1;
        const z1 = x * sy1 + z * cy1;
        const y2 = y * cx1 - z1 * sx1;
        const z2 = y * sx1 + z1 * cx1;
        const p = 3.2 / (3.2 - z2 * 0.55);
        return { x: 141 + x1 * 96 * p, y: 144 + y2 * 96 * p, z: z2 };
      });

      let eD = "";
      for (const [a, b] of edges) {
        eD += `M${fmt(proj[a].x)} ${fmt(proj[a].y)}L${fmt(proj[b].x)} ${fmt(proj[b].y)}`;
      }
      let dD = "";
      for (const pt of proj) {
        const r = Math.max(1.5, Math.min(3.6, 2.3 + pt.z * 0.95));
        dD += `M${fmt(pt.x - r)} ${fmt(pt.y)}a${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(r * 2)} 0a${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(-r * 2)} 0`;
      }
      edgePathRef.current?.setAttribute("d", eD);
      dotPathRef.current?.setAttribute("d", dD);
    };

    draw(0.4);
    if (reduced) return;

    let rafId = 0;
    let last = 0;
    let phase = 0.4;
    const tick = (now: number) => {
      const dt = last ? Math.max(0, Math.min(0.05, (now - last) / 1000)) : 0;
      last = now;
      phase += dt * (boostRef.current ? 1.85 : 1);
      draw(phase);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <svg
      width="282"
      height="289"
      viewBox="0 0 282 289"
      className="pointer-events-none absolute top-[29px] left-[17px]"
      aria-hidden="true"
    >
      <path ref={edgePathRef} fill="none" stroke="rgba(6,35,20,0.16)" strokeWidth="0.85" />
      <path ref={dotPathRef} fill="rgb(6,35,20)" />
    </svg>
  );
}

/* ── Card 3: 3-Row Isometric Marquee + Snapping 1.3× Reticle ── */
const TEAM_ROWS: Record<"A" | "B" | "C", { y: number; v: number; labels: string[] }> = {
  A: { y: -64, v: 11, labels: ["growth-team", "routes", "finance", "api-core", "accounts", "core-team"] },
  B: { y: 64, v: -9, labels: ["infra-team", "workers", "security", "ops-team", "identity", "schemas"] },
  C: { y: 0, v: 10, labels: ["webhooks", "billing", "ledger.py", "storage", "auth-team"] },
};
const WIN_LABEL = "billing";

function TeamsMarqueeSvg() {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const safeTextWidth = (el: SVGTextElement, fallback: number) => {
      if (!el.isConnected) return fallback;
      try {
        const w = el.getComputedTextLength();
        return Number.isFinite(w) && w > 0 ? w : fallback;
      } catch {
        return fallback;
      }
    };

    const lblNodes = Array.from(svg.querySelectorAll<SVGGElement>("g.gf-lbl"));
    const items = lblNodes.map((el) => {
      const text = el.querySelector("text")!;
      const fallback = Math.max(36, (text.textContent?.length || 8) * 6.2);
      return {
        el,
        text,
        row: el.dataset.row as "A" | "B" | "C",
        i: Number(el.dataset.i),
        w: safeTextWidth(text, fallback),
        x: 0,
        y: 0,
      };
    });
    const winner = items.find((it) => it.row === "C" && TEAM_ROWS.C.labels[it.i] === WIN_LABEL)!;
    const rowC = svg.querySelector<SVGGElement>("g.gf-rowC");
    const corners = Array.from(svg.querySelectorAll<SVGPathElement>("path.gf-corner"));

    const offsets = new Map<typeof items[number], number>();
    const lengths: Record<"A" | "B" | "C", number> = { A: 0, B: 0, C: 0 };
    const measure = () => {
      for (const r of ["A", "B", "C"] as const) {
        const list = items.filter((it) => it.row === r).sort((a, b) => a.i - b.i);
        let acc = 0;
        for (const it of list) {
          offsets.set(it, acc + it.w / 2);
          acc += it.w + 28;
        }
        lengths[r] = Math.max(1, acc);
      }
    };
    let disposed = false;
    measure();
    document.fonts?.ready.then(() => {
      if (disposed) return;
      for (const it of items) it.w = safeTextWidth(it.text, it.w);
      measure();
    });

    const posX = (it: typeof items[number], totalT: number, cycleT: number) => {
      const row = TEAM_ROWS[it.row];
      const len = lengths[it.row];
      const base = offsets.get(it) || 0;
      const winOff = offsets.get(winner) || 0;
      const raw =
        it.row === "C" ? base - winOff + row.v * (cycleT - 1.98) : base - len / 2 + row.v * totalT;
      return (((raw + len / 2) % len) + len) % len - len / 2;
    };

    const pickTargets = (totalT: number) => {
      const order: ("A" | "C" | "B")[] = ["A", "C", "B"];
      const picked: typeof items = [];
      for (let k = 0; k < 3; k++) {
        const t = totalT + 0.66 * k;
        const c = 0.66 * k;
        const best = items
          .filter((it) => it.row === order[k] && it !== winner && !picked.includes(it))
          .map((it) => ({ it, x: posX(it, t, c) }))
          .sort((a, b) => Math.abs(a.x) - Math.abs(b.x));
        if (best[0]) picked.push(best[0].it);
      }
      return picked;
    };

    const drawCorners = (cx: number, cy: number, w: number, h: number) => {
      const l = cx - w / 2;
      const r = cx + w / 2;
      const t = cy - h / 2;
      const b = cy + h / 2;
      const paths = [
        `M${fmt(l)} ${fmt(t + 4)}L${fmt(l)} ${fmt(t)}L${fmt(l + 4)} ${fmt(t)}`,
        `M${fmt(r - 4)} ${fmt(t)}L${fmt(r)} ${fmt(t)}L${fmt(r)} ${fmt(t + 4)}`,
        `M${fmt(r)} ${fmt(b - 4)}L${fmt(r)} ${fmt(b)}L${fmt(r - 4)} ${fmt(b)}`,
        `M${fmt(l + 4)} ${fmt(b)}L${fmt(l)} ${fmt(b)}L${fmt(l)} ${fmt(b - 4)}`,
      ];
      corners.forEach((p, idx) => p.setAttribute("d", paths[idx]));
    };

    if (reduced) {
      for (const it of items) {
        it.x = posX(it, 0, 1.98);
        it.y = TEAM_ROWS[it.row].y;
        it.el.setAttribute("transform", `translate(${fmt(it.x)} ${fmt(it.y)})`);
      }
      winner.text.setAttribute("fill", "#118D4F");
      drawCorners(winner.x, winner.y, winner.w + 10, 18);
      return;
    }

    let rafId = 0;
    let last = 0;
    let totalT = 0;
    let cycleStart = 0;
    let targets = pickTargets(0);
    let hitDone = false;
    let visible = true;

    const loop = (now: number) => {
      if (!visible) {
        rafId = 0;
        return;
      }
      const dt = last ? Math.max(0, Math.min(0.05, (now - last) / 1000)) : 0;
      last = now;
      totalT += dt;
      let cycleT = totalT - cycleStart;

      if (cycleT > 4.6) {
        cycleStart = totalT;
        cycleT = 0;
        targets = pickTargets(totalT);
        replayTear(rowC);
        if (hitDone) {
          hitDone = false;
          winner.text.setAttribute("fill", "rgba(6,35,20,0.38)");
        }
      }

      for (const it of items) {
        it.x = posX(it, totalT, cycleT);
        it.y = TEAM_ROWS[it.row].y;
      }

      let rx = 0;
      let ry = 0;
      let rw = 16;
      let rh = 16;
      let scale = 1;

      if (cycleT < 1.98 && targets.length === 3) {
        const idx = Math.min(2, Math.floor(cycleT / 0.66));
        const sub = cycleT - 0.66 * idx;
        const from = targets[idx];
        const to = idx + 1 < 3 ? targets[idx + 1] : winner;
        if (sub < 0.5) {
          rx = from.x;
          ry = from.y;
        } else {
          const e = easeOutCubic((sub - 0.5) / 0.16);
          rx = from.x + (to.x - from.x) * e;
          ry = from.y + (to.y - from.y) * e;
        }
      } else {
        const e = easeOutCubic((cycleT - 1.98) / 0.22);
        if (!hitDone) {
          hitDone = true;
          winner.text.setAttribute("fill", "#118D4F");
          replayTear(winner.el);
        }
        scale = 1 + 0.3 * e;
        rx = winner.x;
        ry = winner.y;
        rw = (16 + (winner.w + 10 - 16) * e) * scale;
        rh = (16 + 2 * e) * scale;
      }

      for (const it of items) {
        const s = it === winner ? scale : 1;
        it.el.setAttribute("transform", `translate(${fmt(it.x)} ${fmt(it.y)}) scale(${fmt(s)})`);
      }
      drawCorners(rx, ry, rw, rh);
      rafId = window.requestAnimationFrame(loop);
    };

    const obs = new IntersectionObserver(
      (entries) => {
        visible = entries[entries.length - 1].isIntersecting;
        if (visible && !rafId) {
          last = 0;
          rafId = window.requestAnimationFrame(loop);
        }
      },
      { threshold: 0.05 }
    );
    obs.observe(svg);
    rafId = window.requestAnimationFrame(loop);

    return () => {
      disposed = true;
      obs.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 315 191"
      preserveAspectRatio="xMidYMid meet"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <g transform="matrix(0.866025 -0.5 0.866025 0.5 182 128)">
        {TEAM_ROWS.A.labels.map((label, i) => (
          <g key={`A-${label}`} className="gf-lbl" data-row="A" data-i={i}>
            <text
              textAnchor="middle"
              dominantBaseline="central"
              fontFamily="var(--font-mono), ui-monospace, monospace"
              fontSize="10"
              fill="rgba(6,35,20,0.38)"
            >
              {label}
            </text>
          </g>
        ))}
        {TEAM_ROWS.B.labels.map((label, i) => (
          <g key={`B-${label}`} className="gf-lbl" data-row="B" data-i={i}>
            <text
              textAnchor="middle"
              dominantBaseline="central"
              fontFamily="var(--font-mono), ui-monospace, monospace"
              fontSize="10"
              fill="rgba(6,35,20,0.38)"
            >
              {label}
            </text>
          </g>
        ))}
        <g className="gf-rowC">
          {TEAM_ROWS.C.labels.map((label, i) => (
            <g key={`C-${label}`} className="gf-lbl" data-row="C" data-i={i}>
              <text
                textAnchor="middle"
                dominantBaseline="central"
                fontFamily="var(--font-mono), ui-monospace, monospace"
                fontSize="10"
                fill="rgba(6,35,20,0.38)"
              >
                {label}
              </text>
            </g>
          ))}
        </g>
        <g>
          <path className="gf-corner" fill="none" stroke="#118D4F" strokeWidth="1.2" strokeLinecap="square" />
          <path className="gf-corner" fill="none" stroke="#118D4F" strokeWidth="1.2" strokeLinecap="square" />
          <path className="gf-corner" fill="none" stroke="#118D4F" strokeWidth="1.2" strokeLinecap="square" />
          <path className="gf-corner" fill="none" stroke="#118D4F" strokeWidth="1.2" strokeLinecap="square" />
        </g>
      </g>
    </svg>
  );
}

/* ── Card 5: Exact 3 Rotating Mini 3D Subgraphs + Triangle Perimeter Shimmer ── */
const SUB_NODES = [
  { id: "routes", label: "routes", cx: 76, cy: 42, kind: "cluster", rate: 0.42, tilt: 0.45, seed: 11, w: 54, h: 22 },
  { id: "billing", label: "billing", cx: 117, cy: 150, kind: "lattice", rate: -0.34, tilt: 0.56, seed: 29, w: 58, h: 22 },
  { id: "ledger", label: "ledger.py", cx: 238, cy: 72, kind: "cluster", rate: 0.38, tilt: -0.42, seed: 47, w: 68, h: 22 },
] as const;

function buildSubgraph(kind: "cluster" | "lattice", seed: number) {
  const pts: [number, number, number][] = [];
  const edges: [number, number][] = [];
  if (kind === "cluster") {
    let s = seed >>> 0 || 1;
    const rng = () => ((s = (Math.imul(0x41c64e6d, s) + 12345) >>> 0) / 0x100000000);
    for (let i = 0; i < 14; i++) {
      const th = rng() * Math.PI * 2;
      const phi = Math.acos(2 * rng() - 1);
      const r = 14 + rng() * 14;
      pts.push([Math.sin(phi) * Math.cos(th) * r, Math.cos(phi) * r, Math.sin(phi) * Math.sin(th) * r]);
    }
    const seen = new Set<string>();
    for (let i = 0; i < pts.length; i++) {
      const near = pts
        .map((p, j) => [j, Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2])] as const)
        .filter(([j]) => j !== i)
        .sort((a, b) => a[1] - b[1])
        .slice(0, 3);
      for (const [j] of near) {
        const k = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (!seen.has(k)) {
          seen.add(k);
          edges.push([i, j]);
        }
      }
    }
  } else {
    for (let z = -1; z <= 1; z++) {
      for (let y = -1; y <= 1; y++) {
        for (let x = -1; x <= 1; x++) pts.push([15 * x, 15 * y, 15 * z]);
      }
    }
    const idx = (x: number, y: number, z: number) => ((z + 1) * 3 + (y + 1)) * 3 + (x + 1);
    for (let z = -1; z <= 1; z++) {
      for (let y = -1; y <= 1; y++) {
        for (let x = -1; x <= 1; x++) {
          if (x < 1) edges.push([idx(x, y, z), idx(x + 1, y, z)]);
          if (y < 1) edges.push([idx(x, y, z), idx(x, y + 1, z)]);
          if (z < 1) edges.push([idx(x, y, z), idx(x, y, z + 1)]);
        }
      }
    }
  }
  return { pts, edges };
}

function CrossModuleStage() {
  const svgRef = useRef<SVGSVGElement>(null);
  const triPathRef = useRef<SVGPathElement>(null);
  const edgePathRef = useRef<SVGPathElement>(null);
  const dotPathRef = useRef<SVGPathElement>(null);
  const shimRef = useRef<SVGRadialGradientElement>(null);
  const chipRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [edgeHover, setEdgeHover] = useState<string | null>(null);

  useEffect(() => {
    const svg = svgRef.current;
    const tri = triPathRef.current;
    const edgeEl = edgePathRef.current;
    const dotEl = dotPathRef.current;
    if (!svg || !tri || !edgeEl || !dotEl) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const graphs = SUB_NODES.map((n) => buildSubgraph(n.kind, n.seed));
    const verts: [number, number][] = SUB_NODES.map((n) => [n.cx, n.cy]);
    const lens = verts.map((v, i) => {
      const n = verts[(i + 1) % 3];
      return Math.hypot(n[0] - v[0], n[1] - v[1]);
    });
    const totalLen = lens[0] + lens[1] + lens[2];
    tri.setAttribute("d", `M${fmt(verts[0][0])} ${fmt(verts[0][1])}L${fmt(verts[1][0])} ${fmt(verts[1][1])}L${fmt(verts[2][0])} ${fmt(verts[2][1])}Z`);

    let rafId = 0;
    let last = 0;
    let time = 0;
    let head = 0;
    let lastTear = -1;
    let visible = true;

    const draw = () => {
      let eD = "";
      let dD = "";
      SUB_NODES.forEach((n, i) => {
        const { pts, edges } = graphs[i];
        const a = time * n.rate;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const ct = Math.cos(n.tilt);
        const st = Math.sin(n.tilt);
        const pr = pts.map(([x, y, z]) => {
          const z1 = -x * sa + z * ca;
          const p = 160 / (160 + (y * st + z1 * ct));
          return [n.cx + (x * ca + z * sa) * p, n.cy + (y * ct - z1 * st) * p] as [number, number];
        });
        for (const [u, v] of edges) {
          eD += `M${fmt(pr[u][0])} ${fmt(pr[u][1])}L${fmt(pr[v][0])} ${fmt(pr[v][1])}`;
        }
        for (const [px, py] of pr) {
          dD += `M${fmt(px - 0.9)} ${fmt(py - 0.9)}h1.8v1.8h-1.8z`;
        }
      });
      edgeEl.setAttribute("d", eD);
      dotEl.setAttribute("d", dD);

      if (shimRef.current) {
        let d = head;
        let seg = 0;
        while (seg < 2 && d > lens[seg]) {
          d -= lens[seg];
          seg += 1;
        }
        const f = Math.max(0, Math.min(1, d / Math.max(1, lens[seg])));
        const a = verts[seg];
        const b = verts[(seg + 1) % 3];
        const cx = a[0] + (b[0] - a[0]) * f;
        const cy = a[1] + (b[1] - a[1]) * f;
        shimRef.current.setAttribute("cx", fmt(cx));
        shimRef.current.setAttribute("cy", fmt(cy));
        shimRef.current.setAttribute("fx", fmt(cx));
        shimRef.current.setAttribute("fy", fmt(cy));
      }
    };

    const tick = (now: number) => {
      if (!visible) {
        rafId = 0;
        return;
      }
      const dt = last ? Math.max(0, Math.min(0.05, (now - last) / 1000)) : 0;
      last = now;
      time += dt;
      head = (head + 60 * dt) % totalLen;

      let acc = 0;
      for (let i = 0; i < 3; i++) {
        if (Math.abs(head - acc) < 2.2 && lastTear !== i) {
          lastTear = i;
          replayTear(chipRefs.current[i]);
        }
        acc += lens[i];
      }

      draw();
      rafId = window.requestAnimationFrame(tick);
    };

    draw();
    if (reduced) return;

    const obs = new IntersectionObserver(
      (entries) => {
        visible = entries[entries.length - 1].isIntersecting;
        if (visible && !rafId) {
          last = 0;
          rafId = window.requestAnimationFrame(tick);
        }
      },
      { threshold: 0.05 }
    );
    obs.observe(svg);
    rafId = window.requestAnimationFrame(tick);
    return () => {
      obs.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div className="gf-fcard-stage">
      <svg
        ref={svgRef}
        viewBox="0 0 315 191"
        preserveAspectRatio="xMidYMid meet"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <radialGradient
            ref={shimRef}
            id="gd-rg-shim"
            gradientUnits="userSpaceOnUse"
            cx="76"
            cy="42"
            r="26"
          >
            <stop offset="0" stopColor="rgb(17,141,79)" />
            <stop offset="0.4" stopColor="rgb(17,141,79)" />
            <stop offset="0.55" stopColor="rgb(6,35,20)" stopOpacity="0" />
            <stop offset="1" stopColor="rgb(6,35,20)" stopOpacity="0.28" />
          </radialGradient>
        </defs>
        <path
          ref={triPathRef}
          fill="none"
          stroke="url(#gd-rg-shim)"
          strokeWidth="1.1"
          strokeDasharray="2.4 2.4"
          strokeLinejoin="round"
        />
        {edgeHover === "routes" && (
          <path d="M76 42 L117 150 M76 42 L238 72" fill="none" stroke="#118D4F" strokeWidth="1.5" />
        )}
        {edgeHover === "billing" && (
          <path d="M117 150 L76 42 M117 150 L238 72" fill="none" stroke="#118D4F" strokeWidth="1.5" />
        )}
        {edgeHover === "ledger" && (
          <path d="M238 72 L76 42 M238 72 L117 150" fill="none" stroke="#118D4F" strokeWidth="1.5" />
        )}
        <path ref={edgePathRef} fill="none" stroke="rgba(6,35,20,0.22)" strokeWidth="0.7" />
        <path ref={dotPathRef} fill="rgb(6,35,20)" />
      </svg>

      {SUB_NODES.map((n, i) => (
        <button
          key={n.id}
          ref={(el) => {
            chipRefs.current[i] = el;
          }}
          type="button"
          onMouseEnter={() => setEdgeHover(n.id)}
          onMouseLeave={() => setEdgeHover(null)}
          style={{ left: `${n.cx - n.w / 2}px`, top: `${n.cy - n.h / 2}px`, width: `${n.w}px`, height: `${n.h}px` }}
          className={cn(
            "pointer-events-auto absolute flex cursor-pointer items-center justify-center rounded-[2px] border font-mono text-[10px] transition-colors",
            edgeHover === n.id || n.id === "billing"
              ? "border-[#118D4F] bg-[#E8F6EE] text-[#118D4F]"
              : "border-dashed border-[rgba(6,35,20,0.24)] bg-white text-[#062314]"
          )}
        >
          {n.label}
        </button>
      ))}
    </div>
  );
}

/* ── Card 6: Skewed PR Strips + Live Random Status Mutation + tearClip ── */
const PR_STATUSES: ("ci" | "ai" | "conflict")[] = ["ci", "ai", "conflict"];
const PR_LABEL: Record<string, string> = { ci: "verified", ai: "review", conflict: "conflict" };
const PR_ROWS = [
  {
    top: 99,
    left: -138,
    dur: "85.23s",
    reverse: false,
    hi: true,
    cards: [
      { id: "#429", title: "verify webhook hmac", status: "ci" },
      { id: "#381", title: "rename InvoiceStatus", status: "ai" },
      { id: "#439", title: "split billing ledger", status: "conflict" },
      { id: "#422", title: "retry backoff guard", status: "ci" },
    ],
  },
  {
    top: -97,
    left: -88,
    dur: "109.59s",
    reverse: true,
    hi: false,
    cards: [
      { id: "#434", title: "split auth middleware", status: "ci" },
      { id: "#401", title: "index python routes", status: "ai" },
      { id: "#432", title: "bump tree-sitter", status: "ci" },
      { id: "#402", title: "cache bfs depth-2", status: "ci" },
    ],
  },
  {
    top: 197,
    left: -68,
    dur: "127.85s",
    reverse: false,
    hi: false,
    cards: [
      { id: "#410", title: "export a4 audit pdf", status: "ci" },
      { id: "#393", title: "supabase rls policy", status: "ci" },
      { id: "#427", title: "byok key validator", status: "ai" },
      { id: "#406", title: "mermaid zoom bar", status: "ai" },
    ],
  },
  {
    top: 1,
    left: -16,
    dur: "95.89s",
    reverse: true,
    hi: false,
    cards: [
      { id: "#417", title: "ast symbol checksum", status: "ci" },
      { id: "#416", title: "inngest clone job", status: "ci" },
      { id: "#414", title: "3-hop impact report", status: "conflict" },
      { id: "#409", title: "nvl light inspector", status: "conflict" },
    ],
  },
];

function PrStripsStage() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    const mutate = () => {
      const cards = root.querySelectorAll(".gf-pr-exact");
      const pick = cards[Math.floor(Math.random() * cards.length)];
      if (pick) {
        const titleEl = pick.querySelector(".gf-pr-t");
        const badgeEl = pick.querySelector<HTMLElement>(".gf-pr-st");
        replayTear(titleEl);
        replayTear(badgeEl);
        if (badgeEl) {
          const cur = badgeEl.dataset.s || "ci";
          const next = PR_STATUSES[(PR_STATUSES.indexOf(cur as "ci" | "ai" | "conflict") + 1 + Math.floor(Math.random() * 2)) % 3];
          badgeEl.dataset.s = next;
          badgeEl.textContent = PR_LABEL[next];
        }
      }
      timer = window.setTimeout(mutate, 2800 + Math.random() * 2600);
    };
    timer = window.setTimeout(mutate, 2200);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div ref={rootRef} className="gf-fcard-stage">
      <div className="gf-prsT">
        {PR_ROWS.map((row, rIdx) => (
          <div
            key={rIdx}
            className={cn("gf-strip gf-march", row.hi && "gf-strip-hi")}
            style={{ left: `${row.left}px`, top: `${row.top}px` }}
          >
            <div
              className="gf-pr-track"
              style={{
                ["--dur" as string]: row.dur,
                animationDirection: row.reverse ? "reverse" : "normal",
              }}
            >
              {[...row.cards, ...row.cards].map((card, cIdx) => (
                <div key={`${card.id}-${cIdx}`} className="gf-pr-exact">
                  <span className="text-[rgba(6,35,20,0.3)]">{card.id}</span>
                  <span className="gf-pr-t text-[#062314]">{card.title}</span>
                  <span className="gf-pr-st" data-s={card.status}>
                    {PR_LABEL[card.status]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Card 7: Procedural Multi-Turn Isometric Polyline -> Glass Shield Gate ── */
const PATH_RECIPES: [number, number][][] = [
  [[18, 168], [96, 130], [164, 96]],
  [[10, 118], [84, 154], [148, 122], [176, 108]],
  [[44, 178], [108, 146], [76, 130], [156, 90], [174, 82]],
  [[22, 86], [96, 122], [142, 99], [172, 84]],
  [[56, 182], [154, 132], [130, 120], [178, 96]],
];

function buildVerifyPath(prevIdx: number) {
  let idx = Math.floor(Math.random() * PATH_RECIPES.length);
  if (idx === prevIdx) idx = (idx + 1) % PATH_RECIPES.length;
  const base = PATH_RECIPES[idx];
  const segLens: number[] = [];
  let total = 0;
  for (let i = 1; i < base.length; i++) {
    const l = Math.hypot(base[i][0] - base[i - 1][0], base[i][1] - base[i - 1][1]);
    segLens.push(l);
    total += l;
  }
  return { idx, pts: base, segLens, total, speed: 108 + Math.random() * 28 };
}

function VerificationStage() {
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const shimRef = useRef<SVGRadialGradientElement>(null);
  const markerRef = useRef<HTMLDivElement>(null);
  const gateRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    const pathEl = pathRef.current;
    const marker = markerRef.current;
    if (!svg || !pathEl || !marker) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let route = buildVerifyPath(-1);
    let head = 0;
    let fading = false;
    let fadeT = 0;
    let rafId = 0;
    let last = 0;
    let visible = true;

    const sample = (dist: number): [number, number] => {
      let rem = Math.max(0, dist);
      for (let i = 0; i < route.segLens.length; i++) {
        const l = route.segLens[i];
        if (rem <= l) {
          const f = l > 0 ? rem / l : 0;
          const a = route.pts[i];
          const b = route.pts[i + 1];
          return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
        }
        rem -= l;
      }
      return route.pts[route.pts.length - 1];
    };

    const draw = () => {
      const clamped = Math.min(head, route.total);
      const tip = sample(clamped);
      let d = `M${fmt(route.pts[0][0])} ${fmt(route.pts[0][1])}`;
      let acc = 0;
      for (let i = 0; i < route.segLens.length; i++) {
        const l = route.segLens[i];
        if (acc + l >= clamped) {
          d += `L${fmt(tip[0])} ${fmt(tip[1])}`;
          break;
        }
        acc += l;
        d += `L${fmt(route.pts[i + 1][0])} ${fmt(route.pts[i + 1][1])}`;
      }
      pathEl.setAttribute("d", d);

      const op = fading ? Math.max(0, 1 - fadeT).toFixed(2) : "1";
      pathEl.style.opacity = op;
      marker.style.opacity = op;
      marker.style.transform = `translate(${fmt(tip[0] - 4)}px, ${fmt(tip[1] - 4)}px) rotate(-30deg) scaleY(0.87) skewX(30deg)`;
      if (shimRef.current) {
        shimRef.current.setAttribute("cx", fmt(tip[0]));
        shimRef.current.setAttribute("cy", fmt(tip[1]));
        shimRef.current.setAttribute("fx", fmt(tip[0]));
        shimRef.current.setAttribute("fy", fmt(tip[1]));
      }
    };

    if (reduced) {
      head = route.total * 0.72;
      draw();
      return;
    }

    const tick = (now: number) => {
      if (!visible) {
        rafId = 0;
        return;
      }
      const dt = last ? Math.max(0, Math.min(0.05, (now - last) / 1000)) : 0;
      last = now;
      if (fading) {
        fadeT += dt / 0.25;
        if (fadeT >= 1) {
          route = buildVerifyPath(route.idx);
          head = 0;
          fading = false;
          fadeT = 0;
        }
      } else {
        head += route.speed * dt;
        if (head >= route.total) {
          fading = true;
          fadeT = 0;
          const gate = gateRef.current;
          if (gate) {
            gate.classList.remove("gf-gate-tear");
            void gate.offsetWidth;
            gate.classList.add("gf-gate-tear");
          }
        }
      }
      draw();
      rafId = window.requestAnimationFrame(tick);
    };

    draw();
    const obs = new IntersectionObserver(
      (entries) => {
        visible = entries[entries.length - 1].isIntersecting;
        if (visible && !rafId) {
          last = 0;
          rafId = window.requestAnimationFrame(tick);
        }
      },
      { threshold: 0.05 }
    );
    obs.observe(svg);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      obs.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div className="gf-fcard-stage">
      <svg
        ref={svgRef}
        viewBox="0 0 315 191"
        preserveAspectRatio="xMidYMid meet"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <radialGradient
            ref={shimRef}
            id="gd-mg-shim"
            gradientUnits="userSpaceOnUse"
            cx="120"
            cy="112"
            r="22"
          >
            <stop offset="0" stopColor="rgb(27,228,128)" />
            <stop offset="0.5" stopColor="rgb(27,228,128)" stopOpacity="0.9" />
            <stop offset="1" stopColor="rgb(17,141,79)" />
          </radialGradient>
        </defs>
        <path
          ref={pathRef}
          fill="none"
          stroke="url(#gd-mg-shim)"
          strokeWidth="1.2"
          strokeDasharray="1.2 2.4"
          strokeLinejoin="round"
        />
      </svg>

      {/* Moving 8×8px green verification dot */}
      <div
        ref={markerRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 size-2 bg-[#118D4F]"
      />

      {/* Skewed frosted glass shield gate with marchEdge + tearClip */}
      <div ref={gateRef} className="gf-gate gf-march" aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          width="26"
          height="26"
          fill="none"
          stroke="#118D4F"
          strokeWidth="1.7"
          strokeLinecap="square"
          strokeLinejoin="miter"
        >
          <path d="M12 2.5l7.5 3.2v6.1c0 4.9-3.2 8.4-7.5 9.7-4.3-1.3-7.5-4.8-7.5-9.7V5.7z" />
          <path d="M9 12.2l2.1 2.1 4-4.2" />
        </svg>
      </div>
    </div>
  );
}

const BYOK_LOGOS: Record<string, IsoLogoSlot> = {
  "1-2": { rc: "1-2", bg: "#FFFFFF", pad: true, label: "Gemini", content: <ProviderIcon provider="google" size={24} /> },
  "1-3": { rc: "1-3", bg: "#FFFFFF", pad: true, label: "OpenAI", content: <ProviderIcon provider="openai" size={22} /> },
  "2-2": { rc: "2-2", bg: "#D77655", pad: true, label: "Claude", content: <ProviderIcon provider="anthropic" size={24} /> },
  "2-3": { rc: "2-3", bg: "#FFFFFF", pad: true, label: "Groq", content: <ProviderIcon provider="groq" size={22} /> },
};

export function CapabilitiesBento() {
  const [graphHover, setGraphHover] = useState(false);
  const [serverTear, setServerTear] = useState(0);

  return (
    <section
      id="feat"
      className="gf-feat-section border-b border-dashed border-[rgba(6,35,20,0.12)]"
    >
      <div className="relative z-[1] mx-auto max-w-[1156px] px-4 py-20 sm:px-8 sm:py-28">
        <ScrollReveal>
          <div className="mb-8">
            <EyebrowChip>
              <ScrambleLabel text="Features" hoverScramble />
            </EyebrowChip>
          </div>
        </ScrollReveal>

        <TypewriterHeading
          text="Understand your code. Know where to look next."
          className="mb-5 max-w-[680px] text-[clamp(1.75rem,3vw,2.1rem)] leading-[1.2] font-normal tracking-[-0.03em] text-[#062314]"
        />
        <ScrollReveal delay={0.06}>
          <p className="mb-12 max-w-[540px] text-[17px] leading-[1.5] tracking-[-0.17px] text-[rgba(6,35,20,0.5)]">
            Build with AST context, inspect blast radius and grounded citations,
            and recover shared repository architecture.
          </p>
        </ScrollReveal>

        {/* ── Top Grid: 356px + 1fr + 1fr / 340px + 145px ── */}
        <div className="gf-fgrid">
          {/* Card 1: Tall Interactive Graph (spans 2 rows, 497px tall) */}
          <ScrollReveal as="article" delay={0} className="gf-fcard gf-fcard-tall">
            <div
              className="gf-fcard-ill"
              onMouseEnter={() => setGraphHover(true)}
              onMouseLeave={() => setGraphHover(false)}
            >
              <IsoTileGrid rows={10} cols={10} cell={96} dy={56} />
              <div className="gf-fcard-stage">
                <NodeCloudSvg speedBoost={graphHover} />
              </div>
            </div>
            <div className="gf-fcard-txt">
              <h3>Interactive graph</h3>
              <p>
                Dots represent parts of your code; lines show recorded AST
                edges. Select any symbol to open its exact source.
              </p>
            </div>
          </ScrollReveal>

          {/* Card 2: PostgreSQL JSONB Tower with Boot Screen + Click Tear */}
          <ScrollReveal as="article" delay={0.06} className="gf-fcard gf-fcard-top">
            <div className="gf-fcard-ill">
              <IsoTileGrid rows={6} cols={8} cell={96} dy={56} />
              <div className="gf-fcard-stage">
                <svg
                  width="118"
                  height="164"
                  viewBox="0 0 118 164"
                  fill="none"
                  aria-hidden="true"
                  className="gf-srv-tower pointer-events-none absolute top-[17px] left-[98px]"
                >
                  <polygon points="59,8 108,36 59,64 10,36" fill="#F2F6F4" stroke="#062314" strokeOpacity="0.26" strokeWidth="1" />
                  <polygon points="10,36 59,64 59,154 10,126" fill="#FFFFFF" stroke="#062314" strokeOpacity="0.26" strokeWidth="1" />
                  <polygon points="59,64 108,36 108,126 59,154" fill="#E6EEEA" stroke="#062314" strokeOpacity="0.26" strokeWidth="1" />
                  <line x1="68" y1="84" x2="98" y2="66" stroke="#062314" strokeOpacity="0.3" strokeWidth="1" strokeDasharray="3 2" />
                  <line x1="68" y1="98" x2="98" y2="80" stroke="#062314" strokeOpacity="0.3" strokeWidth="1" strokeDasharray="3 2" />
                  <line x1="68" y1="112" x2="98" y2="94" stroke="#062314" strokeOpacity="0.3" strokeWidth="1" strokeDasharray="3 2" />
                  <circle cx="96" cy="118" r="2.6" fill="#118D4F" />
                  <polygon points="16,47 53,68 53,118 16,97" fill="#118D4F" className="gf-boot-on-in" />
                </svg>

                <button
                  type="button"
                  onClick={() => setServerTear((k) => k + 1)}
                  aria-label="Inspect PostgreSQL JSONB graph screen"
                  className="pointer-events-auto absolute top-0 left-0 h-full w-full cursor-pointer bg-transparent"
                >
                  <svg
                    key={serverTear}
                    viewBox="0 0 44 56"
                    className={cn("gf-srv-screen", serverTear > 0 && "gf-tear")}
                    aria-hidden="true"
                  >
                    <g>
                      <path
                        d="M5 10 H39 M5 18 H32 M5 26 H36 M5 34 H24"
                        fill="none"
                        stroke="rgba(255,255,255,0.9)"
                        strokeWidth="1"
                        strokeDasharray="1.8 1.6"
                      />
                      <rect x="5" y="42" width="14" height="5" fill="#FFFFFF" />
                      <circle cx="34" cy="44.5" r="2.2" fill="#4DEA9C" />
                    </g>
                  </svg>
                </button>
              </div>
            </div>
            <div className="gf-fcard-txt">
              <h3>PostgreSQL JSONB graph</h3>
              <p>
                Zero external vector DB. AST nodes and edges live tenant-isolated
                inside PostgreSQL.
              </p>
            </div>
          </ScrollReveal>

          {/* Card 3: Query, don't grep (3-Row Scrolling Isometric Marquee + Snapping 1.3× Reticle) */}
          <ScrollReveal as="article" delay={0.12} className="gf-fcard gf-fcard-top">
            <div className="gf-fcard-ill">
              <IsoTileGrid rows={6} cols={8} cell={96} dy={56} />
              <div className="gf-fcard-stage">
                <div
                  className="pointer-events-none absolute top-[18px] left-[22px] z-[2] border border-dashed border-[rgba(6,35,20,0.22)] bg-white px-2.5 py-1.5 font-mono text-[10px] text-[#062314] shadow-[0_6px_18px_-10px_rgba(6,35,20,0.2)]"
                  style={{ transform: "rotate(-30deg) skewX(30deg) scaleY(0.87)" }}
                >
                  Q: who validates billing?
                  <span className="gf-caret ml-1 inline-block h-[10px] w-[1.5px] align-middle bg-[#118D4F]" />
                </div>
                <TeamsMarqueeSvg />
              </div>
            </div>
            <div className="gf-fcard-txt">
              <h3>Query, don&apos;t grep</h3>
              <p>
                Give your team line-accurate AST context with inspectable
                call paths and history.
              </p>
            </div>
          </ScrollReveal>

          {/* Card 4: Wide 145px card with Spaced Isometric Embedded Logo Tiles */}
          <ScrollReveal as="article" delay={0.18} className="gf-fcard gf-fcard-wide">
            <div className="gf-fcard-ill">
              <IsoTileGrid
                rows={5}
                cols={6}
                cell={56}
                gap={14}
                dy={12}
                dx={8}
                spaced
                logos={BYOK_LOGOS}
              />
            </div>
            <div className="gf-fcard-txt">
              <h3>Any model via BYOK</h3>
              <p>
                Switch between Gemini, OpenAI, Claude, and Groq per thread. Keys
                stay exclusively inside your browser.
              </p>
            </div>
          </ScrollReveal>
        </div>

        {/* ── Bottom Grid: 3 × 340px Equal Cards ── */}
        <div className="gf-fgrid3">
          {/* Card 5: Cross-module edges (3 rotating mini 3D subgraphs + perimeter shimmer) */}
          <ScrollReveal as="article" delay={0.24} className="gf-fcard gf-fcard-top">
            <div className="gf-fcard-ill">
              <IsoTileGrid rows={6} cols={8} cell={96} dy={-1} />
              <CrossModuleStage />
            </div>
            <div className="gf-fcard-txt">
              <h3>Cross-module edges</h3>
              <p>
                IMPORTS, CALLS, and HAS_METHOD stitched across language
                boundaries inside one graph.
              </p>
            </div>
          </ScrollReveal>

          {/* Card 6: Blast radius & PR checks (4 skewed marching strips + live mutations) */}
          <ScrollReveal as="article" delay={0.3} className="gf-fcard gf-fcard-top">
            <div className="gf-fcard-ill">
              <PrStripsStage />
            </div>
            <div className="gf-fcard-txt">
              <h3>Blast radius &amp; PR checks</h3>
              <p>
                Spot downstream dependents and merge-conflict risk up to 3 hops
                before you edit code.
              </p>
            </div>
          </ScrollReveal>

          {/* Card 7: Grounded citations (procedural multi-turn isometric polyline -> glass gate) */}
          <ScrollReveal as="article" delay={0.36} className="gf-fcard gf-fcard-top">
            <div className="gf-fcard-ill">
              <IsoTileGrid rows={6} cols={8} cell={96} dy={32} dx={112} />
              <VerificationStage />
            </div>
            <div className="gf-fcard-txt">
              <h3>Grounded citations</h3>
              <p>
                Every claim travels through verified AST paths to exact source
                files and line ranges.
              </p>
            </div>
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
}
