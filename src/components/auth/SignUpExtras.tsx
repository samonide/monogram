import { useEffect, useState } from "preact/hooks";
import { THEME_REGISTRY } from "../../themes/registry";
import type { ThemeId } from "../../lib/schema/portfolio";
import { createInitialWizardForm } from "../../lib/wizard/wizard-state";
import { loadWizardDraft, saveWizardDraft } from "../../lib/wizard/draft-storage";
import { fetchHandleSuggestions, type HandleSuggestion } from "../../lib/auth-flow";
import { writePendingTheme, readPendingTheme } from "../../lib/dashboard/state";

export interface SignUpExtrasProps {
  initialHandle: string;
  themeId: ThemeId | null;
  plan?: string;
  cycle?: string;
  redirectUrl?: string;
  freeThemeName: string;
  freeThemeId: ThemeId;
  appHost: string;
}
export const SIGNUP_INTENT_KEY = "monogram:signup-intent";
export const SELECTED_THEME_KEY = "monogram:selected-theme";
export default function SignUpExtras({ initialHandle, themeId, plan = "", cycle = "", redirectUrl = "", freeThemeName, freeThemeId, appHost }: SignUpExtrasProps) {
  const [hasDraft, setHasDraft] = useState(false);
  const [handle, setHandle] = useState(initialHandle);
  const [status, setStatus] = useState<"idle" | "checking" | "ok" | "bad" | "invalid">("idle");
  const [message, setMessage] = useState("");
  const [suggestions, setSuggestions] = useState<HandleSuggestion[]>([]);
  const [kept, setKept] = useState(false);
  const meta = themeId ? THEME_REGISTRY[themeId] : null;
  const isPro = meta?.tier === "pro";

  function carryParams(): URLSearchParams {
    const params = new URLSearchParams();
    if (plan) params.set("plan", plan);
    if (cycle) params.set("cycle", cycle);
    if (redirectUrl) params.set("redirect_url", redirectUrl);
    if (handle) params.set("handle", handle.trim().toLowerCase());
    return params;
  }

  function freeThemeHref(): string {
    const params = carryParams();
    params.set("theme", freeThemeId);
    params.set("plan", "free");
    return "/sign-up?" + params.toString();
  }

  useEffect(() => {
    if (!kept && themeId && readPendingTheme() === themeId) setKept(true);
  }, [kept, themeId]);

  useEffect(() => {
    setHasDraft(Boolean(loadWizardDraft()));
    const intent: Record<string, string> = {};
    if (themeId) intent.theme = themeId;
    if (initialHandle) intent.handle = initialHandle;
    if (plan) intent.plan = plan;
    if (cycle) intent.cycle = cycle;
    if (redirectUrl) intent.redirectUrl = redirectUrl;
    try {
      if (Object.keys(intent).length > 0) sessionStorage.setItem(SIGNUP_INTENT_KEY, JSON.stringify(intent));
      if (themeId) sessionStorage.setItem(SELECTED_THEME_KEY, themeId);
    } catch { /* storage unavailable */ }
    applyDraft(initialHandle, themeId);
  }, []);

  /** Create a draft from the sign-up intent, or apply handle/theme to an existing one. */
  function applyDraft(nextHandle: string, nextTheme: ThemeId | null) {
    const existing = loadWizardDraft();
    const draft = existing ?? {
      version: 1 as const,
      slug: "",
      currentStep: 1,
      form: createInitialWizardForm(),
      updatedAt: new Date().toISOString(),
    };
    const slug = nextHandle.trim().toLowerCase();
    if (!slug && !nextTheme) return;
    saveWizardDraft({
      ...draft,
      slug: slug || draft.slug,
      form: nextTheme ? { ...draft.form, themeId: nextTheme } : draft.form,
      updatedAt: new Date().toISOString(),
    });
  }

  function persistHandle(value: string) {
    applyDraft(value, null);
  }

  async function check(value: string) {
    const slug = value.trim().toLowerCase();
    persistHandle(slug);
    setSuggestions([]);
    if (!slug) { setStatus("idle"); setMessage(""); return; }
    setStatus("checking"); setMessage("Checking availability…");
    try {
      const res = await fetch("/api/slugs/check?slug=" + encodeURIComponent(slug));
      const data = await res.json() as { available?: boolean; reserved?: boolean; error?: string | null };
      if (data.available) { setStatus("ok"); setMessage(slug + " is available."); return; }
      setStatus("bad");
      setMessage(data.reserved ? "That address is reserved. Try another." : "That address is taken. Choose another.");
      const next = await fetchHandleSuggestions(slug);
      setSuggestions(next);
    } catch { setStatus("idle"); setMessage(""); }
  }

  useEffect(() => { if (initialHandle) void check(initialHandle); /* once */ }, []);

  return (
    <div>
      <div class="field">
        <label for="su-handle">Page address</label>
        <div class="field__handle"><span>{appHost}/p/</span>
          <input id="su-handle" value={handle} aria-describedby="su-handle-msg" aria-invalid={status === "bad" || status === "invalid"}
            onInput={(e) => { const v = (e.target as HTMLInputElement).value; setHandle(v); persistHandle(v); }}
            onBlur={(e) => void check((e.target as HTMLInputElement).value)} />
        </div>
        {message && <p id="su-handle-msg" role="status" class={status === "bad" || status === "invalid" ? "err" : "hint"} style={status === "ok" ? "color:var(--success)" : undefined}>{message}</p>}
        {suggestions.length > 0 && <div class="suggestions" aria-label="Available handle suggestions">
          {suggestions.map((s) => {
            const params = carryParams();
            params.set("handle", s.slug);
            if (themeId) params.set("theme", themeId);
            return <a key={s.slug} href={"/sign-up?" + params.toString()}>{s.slug}</a>;
          })}
        </div>}
      </div>

      {hasDraft && !initialHandle.trim() && (
        <p class="hint" style="margin:10px 0 0">A preview is saved in this browser. You can finish it after signing up. <a href="/preview" style="color:var(--primary);font-weight:600">Open the preview</a></p>
      )}

      {meta && (
        <div class="theme-chip">
          <b>{isPro && kept ? freeThemeName : meta.name}</b>
          <span class={(isPro && !kept) ? "pill pill--clay" : "pill"}>{isPro && !kept ? "Pro · coming soon" : "Free"}</span>
        </div>
      )}

      {meta && isPro && (
        <div class="pro-panel" role="note">
          <h3>{meta.name} is a Pro theme.</h3>
          <p>Pro is not available yet. Start on Free with {freeThemeName} and keep your {meta.name} choice for later, or preview {meta.name} first.</p>
          <div class="actions">
            <a class="btn btn--primary" href={freeThemeHref()}>Continue with {freeThemeName}</a>
            <a class="btn btn--secondary" href={"/themes/" + meta.id}>Preview {meta.name}</a>
            <button class="btn btn--ghost" type="button" onClick={() => { if (themeId) writePendingTheme(themeId); setKept(true); }}>
              {kept ? "Choice saved for later" : "Keep my choice"}
            </button>
          </div>
          {kept && <p role="status" style="margin-top:8px">Saved for later. Your page starts on {freeThemeName}.</p>}
        </div>
      )}
    </div>
  );
}
