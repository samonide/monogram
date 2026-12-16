import type { PortfolioSchemaV1 } from "../src/lib/schema/portfolio";

export function makeValidProfile(
  overrides: Partial<PortfolioSchemaV1> = {},
): PortfolioSchemaV1 {
  return {
    schemaVersion: 1,
    identity: {
      fullName: "Jane Doe",
      headline: "Cardiologist & Clinical Educator",
      location: "Dhaka, Bangladesh",
      preset: "doctor",
      avatar: {
        mode: "monogram",
        initials: "JD",
        accentColor: "#0F172A",
      },
    },
    about: {
      enabled: true,
      bio: "I help patients live longer, healthier lives.\n\nPreviously at a teaching hospital.",
    },
    highlights: {
      enabled: true,
      items: [{ id: "h1", label: "Years in Practice", value: "12+" }],
    },
    work: {
      enabled: true,
      items: [
        {
          id: "w1",
          title: "Minimally Invasive Knee Protocol",
          subtitle: "Case Study · 2025",
          description: "A protocol that cut recovery time by a third.",
          url: "https://example.com/case-study",
        },
      ],
    },
    services: {
      enabled: true,
      items: [{ id: "s1", name: "Outpatient Cardiology Review", meta: "In-person & Telehealth" }],
    },
    credentials: {
      enabled: true,
      items: [
        { id: "c1", title: "MD, Cardiology", organization: "Example Medical College", period: "2010 – 2014" },
      ],
    },
    contact: {
      ctaHeading: "Book a Consultation",
      primaryAction: { type: "email", label: "Email me", value: "jane@example.com" },
      links: [{ id: "l1", platform: "linkedin", url: "https://www.linkedin.com/in/janedoe" }],
    },
    sectionOrder: ["about", "highlights", "services", "credentials", "work", "contact"],
    theme: { id: "precision-index", accentColor: "#0F172A", hideFooterBadge: false },
    seo: { title: "Dr Jane Doe", description: "Portfolio of Dr Jane Doe" },
    ...overrides,
  };
}

export function makeWorkItems(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: `w${i + 1}`,
    title: `Project ${i + 1}`,
    description: `Description ${i + 1}`,
  }));
}
