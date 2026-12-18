import type { AdminChartPoint } from "../../lib/admin/dashboard";
import { formatCount, formatDay } from "./admin-format";

const SERIES = [
  { key: "signups" as const, label: "Clients", color: "var(--mk-accent)" },
  { key: "publications" as const, label: "Published sites", color: "var(--mk-ink)" },
  { key: "inquiries" as const, label: "Inquiries", color: "var(--color-slate-400)" },
];

const WIDTH = 720;
const HEIGHT = 224;
const LEFT = 36;
const RIGHT = 14;
const TOP = 14;
const BOTTOM = 30;
const PLOT_W = WIDTH - LEFT - RIGHT;
const PLOT_H = HEIGHT - TOP - BOTTOM;

export function AdminTrendChart({ points }: { points: AdminChartPoint[] }) {
  const totals = {
    signups: points.reduce((sum, point) => sum + point.signups, 0),
    publications: points.reduce((sum, point) => sum + point.publications, 0),
    inquiries: points.reduce((sum, point) => sum + point.inquiries, 0),
  };
  const dataMax = Math.max(1, ...points.flatMap((point) => ([point.signups, point.publications, point.inquiries])));
  const maxValue = dataMax <= 4 ? 4 : Math.ceil(dataMax / 2) * 2;
  const xAt = (index: number) => LEFT + (points.length <= 1 ? 0 : (index / (points.length - 1)) * PLOT_W);
  const yAt = (value: number) => TOP + (1 - value / maxValue) * PLOT_H;
  const pathFor = (key: "signups" | "publications" | "inquiries") =>
    points
      .map((point, index) => `${index === 0 ? "M" : "L"} ${xAt(index).toFixed(2)} ${yAt(point[key]).toFixed(2)}`)
      .join(" ");
  const xLabels = points.length
    ? [0, Math.floor((points.length - 1) / 2), points.length - 1]
    : [];

  const summary = `Line chart of the last ${points.length} days. ${SERIES.map((series) => `${series.label}: ${formatCount(totals[series.key])}`).join(". ")}.`;

  return (
    <figure class="ad-chart">
      <div class="ad-chart-legend" aria-hidden="true">
        {SERIES.map((series) => (
          <span key={series.key} class="ad-chart-legend__item">
            <span class="ad-chart-legend__swatch" style={{ backgroundColor: series.color }} />
            {series.label}
            <span class="ad-chart-legend__total">{formatCount(totals[series.key])}</span>
          </span>
        ))}
      </div>
      <div class="ad-chart-svg-wrap" role="img" aria-label={summary}>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} class="ad-chart-svg" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          {[0, 0.5, 1].map((tick) => {
            const y = TOP + (1 - tick) * PLOT_H;
            return (
              <g key={tick}>
                <line x1={LEFT} x2={WIDTH - RIGHT} y1={y} y2={y} class="ad-chart-grid" />
                <text x={LEFT - 8} y={y + 4} text-anchor="end" class="ad-chart-axis-label">
                  {Math.round(tick * maxValue)}
                </text>
              </g>
            );
          })}
          {xLabels.map((index) => (
            <text
              key={index}
              x={xAt(index)}
              y={HEIGHT - 6}
              text-anchor={index === 0 ? "start" : index === points.length - 1 ? "end" : "middle"}
              class="ad-chart-axis-label"
            >
              {formatDay(points[index].date)}
            </text>
          ))}
          {SERIES.map((series) => (
            <path
              key={series.key}
              d={pathFor(series.key)}
              fill="none"
              style={{ stroke: series.color }}
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          ))}
          {SERIES.map((series) => {
            const lastIndex = points.length - 1;
            return points.length > 0 ? (
              <circle
                key={series.key}
                cx={xAt(lastIndex)}
                cy={yAt(points[lastIndex][series.key])}
                r="3.2"
                style={{ fill: series.color, stroke: "#fff" }}
                stroke-width="1.5"
              />
            ) : null;
          })}
        </svg>
      </div>
      <details class="ad-chart-data">
        <summary>View daily numbers</summary>
        <div class="ad-chart-table-wrap">
          <table class="ad-table ad-table--compact">
            <caption class="sr-only">Daily client signups, published sites, and inquiries for the last {points.length} days.</caption>
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Clients</th>
                <th scope="col">Published</th>
                <th scope="col">Inquiries</th>
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.date}>
                  <th scope="row">{formatDay(point.date)}</th>
                  <td>{point.signups}</td>
                  <td>{point.publications}</td>
                  <td>{point.inquiries}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
