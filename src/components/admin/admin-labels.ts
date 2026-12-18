import type { DomainSslStatus, DomainStatus, SubscriptionStatus } from "../../lib/db/schema";
import type { AdminSiteState } from "../../lib/admin/dashboard";

export type AdminTone = "neutral" | "accent" | "ok" | "warn" | "danger";

export function planLabel(plan: string): string {
  return plan === "pro" ? "Pro" : "Free";
}

export function siteStateLabel(state: AdminSiteState): string {
  if (state === "live") return "Live";
  if (state === "draft") return "Draft";
  return "No site";
}

export function siteStateTone(state: AdminSiteState): AdminTone {
  if (state === "live") return "ok";
  if (state === "draft") return "warn";
  return "neutral";
}

export function subscriptionLabel(status: SubscriptionStatus): string {
  switch (status) {
    case "active":
      return "Active";
    case "past_due":
      return "Past due";
    case "canceled":
      return "Canceled";
    default:
      return "No billing record";
  }
}

export function subscriptionTone(status: SubscriptionStatus): AdminTone {
  if (status === "active") return "ok";
  if (status === "past_due") return "warn";
  if (status === "canceled") return "neutral";
  return "neutral";
}

export function domainStatusLabel(status: DomainStatus): string {
  switch (status) {
    case "active":
      return "Active";
    case "verifying":
      return "Verifying";
    case "pending":
      return "Pending";
    case "suspended":
      return "Suspended";
    default:
      return "Error";
  }
}

export function domainStatusTone(status: DomainStatus): AdminTone {
  if (status === "active") return "ok";
  if (status === "error") return "danger";
  if (status === "suspended") return "warn";
  if (status === "pending" || status === "verifying") return "warn";
  return "neutral";
}

export function sslLabel(status: DomainSslStatus): string {
  switch (status) {
    case "active":
      return "SSL active";
    case "pending":
      return "SSL pending";
    default:
      return "SSL error";
  }
}

export function sslTone(status: DomainSslStatus): AdminTone {
  if (status === "active") return "ok";
  if (status === "pending") return "warn";
  return "danger";
}

export function inquiryTone(status: "unread" | "read" | "archived"): AdminTone {
  if (status === "unread") return "accent";
  if (status === "read") return "neutral";
  return "neutral";
}

export function inquiryLabel(status: "unread" | "read" | "archived"): string {
  return status === "unread" ? "Unread" : status === "read" ? "Read" : "Archived";
}
