import { useState } from "preact/hooks";
import { DEFAULT_APP_HOST, buildPortfolioPath } from "../../lib/routing/host";
import type { Plan } from "../../lib/schema/portfolio";
import { useModalA11y } from "./useModalA11y";

export interface DashboardDomain {
  hostname: string;
  status: string;
  sslStatus: string;
  lastError?: string | null;
}

export interface DomainsTabProps {
  plan: Plan;
  appHost?: string;
  slug: string;
  domainsAvailable?: boolean;
  domain?: DashboardDomain | null;
  isPublished?: boolean;
  onDomainChange?: (domain: DashboardDomain | null) => void;
  onNotice?: (message: string) => void;
  onSeePro?: () => void;
}

interface DomainApiBody {
  domain?: DashboardDomain | null;
  cnameTarget?: string;
  error?: unknown;
  active?: boolean;
  portfolioPublished?: boolean;
}

export function domainChipLabel(domain: DashboardDomain): string {
  return domain.status === "active" && domain.sslStatus === "active" ? "Verified" : "Pending";
}

async function domainFetch(url: string, init?: RequestInit) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  const body = (await res.json().catch(() => ({}))) as DomainApiBody;
  return { status: res.status, body };
}

export function DomainsTab({
  plan,
  appHost = DEFAULT_APP_HOST,
  slug,
  domainsAvailable = true,
  domain = null,
  isPublished = false,
  onDomainChange,
  onNotice,
  onSeePro,
}: DomainsTabProps) {
  const [hostnameInput, setHostnameInput] = useState(domain?.hostname ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cnameTarget, setCnameTarget] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const removeDialogRef = useModalA11y(confirmRemove, () => setConfirmRemove(false));
  const [copied, setCopied] = useState(false);
  const pageAddress = `${appHost}${buildPortfolioPath(slug)}`;
  const isPro = plan === "pro";
  const verified = domain ? domainChipLabel(domain) === "Verified" : false;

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

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(`https://${pageAddress}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const connect = () =>
    run(async () => {
      const { status, body } = await domainFetch("/api/domains", {
        method: "POST",
        body: JSON.stringify({ hostname: hostnameInput.trim() }),
      });
      if (status !== 201 || !body.domain) {
        throw new Error(typeof body.error === "string" ? body.error : "Could not connect that domain.");
      }
      if (typeof body.cnameTarget === "string" && body.cnameTarget.trim()) {
        setCnameTarget(body.cnameTarget.trim());
      }
      onDomainChange?.(body.domain);
      onNotice?.("Domain started connecting — add the CNAME record with your registrar, then verify.");
    });

  const verify = () =>
    run(async () => {
      const { status, body } = await domainFetch("/api/domains/verify", { method: "POST" });
      if (status !== 200 || !body.domain) {
        throw new Error("We could not verify that domain. Check the record and try again.");
      }
      onDomainChange?.(body.domain);
      if (body.active === true) {
        onNotice?.(
          body.portfolioPublished === true
            ? "Domain verified — your site is live on it."
            : "Domain verified. Publish your page to serve it on this domain.",
        );
      } else {
        setError("We could not verify that domain. Check the record and try again.");
      }
    });

  const remove = () =>
    run(async () => {
      const { status, body } = await domainFetch("/api/domains", { method: "DELETE" });
      if (status !== 200) {
        throw new Error(typeof body.error === "string" ? body.error : "Could not remove that domain.");
      }
      onDomainChange?.(null);
      setCnameTarget(null);
      setConfirmRemove(false);
      onNotice?.("Domain removed. Your Monogram page stays live at its usual address.");
    });

  return (
    <div class="stack">
      <div class="grid grid--2">
        <section class="card card--pad" aria-labelledby="domains-main-h">
          <div class="card__head">
            <div>
              <p class="eyebrow">Custom domain</p>
              <h2 id="domains-main-h" style="margin-top:5px">Use your own address</h2>
            </div>
            <span class="chip chip--pro">Pro</span>
          </div>
          {!domainsAvailable ? (
            <>
              <p>Custom domains are coming soon on Pro. Your page stays at the address below.</p>
              <div class="copyrow" style="margin-top:12px">
                <code>{pageAddress}</code>
                <button type="button" class="btn btn--secondary btn--sm" onClick={() => void copyAddress()}>
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <button
                type="button"
                class="btn btn--secondary btn--block"
                style="margin-top:14px"
                disabled
                aria-describedby="domains-unavailable-reason"
              >
                Connect a domain
              </button>
              <p class="meta" id="domains-unavailable-reason" style="margin-top:6px">
                Not available yet. Pro is not purchasable in this release.
              </p>
            </>
          ) : !isPro ? (
            <>
              <p>Custom domains are a Pro feature. Your page stays at <span class="mono">{pageAddress}</span>.</p>
              {onSeePro && (
                <button type="button" class="btn btn--secondary" style="margin-top:14px" onClick={onSeePro}>
                  See Pro themes
                </button>
              )}
            </>
          ) : domain ? null : (
            <>
              <p>
                Connect your own domain. Your page stays at <span class="mono">{pageAddress}</span> until the domain is verified.
              </p>
              <div class="field" style="margin-top:14px">
                <label for="domain-input">Your domain</label>
                <div class="field--inline">
                  <input
                    id="domain-input"
                    value={hostnameInput}
                    placeholder="yourdomain.com"
                    autocomplete="off"
                    onInput={(e) => setHostnameInput((e.currentTarget as HTMLInputElement).value)}
                  />
                  <button
                    type="button"
                    class="btn btn--primary"
                    disabled={busy || !hostnameInput.trim()}
                    onClick={() => void connect()}
                  >
                    {busy ? "Connecting..." : "Connect domain"}
                  </button>
                </div>
              </div>
            </>
          )}
          {error && (
            <div class="notice notice--danger" role="alert" style="margin-top:12px">
              <div>
                <p>{error}</p>
                {(domain || hostnameInput.trim()) && (
                  <div class="actions">
                    <button
                      type="button"
                      class="btn btn--secondary btn--sm"
                      disabled={busy}
                      onClick={() => void (domain ? verify() : connect())}
                    >
                      Try again
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        <section class="card card--pad" aria-labelledby="domains-current-h">
          <div class="card__head">
            <div>
              <p class="eyebrow">Current domain</p>
              <h2 id="domains-current-h" style="margin-top:5px">
                {domain ? domain.hostname : "None connected"}
              </h2>
            </div>
            <span class={`chip ${domain ? (verified ? "chip--live" : "chip--warn") : "chip--draft"}`}>
              {domain ? domainChipLabel(domain) : "Not set"}
            </span>
          </div>
          {domain ? (
            <>
              <p>
                {verified
                  ? "This domain is verified and ready for your portfolio."
                  : "Add the CNAME record at your registrar, then verify."}
              </p>
              {cnameTarget && (
                <p class="small" style="margin-top:8px">
                  CNAME → <span class="mono">{cnameTarget}</span>
                </p>
              )}
              {domain.lastError && (
                <div class="notice notice--danger" role="alert" style="margin-top:10px">
                  <p>We could not verify that domain. Check the record and try again.</p>
                </div>
              )}
              {!isPublished && (
                <p class="meta" style="margin-top:10px">
                  Publish your site so the verified domain serves your portfolio too.
                </p>
              )}
              <div class="row" style="margin-top:14px">
                {domainsAvailable && isPro && !verified && (
                  <button
                    type="button"
                    class="btn btn--primary btn--sm"
                    disabled={busy}
                    onClick={() => void verify()}
                  >
                    {busy ? "Checking..." : "Verify again"}
                  </button>
                )}
                <button
                  type="button"
                  class="btn btn--danger btn--sm"
                  disabled={busy}
                  onClick={() => setConfirmRemove(true)}
                >
                  Remove domain
                </button>
              </div>
            </>
          ) : (
            <>
              <p>
                Your live page uses the <span class="mono">{appHost}</span> address. When domains launch, a verified domain will appear here with its status.
              </p>
              <ul class="list" style="margin-top:10px">
                <li>
                  <b>Verify domain</b>
                  <span>Available after you connect one.</span>
                </li>
                <li>
                  <b>Remove domain</b>
                  <span>Available only when a domain is connected.</span>
                </li>
              </ul>
            </>
          )}
        </section>
      </div>

      {confirmRemove && domain && (
        <div class="modal-backdrop">
          <div ref={removeDialogRef} role="dialog" aria-modal="true" aria-labelledby="remove-domain-h" class="modal">
            <h2 id="remove-domain-h">Remove {domain.hostname}?</h2>
            <p>This address will stop serving your portfolio. Your Monogram page stays live.</p>
            <div class="row" style="justify-content:flex-end;margin-top:16px">
              <button
                type="button"
                class="btn btn--secondary"
                onClick={() => setConfirmRemove(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                class="btn btn--danger"
                disabled={busy}
                onClick={() => void remove()}
              >
                {busy ? "Removing..." : "Remove domain"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default DomainsTab;
