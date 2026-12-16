import { useEffect, useState } from "preact/hooks";
import { THEME_REGISTRY } from "../../themes/registry";
import type { ThemeId } from "../../lib/schema/portfolio";
import { loadWizardDraft, saveWizardDraft } from "../../lib/wizard/draft-storage";
import { fetchHandleSuggestions, type HandleSuggestion } from "../../lib/auth-flow";
import { savePendingTheme, readPendingTheme } from "../../lib/pending-theme";

export interface SignUpExtrasProps {
  initialHandle: string;
  themeId: ThemeId | null;
  plan?: string;
  cycle?: string;
  freeThemeName: string;
  freeThemeId: ThemeId;
  appHost: string;
}
export const SIGNUP_INTENT_KEY = "monogram:signup-intent";
export default function SignUpExtras({ initialHandle, themeId, plan = "", cycle = "", freeThemeName, freeThemeId, appHost }: SignUpExtrasProps) {
  const [hasDraft, setHasDraft] = useState(false);
  const [handle, setHandle] = useState(initialHandle);
  const [status, setStatus] = useState<"idle" | "checking" | "ok" | "bad" | "invalid">("idle");
  const [message, setMessage] = useState("");
  const [suggestions, setSuggestions] = useState<HandleSuggestion[]>([]);
  const [kept, setKept] = useState(false);
  const meta = themeId ? THEME_REGISTRY[themeId] : null;
  const isPro = meta?.tier === "pro";

  useEffect(() => {
    if (!kept && themeId && readPendingTheme() === themeId) setKept(true);
  }, [kept, themeId]);

  useEffect(() => {
    setHasDraft(Boolean(loadWizardDraft()));
    try {
      const intent: Record<string, string> = {};
      if (themeId) intent.theme = themeId;
      if (initialHandle) intent.handle = initialHandle;
      if (plan) intent.plan = plan;
      if (cycle) intent.cycle = cycle;
      if (Object.keys(intent).length > 0) sessionStorage.setItem(SIGNUP_INTENT_KEY, JSON.stringify(intent));
    } catch { /* storage unavailable */ }
  }, []);

  function persistHandle(value: string) {
    const draft = loadWizardDraft();
    if (draft) saveWizardDraft({ ...draft, slug: value.trim().toLowerCase(), updatedAt: new Date().toISOString() });
  }

  async function check(value: string) {
    const slug = value.trim().toLowerCase();
    persistHandle(slug);
    setSuggestions([]);
    if (!slug) { setStatus("idle"); setMessage(""); return; }
    setStatus("checking"); setMessage("Checking availability…");
    try {
      const res = await fetch("/api/slugs/check?slug=" + encodeURIComponent(slug));
      const data = await res.json() as { available?: boolean; error?: string | null };
      if (data.available) { setStatus("ok"); setMessage(slug + " is available."); return; }
      setStatus("bad"); setMessage(data.error ?? "That address is taken. Choose another.");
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
          {suggestions.map((s) => <a key={s.slug} href={"/sign-up?handle=" + encodeURIComponent(s.slug) + (themeId ? "&theme=" + encodeURIComponent(themeId) : "")}>{s.slug}</a>)}
        </div>}
      </div>

      {hasDraft && (
        <p class="hint" style="margin:10px 0 0">A saved preview was found on this device. <a href="/wizard" style="color:var(--primary);font-weight:600">Resume it</a></p>
      )}

      {meta && (
        <div class="theme-chip">
          <b>{isPro && kept ? freeThemeName : meta.name}</b>
          <span class={isPro ? "pill pill--clay" : "pill"}>{isPro ? "Pro · coming soon" : "Free"}</span>
        </div>
      )}

      {meta && isPro && (
        <div class="pro-panel" role="note">
          <h3>{meta.name} is a Pro theme.</h3>
          <p>Pro is not available yet. Start on Free with {freeThemeName} and keep your {meta.name} choice for later, or preview {meta.name} first.</p>
          <div class="actions">
            <a class="btn btn--primary" href={"/sign-up?theme=" + encodeURIComponent(freeThemeId) + "&plan=free" + (handle ? "&handle=" + encodeURIComponent(handle) : "")}>Continue with {freeThemeName}</a>
            <a class="btn btn--secondary" href={"/themes/" + meta.id}>Preview {meta.name}</a>
            <button class="btn btn--ghost" type="button" onClick={() => { if (themeId) savePendingTheme(themeId); setKept(true); }}>
              {kept ? "Choice saved for later" : "Keep my choice"}
            </button>
          </div>
          {kept && <p role="status" style="margin-top:8px">Saved for later. Your page starts on {freeThemeName}.</p>}
        </div>
      )}
    </div>
  );
}
