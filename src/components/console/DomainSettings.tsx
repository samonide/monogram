import { useState } from "preact/hooks";
import { DEFAULT_APP_HOST, buildPortfolioPath } from "../../lib/routing/host";
import type { Plan } from "../../lib/schema/portfolio";
import { redirectToBillingCheckout } from "./BillingSettings";

/**
 * Custom-domain console panel (Phase 5). Free users see the Pro
 * upgrade callout; Pro users get the connect form, DNS instructions
 * (CNAME → `fallback.<appHost>`), live status/SSL pills, a
 * "Verify DNS & SSL" poll, and Disconnect. A connected domain is shown
 * with its status even on Free (disconnect stays available after a
 * downgrade).
 */

export interface DomainSettingsDomain {
  hostname: string;
  status: string;
  sslStatus: string;
  lastError?: string | null;
  cfCustomHostnameId?: string | null;
}

export interface DomainSettingsProps {
  plan: Plan;
  appHost?: string;
  slug?: string;
  /** When false, custom-domain setup is not wired yet: show coming-soon state. */
  domainsAvailable?: boolean;
  domain?: DomainSettingsDomain | null;
  isPublished?: boolean;
  onDomainChange?: (domain: DomainSettingsDomain | null) => void;
  onNotice?: (message: string) => void;
  onUpgrade?: () => void | Promise<void | string>;
}

interface DomainApiBody {
  domain?: DomainSettingsDomain | null;
  error?: unknown;
  active?: unknown;
  portfolioPublished?: unknown;
}

async function fetchDomainJson(
  url: string,
  init?: RequestInit,
): Promise<{ status: number; body: DomainApiBody }> {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  const body = (await res.json().catch(() => ({}))) as DomainApiBody;
  return { status: res.status, body };
}

function pillCls(value: string): string {
  if (value === "active") return "bg-emerald-100 text-emerald-800";
  if (value === "error") return "bg-red-100 text-red-800";
  return "bg-amber-100 text-amber-800";
}

export function domainStatusLabel(status: string): string {
  if (status === "pending") return "Pending";
  if (status === "active") return "Active";
  if (status === "suspended") return "Suspended (Free plan)";
  if (status === "error") return "Error";
  return status ? status.charAt(0).toUpperCase() + status.slice(1) : "Pending";
}

export function domainSslStatusLabel(status: string): string {
  if (status === "pending") return "SSL pending";
  if (status === "active") return "SSL active";
  if (status === "error") return "SSL error";
  return `SSL ${status || "pending"}`;
}

export function DomainSettings({
  plan,
  appHost = DEFAULT_APP_HOST,
  slug,
  domainsAvailable = true,
  domain = null,
  isPublished = false,
  onDomainChange,
  onNotice,
  onUpgrade,
}: DomainSettingsProps) {
  const [hostnameInput, setHostnameInput] = useState(domain?.hostname ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cnameTarget = `fallback.${appHost}`;
  const pageAddress = slug ? `${appHost}${buildPortfolioPath(slug)}` : `${appHost}/p/your-name`;
  const isActive = domain?.status === "active" && domain?.sslStatus === "active";
  const isPro = plan === "pro";

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const connect = () =>
    run(async () => {
      const { status, body } = await fetchDomainJson("/api/domains", {
        method: "POST",
        body: JSON.stringify({ hostname: hostnameInput.trim() }),
      });
      if (status !== 201 || !body.domain) {
        throw new Error(typeof body.error === "string" ? body.error : "Could not connect that domain.");
      }
      onDomainChange?.(body.domain);
      onNotice?.("Domain started connecting — add the CNAME record below, then verify.");
    });

  const verify = () =>
    run(async () => {
      const { status, body } = await fetchDomainJson("/api/domains/verify", { method: "POST" });
      if (status !== 200 || !body.domain) {
        throw new Error(typeof body.error === "string" ? body.error : "Could not verify your domain.");
      }
      onDomainChange?.(body.domain);
      if (body.active === true) {
        onNotice?.(
          body.portfolioPublished === true
            ? "Domain active — your site is live on it."
            : "Domain active — publish your site to bring it live.",
        );
      } else {
        onNotice?.("Not active yet — DNS or SSL may still be propagating. Try Verify again in a few minutes.");
      }
    });

  const upgrade = () => {
    if (!domainsAvailable) {
      onNotice?.("Custom domains are coming soon.");
      return Promise.resolve();
    }
    return run(async () => {
      const result = onUpgrade ? await onUpgrade() : await redirectToBillingCheckout();
      if (typeof result === "string" && result && typeof window !== "undefined") {
        window.location.href = result;
      }
    });
  };

  const disconnect = () =>
    run(async () => {
      const { status, body } = await fetchDomainJson("/api/domains", { method: "DELETE" });
      if (status !== 200) {
        throw new Error(typeof body.error === "string" ? body.error : "Could not disconnect your domain.");
      }
      onDomainChange?.(null);
      setHostnameInput("");
      onNotice?.("Custom domain disconnected.");
    });

  return (
    <section
      aria-label="Custom domain"
      class="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <h2 class="text-lg font-bold text-slate-900">Custom domain</h2>

      {!domainsAvailable ? (
        <div class="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">
          <strong>Custom domains are coming soon.</strong>{" "}
          {isPro
            ? "Custom domain setup will launch later. Your existing page keeps working in the meantime."
            : "Pro custom domains will launch later. Your Free page works now."}{" "}
          Your page is available at <span class="font-mono">{pageAddress}</span>.
        </div>
      ) : !isPro ? (
        <div class="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">
          <strong>Custom domains are a Pro feature.</strong> Upgrade to Pro to connect your
          own domain (e.g. yourdomain.com) with one CNAME record — your page at{" "}
          <span class="font-mono">{pageAddress}</span> keeps working meanwhile.
          <span class="mt-2 block">
            <button
              type="button"
              disabled={busy}
              onClick={upgrade}
              class="min-h-[44px] rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              Upgrade to Pro
            </button>
          </span>
        </div>
      ) : null}

      {domain ? (
        <div class="mt-4 space-y-3">
          <p class="flex flex-wrap items-center gap-2 font-mono text-base font-bold text-slate-900">
            {domain.hostname}
            <span class={`rounded-full px-2 py-0.5 text-[11px] font-bold ${pillCls(domain.status)}`}>
              {domainStatusLabel(domain.status)}
            </span>
            <span class={`rounded-full px-2 py-0.5 text-[11px] font-bold ${pillCls(domain.sslStatus)}`}>
              {domainSslStatusLabel(domain.sslStatus)}
            </span>
          </p>

          {domain.status === "suspended" && (
            <p class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Suspended (Free plan) — this domain is paused until you upgrade to Pro again.{" "}
              {!domainsAvailable
                ? "Custom domain management is coming soon."
                : !isPro
                  ? "Upgrade below, then choose Verify DNS & SSL to reactivate it."
                  : "Choose Verify DNS & SSL below to reactivate it."}
            </p>
          )}

          {domainsAvailable && (
            <div class="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
              <p>
                Point your domain at us with a <strong>CNAME</strong> record:{" "}
                <code class="rounded bg-white px-1.5 py-0.5 font-mono text-slate-900">@</code> or{" "}
                <code class="rounded bg-white px-1.5 py-0.5 font-mono text-slate-900">www</code>{" "}
                → <code class="rounded bg-white px-1.5 py-0.5 font-mono text-slate-900">{cnameTarget}</code>
              </p>
              <p class="mt-2 text-slate-600">
                For an apex (root) domain like <span class="font-mono">{domain.hostname}</span>,
                use CNAME flattening / ALIAS at your DNS provider so the root points to{" "}
                <span class="font-mono">{cnameTarget}</span>. Then choose{" "}
                <strong>Verify DNS &amp; SSL</strong> below — HTTPS is issued automatically.
              </p>
            </div>
          )}

          {domain.lastError && (
            <p role="alert" class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {domain.lastError}
            </p>
          )}

          {!isPublished && (
            <p class="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
              {isActive
                ? "This domain is active — publish your site and it will go live at this address too."
                : "Remember to publish your site: the custom domain only serves your portfolio once it is published."}
            </p>
          )}

          <div class="flex flex-wrap gap-2">
            {isPro && domainsAvailable && (
              <button
                type="button"
                disabled={busy}
                onClick={verify}
                class="min-h-[44px] rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              >
                {busy ? "Working…" : "Verify DNS & SSL"}
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={disconnect}
              class="min-h-[44px] rounded-full border border-red-200 bg-red-50 px-5 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              Disconnect
            </button>
          </div>
        </div>
      ) : (
        isPro && domainsAvailable && (
          <div class="mt-4 space-y-3">
            <p class="text-sm text-slate-600">
              Use your own domain instead of your free page at{" "}
              <span class="font-mono">{pageAddress}</span>. After
              connecting, add a <strong>CNAME</strong> record for{" "}
              <code class="rounded bg-slate-100 px-1.5 py-0.5 font-mono">@</code> /{" "}
              <code class="rounded bg-slate-100 px-1.5 py-0.5 font-mono">www</code> pointing to{" "}
              <span class="font-mono">{cnameTarget}</span> — apex domains use CNAME flattening /
              ALIAS to <span class="font-mono">{cnameTarget}</span>.
            </p>
            <label class="block">
              <span class="block text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Your domain
              </span>
              <span class="mt-1 flex flex-wrap gap-2">
                <input
                  class="min-h-[44px] w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-slate-900 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 sm:w-80"
                  value={hostnameInput}
                  placeholder="yourdomain.com"
                  aria-label="Custom domain hostname"
                  onInput={(e) => setHostnameInput((e.target as HTMLInputElement).value)}
                />
                <button
                  type="button"
                  disabled={busy || !hostnameInput.trim()}
                  onClick={connect}
                  class="min-h-[44px] rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                >
                  {busy ? "Connecting…" : "Connect domain"}
                </button>
              </span>
            </label>
          </div>
        )
      )}

      {error && (
        <p role="alert" class="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
    </section>
  );
}

export default DomainSettings;
