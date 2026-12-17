import { useMemo, useState } from "preact/hooks";
import { renderSVG } from "uqr";
import { DEFAULT_APP_HOST } from "../../lib/routing/host";
import { MonogramAvatar } from "../../themes/components/MonogramAvatar";
import {
  ANTI_SLOP_COMPARISON,
  ROLE_PRESET_PREVIEWS,
  type RolePresetPreview,
} from "./marketing-data";

export function WhySwitchInteractive() {
  const [roleId, setRoleId] = useState<RolePresetPreview["id"]>("doctor");

  const activeRole = useMemo(
    () => ROLE_PRESET_PREVIEWS.find((r) => r.id === roleId) ?? ROLE_PRESET_PREVIEWS[0],
    [roleId],
  );

  const qrSvg = useMemo(
    () =>
      renderSVG(`https://${DEFAULT_APP_HOST}/p/sample-clinician`, {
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
              Sample data
            </span>
          </div>

          <h3 class="mk-display mt-5 text-[24px] font-bold leading-[1.15] tracking-[-0.025em] text-slate-900 sm:text-[28px]">
            Fields shaped around real credentials, not blank rectangles.
          </h3>

          <p class="mt-2.5 max-w-[56ch] text-[15px] leading-[1.6] text-slate-600">
            Pick your profession and the wizard surfaces relevant fields — clinical focus, built work, publications, or board experience.
          </p>

          {/* Interactive Role Preset Switcher */}
          <div class="mt-6">
            <div
              role="tablist"
              aria-label="Inspect sample role preset fields"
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

          {/* Sample field ledger */}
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

      {/* Card 02 · Monogram avatar & QR download (5 cols) */}
      <article class="mk-card mk-card--lift flex min-w-0 flex-col justify-between p-6 sm:p-8 lg:col-span-5">
        <div>
          <div class="flex flex-wrap items-center justify-between gap-2">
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
            <span class="rounded-full bg-slate-100 px-2.5 py-1 font-mono text-[11.5px] font-semibold text-slate-600">
              Sample data
            </span>
          </div>

          <h3 class="mk-display mt-5 text-[24px] font-bold leading-[1.15] tracking-[-0.025em] text-slate-900 sm:text-[28px]">
            Monogram avatar &amp; QR code download.
          </h3>

          <p class="mt-2.5 text-[15px] leading-[1.6] text-slate-600">
            Download your portfolio QR code as SVG or PNG from your Dashboard — ready for slides and print.
          </p>

          {/* Sample identity specimen */}
          <div class="mt-6 rounded-2xl bg-gradient-to-br from-slate-50 to-slate-100/70 p-5 shadow-[0_0_0_1px_rgb(15_23_42/0.07),0_14px_30px_-20px_rgb(15_23_42/0.25)]">
            <div class="flex items-start justify-between gap-4">
              <div class="flex flex-col items-start gap-2">
                <div class="h-[48px] w-[48px] shrink-0" aria-label="Sample monogram avatar">
                  <MonogramAvatar
                    avatar={{ mode: "monogram", initials: "SP", accentColor: "#0F172A" }}
                    fullName="Sample Profile"
                  />
                </div>
                <span class="text-[12px] font-medium text-slate-500">Sample profile</span>
              </div>
              <div
                class="h-[74px] w-[74px] shrink-0 rounded-xl bg-white p-1.5 shadow-[0_0_0_1px_rgb(15_23_42/0.07)]"
                aria-label={`Sample QR code for ${DEFAULT_APP_HOST}/p/your-name`}
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
            </div>

            <div class="mt-4 border-t border-slate-200/80 pt-3.5">
              <div class="mk-display text-[19px] font-bold leading-tight text-slate-900">
                Sample Profile
              </div>
              <div class="mt-0.5 text-[13px] text-slate-600">
                Sample role · Sample practice
              </div>
              <div class="mt-2 font-mono text-[12px] font-semibold text-blue-700">
                {DEFAULT_APP_HOST}/p/your-name
              </div>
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
                  <th class="bg-[var(--mk-accent-soft)] px-4 py-3 text-[var(--mk-accent-strong)]">Monogram</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-200/70 text-[13.5px] leading-[1.55]">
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

      {/* Card 04 · Custom Domain + Automatic HTTPS Card (5 cols) */}
      <article class="mk-card mk-card--lift flex min-w-0 flex-col justify-between p-6 sm:p-8 lg:col-span-5">
        <div>
          <div class="flex items-center gap-2.5">
            <span class="mk-icon-chip" aria-hidden="true">
              <svg viewBox="0 0 20 20" fill="none" class="h-4 w-4">
                <circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="1.6" />
                <path d="M3.5 10h13M10 3c2 2.2 2.8 4.6 2.8 7s-.8 4.8-2.8 7c-2-2.2-2.8-4.6-2.8-7S8 5.2 10 3Z" stroke="currentColor" stroke-width="1.4" />
              </svg>
            </span>
            <span class="text-[13px] font-semibold text-blue-700">Custom Domains</span>
          </div>

          <h3 class="mk-display mt-5 text-[24px] font-bold leading-[1.15] tracking-[-0.025em] text-slate-900 sm:text-[28px]">
            Start on a free page address. Custom domains are coming soon.
          </h3>

          <p class="mt-2.5 text-[15px] leading-[1.6] text-slate-600">
            Publish immediately at {DEFAULT_APP_HOST}/p/your-name. Custom domains on Pro are coming soon, with a CNAME record and automatic HTTPS when they launch.
          </p>

          {/* Domain Flow Diagram */}
          <div class="mt-6 space-y-3 rounded-2xl bg-slate-50/90 p-5 shadow-[0_0_0_1px_rgb(15_23_42/0.07)]">
            <div class="flex items-center justify-between gap-2 rounded-xl bg-white px-3.5 py-2.5 font-mono text-[12.5px] text-slate-600 shadow-[0_0_0_1px_rgb(15_23_42/0.06)]">
              <span class="truncate">{DEFAULT_APP_HOST}/p/your-name</span>
              <span class="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 font-sans text-[11px] font-semibold text-slate-600">
                Free
              </span>
            </div>

            <div class="flex items-center gap-2 px-1 text-[12px] font-semibold text-blue-700">
              <span aria-hidden="true" class="flex h-5 w-5 items-center justify-center rounded-full bg-blue-100 text-[11px]">
                ↓
              </span>
              <span>Custom domain on Pro · Coming soon</span>
            </div>

            <div class="flex items-center justify-between gap-2 rounded-xl bg-[var(--mk-accent-soft)] px-3.5 py-3 font-mono text-[12.5px] text-[var(--mk-ink)] shadow-[0_0_0_1px_color-mix(in_srgb,var(--mk-accent)_25%,transparent)]">
              <span class="truncate font-semibold">yourdomain.com</span>
              <span class="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 font-sans text-[11px] font-semibold text-amber-800">
                Coming soon
              </span>
            </div>

            <div class="grid grid-cols-2 gap-3 border-t border-slate-200/80 pt-3.5 text-[13px] studio-tabular">
              <div>
                <div class="text-[11.5px] font-medium text-slate-500">Free address</div>
                <div class="mt-0.5 font-mono font-semibold text-slate-900">{DEFAULT_APP_HOST}/p/your-name</div>
              </div>
              <div>
                <div class="text-[11.5px] font-medium text-slate-500">Custom domain</div>
                <div class="mt-0.5 font-semibold text-slate-900">Coming soon on Pro</div>
              </div>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}

export default WhySwitchInteractive;
