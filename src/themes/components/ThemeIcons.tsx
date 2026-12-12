import type { ComponentChildren } from "preact";
import type {
  ContactLinkPlatformSchema,
  ContactPrimaryActionSchema,
} from "../../lib/schema/portfolio";
import { z } from "zod";

/** Icon names: every contact-link platform + primary-action type + extras. */
export type ThemeIconName =
  | z.infer<typeof ContactLinkPlatformSchema>
  | z.infer<typeof ContactPrimaryActionSchema>["type"]
  | "map-pin"
  | "arrow-up-right";

export const PLATFORM_LABELS: Record<string, string> = {
  linkedin: "LinkedIn",
  scholar: "Google Scholar",
  orcid: "ORCID",
  github: "GitHub",
  x: "X",
  youtube: "YouTube",
  instagram: "Instagram",
  website: "Website",
  email: "Email",
  whatsapp: "WhatsApp",
  phone: "Phone",
  booking: "Booking",
  url: "Website",
};

const PATHS: Record<ThemeIconName, ComponentChildren> = {
  linkedin: (
    <>
      <rect x="2" y="2" width="20" height="20" rx="4" />
      <path d="M8 11v5" />
      <path d="M8 8h.01" />
      <path d="M12 16v-5" />
      <path d="M12 13a2.5 2.5 0 0 1 5 0v3" />
    </>
  ),
  scholar: (
    <>
      <path d="M12 3 2 8l10 5 10-5-10-5Z" />
      <path d="M6 10.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-5.5" />
      <path d="M22 8v5" />
    </>
  ),
  orcid: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9 8v7" />
      <path d="M9 8h3.5a3 3 0 0 1 0 6H9" />
      <path d="M16 8.5v.5M17 11h.01" />
    </>
  ),
  github: (
    <>
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3.1-.3 6.5-1.6 6.5-7.1a5.2 5.2 0 0 0-1.4-3.6 4.9 4.9 0 0 0-3.3-1.2c-1.9.3-3.3.6-2.8.6s-.9-.3-2.8-.6a4.9 4.9 0 0 0-3.3 1.2A5.2 5.2 0 0 0 5.5 7.4c0 5.5 3.4 6.8 6.5 7.1a4.8 4.8 0 0 0-1 3.5v4" />
      <path d="M9 18c-4.5 1.5-5.5-2.5-7-3" />
    </>
  ),
  x: (
    <>
      <path d="M4 4l16 16" />
      <path d="M20 4L4 20" />
    </>
  ),
  youtube: (
    <>
      <rect x="2" y="5" width="20" height="14" rx="4" />
      <path d="m10 9 5 3-5 3V9Z" />
    </>
  ),
  instagram: (
    <>
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17.5 6.5h.01" />
    </>
  ),
  website: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z" />
    </>
  ),
  email: (
    <>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-10 6L2 7" />
    </>
  ),
  whatsapp: (
    <>
      <path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3 21l2-5.4A8.5 8.5 0 1 1 21 11.5Z" />
      <path d="M9 8.5c0 3 1.5 5.5 4.5 6.5l1.5-2-2.5-1-1 1.5a6 6 0 0 1-2-2.5l1.2-1.2L9.7 7.3 9 8.5Z" />
    </>
  ),
  phone: (
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.13 1 .36 1.9.7 2.8a2 2 0 0 1-.45 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.45c.9.34 1.85.57 2.8.7A2 2 0 0 1 22 16.9Z" />
  ),
  booking: (
    <>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
      <path d="m9 16 2 2 4-4" />
    </>
  ),
  url: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z" />
    </>
  ),
  "map-pin": (
    <>
      <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </>
  ),
  "arrow-up-right": (
    <>
      <path d="M7 7h10v10" />
      <path d="M7 17 17 7" />
    </>
  ),
};

export interface ThemeIconProps {
  name: ThemeIconName;
  size?: number;
  class?: string;
  className?: string;
}

/** Lightweight inline stroke icon — decorative (`aria-hidden`). */
export function ThemeIcon({ name, size = 18, class: cls, className }: ThemeIconProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      class={cls ?? className}
    >
      {PATHS[name] ?? PATHS.website}
    </svg>
  );
}
