import Link from "next/link";
import {
  ArrowRight,
  Database,
  FileCode2,
  FileText,
  GitBranch,
  KeyRound,
  Network,
  Radio,
  Search,
  Workflow,
} from "lucide-react";
import { BrandMark } from "../BrandMark";
import { EyebrowChip, StateGlyph } from "../blueprint/BlueprintPrimitives";
import { ScrambleLabel } from "../blueprint/ScrambleLabel";
import { ScrollReveal } from "../blueprint/ScrollReveal";
import { TypewriterHeading } from "../blueprint/TypewriterHeading";

type CellState = "yes" | "partial" | "no";

const ROWS: {
  icon: typeof Network;
  capability: string;
  gd: CellState;
  vector: CellState;
  grep: CellState;
  manual: CellState;
}[] = [
  { icon: Network, capability: "Explicit call & import graph", gd: "yes", vector: "no", grep: "no", manual: "partial" },
  { icon: Radio, capability: "3-hop transitive blast radius", gd: "yes", vector: "no", grep: "no", manual: "no" },
  { icon: GitBranch, capability: "Multi-hop AST BFS context", gd: "yes", vector: "partial", grep: "no", manual: "partial" },
  { icon: FileCode2, capability: "Line-level source citations", gd: "yes", vector: "partial", grep: "yes", manual: "yes" },
  { icon: Workflow, capability: "Auto-compiled Mermaid diagrams", gd: "yes", vector: "no", grep: "no", manual: "no" },
  { icon: FileText, capability: "Exportable A4 architecture audit", gd: "yes", vector: "no", grep: "no", manual: "partial" },
  { icon: KeyRound, capability: "Browser-only BYOK model choice", gd: "yes", vector: "partial", grep: "no", manual: "no" },
  { icon: Database, capability: "Zero external vector database", gd: "yes", vector: "no", grep: "yes", manual: "yes" },
];

export function VectorlessComparison() {
  return (
    <section
      id="compare"
      className="border-b border-dashed border-[rgba(6,35,20,0.12)] bg-white py-20 sm:py-24"
    >
      <div className="mx-auto max-w-[1156px] px-4 sm:px-8">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <ScrollReveal>
              <EyebrowChip>
                <ScrambleLabel text="Side by side" hoverScramble />
              </EyebrowChip>
            </ScrollReveal>
            <TypewriterHeading
              text="Graph, chunks, or grep."
              className="mt-4 text-[clamp(1.75rem,3vw,2.1rem)] leading-[1.2] font-normal tracking-[-0.03em] text-[#062314]"
            />
            <ScrollReveal delay={0.06}>
              <p className="mt-3 max-w-[500px] text-[15.5px] leading-[1.55] text-[rgba(6,35,20,0.5)]">
                Similarity chunking breaks call chains across arbitrary line
                blocks. GitDecode walks the real AST structure stored in PostgreSQL.
              </p>
            </ScrollReveal>
          </div>
          <ScrollReveal delay={0.1}>
            <Link
              href="/how-it-works"
              className="gf-pill gf-arrow-link inline-flex h-8 items-center gap-2 rounded-[2px] bg-[rgba(6,35,20,0.05)] px-3.5 text-[14.5px] font-medium text-[#062314] hover:bg-[rgba(6,35,20,0.1)]"
            >
              See full pipeline
              <ArrowRight className="gf-arrow-icon size-4" aria-hidden="true" />
            </Link>
          </ScrollReveal>
        </div>

        <ScrollReveal delay={0.1} className="mt-12 overflow-x-auto">
          <div className="relative min-w-[760px]">
            {/* Full-height 4-corner 20px green sheet overlay */}
            <div
              aria-hidden="true"
              className="gf-cmp-sheet"
              style={{
                right: "calc(16% * 3)",
                width: "16%",
              }}
            />

            <table className="relative w-full table-fixed border-separate border-spacing-0 text-left">
              <colgroup>
                <col style={{ width: "36%" }} />
                <col style={{ width: "16%" }} />
                <col style={{ width: "16%" }} />
                <col style={{ width: "16%" }} />
                <col style={{ width: "16%" }} />
              </colgroup>
              <thead>
                <tr>
                  <th className="py-4 pr-4" />
                  <th className="px-3 py-4 text-center">
                    <span className="inline-flex size-8 items-center justify-center bg-[#118D4F]">
                      <BrandMark size={18} showWordmark={false} inverted />
                    </span>
                    <span className="mt-2.5 block text-[14.5px] font-medium text-[#062314]">
                      GitDecode
                    </span>
                  </th>
                  <th className="px-3 py-4 text-center">
                    <span className="inline-flex size-8 items-center justify-center border border-dashed border-[rgba(6,35,20,0.2)] text-[#062314]">
                      <Database className="size-4 opacity-70" aria-hidden="true" />
                    </span>
                    <span className="mt-2.5 block text-[14.5px] font-normal text-[#062314]">
                      Vector RAG
                    </span>
                  </th>
                  <th className="px-3 py-4 text-center">
                    <span className="inline-flex size-8 items-center justify-center border border-dashed border-[rgba(6,35,20,0.2)] text-[#062314]">
                      <Search className="size-4 opacity-70" aria-hidden="true" />
                    </span>
                    <span className="mt-2.5 block text-[14.5px] font-normal text-[#062314]">
                      Plain grep
                    </span>
                  </th>
                  <th className="px-3 py-4 text-center">
                    <span className="inline-flex size-8 items-center justify-center border border-dashed border-[rgba(6,35,20,0.2)] text-[#062314]">
                      <FileText className="size-4 opacity-70" aria-hidden="true" />
                    </span>
                    <span className="mt-2.5 block text-[14.5px] font-normal text-[#062314]">
                      Manual read
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map((row, idx) => {
                  const Icon = row.icon;
                  const last = idx === ROWS.length - 1;
                  return (
                    <tr
                      key={row.capability}
                      className="transition-colors duration-150 hover:bg-[rgba(17,141,79,0.025)]"
                    >
                      <td
                        className={cn(
                          "py-4 pr-4 text-[15.5px] font-medium tracking-[-0.17px] text-[#062314]",
                          !last && "border-b border-dashed border-[rgba(6,35,20,0.1)]"
                        )}
                      >
                        <span className="inline-flex items-center gap-3.5">
                          <Icon className="size-4 shrink-0 text-[rgba(6,35,20,0.52)]" aria-hidden="true" />
                          <span>{row.capability}</span>
                        </span>
                      </td>
                      <td
                        className={cn(
                          "px-3 py-4 text-center",
                          !last && "border-b border-dashed border-[rgba(6,35,20,0.1)]"
                        )}
                      >
                        <StateGlyph state={row.gd} />
                      </td>
                      <td
                        className={cn(
                          "px-3 py-4 text-center opacity-55",
                          !last && "border-b border-dashed border-[rgba(6,35,20,0.1)]"
                        )}
                      >
                        <StateGlyph state={row.vector} />
                      </td>
                      <td
                        className={cn(
                          "border-l border-dashed border-[rgba(6,35,20,0.1)] px-3 py-4 text-center opacity-55",
                          !last && "border-b border-dashed border-[rgba(6,35,20,0.1)]"
                        )}
                      >
                        <StateGlyph state={row.grep} />
                      </td>
                      <td
                        className={cn(
                          "border-l border-dashed border-[rgba(6,35,20,0.1)] px-3 py-4 text-center opacity-55",
                          !last && "border-b border-dashed border-[rgba(6,35,20,0.1)]"
                        )}
                      >
                        <StateGlyph state={row.manual} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

function cn(...inputs: (string | boolean | undefined)[]) {
  return inputs.filter(Boolean).join(" ");
}
