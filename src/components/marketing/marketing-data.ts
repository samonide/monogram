import type { StudioThemeId } from "../../schema/portfolio";

export type BillingCycle = "monthly" | "annual";
export type SignupPlanId = "free" | "pro" | "team";
export type SignupRoleId = "physician" | "architect" | "researcher" | "advisor" | "designer";

export interface PricingDisplay {
  proPrice: string;
  proUnit: string;
  proSubtext: string;
  teamPrice: string;
  teamUnit: string;
  teamSubtext: string;
  annualSavingsPct: number;
}

export function getProPricingDisplay(cycle: BillingCycle): PricingDisplay {
  if (cycle === "annual") {
    return {
      proPrice: "$79",
      proUnit: "/year",
      proSubtext: "$6.58/mo billed annually · Save 27%",
      teamPrice: "$249",
      teamUnit: "/year",
      teamSubtext: "$20.75/mo billed annually · Up to 10 seats",
      annualSavingsPct: 27,
    };
  }
  return {
    proPrice: "$9",
    proUnit: "/month",
    proSubtext: "Billed monthly · Cancel in one click",
    teamPrice: "$29",
    teamUnit: "/month",
    teamSubtext: "Billed monthly · Up to 10 member portfolios",
    annualSavingsPct: 27,
  };
}

export function buildStudioCustomizeHref(
  themeId: StudioThemeId,
  personaId: string,
): string {
  return `/studio?theme=${encodeURIComponent(themeId)}&persona=${encodeURIComponent(personaId)}`;
}

export const RESERVED_HANDLES = new Set([
  "admin",
  "studio",
  "wizard",
  "api",
  "app",
  "www",
  "help",
  "support",
  "billing",
  "monogram",
]);

export function normalizeHandleInput(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36);
}

export function checkHandleAvailability(raw: string): {
  normalized: string;
  status: "empty" | "too-short" | "reserved" | "available";
  message: string;
} {
  const normalized = normalizeHandleInput(raw);
  if (!normalized) {
    return { normalized: "", status: "empty", message: "Choose your personal URL handle" };
  }
  if (normalized.length < 3) {
    return {
      normalized,
      status: "too-short",
      message: "Handle must be at least 3 characters",
    };
  }
  if (RESERVED_HANDLES.has(normalized)) {
    return {
      normalized,
      status: "reserved",
      message: `${normalized}.monogram.cv is reserved — try another handle`,
    };
  }
  return {
    normalized,
    status: "available",
    message: `${normalized}.monogram.cv is available`,
  };
}

export interface AccountSignupInput {
  fullName: string;
  email: string;
  password: string;
}

export interface AccountSignupValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof AccountSignupInput, string>>;
}

export function validateAccountSignup(
  input: AccountSignupInput,
): AccountSignupValidationResult {
  const errors: Partial<Record<keyof AccountSignupInput, string>> = {};
  const trimmedName = input.fullName.trim();
  const trimmedEmail = input.email.trim();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  if (trimmedName.length < 2) {
    errors.fullName = "Enter your full name (at least 2 characters).";
  }

  if (!trimmedEmail || !emailPattern.test(trimmedEmail)) {
    errors.email = "Enter a valid email address.";
  }

  if (input.password.length < 8) {
    errors.password = "Password must be at least 8 characters.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface AccountLoginInput {
  email: string;
  password: string;
}

export interface AccountLoginValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof AccountLoginInput, string>>;
}

export function validateLoginForm(
  input: AccountLoginInput,
): AccountLoginValidationResult {
  const errors: Partial<Record<keyof AccountLoginInput, string>> = {};
  const trimmedEmail = input.email.trim();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  if (!trimmedEmail || !emailPattern.test(trimmedEmail)) {
    errors.email = "Enter the email address for your account.";
  }

  if (input.password.length < 8) {
    errors.password = "Enter your password (at least 8 characters).";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function deriveHandleFromName(fullName: string): string {
  const normalized = normalizeHandleInput(fullName);
  if (normalized.length >= 3 && !RESERVED_HANDLES.has(normalized)) {
    return normalized;
  }
  return "your-portfolio";
}

export function buildSignUpHref(opts?: {
  handle?: string;
  plan?: SignupPlanId;
  cycle?: BillingCycle;
}): string {
  const params = new URLSearchParams();
  if (opts?.handle) {
    const clean = normalizeHandleInput(opts.handle);
    if (clean) params.set("handle", clean);
  }
  if (opts?.plan) {
    params.set("plan", opts.plan);
  }
  if (opts?.cycle) {
    params.set("cycle", opts.cycle);
  }
  const qs = params.toString();
  return qs ? `/sign-up?${qs}` : "/sign-up";
}

export interface SignupFormInput {
  fullName: string;
  email: string;
  handle: string;
  role: SignupRoleId;
  plan: SignupPlanId;
  password: string;
}

export interface SignupValidationResult {
  valid: boolean;
  normalizedHandle: string;
  errors: Partial<Record<keyof SignupFormInput, string>>;
}

export function validateSignupForm(input: SignupFormInput): SignupValidationResult {
  const errors: Partial<Record<keyof SignupFormInput, string>> = {};
  const trimmedName = input.fullName.trim();
  const trimmedEmail = input.email.trim();
  const handleCheck = checkHandleAvailability(input.handle);

  if (trimmedName.length < 2) {
    errors.fullName = "Enter your full name (at least 2 characters).";
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!trimmedEmail || !emailPattern.test(trimmedEmail)) {
    errors.email = "Enter a valid work or institutional email address.";
  }

  if (handleCheck.status !== "available") {
    errors.handle =
      handleCheck.status === "empty"
        ? "Claim a handle for your portfolio URL."
        : handleCheck.message;
  }

  if (input.password.length < 8) {
    errors.password = "Password must be at least 8 characters.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    normalizedHandle: handleCheck.normalized,
    errors,
  };
}

export const ROLE_TO_PERSONA_ID: Record<SignupRoleId, string> = {
  physician: "arif-rahman",
  architect: "elena-vance",
  researcher: "nadia-karim",
  advisor: "marcus-thorne",
  designer: "elena-vance",
};

export interface RolePresetPreview {
  id: "doctor" | "architect" | "researcher";
  label: string;
  sampleName: string;
  slugPreview: string;
  fields: Array<{
    label: string;
    value: string;
  }>;
}

export const ROLE_PRESET_PREVIEWS: RolePresetPreview[] = [
  {
    id: "doctor",
    label: "Doctor",
    sampleName: "Dr. Arif Rahman",
    slugPreview: "dr-arif-rahman.monogram.cv",
    fields: [
      { label: "Hospital & Division", value: "Chief of Structural Intervention · Alpine Heart Institute" },
      { label: "Clinical Benchmarks", value: "4,800+ Complex PCI · 68 Peer-Reviewed Papers" },
      { label: "Active Trial Registry", value: "HELVETIA-MICRO (14 EU & UK Centers, n=1,420)" },
      { label: "Referral Status", value: "Accepting complex structural referrals — Q1" },
    ],
  },
  {
    id: "architect",
    label: "Architect",
    sampleName: "Elena Vance, RIBA",
    slugPreview: "elena-vance.monogram.cv",
    fields: [
      { label: "Studio Principal", value: "Principal Spatial Architect · Zurich & Milan" },
      { label: "Built Commissions", value: "Kunsthalle Basel Annex · Engadin Timber Sanctuary" },
      { label: "Material Focus", value: "Rammed earth, acoustic larch, daylight-first civic spaces" },
      { label: "Commission Window", value: "Two private commissions open for 2027" },
    ],
  },
  {
    id: "researcher",
    label: "Researcher",
    sampleName: "Prof. Nadia Karim",
    slugPreview: "prof-nadia-karim.monogram.cv",
    fields: [
      { label: "Laboratory", value: "PI, Cortical Dynamics Lab · Cambridge & Boston" },
      { label: "Selected Publications", value: "Nature Neuroscience (2026) · Neuron (2025)" },
      { label: "Open Datasets & Code", value: "7T Tractography Atlas · 40+ adopting labs" },
      { label: "Speaking & Postdocs", value: "Open to 2027 postdoctoral & keynote invitations" },
    ],
  },
];

export interface ComparisonRow {
  criterion: string;
  generic: string;
  monogram: string;
}

export const ANTI_SLOP_COMPARISON: ComparisonRow[] = [
  {
    criterion: "Time to Publish",
    generic: "6–14 hours fighting grids, breakpoints, and plugins",
    monogram: "~4 minutes from structured dossier fields to live URL",
  },
  {
    criterion: "Typographic Craft",
    generic: "Link stacks or bloated templates that collapse on mobile",
    monogram: "6 isolated editorial themes with fixed measure & tabular metrics",
  },
  {
    criterion: "Page Speed",
    generic: "2.4s–4.8s heavy JS bundles and third-party trackers",
    monogram: "Sub-second edge HTML with zero ad scripts or trackers",
  },
  {
    criterion: "Ongoing Maintenance",
    generic: "Broken layouts every time you add one new paper or project",
    monogram: "Add a credential or case study once; every theme reflows cleanly",
  },
];

export interface WorkflowStep {
  index: string;
  title: string;
  duration: string;
  summary: string;
}

export const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    index: "01",
    title: "Pick Role & Theme",
    duration: "~45 sec",
    summary:
      "Choose your profession preset and any of the six publication-grade themes. Every layout adapts to your discipline without manual tweaking.",
  },
  {
    index: "02",
    title: "Fill Real Credentials",
    duration: "~3 min",
    summary:
      "Enter your biography, verified metrics, selected works, appointments, and contact coordinates in your own voice—never AI-rewritten.",
  },
  {
    index: "03",
    title: "Publish to Your Domain",
    duration: "~15 sec",
    summary:
      "Go live immediately on yourname.monogram.cv, export your print-ready QR calling card, or attach your custom domain with automatic SSL.",
  },
];

export interface CustomerTestimonial {
  id: string;
  quote: string;
  outcome: string;
  author: string;
  role: string;
  organization: string;
  avatarUrl?: string;
  initials: string;
}

export const CUSTOMER_TESTIMONIALS: CustomerTestimonial[] = [
  {
    id: "rahman",
    quote:
      "I replaced a five-year-old hospital bio page in ten minutes. Referring physicians now open my trial registry and contact sheet directly from the QR code on my keynote slides.",
    outcome: "3× faster referral inquiries",
    author: "Dr. Arif Rahman",
    role: "Chief of Structural Cardiology",
    organization: "Alpine Heart Institute, Zurich",
    avatarUrl: "/images/portrait-arif-rahman.jpg",
    initials: "AR",
  },
  {
    id: "vance",
    quote:
      "Every drag-and-drop builder broke my project photography on mobile. With Monogram.cv I update one commission record and switch between Atelier and Galleria without touching CSS.",
    outcome: "Published in 6 minutes",
    author: "Elena Vance, RIBA",
    role: "Principal Spatial Architect",
    organization: "Vance Studio · Milan & Kyoto",
    avatarUrl: "/images/portrait-elena-vance.jpg",
    initials: "EV",
  },
  {
    id: "karim",
    quote:
      "Grant reviewers and prospective postdocs want our papers, datasets, and lab openings in one fast page—not a generic link tree or AI-padded summary.",
    outcome: "40+ adopting labs indexed",
    author: "Prof. Nadia Karim",
    role: "Principal Investigator",
    organization: "Cortical Dynamics Lab, Cambridge",
    initials: "NK",
  },
];

export interface FaqEntry {
  id: string;
  question: string;
  answer: string;
}

export const MARKETING_FAQS: FaqEntry[] = [
  {
    id: "no-design-skills",
    question: "Do I need design skills or coding knowledge to build my site?",
    answer:
      "No. Monogram.cv replaces drag-and-drop canvas editors with structured fields tailored to your profession. Typographic scale, line length, spacing, and mobile responsiveness are locked into each theme so your site looks deliberate from the first minute.",
  },
  {
    id: "custom-domain-dns",
    question: "How does connecting a custom domain work?",
    answer:
      "On Pro, enter any domain you own (such as elenavance.studio or drrahman.ch) and add a single CNAME record at your registrar. Monogram.cv provisions TLS/SSL certificates automatically and serves your site from the global edge.",
  },
  {
    id: "zero-ai-bio",
    question: "Does Monogram.cv use AI to rewrite my biography or credentials?",
    answer:
      "Never. Monogram.cv is strictly zero-AI. High-credibility professionals should not sound like a language model. Every word published on your portfolio is written and controlled directly by you.",
  },
  {
    id: "lossless-themes",
    question: "Can I switch themes later without re-entering my work?",
    answer:
      "Yes. Your credentials, case studies, metrics, and media live in one structured document. Switching between Monograph, Obsidian, Atelier, Broadsheet, Galleria, and Archival happens instantaneously with zero data loss.",
  },
  {
    id: "cancel-pro",
    question: "What happens if I cancel Pro?",
    answer:
      "You can cancel anytime in one click with no lock-in. Your site stays published on the Free plan at yourname.monogram.cv using Monograph or Obsidian, and your full content archive remains intact if you upgrade again later.",
  },
];
