import { AdminIcon } from "./AdminIcon";
import type { AdminNavItem, AdminView } from "./admin-types";

interface Props {
  items: AdminNavItem[];
  view: AdminView;
  onNavigate: (view: AdminView) => void;
}

export function AdminSectionNav({ items, view, onNavigate }: Props) {
  return (
    <nav class="ad-nav" aria-label="Admin sections">
      {items.map((item) => {
        const active = view === item.id;
        return (
          <button
            key={item.id}
            type="button"
            class={`ad-nav__item ${active ? "is-active" : ""}`}
            onClick={() => onNavigate(item.id)}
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
  );
}
