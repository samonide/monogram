export type AdminIconName =
  | "overview"
  | "clients"
  | "orders"
  | "analytics"
  | "operations"
  | "inquiries"
  | "refresh"
  | "external"
  | "search"
  | "close"
  | "dashboard"
  | "signout"
  | "menu";

const PATHS: Record<AdminIconName, string> = {
  overview: "M3 3h5v5H3zM12 3h5v5h-5zM3 12h5v5H3zM12 12h5v5h-5z",
  clients: "M7.5 9a3 3 0 100-6 3 3 0 000 6zm0 1.5c-3 0-5 1.5-5 3.5v1h10v-1c0-2-2-3.5-5-3.5zM14 9.2a2.4 2.4 0 100-4.8M14.5 11c2 .4 3.5 1.6 3.5 3.4V15h-2.5",
  orders: "M3 6.5h14v9H3zM3 9h14M6 13h3",
  analytics: "M3 16V9M8 16V4M13 16v-7M18 16H2",
  operations: "M10 2.5a7.5 7.5 0 100 15 7.5 7.5 0 000-15zM2.7 10h14.6M10 2.5c2.2 2.1 3.3 4.6 3.3 7.5S12.2 15.4 10 17.5c-2.2-2.1-3.3-4.6-3.3-7.5S7.8 4.6 10 2.5z",
  inquiries: "M3 4.5h14v9H8l-3.5 3v-3H3zM6.5 8h7M6.5 10.7h4.5",
  refresh: "M16.5 7A7 7 0 105.4 15.7M16.5 3v4.5H12",
  external: "M11.5 4H16v4.5M16 4l-7 7M8 5H4.5A.5.5 0 004 5.5v10a.5.5 0 00.5.5h10a.5.5 0 00.5-.5V12",
  search: "M8.7 14.7a6 6 0 100-12 6 6 0 000 12zM13.2 13.2L17 17",
  close: "M5 5l10 10M15 5L5 15",
  dashboard: "M3 8.5L10 3l7 5.5V16a1 1 0 01-1 1h-4v-5H8v5H4a1 1 0 01-1-1z",
  signout: "M8 3H4a1 1 0 00-1 1v12a1 1 0 001 1h4M12 6l4 4-4 4M16 10H8",
  menu: "M3 5h14M3 10h14M3 15h14",
};

export function AdminIcon({ name, class: className = "h-4 w-4" }: { name: AdminIconName; class?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      stroke-width="1.55"
      stroke-linecap="round"
      stroke-linejoin="round"
      class={className}
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
