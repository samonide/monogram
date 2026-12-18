import { useState } from "preact/hooks";
import type { AdminDashboardData } from "../../lib/admin/dashboard";
import { deriveMonogramInitials } from "../../lib/presets/roles";
import { AdminAnalytics } from "./AdminAnalytics";
import { AdminAccountCard } from "./AdminAccountCard";
import { AdminClients } from "./AdminClients";
import { AdminIcon } from "./AdminIcon";
import { AdminInquiries } from "./AdminInquiries";
import { AdminMobileNav } from "./AdminMobileNav";
import { AdminOperations } from "./AdminOperations";
import { AdminOrders } from "./AdminOrders";
import { AdminOverview } from "./AdminOverview";
import { AdminSectionNav } from "./AdminSectionNav";
import { formatDateTime } from "./admin-format";
import { parseAdminView, type AdminNavItem, type AdminView } from "./admin-types";

interface Props {
  dashboard: AdminDashboardData;
  currentUser: { name: string; email: string };
  initialView?: AdminView;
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

  const navItems: AdminNavItem[] = [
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

      <AdminMobileNav
        view={view}
        items={navItems}
        displayName={displayName}
        email={currentUser.email}
        initials={initials}
        onNavigate={changeView}
        onSignOut={signOut}
      />

      <div class="ad-layout">
        <aside class="ad-side">
          <AdminAccountCard displayName={displayName} email={currentUser.email} initials={initials} />
          <AdminSectionNav items={navItems} view={view} onNavigate={changeView} />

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
