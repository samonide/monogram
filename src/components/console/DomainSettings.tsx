import { useState } from "preact/hooks";
import { DEFAULT_APP_HOST, buildPortfolioPath } from "../../lib/routing/host";
import type { Plan } from "../../lib/schema/portfolio";

/**
 * Custom-domain console panel (Phase 5). Shows the connect form, DNS
 * instructions (CNAME -> `fallback.<appHost>`), live status/SSL pills, a
 * "Verify DNS & SSL" poll, and Disconnect.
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
  if (value === "active") return "bg-[#22C55E]/[0.12] text-[#86EFAC]";
  if (value === "error") return "bg-[#EF4444]/[0.12] text-[#FCA5A5]";
  return "bg-amber-500/15 text-amber-300";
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
  plan: _plan,
  appHost = DEFAULT_APP_HOST,
  slug,
  domainsAvailable = true,
  domain = null,
  isPublished = false,
  onDomainChange,
  onNotice,
}: DomainSettingsProps) {
  const [hostnameInput, setHostnameInput] = useState(domain?.hostname ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cnameTarget = `fallback.${appHost}`;
  const pageAddress = slug ? `${appHost}${buildPortfolioPath(slug)}` : `${appHost}/p/your-name`;
  const isActive = domain?.status === "active" && domain?.sslStatus === "active";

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
      class="db-card p-5"
    >
      <h2 class="text-[15px] font-semibold text-[#FAFAFA]">Custom domain</h2>

      {!domainsAvailable ? (
        <div class="mt-3 rounded-[8px] border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-[13px] text-amber-200" role="status">
          <strong>Custom domains are coming soon.</strong>{" "}
          Custom domain setup is not enabled in this environment yet. Your page keeps working at{" "}
          <span class="db-mono text-[#FAFAFA]">{pageAddress}</span>.
        </div>
      ) : null}

      {domain ? (
        <div class="mt-4 space-y-3">
          <p class="db-mono flex flex-wrap items-center gap-2 text-[14px] font-semibold text-[#FAFAFA]">
            {domain.hostname}
            <span class={`rounded-full px-2 py-0.5 font-sans text-[11px] font-medium ${pillCls(domain.status)}`}>
              {domainStatusLabel(domain.status)}
            </span>
            <span class={`rounded-full px-2 py-0.5 font-sans text-[11px] font-medium ${pillCls(domain.sslStatus)}`}>
              {domainSslStatusLabel(domain.sslStatus)}
            </span>
          </p>

          {domain.status === "suspended" && (
            <p class="rounded-[8px] border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-[13px] text-amber-200">
              This domain is currently paused.{" "}
              {!domainsAvailable
                ? "Custom domain management is coming soon."
                : "Choose Verify DNS & SSL below to reactivate it."}
            </p>
          )}

          {domainsAvailable && (
            <div class="rounded-[8px] border border-white/[0.08] bg-[#0C0C0F] px-4 py-3 text-[13px] text-[#A1A1AA]">
              <p>
                Point your domain at us with a <strong class="text-[#FAFAFA]">CNAME</strong> record:{" "}
                <code class="db-mono rounded bg-[#1A1A1F] px-1.5 py-0.5 text-[#FAFAFA]">@</code> or{" "}
                <code class="db-mono rounded bg-[#1A1A1F] px-1.5 py-0.5 text-[#FAFAFA]">www</code>{" "}
                → <code class="db-mono rounded bg-[#1A1A1F] px-1.5 py-0.5 text-[#FAFAFA]">{cnameTarget}</code>
              </p>
              <p class="mt-2 text-[#8E8E98]">
                For an apex (root) domain like <span class="db-mono text-[#FAFAFA]">{domain.hostname}</span>,
                use CNAME flattening / ALIAS at your DNS provider so the root points to{" "}
                <span class="db-mono text-[#FAFAFA]">{cnameTarget}</span>. Then choose{" "}
                <strong class="text-[#FAFAFA]">Verify DNS &amp; SSL</strong> below — HTTPS is issued automatically.
              </p>
            </div>
          )}

          {domain.lastError && (
            <p role="alert" class="rounded-[8px] border border-[#EF4444]/30 bg-[#EF4444]/10 px-4 py-3 text-[13px] text-[#FCA5A5]">
              {domain.lastError}
            </p>
          )}

          {!isPublished && (
            <p class="rounded-[8px] border border-white/[0.08] bg-[#0C0C0F] px-4 py-3 text-[13px] text-[#A1A1AA]">
              {isActive
                ? "This domain is active — publish your site and it will go live at this address too."
                : "Remember to publish your site: the custom domain only serves your portfolio once it is published."}
            </p>
          )}

          <div class="flex flex-wrap gap-2">
            {domainsAvailable && (
              <button
                type="button"
                disabled={busy}
                onClick={verify}
                class="db-btn-primary"
              >
                {busy ? "Working…" : "Verify DNS & SSL"}
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={disconnect}
              class="db-btn-danger"
            >
              Disconnect
            </button>
          </div>
        </div>
      ) : (
        domainsAvailable && (
          <div class="mt-4 space-y-3">
            <p class="text-[13px] text-[#A1A1AA]">
              Use your own domain instead of your free page at{" "}
              <span class="db-mono text-[#FAFAFA]">{pageAddress}</span>. After
              connecting, add a <strong class="text-[#FAFAFA]">CNAME</strong> record for{" "}
              <code class="db-mono rounded bg-[#1A1A1F] px-1.5 py-0.5 text-[#FAFAFA]">@</code> /{" "}
              <code class="db-mono rounded bg-[#1A1A1F] px-1.5 py-0.5 text-[#FAFAFA]">www</code> pointing to{" "}
              <span class="db-mono text-[#FAFAFA]">{cnameTarget}</span> — apex domains use CNAME flattening /
              ALIAS to <span class="db-mono text-[#FAFAFA]">{cnameTarget}</span>.
            </p>
            <label class="block">
              <span class="db-mono block text-[11px] uppercase tracking-[0.06em] text-[#8E8E98]">
                Your domain
              </span>
              <span class="mt-1.5 flex flex-wrap gap-2">
                <input
                  class="db-input h-9 w-full max-w-sm px-3 sm:w-80"
                  value={hostnameInput}
                  placeholder="yourdomain.com"
                  aria-label="Custom domain hostname"
                  onInput={(e) => setHostnameInput((e.target as HTMLInputElement).value)}
                />
                <button
                  type="button"
                  disabled={busy || !hostnameInput.trim()}
                  onClick={connect}
                  class="db-btn-primary"
                >
                  {busy ? "Connecting…" : "Connect domain"}
                </button>
              </span>
            </label>
          </div>
        )
      )}

      {error && (
        <p role="alert" class="mt-3 text-[13px] text-[#FCA5A5]">
          {error}
        </p>
      )}
    </section>
  );
}

export default DomainSettings;
