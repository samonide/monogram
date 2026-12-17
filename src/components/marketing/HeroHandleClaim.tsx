import { useEffect, useMemo, useState } from "preact/hooks";
import { DEFAULT_APP_HOST } from "../../lib/routing/host";
import { buildDefaultPreviewProfile, THEME_LIST } from "../../themes/registry";
import { buildSignUpHref, checkHandleAvailability } from "./marketing-data";

interface HeroHandleClaimProps {
  /** Unique id so the claim field can appear more than once on a page. */
  inputId?: string;
  tone?: "light" | "dark";
}

export function HeroHandleClaim({ inputId = "hero-handle-input", tone = "light" }: HeroHandleClaimProps) {
  const [rawHandle, setRawHandle] = useState("");
  const [errorText, setErrorText] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [serverCheck, setServerCheck] = useState<HandleCheckResponse | null>(null);

  const check = useMemo(() => checkHandleAvailability(rawHandle), [rawHandle]);
  const dark = tone === "dark";
  const statusId = `${inputId}-status`;

  useEffect(() => {
    setServerCheck(null);
    if (!rawHandle.trim() || check.status !== "available") {
      setChecking(false);
      return;
    }
    const controller = new AbortController();
    setChecking(true);
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/slugs/check?slug=${encodeURIComponent(check.normalized)}`,
          { signal: controller.signal, headers: { accept: "application/json" } },
        );
        const data = (await response.json()) as HandleCheckResponse;
        if (response.ok || response.status === 400) setServerCheck(data);
      } catch (error) {
        if ((error as Error).name !== "AbortError") setServerCheck(null);
      } finally {
        if (!controller.signal.aborted) setChecking(false);
      }
    }, 350);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [rawHandle, check.normalized, check.status]);

  const handleSubmit = (e: Event) => {
    e.preventDefault();
    if (!rawHandle.trim()) {
      setErrorText(null);
      window.location.href = buildSignUpHref();
      return;
    }
    if (check.status !== "available") {
      setErrorText(check.message);
      return;
    }
    if (checking) {
      setErrorText("Still checking that address — give it a moment.");
      return;
    }
    if (serverCheck && !serverCheck.available) {
      setErrorText(serverCheck.error ?? "That address is already taken — try another.");
      return;
    }
    setErrorText(null);
    window.location.href = buildSignUpHref({ handle: check.normalized });
  };

  const hasInput = rawHandle.trim().length > 0;
  const locallyValid = check.status === "available";
  const taken = locallyValid && serverCheck !== null && !serverCheck.available;
  const available = locallyValid && !checking && !taken;

  return (
    <div class={`w-full max-w-[520px] ${dark ? "mk-claim--dark" : ""}`}>
      <form onSubmit={handleSubmit} noValidate class="flex flex-col gap-2.5 sm:block">
        <div class="mk-claim__field" data-invalid={errorText ? "true" : "false"}>
          <label for={inputId} class="sr-only">
            Choose your page address on {DEFAULT_APP_HOST}
          </label>
          <div class="flex min-w-0 flex-1 items-center gap-1 pl-4">
            <span class={`shrink-0 font-mono text-[12px] ${dark ? "text-slate-400" : "text-slate-400"}`}>
              {DEFAULT_APP_HOST}/p/
            </span>
            <input
              id={inputId}
              type="text"
              value={rawHandle}
              onInput={(e) => {
                setRawHandle((e.currentTarget as HTMLInputElement).value);
                if (errorText) setErrorText(null);
              }}
              placeholder="your-name"
              autocomplete="off"
              autocapitalize="off"
              spellcheck={false}
              aria-describedby={statusId}
              aria-invalid={errorText ? "true" : undefined}
              class={`h-10 min-w-0 flex-1 bg-transparent text-[15px] font-semibold focus:outline-none ${
                dark ? "text-white placeholder:text-slate-500" : "text-slate-900 placeholder:text-slate-400"
              }`}
            />
          </div>
          <button type="submit" class="mk-btn mk-btn--primary mk-btn--md hidden sm:inline-flex">
            Claim it free <span class="mk-btn__arrow" aria-hidden="true">→</span>
          </button>
        </div>
        <button type="submit" class="mk-btn mk-btn--primary mk-btn--lg mk-btn--block sm:hidden">
          Claim it free <span class="mk-btn__arrow" aria-hidden="true">→</span>
        </button>
      </form>

      <p
        id={statusId}
        aria-live="polite"
        class={`mt-3 flex min-h-[20px] items-center gap-2 pl-1 text-[13px] font-medium ${
          dark ? "text-slate-400" : "text-slate-500"
        }`}
      >
        {errorText ? (
          <>
            <span class="mk-status-dot bg-red-500" aria-hidden="true" />
            <span class={dark ? "text-red-300" : "text-red-600"}>{errorText}</span>
          </>
        ) : checking ? (
          <>
            <span class="mk-status-dot bg-amber-500" aria-hidden="true" />
            <span class={dark ? "text-slate-400" : "text-slate-500"}>Checking that address…</span>
          </>
        ) : taken ? (
          <>
            <span class="mk-status-dot bg-red-500" aria-hidden="true" />
            <span class={dark ? "text-red-300" : "text-red-600"}>
              {serverCheck?.error ?? "That address is already taken — try another."}
            </span>
          </>
        ) : hasInput ? (
          <>
            <span class={`mk-status-dot ${available ? "bg-emerald-500" : "bg-amber-500"}`} aria-hidden="true" />
            <span
              class={
                available
                  ? dark ? "text-emerald-300" : "text-emerald-700"
                  : dark ? "text-amber-300" : "text-amber-700"
              }
            >
              {check.message}
            </span>
          </>
        ) : (
          <>
            <CheckGlyph />
            <span>Free plan</span>
            <span aria-hidden="true" class="opacity-40">·</span>
            <CheckGlyph />
            <span>No credit card</span>
            <span aria-hidden="true" class="hidden opacity-40 sm:inline">·</span>
            <span class="hidden items-center gap-2 sm:inline-flex">
              <CheckGlyph />
              <span>9 themes</span>
            </span>
          </>
        )}
      </p>
    </div>
  );
}

function CheckGlyph() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" class="h-3.5 w-3.5 shrink-0 text-blue-500">
      <path d="M3.5 8.5 6.5 11.5 12.5 4.75" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}

interface HandleCheckResponse {
  slug: string;
  valid: boolean;
  available: boolean;
  reserved: boolean;
  checkedInDb: boolean;
  error: string | null;
}

export function HeroProductPreview() {
  const theme = THEME_LIST.find((item) => item.tier === "free") ?? THEME_LIST[0];
  const profile = useMemo(() => buildDefaultPreviewProfile("doctor", theme.id), [theme.id]);
  const ThemeComponent = theme.Component;

  return (
    <div class="mk-stage-card flex h-full flex-col overflow-hidden rounded-[22px] bg-white">
      {/* Browser chrome */}
      <div class="flex items-center gap-3 border-b border-slate-200/80 bg-slate-50/80 px-4 py-3">
        <div class="flex items-center gap-1.5" aria-hidden="true">
          <span class="h-2.5 w-2.5 rounded-full bg-[#ff5f57]/80" />
          <span class="h-2.5 w-2.5 rounded-full bg-[#febc2e]/80" />
          <span class="h-2.5 w-2.5 rounded-full bg-[#28c840]/80" />
        </div>
        <div class="flex min-w-0 flex-1 items-center justify-center">
          <span class="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-white px-3 py-1 font-mono text-[11.5px] text-slate-500 shadow-[0_0_0_1px_rgb(15_23_42/0.06)]">
            <svg aria-hidden="true" viewBox="0 0 16 16" class="h-3 w-3 shrink-0 text-emerald-600" fill="currentColor">
              <path d="M8 1a3.5 3.5 0 0 0-3.5 3.5V6H4a1.5 1.5 0 0 0-1.5 1.5v6A1.5 1.5 0 0 0 4 15h8a1.5 1.5 0 0 0 1.5-1.5v-6A1.5 1.5 0 0 0 12 6h-.5V4.5A3.5 3.5 0 0 0 8 1Zm2 5H6V4.5a2 2 0 1 1 4 0V6Z" />
            </svg>
            <span class="truncate">{DEFAULT_APP_HOST}/p/your-name</span>
          </span>
        </div>
        <span class="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-500">
          Sample portfolio
        </span>
      </div>

      <div class="max-h-[460px] flex-1 overflow-y-auto">
        <ThemeComponent profile={profile} showBadge={true} />
      </div>

      <div class="flex items-center justify-between gap-3 border-t border-slate-200/80 bg-white px-4 py-2.5 text-[12px] text-slate-500">
        <span class="font-semibold text-slate-700">{theme.name}</span>
        <span>Real theme preview · {theme.tagline}</span>
      </div>
    </div>
  );
}

export default HeroHandleClaim;
