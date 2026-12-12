import type { PortfolioDocument } from "../schema/portfolio";

export interface EditorialMediaAsset {
  id: string;
  label: string;
  category: "Portrait" | "Architecture" | "Clinical" | "Scientific" | "Advisory";
  url: string;
  aspect: "3:4" | "4:3";
}

export const EDITORIAL_MEDIA_LIBRARY: EditorialMediaAsset[] = [
  {
    id: "media-arif",
    label: "Dr. Arif Rahman — Pavilion Portrait",
    category: "Portrait",
    url: "/images/portrait-arif-rahman.jpg",
    aspect: "3:4",
  },
  {
    id: "media-elena",
    label: "Elena Vance — Travertine Portrait",
    category: "Portrait",
    url: "/images/portrait-elena-vance.jpg",
    aspect: "3:4",
  },
  {
    id: "media-pavilion",
    label: "Kyoto Travertine Water Pavilion",
    category: "Architecture",
    url: "/images/work-travertine-pavilion.jpg",
    aspect: "4:3",
  },
  {
    id: "media-cath-lab",
    label: "Zurich Interventional Suite",
    category: "Clinical",
    url: "/images/work-cardiac-lab.jpg",
    aspect: "4:3",
  },
  {
    id: "media-connectome",
    label: "Cortical Fiber Tractography Plate",
    category: "Scientific",
    url: "/images/work-neural-connectome.jpg",
    aspect: "4:3",
  },
  {
    id: "media-boardroom",
    label: "Bahnhofstrasse Executive Study",
    category: "Advisory",
    url: "/images/work-zurich-boardroom.jpg",
    aspect: "4:3",
  },
];

export const DEMO_PERSONAS: PortfolioDocument[] = [
  {
    id: "arif-rahman",
    slug: "dr-arif-rahman",
    plan: "pro",
    rolePreset: "physician",
    themeId: "monograph",
    themeOptions: {
      accentColor: "#1F3A34",
      fontPairing: "swiss-editorial",
      density: "balanced",
      hideFooterBadge: false,
    },
    sectionOrder: [
      "identity",
      "highlights",
      "work",
      "services",
      "credentials",
      "testimonials",
      "contact",
    ],
    sectionVisibility: {
      identity: true,
      highlights: true,
      work: true,
      services: true,
      credentials: true,
      testimonials: true,
      contact: true,
    },
    identity: {
      name: "Dr. Arif Rahman",
      headline: "Interventional Cardiologist & Clinical Researcher",
      location: "Zurich & London",
      availability: "Accepting complex structural referrals — Q1",
      bio: "Chief of Structural & Complex Coronary Intervention at Alpine Heart Institute. My practice pairs radial-first transcatheter precision with longitudinal outcomes research across 14 European cardiac centers.\n\nOver sixteen years I have led multicenter trials in microvascular angina, bioresorbable scaffolding, and low-contrast percutaneous revascularization for high-risk surgical patients.",
      avatarUrl: "/images/portrait-arif-rahman.jpg",
      monogramConfig: {
        initials: "AR",
        frame: "square",
        weight: "regular",
        finish: "ink",
      },
    },
    highlights: [
      { id: "h1", label: "Complex PCI Cases", value: "4,800+", context: "Primary operator since 2011" },
      { id: "h2", label: "Peer-Reviewed Papers", value: "68", context: "Lancet, EHJ, JACC" },
      { id: "h3", label: "30-Day Readmission Cut", value: "-34%", context: "Post-protocol audit" },
      { id: "h4", label: "Trial Centers Led", value: "14", context: "EU & UK consortium" },
    ],
    work: [
      {
        id: "w-arif-1",
        title: "HELVETIA-MICRO: Microvascular Precision Protocol",
        category: "Clinical Trial",
        year: "2026",
        summary:
          "Multicenter randomized registry establishing ultra-low-contrast coronary physiology guidance for renal-impaired patients.",
        caseStudyBody:
          "Designed and chaired a 14-center European clinical registry enrolling 1,420 patients with stage 3–4 chronic kidney disease undergoing complex coronary angiography.\n\nBy standardizing optical coherence tomography co-registration alongside zero-contrast catheter positioning, the cohort recorded a 61% reduction in contrast-induced nephropathy while preserving 98.4% procedural technical success at 12-month follow-up.\n\nThe open clinical handbook has since been adopted across eight university teaching hospitals in Switzerland, Germany, and the United Kingdom.",
        metrics: [
          { label: "Cohort Size", value: "1,420" },
          { label: "Nephropathy Reduction", value: "-61%" },
          { label: "12-Month Patency", value: "98.4%" },
        ],
        coverUrl: "/images/work-cardiac-lab.jpg",
        gallery: ["/images/work-cardiac-lab.jpg", "/images/work-zurich-boardroom.jpg"],
        link: "https://example.com/helvetia-micro",
      },
      {
        id: "w-arif-2",
        title: "Transcatheter Mitral Valve Architecture Atlas",
        category: "Monograph",
        year: "2025",
        summary:
          "Annotated CT-guided anatomical classification handbook for structural heart teams planning transseptal repair.",
        caseStudyBody:
          "Authored a 280-page illustrated reference monograph synthesizing ten years of 4D cardiac CT reconstructions and intraprocedural transesophageal echocardiographic correlations.\n\nEach anatomical phenotype is indexed by leaflet calcification geometry, annular ellipticity, and left-ventricular outflow tract clearance to reduce pre-case planning ambiguity.",
        metrics: [
          { label: "Annotated Plates", value: "184" },
          { label: "Institutions Adopting", value: "36" },
          { label: "Planning Time Delta", value: "-28%" },
        ],
        coverUrl: "/images/work-neural-connectome.jpg",
        gallery: ["/images/work-neural-connectome.jpg"],
        link: "https://example.com/mitral-atlas",
      },
      {
        id: "w-arif-3",
        title: "Post-Discharge Heart Failure Continuity Pathway",
        category: "Health Systems",
        year: "2024",
        summary:
          "Structured 90-day nurse-led titration and bedside echo clinic that lowered unplanned cardiac admissions by a third.",
        caseStudyBody:
          "Built a calm, protocolized post-discharge surveillance clinic bridging inpatient cardiology wards and community physicians.\n\nInstead of fragmented follow-ups, every patient receives a single written titration roadmap, structured symptom review at day 10, and direct cardiologist escalation within 24 hours.",
        metrics: [
          { label: "Readmission Drop", value: "-34%" },
          { label: "Guideline Titration", value: "91%" },
          { label: "Clinics Deployed", value: "6" },
        ],
        coverUrl: "",
        gallery: [],
      },
    ],
    services: [
      {
        id: "s-arif-1",
        title: "Complex Structural Second Opinion",
        description:
          "Independent review of coronary angiograms, cardiac CT reconstructions, and surgical versus transcatheter options with a written dossier.",
        cadence: "Zurich in-person or encrypted review",
        feeHint: "Physician or self-referral",
      },
      {
        id: "s-arif-2",
        title: "Clinical Trial Steering & DSMB",
        description:
          "Protocol architecture, endpoint adjudication, and independent safety monitoring for cardiovascular device and pharmacotherapy trials.",
        cadence: "Quarterly mandate",
        feeHint: "Academic & MedTech",
      },
      {
        id: "s-arif-3",
        title: "Executive Preventive Cardiology Audit",
        description:
          "Unhurried full-day cardiovascular risk profiling integrating lipidomics, coronary calcium scoring, and longitudinal performance planning.",
        cadence: "By private appointment",
        feeHint: "4 slots / month",
      },
    ],
    credentials: [
      {
        id: "c-arif-1",
        title: "Chief of Structural & Interventional Cardiology",
        institution: "Alpine Heart Institute, Zurich",
        period: "2019 — Present",
        detail: "Directing 11 attending physicians and annual fellowship cohort",
      },
      {
        id: "c-arif-2",
        title: "Fellowship in Structural Heart Intervention",
        institution: "Royal Brompton Hospital, London",
        period: "2014 — 2016",
        detail: "Transcatheter valve repair and complex left-main PCI",
      },
      {
        id: "c-arif-3",
        title: "MD, PhD in Cardiovascular Physiology",
        institution: "University of Zurich",
        period: "2004 — 2011",
        detail: "Summa cum laude · Swiss Heart Foundation Research Award",
      },
    ],
    testimonials: [
      {
        id: "t-arif-1",
        quote:
          "Dr. Rahman brings rare intellectual calm to the highest-risk coronary anatomy. His written second-opinion dossier gave our surgical board and the patient complete clarity within 48 hours.",
        author: "Prof. Lukas Brenner",
        role: "Chair of Cardiothoracic Surgery",
        organization: "Basel University Hospital",
      },
      {
        id: "t-arif-2",
        quote:
          "Under his steering leadership, HELVETIA-MICRO completed enrollment five months ahead of schedule with the cleanest angiographic adjudication record I have seen in twenty years.",
        author: "Dr. Claire Moreau",
        role: "Director of Clinical Trials",
        organization: "European Cardiovascular Consortium",
      },
    ],
    contact: {
      email: "office@dr-arif-rahman.ch",
      phone: "+41 44 580 19 40",
      locationNote: "Seefeldstrasse 118, 8008 Zurich",
      bookingLabel: "Request Clinical Consultation",
      bookingUrl: "https://example.com/consult-rahman",
      links: [
        { id: "l-arif-1", label: "Google Scholar", url: "https://scholar.google.com" },
        { id: "l-arif-2", label: "ORCID Registry", url: "https://orcid.org" },
        { id: "l-arif-3", label: "LinkedIn", url: "https://linkedin.com" },
      ],
    },
    domain: {
      customDomain: "dr-rahman.ch",
      verified: true,
      dnsTarget: "edge.monogram.cv",
    },
    seo: {
      title: "Dr. Arif Rahman — Interventional Cardiologist & Clinical Researcher",
      description:
        "Chief of Structural & Complex Coronary Intervention in Zurich. Clinical trials, structural heart monographs, and private referrals.",
    },
  },

  {
    id: "elena-vance",
    slug: "elena-vance",
    plan: "pro",
    rolePreset: "architect",
    themeId: "atelier",
    themeOptions: {
      accentColor: "#7A583B",
      fontPairing: "aman-serif",
      density: "airy",
      hideFooterBadge: true,
    },
    sectionOrder: [
      "identity",
      "highlights",
      "work",
      "services",
      "credentials",
      "testimonials",
      "contact",
    ],
    sectionVisibility: {
      identity: true,
      highlights: true,
      work: true,
      services: true,
      credentials: true,
      testimonials: true,
      contact: true,
    },
    identity: {
      name: "Elena Vance",
      headline: "Principal Spatial Architect",
      location: "Milan & Kyoto",
      availability: "Commissioning 2027 cultural & residential works",
      bio: "Founder of Vance Spatial Atelier. Our practice composes quiet stone, timber, and daylight architecture for private sanctuaries, cultural foundations, and hospitality retreats across Europe and Japan.\n\nWe take at most four commissions per year, staying involved from geological site study and quarry stone selection through bespoke bronze hardware fabrication.",
      avatarUrl: "/images/portrait-elena-vance.jpg",
      monogramConfig: {
        initials: "EV",
        frame: "arch",
        weight: "light",
        finish: "travertine",
      },
    },
    highlights: [
      { id: "h-ev-1", label: "Built Works", value: "29", context: "Europe, Japan & California" },
      { id: "h-ev-2", label: "Annual Commissions", value: "4 Max", context: "Principal-led delivery" },
      { id: "h-ev-3", label: "Pritzker Jury Shortlist", value: "2025", context: "Cultural Pavilion" },
      { id: "h-ev-4", label: "Embodied Carbon Cut", value: "-48%", context: "Load-bearing stone systems" },
    ],
    work: [
      {
        id: "w-ev-1",
        title: "Kamo Water & Travertine Pavilion",
        category: "Cultural Architecture",
        year: "2026",
        summary:
          "A monolithic Roman travertine and patinated bronze private collection gallery arranged around a still rain-fed reflecting basin.",
        caseStudyBody:
          "Commissioned by a private foundation outside Kyoto to house postwar ceramic sculpture and archival textiles in natural, north-filtered light.\n\nEvery structural wall is cut from single-quarry Tivoli travertine blocks left unfilled so surface pores register seasonal humidity and shifting afternoon shadow lines. A 22-meter reflecting basin cools summer air passively before it enters the subterranean reading library.\n\nNo artificial spotlights touch the primary hall; calibrated bronze louver baffles hold interior illuminance below 180 lux across the entire solar year.",
        metrics: [
          { label: "Footprint", value: "1,140 m²" },
          { label: "Stone Origin", value: "Tivoli, IT" },
          { label: "Daylight Autonomy", value: "94%" },
        ],
        coverUrl: "/images/work-travertine-pavilion.jpg",
        gallery: ["/images/work-travertine-pavilion.jpg", "/images/work-zurich-boardroom.jpg"],
        link: "https://example.com/kamo-pavilion",
      },
      {
        id: "w-ev-2",
        title: "Haus Seehof Private Library & Study",
        category: "Interior Architecture",
        year: "2025",
        summary:
          "Smoked European oak, honed Jurassic limestone, and hand-rubbed brass study overlooking Lake Zurich.",
        caseStudyBody:
          "Transformed a 1960s lakeside floorplate into a silent, acoustically tuned working library for a family art foundation.\n\nFull-height limestone panels conceal climate-controlled archival shelving, while a 4.6-meter monolithic smoked-oak table anchors private board convenings without visual clutter.",
        metrics: [
          { label: "Area", value: "420 m²" },
          { label: "Acoustic Rating", value: "26 dBA" },
          { label: "Artisans Engaged", value: "19" },
        ],
        coverUrl: "/images/work-zurich-boardroom.jpg",
        gallery: ["/images/work-zurich-boardroom.jpg"],
        link: "https://example.com/haus-seehof",
      },
      {
        id: "w-ev-3",
        title: "Val d'Orcia Courtyard Sanctuary",
        category: "Hospitality",
        year: "2024",
        summary:
          "Eight-suite limestone restoration integrating geothermal thermal baths and dry-stone olive terraces.",
        caseStudyBody:
          "Restored an abandoned 17th-century agricultural cloister using reclaimed lime plaster, unlacquered cedar joinery, and zero-concrete structural stabilization.",
        metrics: [
          { label: "Suites", value: "8" },
          { label: "Site Area", value: "14 ha" },
          { label: "Reclaimed Stone", value: "88%" },
        ],
        coverUrl: "",
        gallery: [],
      },
    ],
    services: [
      {
        id: "s-ev-1",
        title: "Full Architectural Commission",
        description:
          "Site feasibility, architectural massing, material sourcing, engineering coordination, and on-site artistic supervision through handover.",
        cadence: "18–36 month engagement",
        feeHint: "Private & Cultural",
      },
      {
        id: "s-ev-2",
        title: "Interior & Spatial Identity",
        description:
          "Architectural interiors, custom millwork, stone detailing, and bespoke lighting for residences, flagship galleries, and sanctuaries.",
        cadence: "9–14 month engagement",
        feeHint: "Turnkey atelier delivery",
      },
    ],
    credentials: [
      {
        id: "c-ev-1",
        title: "Founding Principal",
        institution: "Vance Spatial Atelier, Milan",
        period: "2018 — Present",
        detail: "12-person studio dedicated to tactile stone and timber works",
      },
      {
        id: "c-ev-2",
        title: "Visiting Critic in Architectural Tectonics",
        institution: "ETH Zurich, D-ARCH",
        period: "2022 — Present",
        detail: "Graduate studio on load-bearing mineral architecture",
      },
      {
        id: "c-ev-3",
        title: "Master of Architecture",
        institution: "Accademia di Architettura di Mendrisio",
        period: "2010 — 2013",
        detail: "Diploma thesis mentored under Swiss tectonic studio",
      },
    ],
    testimonials: [
      {
        id: "t-ev-1",
        quote:
          "Elena designs spaces that lower your pulse the moment you step across the threshold. Every shadow line and bronze reveal feels inevitable.",
        author: "Kenji Takahashi",
        role: "Director",
        organization: "Kamo Ceramic Foundation, Kyoto",
      },
    ],
    contact: {
      email: "atelier@elenavance.studio",
      phone: "+39 02 8974 1120",
      locationNote: "Via Solferino 18, 20121 Milano",
      bookingLabel: "Inquire About a Commission",
      bookingUrl: "https://example.com/commission-vance",
      links: [
        { id: "l-ev-1", label: "Instagram Archive", url: "https://instagram.com" },
        { id: "l-ev-2", label: "ETH Faculty", url: "https://ethz.ch" },
        { id: "l-ev-3", label: "Architectural Monographs", url: "https://example.com" },
      ],
    },
    domain: {
      customDomain: "elenavance.studio",
      verified: true,
      dnsTarget: "edge.monogram.cv",
    },
    seo: {
      title: "Elena Vance — Principal Spatial Architect",
      description:
        "Quiet stone, timber, and daylight architecture across Milan and Kyoto. Selected built works, exhibitions, and commission inquiries.",
    },
  },

  {
    id: "nadia-karim",
    slug: "prof-nadia-karim",
    plan: "free",
    rolePreset: "researcher",
    themeId: "obsidian",
    themeOptions: {
      accentColor: "#C8A97E",
      fontPairing: "hardware-mono",
      density: "balanced",
      hideFooterBadge: false,
    },
    sectionOrder: [
      "identity",
      "highlights",
      "work",
      "services",
      "credentials",
      "testimonials",
      "contact",
    ],
    sectionVisibility: {
      identity: true,
      highlights: true,
      work: true,
      services: true,
      credentials: true,
      testimonials: true,
      contact: true,
    },
    identity: {
      name: "Prof. Nadia Karim",
      headline: "Computational Neuroscience Lead",
      location: "Cambridge & Boston",
      availability: "Open to 2027 postdoctoral & keynote invitations",
      bio: "Principal Investigator of the Cortical Dynamics Laboratory. My research decodes high-density laminar microelectrode recordings and ultra-high-field 7T diffusion tractography to model how human working memory stabilizes under sensory noise.\n\nWe publish open-source signal pipelines, reproducible neural datasets, and mechanistic biophysical models used by 40+ neuroscience labs worldwide.",
      avatarUrl: "",
      monogramConfig: {
        initials: "NK",
        frame: "seal",
        weight: "regular",
        finish: "brass",
      },
    },
    highlights: [
      { id: "h-nk-1", label: "h-Index", value: "41", context: "8,900+ citations" },
      { id: "h-nk-2", label: "Active Grants", value: "$6.4M", context: "NIH R01 & Wellcome" },
      { id: "h-nk-3", label: "Open Datasets", value: "12 TB", context: "7T laminar & Neuropixels" },
      { id: "h-nk-4", label: "PhD Alumni Placed", value: "14", context: "Faculty & deep-tech labs" },
    ],
    work: [
      {
        id: "w-nk-1",
        title: "Sub-Millimeter 7T Cortical Fiber Atlas",
        category: "Nature Neuroscience",
        year: "2026",
        summary:
          "Whole-brain laminar tractography benchmark resolving short-range association fibers at 0.35mm isotropic resolution.",
        caseStudyBody:
          "Combined 7-Tesla ultra-high-field diffusion MRI with post-mortem polarized light microscopy across 64 human hemispheres to reconstruct superficial white-matter U-fibers previously obscured by partial-volume artifacts.\n\nOur deterministic tensor deconvolution solver runs 19× faster than legacy Bayesian pipelines and releases complete containerized code alongside standardized BIDS validation suites.",
        metrics: [
          { label: "Resolution", value: "0.35 mm" },
          { label: "Solver Speedup", value: "19×" },
          { label: "Labs Downloading", value: "142" },
        ],
        coverUrl: "/images/work-neural-connectome.jpg",
        gallery: ["/images/work-neural-connectome.jpg"],
        link: "https://example.com/cortical-atlas",
      },
      {
        id: "w-nk-2",
        title: "Laminar Spike-Sorting Instrument Suite",
        category: "Open Hardware / Code",
        year: "2025",
        summary:
          "Zero-drift real-time spike sorting kernel for 1,024-channel silicon probes with sub-4ms closed-loop latency.",
        caseStudyBody:
          "Engineered a deterministic GPU-accelerated signal isolation stack specifically designed for non-stationary chronic recordings in awake behaving subjects.\n\nEliminated manual cluster curation bottlenecks by introducing automated waveform stability scoring and continuous probe-drift compensation.",
        metrics: [
          { label: "Closed-Loop Latency", value: "3.4 ms" },
          { label: "Channels", value: "1,024" },
          { label: "GitHub Stars", value: "3.2k" },
        ],
        coverUrl: "/images/work-cardiac-lab.jpg",
        gallery: ["/images/work-cardiac-lab.jpg"],
        link: "https://example.com/laminar-suite",
      },
    ],
    services: [
      {
        id: "s-nk-1",
        title: "Scientific Advisory Board",
        description:
          "Technical diligence and signal-processing architecture review for neurotechnology, BCI hardware, and clinical imaging ventures.",
        cadence: "Monthly advisory seat",
        feeHint: "2 seats open / year",
      },
      {
        id: "s-nk-2",
        title: "Keynote Lectures & Symposia",
        description:
          "Invited lectures on mechanistic neural modeling, open scientific instrumentation, and high-field human neuroimaging.",
        cadence: "Academic & Summit",
        feeHint: "2027 calendar open",
      },
    ],
    credentials: [
      {
        id: "c-nk-1",
        title: "Associate Professor of Computational Neuroscience",
        institution: "Cambridge Institute for Brain & Mind",
        period: "2020 — Present",
        detail: "Principal Investigator, Cortical Dynamics Lab",
      },
      {
        id: "c-nk-2",
        title: "Postdoctoral Fellow, Systems Neurobiology",
        institution: "MIT McGovern Institute",
        period: "2016 — 2020",
        detail: "High-density laminar electrophysiology",
      },
      {
        id: "c-nk-3",
        title: "PhD in Applied Mathematics & Neural Computation",
        institution: "University of Oxford",
        period: "2012 — 2016",
        detail: "Clarendon Scholar",
      },
    ],
    testimonials: [
      {
        id: "t-nk-1",
        quote:
          "Nadia's lab sets the gold standard for engineering rigor in systems neuroscience. Her team's open laminar pipeline saved our consortium over a year of method development.",
        author: "Prof. Henrik Lindqvist",
        role: "Senior Fellow",
        organization: "Karolinska Brain Imaging Center",
      },
    ],
    contact: {
      email: "n.karim@cortical-lab.org",
      phone: "+44 1223 760 412",
      locationNote: "Downing Site, Cambridge CB2 3EB",
      bookingLabel: "Academic & Advisory Inquiries",
      bookingUrl: "mailto:n.karim@cortical-lab.org",
      links: [
        { id: "l-nk-1", label: "Google Scholar", url: "https://scholar.google.com" },
        { id: "l-nk-2", label: "GitHub Lab", url: "https://github.com" },
        { id: "l-nk-3", label: "ORCID", url: "https://orcid.org" },
      ],
    },
    domain: {
      customDomain: "nadiakarim.org",
      verified: false,
      dnsTarget: "edge.monogram.cv",
    },
    seo: {
      title: "Prof. Nadia Karim — Computational Neuroscience Lead",
      description:
        "Principal Investigator of the Cortical Dynamics Lab. 7T human tractography, laminar electrophysiology, and open neural software.",
    },
  },

  {
    id: "marcus-thorne",
    slug: "marcus-thorne",
    plan: "pro",
    rolePreset: "advisor",
    themeId: "monograph",
    themeOptions: {
      accentColor: "#1E2F4D",
      fontPairing: "architectural-syne",
      density: "compact",
      hideFooterBadge: true,
    },
    sectionOrder: [
      "identity",
      "highlights",
      "work",
      "services",
      "credentials",
      "testimonials",
      "contact",
    ],
    sectionVisibility: {
      identity: true,
      highlights: true,
      work: true,
      services: true,
      credentials: true,
      testimonials: true,
      contact: true,
    },
    identity: {
      name: "Marcus Thorne",
      headline: "Independent Strategy & M&A Advisor",
      location: "Zurich, London & New York",
      availability: "Selective 2026–27 board & buy-side mandates",
      bio: "Former Managing Director of European Industrials M&A, now advising founder-owned industrial leaders, precision manufacturing groups, and sovereign capital allocators on cross-border acquisitions and succession structuring.\n\nI work exclusively on unconflicted, principal-to-principal mandates — never delegating boardrooms to junior staffing pyramids.",
      avatarUrl: "",
      monogramConfig: {
        initials: "MT",
        frame: "circle",
        weight: "bold",
        finish: "obsidian",
      },
    },
    highlights: [
      { id: "h-mt-1", label: "Closed Transaction Value", value: "$11.4B", context: "Across 34 cross-border deals" },
      { id: "h-mt-2", label: "Years in Advisory", value: "21", context: "DACH, UK & North America" },
      { id: "h-mt-3", label: "Board Seats Held", value: "4", context: "Non-Executive Director" },
      { id: "h-mt-4", label: "Mandates / Year", value: "3 Max", context: "Direct principal focus" },
    ],
    work: [
      {
        id: "w-mt-1",
        title: "Cross-Border Precision Optics Carve-Out",
        category: "Buy-Side M&A",
        year: "2026",
        summary:
          "Structured a CHF 680M bilateral acquisition of a Swiss optical metrology division for a Nordic industrial holding.",
        caseStudyBody:
          "Led confidential bilateral negotiations between a third-generation Swiss industrial family and a Stockholm-listed compounder.\n\nBy designing a five-year IP licensing bridge and local R&D governance charter, the transaction closed cleanly without a competitive auction while preserving 100% of senior engineering leadership.",
        metrics: [
          { label: "Enterprise Value", value: "CHF 680M" },
          { label: "Exclusivity to Close", value: "14 Weeks" },
          { label: "Retention at Yr 1", value: "100%" },
        ],
        coverUrl: "/images/work-zurich-boardroom.jpg",
        gallery: ["/images/work-zurich-boardroom.jpg"],
      },
      {
        id: "w-mt-2",
        title: "MedTech Platform Capital Reorganization",
        category: "Capital Strategy",
        year: "2025",
        summary:
          "Advised the founders of a European surgical robotics manufacturer on a $310M minority liquidity and debt refinancing.",
        caseStudyBody:
          "Rebuilt the capital stack ahead of FDA commercial expansion, allowing founding shareholders to achieve partial liquidity without ceding board control or accepting punitive preference stacks.",
        metrics: [
          { label: "Facility Size", value: "$310M" },
          { label: "Founder Control", value: "Retained" },
          { label: "Cost of Debt", value: "-165 bps" },
        ],
        coverUrl: "/images/work-cardiac-lab.jpg",
        gallery: ["/images/work-cardiac-lab.jpg"],
      },
    ],
    services: [
      {
        id: "s-mt-1",
        title: "Unconflicted M&A Representation",
        description:
          "End-to-end buy-side and sell-side strategy, valuation architecture, and principal negotiation for $100M–$1B industrial and healthcare transactions.",
        cadence: "Success-aligned retainer",
        feeHint: "Founder & Family Holdings",
      },
      {
        id: "s-mt-2",
        title: "Independent Board & Capital Counsel",
        description:
          "Quarterly capital allocation audits, succession architecture, and pre-transaction readiness reviews for boards of directors.",
        cadence: "Annual board seat",
        feeHint: "DACH & UK",
      },
    ],
    credentials: [
      {
        id: "c-mt-1",
        title: "Principal",
        institution: "Thorne Advisory Partners, Zurich",
        period: "2021 — Present",
        detail: "Independent M&A and board advisory boutique",
      },
      {
        id: "c-mt-2",
        title: "Managing Director, European Industrials",
        institution: "Lazard & Co., London / Frankfurt",
        period: "2011 — 2021",
        detail: "Co-head of DACH cross-border M&A",
      },
      {
        id: "c-mt-3",
        title: "MSc Finance & Economics",
        institution: "London School of Economics",
        period: "2003 — 2005",
        detail: "Distinction",
      },
    ],
    testimonials: [
      {
        id: "t-mt-1",
        quote:
          "Marcus sees three turns ahead in bilateral negotiations. He protected our family's legacy and our balance sheet with total discretion.",
        author: "Stefan Vögeli",
        role: "Chairman",
        organization: "Helvetia Precision Holding AG",
      },
    ],
    contact: {
      email: "m.thorne@thorne-advisory.ch",
      phone: "+41 44 211 90 14",
      locationNote: "Bahnhofstrasse 42, 8001 Zurich",
      bookingLabel: "Arrange Private Briefing",
      bookingUrl: "mailto:m.thorne@thorne-advisory.ch",
      links: [
        { id: "l-mt-1", label: "LinkedIn", url: "https://linkedin.com" },
        { id: "l-mt-2", label: "Selected Letters", url: "https://example.com" },
      ],
    },
    domain: {
      customDomain: "thorne-advisory.ch",
      verified: true,
      dnsTarget: "edge.monogram.cv",
    },
    seo: {
      title: "Marcus Thorne — Independent Strategy & M&A Advisor",
      description:
        "Unconflicted cross-border M&A, capital strategy, and board counsel for industrial and healthcare leaders across Zurich and London.",
    },
  },
];

export function getDefaultPersona(): PortfolioDocument {
  return structuredClone(DEMO_PERSONAS[0]);
}

export function getPersonaById(id: string): PortfolioDocument {
  const found = DEMO_PERSONAS.find((p) => p.id === id) ?? DEMO_PERSONAS[0];
  return structuredClone(found);
}
