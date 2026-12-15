import { useMemo, useState } from "preact/hooks";
import { renderSVG } from "uqr";
import {
  renderMonogramSvgString,
  type MonogramConfig,
  type MonogramFinish,
} from "../../schema/portfolio";
import {
  ANTI_SLOP_COMPARISON,
  ROLE_PRESET_PREVIEWS,
  type RolePresetPreview,
} from "./marketing-data";

type FrameOption = MonogramConfig["frame"];

const CARD_SHAPES: Array<{ id: FrameOption; label: string }> = [
  { id: "square", label: "Square" },
  { id: "circle", label: "Circle" },
  { id: "arch", label: "Arch" },
  { id: "seal", label: "Seal" },
];

const CARD_FINISHES: Array<{ id: MonogramFinish; label: string; swatch: string }> = [
  { id: "ink", label: "Navy Ink", swatch: "#1A273B" },
  { id: "obsidian", label: "Obsidian", swatch: "#0F172A" },
  { id: "brass", label: "Brass", swatch: "#B88B4A" },
  { id: "travertine", label: "Stone", swatch: "#E5DDD0" },
];

export function WhySwitchInteractive() {
  const [roleId, setRoleId] = useState<RolePresetPreview["id"]>("doctor");
  const [shape, setShape] = useState<FrameOption>("seal");
  const [finish, setFinish] = useState<MonogramFinish>("ink");

  const activeRole = useMemo(
    () => ROLE_PRESET_PREVIEWS.find((r) => r.id === roleId) ?? ROLE_PRESET_PREVIEWS[0],
    [roleId],
  );

  const monogramSvg = useMemo(
    () =>
      renderMonogramSvgString(
        {
          initials: "EV",
          frame: shape,
          weight: "regular",
          finish,
        },
        "#1D4ED8",
        48,
      ),
    [shape, finish],
  );

  const qrSvg = useMemo(
    () =>
      renderSVG("https://elena-vance.monogram.cv", {
        border: 1,
        pixelSize: 4,
        blackColor: "#0F172A",
        whiteColor: "#FFFFFF",
      }),
    [],
  );

  return (
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Card 01 · Role-Adaptive Structured Authoring (7 cols) */}
      <article class="mk-card mk-card--lift flex min-w-0 flex-col justify-between p-6 sm:p-8 lg:col-span-7">
        <div>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <span class="mk-icon-chip" aria-hidden="true">
                <svg viewBox="0 0 20 20" fill="none" class="h-4 w-4">
                  <path d="M4 5.5h12M4 10h8M4 14.5h10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
                </svg>
              </span>
              <span class="text-[13px] font-semibold text-blue-700">Structured Authoring</span>
            </div>
            <span class="rounded-full bg-slate-100 px-2.5 py-1 font-mono text-[11.5px] font-semibold text-slate-600">
              ~4 min setup
            </span>
          </div>

          <h3 class="mk-display mt-5 text-[24px] font-bold leading-[1.15] tracking-[-0.025em] text-slate-900 sm:text-[28px]">
            Fields shaped around real credentials, not blank rectangles.
          </h3>

          <p class="mt-2.5 max-w-[56ch] text-[15px] leading-[1.6] text-slate-600">
            Pick your profession and Studio surfaces the exact fields peers check first — clinical registries, built commissions, lab publications, or board mandates.
          </p>

          {/* Interactive Role Preset Switcher */}
          <div class="mt-6">
            <div
              role="tablist"
              aria-label="Inspect role preset fields"
              class="mk-seg"
            >
              {ROLE_PRESET_PREVIEWS.map((preset) => {
                const active = preset.id === roleId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setRoleId(preset.id)}
                    class="mk-seg__btn"
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Dynamic Field Ledger */}
          <div
            key={activeRole.id}
            role="tabpanel"
            class="studio-popover-in mt-4 overflow-hidden rounded-2xl bg-slate-50/80 shadow-[0_0_0_1px_rgb(15_23_42/0.07)]"
          >
            <div class="flex items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4 py-3 text-[13px]">
              <span class="font-semibold text-slate-900">{activeRole.sampleName}</span>
              <span class="truncate font-mono text-[11.5px] text-slate-500">
                {activeRole.slugPreview}
              </span>
            </div>
            <dl class="divide-y divide-slate-200/70">
              {activeRole.fields.map((field) => (
                <div
                  key={field.label}
                  class="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-[170px_minmax(0,1fr)] sm:items-baseline sm:gap-4"
                >
                  <dt class="text-[12.5px] font-semibold text-slate-500">{field.label}</dt>
                  <dd class="text-[14px] font-medium leading-[1.45] text-slate-900">{field.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </article>

      {/* Card 02 · Print-Ready Monogram & Conference QR Calling Card (5 cols) */}
      <article class="mk-card mk-card--lift flex min-w-0 flex-col justify-between p-6 sm:p-8 lg:col-span-5">
        <div>
          <div class="flex items-center gap-2.5">
            <span class="mk-icon-chip" aria-hidden="true">
              <svg viewBox="0 0 20 20" fill="none" class="h-4 w-4">
                <rect x="3" y="3" width="5.5" height="5.5" rx="1" stroke="currentColor" stroke-width="1.6" />
                <rect x="11.5" y="3" width="5.5" height="5.5" rx="1" stroke="currentColor" stroke-width="1.6" />
                <rect x="3" y="11.5" width="5.5" height="5.5" rx="1" stroke="currentColor" stroke-width="1.6" />
                <path d="M12 12h2v2h-2zM15 15h2v2h-2z" fill="currentColor" />
              </svg>
            </span>
            <span class="text-[13px] font-semibold text-blue-700">Physical-to-Digital Identity</span>
          </div>

          <h3 class="mk-display mt-5 text-[24px] font-bold leading-[1.15] tracking-[-0.025em] text-slate-900 sm:text-[28px]">
            Custom monogram &amp; conference QR card.
          </h3>

          <p class="mt-2.5 text-[15px] leading-[1.6] text-slate-600">
            Export a crisp vector emblem and print-ready calling card in SVG or PNG right inside Studio — built for keynote slides and stationery.
          </p>

          {/* Live Conference Calling Card Specimen */}
          <div class="mt-6 rounded-2xl bg-gradient-to-br from-slate-50 to-slate-100/70 p-5 shadow-[0_0_0_1px_rgb(15_23_42/0.07),0_14px_30px_-20px_rgb(15_23_42/0.25)]">
            <div class="flex items-start justify-between gap-4">
              <div class="flex flex-col items-start gap-2">
                <div
                  key={`${shape}-${finish}`}
                  class="studio-popover-in h-[48px] w-[48px] shrink-0"
                  aria-label="Live monogram emblem preview"
                  dangerouslySetInnerHTML={{ __html: monogramSvg }}
                />
                <span class="text-[12px] font-medium text-slate-500">Zurich · Milan</span>
              </div>
              <div
                class="h-[74px] w-[74px] shrink-0 rounded-xl bg-white p-1.5 shadow-[0_0_0_1px_rgb(15_23_42/0.07)]"
                aria-label="Scannable QR code for elena-vance.monogram.cv"
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
            </div>

            <div class="mt-4 border-t border-slate-200/80 pt-3.5">
              <div class="mk-display text-[19px] font-bold leading-tight text-slate-900">
                Elena Vance, RIBA
              </div>
              <div class="mt-0.5 text-[13px] text-slate-600">
                Principal Spatial Architect · Cultural &amp; Timber Works
              </div>
              <div class="mt-2 font-mono text-[12px] font-semibold text-blue-700">
                elenavance.studio
              </div>
            </div>
          </div>

          {/* Live Geometry & Material Finish Controls */}
          <div class="mt-5 space-y-2.5">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="mr-1 w-11 text-[11.5px] font-semibold uppercase tracking-[0.05em] text-slate-400">
                Frame
              </span>
              {CARD_SHAPES.map((item) => {
                const active = item.id === shape;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setShape(item.id)}
                    class={`whitespace-nowrap rounded-full px-3 py-1 text-[12px] font-semibold transition-all duration-150 active:scale-[0.96] ${
                      active
                        ? "bg-slate-900 text-white shadow-xs"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div class="flex flex-wrap items-center gap-1.5">
              <span class="mr-1 w-11 text-[11.5px] font-semibold uppercase tracking-[0.05em] text-slate-400">
                Finish
              </span>
              {CARD_FINISHES.map((item) => {
                const active = item.id === finish;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFinish(item.id)}
                    class={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-[12px] font-semibold transition-all duration-150 active:scale-[0.96] ${
                      active
                        ? "bg-slate-900 text-white shadow-xs"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      class="h-2.5 w-2.5 rounded-full border border-black/15"
                      style={{ backgroundColor: item.swatch }}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </article>

      {/* Card 03 · Why Switch Comparison Card (7 cols) */}
      <article class="mk-card mk-card--lift flex min-w-0 flex-col justify-between p-6 sm:p-8 lg:col-span-7">
        <div>
          <div class="flex items-center gap-2.5">
            <span class="mk-icon-chip" aria-hidden="true">
              <svg viewBox="0 0 20 20" fill="none" class="h-4 w-4">
                <path d="M3.5 10.5 7.5 14.5 16.5 5.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </span>
            <span class="text-[13px] font-semibold text-blue-700">
              Built to Replace Link Stacks &amp; Bloated Builders
            </span>
          </div>

          <h3 class="mk-display mt-5 text-[24px] font-bold leading-[1.15] tracking-[-0.025em] text-slate-900 sm:text-[28px]">
            What changes when you switch to structured publishing.
          </h3>

          <div class="mt-6 overflow-x-auto rounded-2xl shadow-[0_0_0_1px_rgb(15_23_42/0.07)]">
            <table class="w-full min-w-[480px] border-collapse text-left">
              <thead>
                <tr class="border-b border-slate-200/80 bg-slate-50/90 text-[12px] font-semibold text-slate-500">
                  <th class="px-4 py-3">Dimension</th>
                  <th class="px-4 py-3">Generic Builders / Linktree</th>
                  <th class="bg-blue-50/60 px-4 py-3 text-blue-700">Monogram.cv</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-200/70 text-[13.5px] leading-[1.55]">
                {ANTI_SLOP_COMPARISON.map((row) => (
                  <tr key={row.criterion}>
                    <td class="px-4 py-3.5 align-top font-semibold text-slate-900">
                      {row.criterion}
                    </td>
                    <td class="px-4 py-3.5 align-top text-slate-500">{row.generic}</td>
                    <td class="bg-blue-50/30 px-4 py-3.5 align-top font-medium text-slate-900 studio-tabular">
                      {row.monogram}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </article>

      {/* Card 04 · Custom Domain + Automatic SSL Card (5 cols) */}
      <article class="mk-card mk-card--lift flex min-w-0 flex-col justify-between p-6 sm:p-8 lg:col-span-5">
        <div>
          <div class="flex items-center gap-2.5">
            <span class="mk-icon-chip" aria-hidden="true">
              <svg viewBox="0 0 20 20" fill="none" class="h-4 w-4">
                <circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="1.6" />
                <path d="M3.5 10h13M10 3c2 2.2 2.8 4.6 2.8 7s-.8 4.8-2.8 7c-2-2.2-2.8-4.6-2.8-7S8 5.2 10 3Z" stroke="currentColor" stroke-width="1.4" />
              </svg>
            </span>
            <span class="text-[13px] font-semibold text-blue-700">Custom Domains &amp; Edge Speed</span>
          </div>

          <h3 class="mk-display mt-5 text-[24px] font-bold leading-[1.15] tracking-[-0.025em] text-slate-900 sm:text-[28px]">
            Start on a free subdomain. Graduate to your own domain.
          </h3>

          <p class="mt-2.5 text-[15px] leading-[1.6] text-slate-600">
            Publish immediately at yourname.monogram.cv, then connect your own domain on Pro with a single CNAME record. Automatic HTTPS runs out of the box.
          </p>

          {/* Domain Flow Diagram */}
          <div class="mt-6 space-y-3 rounded-2xl bg-slate-50/90 p-5 shadow-[0_0_0_1px_rgb(15_23_42/0.07)]">
            <div class="flex items-center justify-between gap-2 rounded-xl bg-white px-3.5 py-2.5 font-mono text-[12.5px] text-slate-600 shadow-[0_0_0_1px_rgb(15_23_42/0.06)]">
              <span class="truncate">elena.monogram.cv</span>
              <span class="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 font-sans text-[11px] font-semibold text-slate-600">
                Free
              </span>
            </div>

            <div class="flex items-center gap-2 px-1 text-[12px] font-semibold text-blue-700">
              <span aria-hidden="true" class="flex h-5 w-5 items-center justify-center rounded-full bg-blue-100 text-[11px]">
                ↓
              </span>
              <span>1 CNAME record · Auto TLS 1.3 · Global Edge</span>
            </div>

            <div class="flex items-center justify-between gap-2 rounded-xl bg-blue-50/80 px-3.5 py-3 font-mono text-[12.5px] text-slate-900 shadow-[0_0_0_1px_rgb(37_99_235/0.25)]">
              <span class="truncate font-semibold">elenavance.studio</span>
              <span class="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 font-sans text-[11px] font-semibold text-emerald-800">
                <span class="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
                SSL Verified
              </span>
            </div>

            <div class="grid grid-cols-2 gap-3 border-t border-slate-200/80 pt-3.5 text-[13px] studio-tabular">
              <div>
                <div class="text-[11.5px] font-medium text-slate-500">Edge Delivery</div>
                <div class="mt-0.5 font-mono font-semibold text-slate-900">&lt; 45ms TTFB</div>
              </div>
              <div>
                <div class="text-[11.5px] font-medium text-slate-500">Certificates</div>
                <div class="mt-0.5 font-semibold text-slate-900">Auto-renewed HTTPS</div>
              </div>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}

export default WhySwitchInteractive;
