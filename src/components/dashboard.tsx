"use client";

import { useEffect, useMemo, useState } from "react";
import { layoutTeamBubbles } from "@/lib/bubble-layout";
import { layoutTeamBars } from "@/lib/bar-layout";
import type { BusinessArea, DashboardData, Team } from "@/lib/sheet-model";

const REFRESH_MS = 30_000;
// Distinct colours from the supplied Stora Enso chart palette, with its text pairings.
const CHART_COLORS = [
  { fill: "var(--chart-deep-forest)", text: "#FFFFFF" },
  { fill: "var(--chart-blueberry)", text: "#000000" },
  { fill: "var(--chart-spring-forest)", text: "#000000" },
  { fill: "var(--chart-brown)", text: "#000000" },
  { fill: "var(--chart-raspberry)", text: "#000000" },
  { fill: "var(--chart-dark-brown)", text: "#FFFFFF" },
] as const;
const money = (cents: number) => new Intl.NumberFormat("en-IE", {
  style: "currency", currency: "EUR", minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2,
}).format(cents / 100);
const countLabel = (count: number) => `${count} ${count === 1 ? "initiative" : "initiatives"}`;

function BubbleChart({ teams }: { teams: Team[] }) {
  const circles = useMemo(() => layoutTeamBubbles(teams), [teams]);

  return (
    <svg className="bubble-chart" viewBox="0 0 640 540" role="img" aria-label="Total value by business area. Bubble sizes are adjusted for readability. Labels show exact euro amounts.">
      {circles.map((circle, index) => {
        const team = circle.team;
        const color = CHART_COLORS[index];
        const labelSize = Math.min(25, Math.max(20, circle.r / 5.5), Math.max(14, circle.r * 1.55 / (team.name.length * 0.54)));
        const valueSize = Math.min(51, Math.max(28, circle.r / 2.7));
        const countSize = Math.min(19, Math.max(16, circle.r / 6.5));
        const maxNameLength = Math.floor(circle.r * 1.6 / (labelSize * 0.54));
        const name = team.name.length > maxNameLength ? `${team.name.slice(0, maxNameLength - 1)}…` : team.name;
        return (
          <g key={team.name}>
            <title>{team.name}: {money(team.totalCents)} · {countLabel(team.initiatives)}</title>
            <circle cx={circle.x} cy={circle.y} r={circle.r} fill={color.fill} />
            <text x={circle.x} y={circle.y - valueSize * 0.85} textAnchor="middle" fill={color.text} fontSize={labelSize} fontWeight="600">{name}</text>
            <text x={circle.x} y={circle.y + valueSize * 0.35} textAnchor="middle" fill={color.text} fontSize={Math.min(valueSize, circle.r * 1.65 / (money(team.totalCents).length * 0.6))} fontWeight="800" letterSpacing="-1">{money(team.totalCents)}</text>
            <text x={circle.x} y={circle.y + valueSize * 1.18} textAnchor="middle" fill={color.text} fontSize={countSize}>{countLabel(team.initiatives)}</text>
          </g>
        );
      })}
    </svg>
  );
}

function BarChart({ teams }: { teams: Team[] }) {
  const { bars, ticks, zeroY } = useMemo(() => layoutTeamBars(teams), [teams]);
  const axisMoney = (cents: number) => new Intl.NumberFormat("en-IE", {
    style: "currency", currency: "EUR", notation: "compact", maximumFractionDigits: 1,
  }).format(cents / 100);

  return (
    <svg className="bar-chart" viewBox="0 0 640 540" role="img" aria-label="Total value by business area. Bar heights use a linear euro scale.">
      {ticks.map((tick) => (
        <g key={tick.value} className="bar-tick" aria-hidden="true">
          <line x1="76" x2="628" y1={tick.y} y2={tick.y} stroke="#ded9cf" strokeDasharray="3 6" />
          <text x="62" y={tick.y + 5} textAnchor="end" fill="#8b877e" fontSize="14">{axisMoney(tick.value)}</text>
        </g>
      ))}
      <line x1="76" x2="628" y1={zeroY} y2={zeroY} stroke="#bcb5a8" />
      {bars.map((bar, index) => {
        const amount = money(bar.team.totalCents);
        const maxLength = Math.floor(bar.labelWidth / 6);
        const name = bar.team.name.length > maxLength ? `${bar.team.name.slice(0, maxLength - 1)}…` : bar.team.name;
        return (
          <g className="team-bar" key={bar.team.name}>
            <title>{bar.team.name}: {amount} · {countLabel(bar.team.initiatives)}</title>
            <rect x={bar.x - bar.width / 2} y={bar.y} width={bar.width} height={bar.height} rx="5" fill={CHART_COLORS[index].fill} />
            {bar.height < 2 && <line x1={bar.x - bar.width / 2} x2={bar.x + bar.width / 2} y1={bar.valueY} y2={bar.valueY} stroke={CHART_COLORS[index].fill} strokeWidth="2" />}
            <text className="bar-amount" x={bar.x} y={bar.labelY} textAnchor="middle" fill="#000000" fontSize={Math.min(22, bar.labelWidth / (amount.length * 0.62))} fontWeight="800">{amount}</text>
            <text x={bar.x} y="480" textAnchor="middle" fill="#000000" fontSize={Math.min(17, bar.labelWidth / (name.length * 0.54))} fontWeight="600">{name}</text>
            <text x={bar.x} y="504" textAnchor="middle" fill="#8b877e" fontSize="13">{countLabel(bar.team.initiatives)}</text>
          </g>
        );
      })}
    </svg>
  );
}

function AreaRanking({ areas, total }: { areas: BusinessArea[]; total: number }) {
  return (
    <table className="ranking-list" aria-label="Initiatives and total value by business area and business unit">
      <thead>
        <tr>
          <th scope="col">Business area / unit</th>
          <th scope="col">Initiatives</th>
          <th scope="col" className="share-column">Share</th>
          <th scope="col">Total value</th>
        </tr>
      </thead>
      {areas.map((area, index) => (
        <tbody key={area.name} className={index === 0 ? "is-leading" : undefined}>
          <tr className="ranking-row">
            <th scope="row">
              <span className="team-name">
                <span className="team-dot" style={{ background: CHART_COLORS[index]?.fill ?? "transparent" }} />
                {area.name}
              </span>
              {area.units.length === 1 && <span className="unit-name">{area.units[0].name || "No unit specified"}</span>}
            </th>
            <td>{area.initiatives}</td>
            <td className="share-column">{total > 0 ? `${(area.totalCents / total * 100).toLocaleString("en-GB", { maximumFractionDigits: 1 })}%` : "—"}</td>
            <td>{money(area.totalCents)}</td>
          </tr>
          {area.units.length > 1 && area.units.map((unit) => (
            <tr className="unit-row" key={unit.name}>
              <th scope="row"><span className="unit-name">{unit.name || "No unit specified"}</span></th>
              <td>{unit.initiatives}</td>
              <td className="share-column" />
              <td>{money(unit.totalCents)}</td>
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  );
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [chartType, setChartType] = useState<"bubbles" | "bars">("bubbles");

  useEffect(() => {
    let active = true;
    let inFlight = false;
    let controller: AbortController | null = null;
    async function refresh() {
      if (inFlight || !active) return;
      inFlight = true;
      controller = new AbortController();
      const timeout = window.setTimeout(() => controller?.abort(), 18_000);
      setLoading(true);
      try {
        const response = await fetch("/api/sheet", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("Google Sheets is unavailable.");
        const nextData: DashboardData = await response.json();
        if (active) { setData(nextData); setError(null); }
      } catch {
        if (active) setError("Could not refresh the data. Retrying automatically.");
      } finally {
        window.clearTimeout(timeout);
        inFlight = false;
        if (active) setLoading(false);
      }
    }
    void refresh();
    const onVisible = () => { if (!document.hidden) void refresh(); };
    const timer = window.setInterval(onVisible, REFRESH_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => { active = false; controller?.abort(); window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); window.removeEventListener("focus", onVisible); };
  }, [refreshKey]);

  const chartAreas = useMemo(() => data?.teams.slice(0, CHART_COLORS.length) ?? [], [data]);
  const total = data?.totalCents ?? 0;

  return (
    <main className="board" aria-label="Business initiatives dashboard">
      {error && (
        <div className="notice" role="alert">
          <span>{error} {data ? "Showing the last available data." : "Data is currently unavailable."}</span>
          <button disabled={loading} onClick={() => setRefreshKey((key) => key + 1)}>Retry</button>
        </div>
      )}
      {data && data.invalidValues > 0 && (
        <p className="notice" role="status">{data.invalidValues} unreadable {data.invalidValues === 1 ? "value is" : "values are"} excluded from the total.</p>
      )}

      <div className="board-content">
        <section className="chart-pane" aria-label="Value by business area">
          <div className="chart-toolbar">
            <div className="chart-toggle" role="group" aria-label="Chart type">
              <button type="button" aria-pressed={chartType === "bubbles"} aria-controls="team-chart" onClick={() => setChartType("bubbles")}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="8" cy="9" r="5" /><circle cx="17" cy="16" r="4" /><circle cx="6" cy="19" r="2" /></svg>
                Bubbles
              </button>
              <button type="button" aria-pressed={chartType === "bars"} aria-controls="team-chart" onClick={() => setChartType("bars")}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M5 20V10M12 20V4M19 20v-7" /></svg>
                Bars
              </button>
            </div>
          </div>
          <div id="team-chart">
            {data?.teams.length ? (chartType === "bubbles" ? <BubbleChart teams={chartAreas} /> : <BarChart teams={chartAreas} />) : (
              <div className="empty-state" role="status">
                {loading && !data && <span className="loading-orbit" />}
                <p>{data ? "No initiatives yet." : loading ? "Loading initiatives…" : "Waiting for data."}</p>
              </div>
            )}
          </div>
        </section>

        <section className="ranking" aria-label="Business areas and units">
          <p className="total-value"><span className="sr-only">Total value in euros </span>{data ? money(total) : "—"}</p>
          <p className="total-caption">{data ? `${data.teams.length} business ${data.teams.length === 1 ? "area" : "areas"} · ${countLabel(data.initiativeCount)}` : "Total value"}</p>
          {data && data.teams.length > 0 && <AreaRanking areas={data.teams} total={total} />}
          {data && data.teams.length > chartAreas.length && <p className="ranking-note">The chart shows the top {chartAreas.length} business areas. Totals include all areas.</p>}
        </section>
      </div>
    </main>
  );
}
