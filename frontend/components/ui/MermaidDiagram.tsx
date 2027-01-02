"use client";

import { useState, useEffect, useCallback } from "react";
import { Maximize2, ZoomIn, ZoomOut, RotateCcw, Copy, Check, Loader2, AlertCircle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const BLOCKED_SVG_TAGS = new Set([
  "script",
  "iframe",
  "object",
  "embed",
  "applet",
  "link",
  "meta",
  "base",
  "form",
  "input",
  "button",
  "textarea",
  "select",
  "audio",
  "video",
  "source",
]);

function sanitizeMermaidSvg(rawSvg: string): string {
  if (typeof window === "undefined" || !rawSvg) return "";
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawSvg, "image/svg+xml");
    if (doc.querySelector("parsererror")) return "";

    doc.querySelectorAll("*").forEach((el) => {
      const tag = el.tagName.toLowerCase();
      if (BLOCKED_SVG_TAGS.has(tag)) {
        el.remove();
        return;
      }

      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        const val = attr.value.trim();

        // Strip all inline event handlers (onclick, onload, onerror, etc.)
        if (name.startsWith("on")) {
          el.removeAttribute(attr.name);
          continue;
        }

        // Strip dangerous URL schemes in href/xlink:href/src/formaction
        if (
          name === "href" ||
          name === "xlink:href" ||
          name === "src" ||
          name === "action" ||
          name === "formaction"
        ) {
          const lower = val.replace(/[\s\x00-\x1f]/g, "").toLowerCase();
          if (
            lower.startsWith("javascript:") ||
            lower.startsWith("vbscript:") ||
            lower.startsWith("data:text/html") ||
            lower.startsWith("data:application/xhtml")
          ) {
            el.removeAttribute(attr.name);
          }
        }
      }
    });

    const svgEl = doc.querySelector("svg");
    return svgEl ? new XMLSerializer().serializeToString(svgEl) : "";
  } catch {
    return "";
  }
}

interface MermaidDiagramProps {
  chart: string;
  isDedicatedView?: boolean;
  isGenerating?: boolean;
}

export function MermaidDiagram({
  chart,
  isDedicatedView = false,
  isGenerating = false,
}: MermaidDiagramProps) {
  const [svg, setSvg] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    if (!chart || typeof window === "undefined" || isGenerating) return;

    let isMounted = true;
    setError("");
    setZoom(1);
    setPan({ x: 0, y: 0 });

    async function renderChart() {
      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          theme: "base",
          securityLevel: "strict",
          suppressErrorRendering: true,
          themeVariables: {
            background: "#FFFFFF",
            primaryColor: "#EAF5EF",
            primaryTextColor: "#0F1720",
            primaryBorderColor: "#0F7A4D",
            secondaryColor: "#F6F7F8",
            secondaryTextColor: "#0F1720",
            secondaryBorderColor: "#D4D8DF",
            tertiaryColor: "#FFFFFF",
            lineColor: "#636C79",
            textColor: "#0F1720",
            nodeBorder: "#0F7A4D",
            clusterBkg: "#F6F7F8",
            clusterBorder: "#D4D8DF",
            fontFamily: "Geist, system-ui, -apple-system, sans-serif",
            fontSize: "13px",
          },
        });

        const id = `gd-mermaid-${Math.random().toString(36).slice(2, 9)}`;
        const origError = console.error;
        console.error = () => {};
        let renderedSvg = "";
        try {
          const result = await mermaid.render(id, chart);
          renderedSvg = result.svg;
        } catch {
          if (isMounted) {
            setError("Unable to render diagram syntax.");
          }
          return;
        } finally {
          console.error = origError;
        }

        if (isMounted && renderedSvg) {
          const safeSvg = sanitizeMermaidSvg(renderedSvg);
          if (safeSvg) {
            setSvg(safeSvg);
            setError("");
          } else {
            setError("Diagram output was blocked by security sanitization.");
          }
        }
      } catch {
        if (isMounted) {
          setError("Failed to initialize diagram engine.");
        }
      }
    }

    renderChart();
    return () => {
      isMounted = false;
    };
  }, [chart, isGenerating]);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(chart);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  }, [chart]);

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  if (isGenerating) {
    return (
      <div className="flex min-h-[200px] items-center justify-center gap-2.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6 text-[13px] text-[var(--text-secondary)]">
        <Loader2 className="size-4 animate-spin text-[var(--accent)]" aria-hidden="true" />
        Rendering architecture diagram…
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-4 text-[13px] text-[var(--status-danger)]">
        <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-medium">{error}</p>
          <p className="mt-1 text-[12px] opacity-85">
            Copy the raw source to inspect or regenerate the diagram.
          </p>
        </div>
      </div>
    );
  }

  const canvas = (heightClass: string) => (
    <div
      className={`relative overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[#FAFBFC] ${heightClass}`}
      style={{
        backgroundImage:
          "radial-gradient(rgba(15, 23, 32, 0.06) 1px, transparent 1px)",
        backgroundSize: "18px 18px",
        cursor: isPanning ? "grabbing" : "grab",
      }}
      onWheel={(e) => {
        e.preventDefault();
        setZoom((prev) =>
          e.deltaY < 0 ? Math.min(3, prev * 1.1) : Math.max(0.35, prev / 1.1)
        );
      }}
      onMouseDown={(e) => {
        setIsPanning(true);
        setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
      }}
      onMouseMove={(e) => {
        if (!isPanning) return;
        setPan({ x: e.clientX - panStart.x, y: e.clientY - panStart.y });
      }}
      onMouseUp={() => setIsPanning(false)}
      onMouseLeave={() => setIsPanning(false)}
    >
      {/* Toolbar */}
      <div
        className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-1 shadow-[var(--shadow-sm)]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Zoom out"
          onClick={() => setZoom((z) => Math.max(0.35, z - 0.15))}
        >
          <ZoomOut className="size-3.5" aria-hidden="true" />
        </Button>
        <span className="min-w-[40px] text-center font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
          {Math.round(zoom * 100)}%
        </span>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Zoom in"
          onClick={() => setZoom((z) => Math.min(3, z + 0.15))}
        >
          <ZoomIn className="size-3.5" aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Reset zoom"
          onClick={resetView}
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Copy Mermaid source"
          onClick={handleCopy}
        >
          {copied ? (
            <Check className="size-3.5 text-[var(--status-success)]" aria-hidden="true" />
          ) : (
            <Copy className="size-3.5" aria-hidden="true" />
          )}
        </Button>
        {!isDedicatedView && (
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Open fullscreen diagram"
            onClick={() => setIsModalOpen(true)}
          >
            <Maximize2 className="size-3.5" aria-hidden="true" />
          </Button>
        )}
      </div>

      {svg ? (
        <div
          className="flex h-full w-full items-center justify-center p-6 select-none"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: "center",
          }}
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <div className="flex h-full items-center justify-center text-[13px] text-[var(--text-tertiary)]">
          Preparing diagram…
        </div>
      )}
    </div>
  );

  return (
    <>
      {canvas(isDedicatedView ? "h-[calc(100dvh-160px)] min-h-[420px]" : "h-[320px]")}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-[92vw] sm:max-w-[92vw]">
          <DialogHeader>
            <DialogTitle>Architecture diagram</DialogTitle>
          </DialogHeader>
          {canvas("h-[72dvh]")}
        </DialogContent>
      </Dialog>
    </>
  );
}
