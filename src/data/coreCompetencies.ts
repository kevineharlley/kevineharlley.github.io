import type { CompetencyPillar } from "./types";

export type { CompetencyPillar } from "./types";

export const competencyPillars: readonly CompetencyPillar[] = [
  {
    id: "product",
    code: "Pillar 01",
    title: "Enterprise Configuration & CPQ/ERP Architecture",
    accent: "secondary",
    summary:
      "Architecting Configure-to-Order constraint engines, variant pricing logic, and reusable configuration frameworks at global manufacturing scale.",
    capabilities: [
      "Configure One CPQ Administration & Custom Extensions",
      "SAP Variant Article & Oracle CPQ Integration",
      "Reusable Rule Frameworks & Product Launch Templates",
      "Manufacturing-to-Sales Constraint Modeling",
      "Global Multi-Region Platform Consolidation",
      "High-Accuracy Variant Validation (>90%)",
    ],
    architecturalEvidence: [
      "Own Häfele's Configure-to-Order workstream supporting $20M+ in annual configurable product sales across 3,000+ internal and external users.",
      "Consolidated fragmented legacy configuration tools onto a unified global platform, reducing annual platform costs by more than 88%.",
      "Translated engineering and production constraints into interactive configuration launches generating $5M+ in new sales.",
    ],
    proofLinks: [
      { label: "Inspect Häfele CTO", targetRegionId: "frontal" },
      { label: "View Häfele Case Study", targetRegionId: "occipital" },
    ],
  },
  {
    id: "research",
    code: "Pillar 02",
    title: "Full-Stack Systems, Compilers & Applied Signals",
    accent: "primary",
    summary:
      "Designing full-stack TypeScript/React applications, compiler frontend translations, and biometric EEG signal acquisition pipelines.",
    capabilities: [
      "TypeScript, React, Next.js & Node.js Engineering",
      "High-Level Synthesis (Google XLS) & C++ Frontend Tooling",
      "EEG Stimulus & Signal Correlation Pipelines (Java/MySQL)",
      "Relational Data Modeling & GraphQL APIs",
      "Automated Regression & Functional Verification",
      "VHDL & Hardware-Software Co-Design",
    ],
    architecturalEvidence: [
      "Implemented C++ struct and class translation support in Python for Google's XLS high-level synthesis compiler toolchain with full regression validation.",
      "Built DePauw's Java/MySQL EEG biometric pipeline linking controlled visual stimuli to structured brainwave correlation datasets.",
      "Delivered a full-stack relational vendor and procurement tracking platform for DePauw's Computer Science senior capstone.",
    ],
    proofLinks: [
      { label: "Inspect Technical Stack", targetRegionId: "temporal" },
      { label: "View Education & EEG", targetRegionId: "hippocampus" },
    ],
  },
  {
    id: "media",
    code: "Pillar 03",
    title: "Spatial HCI, 3D WebGL & Broadcast Systems",
    accent: "primary",
    summary:
      "Crafting hardware-inspired spatial interfaces, theme-reactive GLSL shaders, mechanical CAD workflows, and zero-downtime live AV systems.",
    capabilities: [
      "React Three Fiber, Three.js & Custom GLSL Shaders",
      "Theme-Reactive & WCAG-Compliant Spatial UI",
      "Mechanical CAD (Autodesk Inventor, Fusion 360, AutoCAD)",
      "3D Asset Modeling & Motion (Blender, After Effects)",
      "Live Event Broadcast & Signal Routing",
      "Audio Production & DSP (Ableton Live, Max for Live)",
    ],
    architecturalEvidence: [
      "Architected this Brain-Silicon 3D spatial engine with a 6-chapter optical axon spline, custom GLSL shaders, and bidirectional 2D/3D telemetry.",
      "Served as technical broadcast lead for Washington University live campus events, maintaining zero-downtime audio, video, and projection routing.",
      "Applied Autodesk Inventor, Fusion 360, and Final Cut Pro across engineering prototypes and university digital communications.",
    ],
    proofLinks: [
      { label: "Explore 3D Systems", targetRegionId: "occipital" },
      { label: "View Broadcast Ops", targetRegionId: "frontal" },
    ],
  },
  {
    id: "consulting",
    code: "Pillar 04",
    title: "Technical Consulting & Cross-Functional Delivery",
    accent: "tertiary",
    summary:
      "Translating ambiguous business requirements into prioritized backlogs, end-to-end process architectures, and Agile client deliverables.",
    capabilities: [
      "Global ERP & CRM Discovery-to-Hypercare Delivery",
      "Current/Future-State Process & System Mapping",
      "Agile Ceremonies & Backlog Governance (600+ Stories)",
      "Reporting & Analytics Workstream Leadership",
      "Offshore Engineering & UAT Coordination",
      "Executive Demos & Stakeholder Alignment",
    ],
    architecturalEvidence: [
      "Supported two $5M+ global Oracle CPQ and Salesforce ERP implementations at Deloitte from discovery through deployment and hypercare.",
      "Led the Reporting & Analytics workstream and managed a 600+ user story backlog across 100+ tested system features.",
      "Partnered directly with founders at Qstodian to align product engineering, branding, and pilot launches for QTotal, QSend, and QSelect.",
    ],
    proofLinks: [
      { label: "Inspect Deloitte Delivery", targetRegionId: "frontal" },
      { label: "View Deloitte Case Study", targetRegionId: "occipital" },
    ],
  },
  {
    id: "itops",
    code: "Pillar 05",
    title: "Cyber-Recovery, Infrastructure & IT Governance",
    accent: "secondary",
    summary:
      "Restoring critical enterprise platforms after severe outages, hardening security governance, and executing campus-scale network upgrades.",
    capabilities: [
      "Post-Incident Enterprise System Recovery",
      "Backup, Disaster Recovery & Virtualization Ops",
      "ISO14001 Internal Audit & Security Governance",
      "Enterprise Access Control & User Enablement",
      "Campus-Scale Network Documentation & Deployment",
      "Hardware Asset Lifecycle & Troubleshooting",
    ],
    architecturalEvidence: [
      "Partnered with IT and external security consultants at Häfele to rebuild Configure-to-Order operations in under 6 months after a global cyber-attack.",
      "Owned backup, disaster recovery validation, virtualization, and ISO14001 internal audit coordination at AI Energy Group.",
      "Mapped network infrastructure across 14 DePauw University facilities in Visio during a campus-wide network transformation.",
    ],
    proofLinks: [
      { label: "Inspect Recovery Impact", targetRegionId: "frontal" },
      { label: "Get in Touch", targetRegionId: "brainstem" },
    ],
  },
  {
    id: "leadership",
    code: "Pillar 06",
    title: "Technology Strategy, Analytics & Venture Execution",
    accent: "tertiary",
    summary:
      "Combining Engineering Management and Data Analytics training with startup execution and high-growth organizational leadership.",
    capabilities: [
      "Engineering Management & Data Analytics (M.Eng.)",
      "Go-To-Market Planning & Startup Pilot Execution",
      "Executive Communication & Strategic Roadmapping",
      "KPI Telemetry (Power BI, Tableau, SQL, Excel)",
      "Cross-Cultural Team & Organization Scaling",
      "Budgeting, Sponsorship & Event Operations",
    ],
    architecturalEvidence: [
      "Scaled DePauw's first African Students Association as President, growing membership by 200%+ and directing a flagship showcase for 180+ attendees.",
      "Recipient of the Skandalaris Center Grant and WashU Graduate Affiliation Scholarship while completing an M.Eng. in Engineering Management.",
      "Guided go-to-market execution and C++ tablet product delivery for Qstodian's smart-facility occupancy analytics launch.",
    ],
    proofLinks: [
      { label: "Inspect Leadership", targetRegionId: "hippocampus" },
      { label: "View Honors & M.Eng.", targetRegionId: "hippocampus" },
    ],
  },
];
