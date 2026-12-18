import { useEffect, useRef, useState } from "preact/hooks";
import { AdminAccountCard } from "./AdminAccountCard";
import { AdminIcon } from "./AdminIcon";
import { AdminSectionNav } from "./AdminSectionNav";
import type { AdminNavItem, AdminView } from "./admin-types";

interface Props {
  view: AdminView;
  items: AdminNavItem[];
  displayName: string;
  email: string;
  initials: string;
  onNavigate: (view: AdminView) => void;
  onSignOut: () => void;
}

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function AdminMobileNav({
  view,
  items,
  displayName,
  email,
  initials,
  onNavigate,
  onSignOut,
}: Props) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1101px)");
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const focusables = menuRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE);
      if (!focusables || focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      triggerRef.current?.focus();
    };
  }, [open]);

  const selectView = (next: AdminView) => {
    setOpen(false);
    onNavigate(next);
  };

  return (
    <>
      {open && <div class="ad-mobile-scrim" aria-hidden="true" onClick={() => setOpen(false)} />}
      <div
        ref={menuRef}
        class="ad-mobile-menu"
        role={open ? "dialog" : undefined}
        aria-modal={open ? "true" : undefined}
        aria-label={open ? "Admin navigation" : undefined}
      >
        {open && (
          <div
            ref={panelRef}
            id="admin-mobile-panel"
            class="ad-mobile-panel"
          >
            <AdminAccountCard displayName={displayName} email={email} initials={initials} />
            <AdminSectionNav items={items} view={view} onNavigate={selectView} />
            <div class="ad-mobile-utils">
              <a href="/dashboard" class="ad-mobile-util">
                <AdminIcon name="dashboard" />
                Dashboard
              </a>
              <button type="button" class="ad-mobile-util" onClick={() => window.location.reload()}>
                <AdminIcon name="refresh" />
                Refresh
              </button>
              <button type="button" class="ad-mobile-util" onClick={onSignOut}>
                <AdminIcon name="signout" />
                Sign out
              </button>
            </div>
            <p class="ad-mobile-note">Read-only operations view. Data comes from production D1.</p>
          </div>
        )}

        <button
          ref={triggerRef}
          type="button"
          class={`ad-fab ${open ? "is-open" : ""}`}
          aria-label={open ? "Close admin navigation" : "Open admin navigation"}
          aria-expanded={open}
          aria-controls="admin-mobile-panel"
          aria-haspopup="dialog"
          onClick={() => setOpen((current) => !current)}
        >
          <AdminIcon name={open ? "close" : "menu"} />
          <span>{open ? "Close" : "Menu"}</span>
        </button>
      </div>
    </>
  );
}
