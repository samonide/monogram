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
      <article class="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:col-span-7">
        <div>
          <div class="flex flex-wrap items-center justify-between gap-2 text-[13px] font-semibold text-blue-700">
            <span>01. Structured Authoring</span>
            <span class="font-medium text-slate-500">5-minute setup</span>
          </div>

          <h3
            class="mt-3 text-[24px] font-bold leading-[1.18] tracking-[-0.025em] text-slate-900 sm:text-[28px]"
            style={{ fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" }}
          >
            Fields shaped around real credentials, not blank rectangles.
          </h3>

          <p class="mt-2.5 max-w-[56ch] text-[15px] leading-[1.6] text-slate-600">
            Pick your profession and Studio surfaces the exact fields peers check first—clinical registries, built commissions, lab publications, or board mandates.
          </p>

          {/* Interactive Role Preset Switcher */}
          <div
            role="tablist"
            aria-label="Inspect role preset fields"
            class="mt-6 inline-flex flex-wrap rounded-xl bg-slate-100 p-1"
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
                  class={`marketing-press whitespace-nowrap rounded-lg px-4 py-2 text-[13px] font-semibold transition-colors ${
                    active
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* Live Dynamic Field Ledger */}
          <div
            key={activeRole.id}
            class="studio-popover-in mt-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-50/70"
          >
            <div class="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 text-[13px]">
              <span class="font-semibold text-slate-900">{activeRole.sampleName}</span>
              <span class="truncate font-mono text-[12px] text-slate-500">
                {activeRole.slugPreview}
              </span>
            </div>
            <dl class="divide-y divide-slate-200/80">
              {activeRole.fields.map((field) => (
                <div
                  key={field.label}
                  class="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-[175px_minmax(0,1fr)] sm:items-baseline sm:gap-4"
                >
                  <dt class="text-[12.5px] font-semibold text-slate-500">
                    {field.label}
                  </dt>
                  <dd class="text-[14px] font-medium leading-[1.45] text-slate-900">
                    {field.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </article>

      {/* Card 02 · Print-Ready Monogram & Conference QR Calling Card (5 cols) */}
      <article class="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:col-span-5">
        <div>
          <div class="text-[13px] font-semibold text-blue-700">
            02. Physical-to-Digital Identity
          </div>

          <h3
            class="mt-3 text-[24px] font-bold leading-[1.18] tracking-[-0.025em] text-slate-900 sm:text-[28px]"
            style={{ fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" }}
          >
            Custom monogram &amp; conference QR calling card.
          </h3>

          <p class="mt-2.5 text-[15px] leading-[1.6] text-slate-600">
            Export a crisp vector emblem and print-ready calling card in SVG or PNG right inside Studio—built for keynote slides, monographs, and stationery.
          </p>

          {/* Live Conference Calling Card Specimen */}
          <div class="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
            <div class="flex items-start justify-between gap-4">
              <div class="flex flex-col items-start gap-2">
                <div
                  class="h-[48px] w-[48px] shrink-0"
                  aria-label="Live monogram emblem preview"
                  dangerouslySetInnerHTML={{ __html: monogramSvg }}
                />
                <span class="text-[12px] font-medium text-slate-500">
                  Zurich · Milan
                </span>
              </div>
              <div
                class="h-[74px] w-[74px] shrink-0 rounded-lg border border-slate-200 bg-white p-1.5"
                aria-label="Scannable QR code for elena-vance.monogram.cv"
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
            </div>

            <div class="mt-4 border-t border-slate-200 pt-3.5">
              <div
                class="text-[19px] font-bold leading-tight text-slate-900"
                style={{ fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" }}
              >
                Elena Vance, RIBA
              </div>
              <div class="mt-0.5 text-[13px] text-slate-600">
                Principal Spatial Architect · Cultural &amp; Timber Works
              </div>
              <div class="mt-2 font-mono text-[12px] font-medium text-blue-700">
                elenavance.studio
              </div>
            </div>
          </div>

          {/* Live Geometry & Material Finish Controls */}
          <div class="mt-4 space-y-2.5">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="mr-1 text-[12px] font-semibold text-slate-500">Frame</span>
              {CARD_SHAPES.map((item) => {
                const active = item.id === shape;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setShape(item.id)}
                    class={`marketing-press whitespace-nowrap rounded-lg border px-2.5 py-1 text-[12px] font-semibold transition-colors ${
                      active
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div class="flex flex-wrap items-center gap-1.5">
              <span class="mr-1 text-[12px] font-semibold text-slate-500">Finish</span>
              {CARD_FINISHES.map((item) => {
                const active = item.id === finish;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFinish(item.id)}
                    class={`marketing-press inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[12px] font-semibold transition-colors ${
                      active
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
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
      <article class="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:col-span-7">
        <div>
          <div class="text-[13px] font-semibold text-blue-700">
            03. Built to Replace Link Stacks &amp; Bloated Builders
          </div>

          <h3
            class="mt-3 text-[24px] font-bold leading-[1.18] tracking-[-0.025em] text-slate-900 sm:text-[28px]"
            style={{ fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" }}
          >
            What changes when you switch to structured publishing.
          </h3>

          <div class="mt-6 overflow-x-auto rounded-xl border border-slate-200">
            <table class="w-full min-w-[500px] border-collapse text-left">
              <thead>
                <tr class="border-b border-slate-200 bg-slate-50 text-[12px] font-semibold text-slate-600">
                  <th class="px-4 py-3">Dimension</th>
                  <th class="px-4 py-3">Generic Builders / Linktree</th>
                  <th class="px-4 py-3 text-blue-700">Monogram.cv</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-200/80 text-[13.5px] leading-[1.55]">
                {ANTI_SLOP_COMPARISON.map((row) => (
                  <tr key={row.criterion}>
                    <td class="px-4 py-3.5 align-top font-semibold text-slate-900">
                      {row.criterion}
                    </td>
                    <td class="px-4 py-3.5 align-top text-slate-500">{row.generic}</td>
                    <td class="px-4 py-3.5 align-top font-medium text-slate-900 studio-tabular">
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
      <article class="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:col-span-5">
        <div>
          <div class="text-[13px] font-semibold text-blue-700">
            04. Custom Domains &amp; Edge Speed
          </div>

          <h3
            class="mt-3 text-[24px] font-bold leading-[1.18] tracking-[-0.025em] text-slate-900 sm:text-[28px]"
            style={{ fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif" }}
          >
            Start on a free subdomain. Graduate to your own domain.
          </h3>

          <p class="mt-2.5 text-[15px] leading-[1.6] text-slate-600">
            Publish immediately at yourname.monogram.cv, then connect your own domain on Pro with a single CNAME record. Automatic HTTPS and edge caching run out of the box.
          </p>

          {/* Clean Light Domain Flow Diagram */}
          <div class="mt-6 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-5">
            <div class="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-[13px] text-slate-600">
              <span class="truncate">elena.monogram.cv</span>
              <span class="shrink-0 font-sans text-[12px] font-semibold text-slate-500">
                Included Free
              </span>
            </div>

            <div class="flex items-center gap-2 px-1 text-[12.5px] font-semibold text-blue-700">
              <span aria-hidden="true">↓</span>
              <span>1 CNAME record · Auto TLS 1.3 · Global Edge</span>
            </div>

            <div class="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50/70 px-3.5 py-3 font-mono text-[13px] text-slate-900">
              <span class="truncate font-semibold">elenavance.studio</span>
              <span class="shrink-0 font-sans text-[12px] font-semibold text-emerald-700">
                SSL Verified
              </span>
            </div>

            <div class="grid grid-cols-2 gap-3 border-t border-slate-200 pt-3.5 text-[13px] studio-tabular">
              <div>
                <div class="text-[12px] font-medium text-slate-500">Edge Delivery</div>
                <div class="mt-0.5 font-mono font-semibold text-slate-900">&lt; 45ms TTFB</div>
              </div>
              <div>
                <div class="text-[12px] font-medium text-slate-500">Certificates</div>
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
