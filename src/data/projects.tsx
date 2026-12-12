import type { Project, ProjectDomain } from "./types";

export type { Project, ProjectDomain } from "./types";

export const projectDomainFilters: readonly { id: "all" | ProjectDomain; label: string }[] = [
  { id: "all", label: "ALL" },
  { id: "enterprise-cloud", label: "ENTERPRISE & CLOUD" },
  { id: "silicon-signals", label: "SILICON & SIGNALS" },
  { id: "web-spatial", label: "WEB & SPATIAL" },
];

export const projects: Project[] = [
  {
    id: "hafele-cto",
    blueprintId: "hafele-cto",
    tier: "flagship",
    domain: "enterprise-cloud",
    domainLabel: "ENTERPRISE & CLOUD",
    code: "RFC-01 // CTO",
    title: "Häfele Global CTO & Cyber-Recovery",
    contextTag: "Häfele · Enterprise Configuration Architecture",
    headlineMetric: "$20M+ CTO · >88% Cost Cut · <6 mo Recovery",
    problemConstraints:
      "After a global cyber-attack forced decommissioning of legacy systems, regional CPQ tools remained fragmented—inflating licensing costs and risking variant accuracy across 3,000+ users.",
    decisions: [
      "Partnered with IT, external security consultants, and manufacturing stakeholders to rebuild hardened Configure One CPQ and SAP Variant Article workflows from clean infrastructure.",
      "Engineered custom JavaScript, HTML, and CSS extensions alongside reusable rule templates to decouple product launches from bespoke engineering cycles.",
      "Consolidated regional variant catalogs onto a unified global configuration architecture spanning multiple business units.",
    ],
    outcome:
      "Restored mission-critical CTO operations in under 6 months, cut annual platform costs by >88%, and sustained >90% configuration accuracy across $20M+ in annual sales.",
    stack: ["Configure One CPQ", "SAP Variant Article", "JavaScript", "HTML5", "CSS3", "Enterprise Security"],
    accent: "secondary",
  },
  {
    id: "deloitte-erp",
    blueprintId: "deloitte-erp",
    tier: "flagship",
    domain: "enterprise-cloud",
    domainLabel: "ENTERPRISE & CLOUD",
    code: "RFC-02 // ERP",
    title: "Deloitte Global CPQ/ERP & Analytics",
    contextTag: "Deloitte · Solutions Engineering Delivery",
    headlineMetric: "2× $5M+ Programs · 600+ User Stories",
    problemConstraints:
      "Multi-region Oracle CPQ and Salesforce transformations required unifying disparate pricing rules, reporting schemas, and offshore engineering velocity without losing stakeholder alignment.",
    decisions: [
      "Architected current-state and future-state process flows, system interaction diagrams, and pricing logic specifications from discovery through hypercare.",
      "Led the Reporting & Analytics workstream, aligning executive KPI schemas and sprint priorities across global business units.",
      "Governed a 600+ story Agile backlog and coordinated integration and UAT sign-off across 100+ features with distributed engineering teams.",
    ],
    outcome:
      "Delivered two $5M+ global ERP/CPQ programs into production hypercare with executive-verified reporting and zero-surprise sprint launches.",
    stack: ["Oracle CPQ", "Salesforce", "Agile Delivery", "Reporting & Analytics", "UAT", "Process Architecture"],
    accent: "tertiary",
  },
  {
    id: "google-xls",
    blueprintId: "google-xls",
    tier: "flagship",
    domain: "silicon-signals",
    domainLabel: "SILICON & SIGNALS",
    code: "RFC-03 // HLS",
    title: "Google XLS HLS Frontend",
    contextTag: "Google · High-Level Synthesis Toolchain",
    headlineMetric: "C++ Class/Struct HLS · Open-Source Toolchain",
    problemConstraints:
      "Translating expressive high-level software constructs into deterministic, synthesizable hardware descriptions required expanding language coverage without breaking downstream synthesis passes.",
    decisions: [
      "Developed Python-based translation tooling for the C++ frontend of Google's XLS high-level synthesis compiler.",
      "Designed and implemented frontend support for C++ structs, classes, and related operations within the synthesis pipeline.",
      "Built functional validation and automated regression test suites covering multi-stage synthesis transformations.",
    ],
    outcome:
      "Expanded XLS C++ language compatibility and delivered peer-reviewed, production-grade compiler enhancements validated across regression benchmarks.",
    stack: ["Python", "C++", "Google XLS", "High-Level Synthesis", "GitHub", "Regression Testing"],
    linkHref: "https://github.com/google/xls",
    linkText: "View on GitHub",
    accent: "primary",
  },
  {
    id: "depauw-eeg",
    blueprintId: "depauw-eeg",
    tier: "flagship",
    domain: "silicon-signals",
    domainLabel: "SILICON & SIGNALS",
    code: "RFC-04 // EEG",
    title: "DePauw EEG Biometric Pipeline",
    contextTag: "DePauw University · Science Research Fellow",
    headlineMetric: "Java/MySQL Stimulus & Brainwave Correlation",
    problemConstraints:
      "Evaluating brainwave-based biometric authentication required synchronized visual stimulus delivery, reliable relational capture of multi-trial EEG sessions, and repeatable signal comparison.",
    decisions: [
      "Engineered a Java-based EEG data acquisition application presenting controlled visual stimuli to elicit repeatable neural responses.",
      "Designed a MySQL relational schema linking raw brainwave recordings to stimulus metadata and participant trial identifiers.",
      "Implemented signal correlation and pattern-comparison routines to evaluate intra-subject consistency across experimental runs.",
    ],
    outcome:
      "Established an end-to-end stimulus-to-correlation research pipeline and presented biometric authentication findings in formal research sessions.",
    stack: ["Java", "MySQL", "EEG Signal Acquisition", "Pattern Correlation", "Experimental Design"],
    accent: "tertiary",
  },
  {
    id: "brain-silicon",
    blueprintId: "brain-silicon",
    tier: "flagship",
    domain: "web-spatial",
    domainLabel: "WEB & SPATIAL",
    code: "RFC-05 // 3D",
    title: "Brain-Silicon 3D Spatial Engine",
    contextTag: "Personal Architecture · Spatial HCI",
    headlineMetric: "8-Stop Optical Axon · Custom GLSL · Static Export",
    problemConstraints:
      "Rendering an interactive 3D cortical stack and 8-region axon fly-through at 60 FPS inside a static Next.js 16 export required strict memory governance, zero-rerender scroll tracking, and WCAG AA contrast across dark and light themes.",
    decisions: [
      "Built a persistent React Three Fiber stage with an 8-stop CatmullRomCurve3 optical axon, lazy-streamed WebP neuron maps, and a centralized theme/motion/frame-budget store.",
      "Synchronized custom GLSL shader uniforms to CSS custom properties across Sleet-Gunmetal dark and Brushed-Silver light palettes without alpha haloing.",
      "Paired interactive 3D lobe raycasting and neuron shockwave bursts with accessible inline disclosure panels across every portfolio section.",
    ],
    outcome:
      "Shipped a zero-runtime Next.js 16 static export uniting interactive 3D WebGL spatial storytelling with sub-second navigation and strict WCAG AA readability.",
    stack: ["Next.js 16", "React 19", "TypeScript", "React Three Fiber", "Three.js", "GLSL", "Tailwind CSS v4"],
    linkHref: "https://github.com/kevineharlley/kevineharlley.github.io",
    linkText: "View Source",
    accent: "primary",
  },
  {
    id: "qstodian-iot",
    blueprintId: "qstodian-iot",
    tier: "supporting",
    domain: "web-spatial",
    domainLabel: "WEB & SPATIAL",
    code: "RFC-06 // IOT",
    title: "Qstodian Smart-Facility Platform",
    contextTag: "Qstodian · Product Engineering & GTM",
    headlineMetric: "C++ Tablet Features · QTotal Commercial Launch",
    problemConstraints:
      "Launching a commercial smart-facility occupancy platform required shipping reliable tablet client features alongside a cohesive public launch experience for initial customer pilots.",
    decisions: [
      "Designed, built, and tested production tablet software features in C++ supporting Qstodian's occupancy analytics workflow.",
      "Developed the public launch website in WordPress in partnership with the lead graphic designer to position QTotal, QSend, and QSelect.",
      "Executed pre-release QA and functional validation across proprietary software modules ahead of customer pilots.",
    ],
    outcome:
      "Delivered commercial launch readiness from tablet feature engineering through web presence and initial smart-facility customer pilots.",
    stack: ["C++", "WordPress", "Occupancy Analytics", "QA Testing", "Go-To-Market"],
    linkHref: "https://www.qstodian.co/",
    linkText: "Visit Site",
    accent: "tertiary",
  },
  {
    id: "depauw-vendor",
    blueprintId: "depauw-vendor",
    tier: "supporting",
    domain: "enterprise-cloud",
    domainLabel: "ENTERPRISE & CLOUD",
    code: "RFC-07 // OPS",
    title: "DePauw Vendor & Procurement Platform",
    contextTag: "DePauw University · CS Senior Capstone",
    headlineMetric: "Relational Procurement & Renewal Workflows",
    problemConstraints:
      "Tracking vendor contracts, deliverables, and renewal milestones across fragmented spreadsheets created visibility gaps and missed operational checkpoints.",
    decisions: [
      "Modeled a normalized relational database schema connecting vendor profiles, contract terms, and procurement event histories.",
      "Implemented searchable CRUD dashboards and role-aligned workflows for monitoring deliverables and upcoming renewals.",
      "Authored full system documentation and validation tests for the Computer Science senior capstone review.",
    ],
    outcome:
      "Delivered a structured full-stack procurement tracking application replacing ad-hoc tracking with auditable relational workflows.",
    stack: ["Full-Stack Web", "Relational SQL", "CRUD Workflows", "Technical Documentation"],
    linkHref: "https://github.com/kevineharlley/Vendor-Tracking",
    linkText: "View on GitHub",
    accent: "primary",
  },
  {
    id: "ai-energy",
    blueprintId: "ai-energy",
    tier: "supporting",
    domain: "web-spatial",
    domainLabel: "WEB & SPATIAL",
    code: "RFC-08 // WEB",
    title: "AI Energy Digital Platform",
    contextTag: "AI Energy Group · Web & IT Governance",
    headlineMetric: "Digital Presence Modernization · ISO14001 IT Ops",
    problemConstraints:
      "Modernizing external customer communication had to run alongside hardening internal virtualization, backup/disaster recovery, and ISO14001 audit readiness.",
    decisions: [
      "Redesigned corporate web navigation, responsive layouts, and newsroom feeds in HTML, CSS, and WordPress for non-technical editors.",
      "Standardized automated backup scheduling, recovery validation, and onsite/offsite data protection workflows.",
      "Supported internal security reviews and audit documentation toward ISO14001 environmental management certification.",
    ],
    outcome:
      "Improved customer and partner discovery online while strengthening infrastructure resilience and audit readiness across internal IT operations.",
    stack: ["HTML5", "CSS3", "WordPress", "Virtualization", "Disaster Recovery", "ISO14001"],
    linkHref: "https://www.aienergygroup.com.gh/",
    linkText: "Visit Site",
    accent: "secondary",
  },
];
