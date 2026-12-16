export type BillingCycle = "monthly" | "annual";
export type SignupPlanId = "free" | "pro";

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
      message: `monogram-cv.pages.dev/p/${normalized} is reserved — try another handle`,
    };
  }
  return {
    normalized,
    status: "available",
    message: `monogram-cv.pages.dev/p/${normalized} is available`,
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
    sampleName: "Sample clinician profile",
    slugPreview: "monogram-cv.pages.dev/p/sample-clinician",
    fields: [
      { label: "Specialty", value: "Clinical practice area" },
      { label: "Highlights", value: "Years of experience · Board certifications" },
      { label: "Work", value: "Case notes, protocols, or publications" },
      { label: "Contact", value: "Email, phone, or booking link" },
    ],
  },
  {
    id: "architect",
    label: "Architect",
    sampleName: "Sample architect profile",
    slugPreview: "monogram-cv.pages.dev/p/sample-architect",
    fields: [
      { label: "Studio role", value: "Principal or practice area" },
      { label: "Built work", value: "Selected projects and commissions" },
      { label: "Materials", value: "Areas of focus and methods" },
      { label: "Contact", value: "Email, phone, or studio website" },
    ],
  },
  {
    id: "researcher",
    label: "Researcher",
    sampleName: "Sample researcher profile",
    slugPreview: "monogram-cv.pages.dev/p/sample-researcher",
    fields: [
      { label: "Laboratory", value: "Research group or department" },
      { label: "Publications", value: "Selected papers and datasets" },
      { label: "Teaching", value: "Courses, supervision, and talks" },
      { label: "Contact", value: "Email or institutional page" },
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
    generic: "Hours spent fighting grids, breakpoints, and plugins",
    monogram: "Structured dossier fields to a live page",
  },
  {
    criterion: "Typographic Craft",
    generic: "Link stacks or bloated templates that collapse on mobile",
    monogram: "Four editorial themes with fixed measure and readable hierarchy",
  },
  {
    criterion: "Page Speed",
    generic: "Heavy page builders and third-party trackers",
    monogram: "Lightweight server-rendered pages with no ad scripts or trackers",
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
  summary: string;
}

export const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    index: "01",
    title: "Pick Role & Theme",
    summary:
      "Choose your profession preset and any of the four editorial themes. Every layout adapts to your content without manual tweaking.",
  },
  {
    index: "02",
    title: "Fill Real Credentials",
    summary:
      "Enter your biography, highlights, selected works, and contact details in your own voice—never AI-rewritten.",
  },
  {
    index: "03",
    title: "Publish Your Page",
    summary:
      "Publish at monogram-cv.pages.dev/p/your-name and download your QR code as SVG or PNG. Custom domains on Pro are coming soon with automatic HTTPS.",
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
      "No. Monogram replaces drag-and-drop canvas editors with structured fields tailored to your profession. Typographic scale, line length, spacing, and mobile responsiveness are locked into each theme so your site looks deliberate from the first minute.",
  },
  {
    id: "custom-domain-dns",
    question: "How does connecting a custom domain work?",
    answer:
      "Your free page lives at monogram-cv.pages.dev/p/your-handle. Custom domains on Pro are coming soon; when they launch you will enter any domain you own and add a CNAME record at your registrar, and Monogram will provision HTTPS automatically.",
  },
  {
    id: "zero-ai-bio",
    question: "Does Monogram use AI to rewrite my biography or credentials?",
    answer:
      "Never. Monogram is strictly zero-AI. High-credibility professionals should not sound like a language model. Every word published on your portfolio is written and controlled directly by you.",
  },
  {
    id: "lossless-themes",
    question: "Can I switch themes later without re-entering my work?",
    answer:
      "Yes. Your credentials, case studies, highlights, and media live in one structured document. Switching between Precision Index, Field Notes, Gallery Room, and Editorial Profile happens instantaneously with zero data loss. Free includes Precision Index and Field Notes; Pro adds Gallery Room and Editorial Profile.",
  },
  {
    id: "cancel-pro",
    question: "What happens if I cancel Pro?",
    answer:
      "You can cancel or downgrade anytime with no lock-in. Your site stays published on the Free plan at monogram-cv.pages.dev/p/your-name using Precision Index or Field Notes, and your full content archive remains intact if you upgrade again later.",
  },
];
