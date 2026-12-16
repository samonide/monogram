import type { PortfolioSchemaV1 } from "../../lib/schema/portfolio";
import { contrastForeground } from "./MonogramAvatar";

export function bioParagraphs(bio: string): string[] {
  return bio.split(/\n{2,}/).map((part) => part.trim()).filter(Boolean);
}

export function accentOf(profile: PortfolioSchemaV1): string {
  const raw = profile.theme.accentColor?.trim();
  return raw && /^#[0-9A-Fa-f]{6}$/.test(raw) ? raw : "#0F172A";
}

export function accentInkOf(accent: string): string {
  return contrastForeground(accent);
}

export function availabilityLabel(profile: PortfolioSchemaV1): string | null {
  const availability = profile.availability;
  if (!availability) return null;
  const status =
    availability.status === "available"
      ? "Available"
      : availability.status === "limited"
        ? "Limited availability"
        : "Unavailable";
  const note = availability.note?.trim();
  return note ? `${status} — ${note}` : status;
}

export function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "M";
}
