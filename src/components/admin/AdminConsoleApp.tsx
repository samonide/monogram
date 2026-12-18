import { useState } from "preact/hooks";
import type { AdminDashboardData } from "../../lib/admin/dashboard";
import { deriveMonogramInitials } from "../../lib/presets/roles";
import { AdminAnalytics } from "./AdminAnalytics";
import { AdminClients } from "./AdminClients";
import { AdminIcon, type AdminIconName } from "./AdminIcon";
import { AdminInquiries } from "./AdminInquiries";
import { AdminOperations } from "./AdminOperations";
import { AdminOrders } from "./AdminOrders";
import { AdminOverview } from "./AdminOverview";
import { formatDateTime } from "./admin-format";
import { parseAdminView, type AdminView } from "./admin-types";

interface Props {
  dashboard: AdminDashboardData;
  currentUser: { name: string; email: string };
  initialView?: AdminView;
}

interface NavItem {
  id: AdminView;
  label: string;
  icon: AdminIconName;
  count?: number;
  title?: string;
}

function signOut(): void {
  void fetch("/api/auth/sign-out", { method: "POST", credentials: "same-origin" })
    .catch(() => undefined)
    .finally(() => {
      window.location.href = "/";
    });
}

export function AdminConsoleApp({ dashboard, currentUser, initialView = "overview" }: Props) {
  const [view, setView] = useState<AdminView>(parseAdminView(initialView));
  const displayName = currentUser.name.trim() || currentUser.email.split("@")[0] || "Admin";
  const initials = deriveMonogramInitials(displayName);

  const navItems: NavItem[] = [
    { id: "overview", label: "Overview", icon: "overview" },
    { id: "clients", label: "Clients", icon: "clients", count: dashboard.kpis.totalClients },
    { id: "orders", label: "Orders & payments", icon: "orders", count: dashboard.payments.length },
    { id: "analytics", label: "Analytics", icon: "analytics" },
    { id: "operations", label: "Sites & domains", icon: "operations", count: dashboard.kpis.totalDomains },
    { id: "inquiries", label: "Inquiries", icon: "inquiries", count: dashboard.kpis.unreadInquiries, title: `${dashboard.kpis.unreadInquiries} unread` },
  ];

  const changeView = (next: AdminView) => {
    setView(next);
    try {
      const url = new URL(window.location.href);
      if (next === "overview") url.searchParams.delete("view");
      else url.searchParams.set("view", next);
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // Ignore history failures; navigation still works in-memory.
    }
  };

  return (
    <div class="ad-shell">
      <header class="ad-top">
        <div class="ad-top__inner">
          <a href="/" class="ad-brand" aria-label="Monogram home">
            <span class="ad-brand__mark" aria-hidden="true">M</span>
            <span class="ad-brand__name">Monogram</span>
            <span class="ad-brand__slash" aria-hidden="true">/</span>
            <span class="ad-brand__section">Admin</span>
          </a>

          <div class="ad-top__actions">
            <span class="ad-top__stamp">Refreshed {formatDateTime(dashboard.generatedAt)}</span>
            <a href="/dashboard" class="ad-top-btn ad-top-btn--quiet" aria-label="Open your dashboard">
              <AdminIcon name="dashboard" class="h-3.5 w-3.5" />
              <span class="ad-top-btn__label">Dashboard</span>
            </a>
            <button
              type="button"
              class="ad-top-btn"
              onClick={() => window.location.reload()}
              aria-label="Refresh admin dashboard"
            >
              <AdminIcon name="refresh" class="h-3.5 w-3.5" />
              <span class="ad-top-btn__label">Refresh</span>
            </button>
            <button type="button" class="ad-top-btn ad-top-btn--quiet" onClick={signOut} aria-label="Sign out">
              <AdminIcon name="signout" class="h-3.5 w-3.5" />
              <span class="ad-top-btn__label">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <div class="ad-layout">
        <aside class="ad-side">
          <div class="ad-account-card">
            <span class="ad-avatar ad-avatar--lg" aria-hidden="true">{initials}</span>
            <div class="min-w-0">
              <p class="ad-account-name">{displayName}</p>
              <p class="ad-account-email">{currentUser.email}</p>
              <span class="ad-chip ad-chip--accent ad-account-chip">Admin access</span>
            </div>
          </div>

          <nav class="ad-nav" aria-label="Admin sections">
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  class={`ad-nav__item ${active ? "is-active" : ""}`}
                  onClick={() => changeView(item.id)}
                  aria-current={active ? "page" : undefined}
                >
                  <AdminIcon name={item.icon} class="ad-nav__icon" />
                  <span class="ad-nav__label">{item.label}</span>
                  {typeof item.count === "number" && item.count > 0 && (
                    <span class={`ad-nav__count ${item.id === "inquiries" ? "ad-nav__count--accent" : ""}`} title={item.title}>
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div class="ad-side-note">
            <p>Read-only operations view.</p>
            <p>Data comes straight from production D1.</p>
            <a href="/dashboard" class="ad-link-btn">Back to your dashboard <span aria-hidden="true">→</span></a>
          </div>
        </aside>

        <main class="ad-main" id="admin-main">
          {view === "overview" && <AdminOverview dashboard={dashboard} onNavigate={changeView} />}
          {view === "clients" && <AdminClients dashboard={dashboard} />}
          {view === "orders" && <AdminOrders dashboard={dashboard} />}
          {view === "analytics" && <AdminAnalytics dashboard={dashboard} />}
          {view === "operations" && <AdminOperations dashboard={dashboard} />}
          {view === "inquiries" && <AdminInquiries dashboard={dashboard} />}
          <footer class="ad-main-foot">
            <span>Monogram owner console</span>
            <span>Snapshot {formatDateTime(dashboard.generatedAt)}</span>
          </footer>
        </main>
      </div>
    </div>
  );
}

export default AdminConsoleApp;
