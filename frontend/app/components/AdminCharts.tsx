"use client";

import { useState } from "react";

interface TimelineItem {
  date: string;
  iso_date: string;
  pageviews: number;
  uniques: number;
}

interface TopPageItem {
  path: string;
  count: number;
  percentage: number;
}

interface SystemKpis {
  total_repos: number;
  total_chats: number;
  total_reports: number;
  pro_total: number;
  pro_pending: number;
  pro_approved: number;
  pro_rejected: number;
  conversion_rate: number;
}

interface AdminChartsProps {
  timeline: TimelineItem[];
  topPages: TopPageItem[];
  kpis: SystemKpis;
}

export default function AdminCharts({ timeline, topPages, kpis }: AdminChartsProps) {
  const [hovered, setHovered] = useState<TimelineItem | null>(null);

  const maxPv = Math.max(10, ...timeline.map((t) => t.pageviews));
  const svgWidth = 720;
  const svgHeight = 180;
  const padX = 36;
  const padTop = 18;
  const padBottom = 28;
  const graphW = svgWidth - padX * 2;
  const graphH = svgHeight - padTop - padBottom;
  const barW = Math.max(8, graphW / Math.max(timeline.length, 1) - 10);

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* 14-day traffic timeline */}
      <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)] lg:col-span-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
              14-day traffic timeline
            </h3>
            <p className="mt-0.5 text-[12.5px] text-[var(--text-tertiary)]">
              {hovered
                ? `${hovered.date}: ${hovered.pageviews} views · ${hovered.uniques} unique`
                : "Daily pageviews and unique visitors"}
            </p>
          </div>
          <div className="flex items-center gap-4 text-[12px] text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-[2px] bg-[var(--accent)]" aria-hidden="true" />
              Pageviews
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[var(--status-warning)]" aria-hidden="true" />
              Unique visitors
            </span>
          </div>
        </div>

        <div className="mt-4 w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="h-[190px] w-full min-w-[520px]"
            role="img"
            aria-label="14-day pageview bar chart"
          >
            {[0, 0.5, 1].map((t) => {
              const y = padTop + graphH * t;
              return (
                <line
                  key={t}
                  x1={padX}
                  x2={svgWidth - padX}
                  y1={y}
                  y2={y}
                  stroke="#E6E8EC"
                  strokeWidth="1"
                />
              );
            })}

            {timeline.map((item, idx) => {
              const step = graphW / Math.max(timeline.length - 1, 1);
              const cx = timeline.length === 1 ? svgWidth / 2 : padX + idx * step;
              const pvH = Math.max(2, (item.pageviews / maxPv) * graphH);
              const yPv = padTop + graphH - pvH;
              const uH = (item.uniques / maxPv) * graphH;
              const yU = padTop + graphH - uH;

              return (
                <g
                  key={item.iso_date}
                  onMouseEnter={() => setHovered(item)}
                  onMouseLeave={() => setHovered(null)}
                  className="cursor-default"
                >
                  <rect
                    x={cx - barW / 2}
                    y={yPv}
                    width={barW}
                    height={pvH}
                    rx={4}
                    fill={hovered?.iso_date === item.iso_date ? "#0B633E" : "#0F7A4D"}
                    opacity={hovered && hovered.iso_date !== item.iso_date ? 0.45 : 0.9}
                  />
                  {item.uniques > 0 && (
                    <circle cx={cx} cy={yU} r={3.5} fill="#D97706" stroke="#FFFFFF" strokeWidth="1.5" />
                  )}
                  {idx % 2 === 0 && (
                    <text
                      x={cx}
                      y={svgHeight - 8}
                      textAnchor="middle"
                      fontSize="11"
                      fill="#636C79"
                    >
                      {item.date}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Top visited routes */}
      <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)]">
        <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
          Top visited routes
        </h3>
        {topPages.length === 0 ? (
          <p className="mt-4 text-[13px] text-[var(--text-tertiary)]">
            No pageview data recorded yet.
          </p>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {topPages.slice(0, 6).map((p) => (
              <li key={p.path}>
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="truncate font-mono text-[12px] text-[var(--text-primary)]">
                    {p.path}
                  </span>
                  <span className="shrink-0 text-[12px] text-[var(--text-secondary)] tabular-nums">
                    {p.count} ({p.percentage}%)
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent)]"
                    style={{ width: `${Math.max(2, p.percentage)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Pro conversion breakdown */}
      <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-xs)]">
        <div className="flex items-center justify-between">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
            Pro upgrade conversion
          </h3>
          <span className="text-[13px] font-semibold text-[var(--status-success)] tabular-nums">
            {kpis.conversion_rate}% approved
          </span>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3">
          {[
            { label: "Pending", value: kpis.pro_pending, cls: "text-[var(--status-warning)] bg-[var(--status-warning-bg)] border-[var(--status-warning-border)]" },
            { label: "Approved", value: kpis.pro_approved, cls: "text-[var(--status-success)] bg-[var(--status-success-bg)] border-[var(--status-success-border)]" },
            { label: "Rejected", value: kpis.pro_rejected, cls: "text-[var(--status-danger)] bg-[var(--status-danger-bg)] border-[var(--status-danger-border)]" },
          ].map((stat) => (
            <div
              key={stat.label}
              className={`rounded-[var(--radius-md)] border p-3.5 ${stat.cls}`}
            >
              <div className="text-[11.5px] font-medium">{stat.label}</div>
              <div className="mt-1 text-[22px] font-semibold tabular-nums">
                {stat.value}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
