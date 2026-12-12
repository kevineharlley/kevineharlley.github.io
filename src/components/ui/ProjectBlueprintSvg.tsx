import { useId } from "react";
import type { Accent, ProjectBlueprintId } from "@/data/types";

interface ProjectBlueprintSvgProps {
  blueprintId: ProjectBlueprintId;
  title: string;
  accent: Accent;
  className?: string;
}

const ACCENT_SVG_STROKE: Record<Accent, string> = {
  primary: "stroke-primary",
  secondary: "stroke-secondary",
  tertiary: "stroke-tertiary",
  quaternary: "stroke-quaternary",
  quinary: "stroke-quinary",
};

const ACCENT_SVG_FILL: Record<Accent, string> = {
  primary: "fill-primary",
  secondary: "fill-secondary",
  tertiary: "fill-tertiary",
  quaternary: "fill-quaternary",
  quinary: "fill-quinary",
};

const ACCENT_SVG_TEXT: Record<Accent, string> = {
  primary: "fill-primary-fg",
  secondary: "fill-secondary-fg",
  tertiary: "fill-tertiary-fg",
  quaternary: "fill-quaternary-fg",
  quinary: "fill-quinary-fg",
};

interface NodeProps {
  x: number;
  y: number;
  w: number;
  h: number;
  tag?: string;
  label: string;
  sub?: string;
  accent: Accent;
  emphasized?: boolean;
}

function TopologyNode({
  x,
  y,
  w,
  h,
  tag,
  label,
  sub,
  accent,
  emphasized = false,
}: NodeProps) {
  const cx = x + w / 2;
  const labelY = tag ? (sub ? y + h * 0.56 : y + h * 0.64) : sub ? y + h * 0.44 : y + h * 0.54;

  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={7}
        className={`${emphasized ? "fill-surface-2" : "fill-surface"} ${
          emphasized ? ACCENT_SVG_STROKE[accent] : "stroke-border-subtle"
        }`}
        strokeWidth={emphasized ? 1.6 : 1.1}
      />
      {emphasized && (
        <line
          x1={x + 10}
          y1={y + 0.8}
          x2={x + 36}
          y2={y + 0.8}
          className={ACCENT_SVG_STROKE[accent]}
          strokeWidth={2}
          strokeLinecap="round"
        />
      )}
      {tag && (
        <text
          x={cx}
          y={y + 15}
          textAnchor="middle"
          className={`${ACCENT_SVG_TEXT[accent]} font-mono`}
          fontSize="8.5"
          fontWeight="700"
          letterSpacing="0.08em"
        >
          {tag}
        </text>
      )}
      <text
        x={cx}
        y={labelY}
        textAnchor="middle"
        className="fill-fg-strong font-sans"
        fontSize="10.5"
        fontWeight="600"
      >
        {label}
      </text>
      {sub && (
        <text
          x={cx}
          y={y + h - 10}
          textAnchor="middle"
          className="fill-fg-muted font-mono"
          fontSize="8.5"
        >
          {sub}
        </text>
      )}
    </g>
  );
}

function BusArrow({
  d,
  markerId,
  accent,
  dashed = false,
}: {
  d: string;
  markerId: string;
  accent: Accent;
  dashed?: boolean;
}) {
  return (
    <path
      d={d}
      fill="none"
      className={ACCENT_SVG_STROKE[accent]}
      strokeWidth={1.35}
      strokeDasharray={dashed ? "3.5 3" : undefined}
      strokeOpacity={dashed ? 0.72 : 0.9}
      markerEnd={`url(#${markerId})`}
    />
  );
}

function TopologyBadge({
  x,
  y,
  w,
  label,
  accent,
}: {
  x: number;
  y: number;
  w: number;
  label: string;
  accent: Accent;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={20}
        rx={10}
        className={`fill-surface-2 ${ACCENT_SVG_STROKE[accent]}`}
        strokeWidth={1}
        strokeOpacity={0.65}
      />
      <text
        x={x + w / 2}
        y={y + 13}
        textAnchor="middle"
        className={`${ACCENT_SVG_TEXT[accent]} font-mono`}
        fontSize="8.5"
        fontWeight="600"
        letterSpacing="0.05em"
      >
        {label}
      </text>
    </g>
  );
}

function renderTopology(
  blueprintId: ProjectBlueprintId,
  accent: Accent,
  markerId: string
) {
  switch (blueprintId) {
    case "hafele-cto":
      return (
        <>
          <TopologyNode x={18} y={32} w={112} h={64} tag="INGRESS" label="3,000+ Users" sub="JS / HTML / CSS UI" accent={accent} />
          <BusArrow d="M 130 64 L 154 64" markerId={markerId} accent={accent} />
          <TopologyNode x={156} y={24} w={132} h={80} tag="CPQ CORE" label="Configure One" sub="Constraint Rules" accent={accent} emphasized />
          <BusArrow d="M 288 64 L 312 64" markerId={markerId} accent={accent} />
          <TopologyNode x={314} y={32} w={110} h={64} tag="ERP SYNC" label="SAP Variant" sub="BOM & Pricing" accent={accent} />
          <BusArrow d="M 424 64 L 444 64" markerId={markerId} accent={accent} />
          <TopologyNode x={446} y={32} w={96} h={64} tag="OUTPUT" label="Production" sub="$20M+ Annual" accent={accent} emphasized />

          <BusArrow d="M 369 96 L 369 124 L 222 124 L 222 106" markerId={markerId} accent={accent} dashed />
          <TopologyBadge x={26} y={138} w={152} label="RECOVERY < 6 MONTHS" accent={accent} />
          <TopologyBadge x={196} y={138} w={166} label="> 90% CONFIG ACCURACY" accent={accent} />
          <TopologyBadge x={380} y={138} w={156} label="-88% PLATFORM COST" accent={accent} />
        </>
      );

    case "deloitte-erp":
      return (
        <>
          <TopologyNode x={18} y={38} w={110} h={66} tag="DISCOVERY" label="Process Maps" sub="600+ Stories" accent={accent} />
          <BusArrow d="M 128 71 L 154 50" markerId={markerId} accent={accent} />
          <BusArrow d="M 128 71 L 154 96" markerId={markerId} accent={accent} />

          <TopologyNode x={156} y={20} w={128} h={52} tag="CPQ TRACK" label="Oracle CPQ" sub="Pricing Logic" accent={accent} emphasized />
          <TopologyNode x={156} y={84} w={128} h={52} tag="CRM TRACK" label="Salesforce" sub="Quote-to-Cash" accent={accent} />

          <BusArrow d="M 284 46 L 312 68" markerId={markerId} accent={accent} />
          <BusArrow d="M 284 110 L 312 76" markerId={markerId} accent={accent} />

          <TopologyNode x={314} y={38} w={116} h={66} tag="ANALYTICS" label="Reporting Lead" sub="BI & KPI Spec" accent={accent} emphasized />
          <BusArrow d="M 430 71 L 448 71" markerId={markerId} accent={accent} />
          <TopologyNode x={450} y={38} w={92} h={66} tag="DELIVERY" label="Global UAT" sub="100+ Features" accent={accent} />

          <TopologyBadge x={64} y={148} w={194} label="2× $5M+ GLOBAL PROGRAMS" accent={accent} />
          <TopologyBadge x={294} y={148} w={200} label="AGILE SPRINT & HYPERCARE" accent={accent} />
        </>
      );

    case "google-xls":
      return (
        <>
          <TopologyNode x={18} y={32} w={112} h={64} tag="INPUT AST" label="C++ Source" sub="Structs & Classes" accent={accent} />
          <BusArrow d="M 130 64 L 154 64" markerId={markerId} accent={accent} />
          <TopologyNode x={156} y={24} w={130} h={80} tag="HLS FRONTEND" label="XLS Translator" sub="Python + Clang" accent={accent} emphasized />
          <BusArrow d="M 286 64 L 310 64" markerId={markerId} accent={accent} />
          <TopologyNode x={312} y={32} w={114} h={64} tag="COMPILER IR" label="XLS IR Passes" sub="Scheduling & Opt" accent={accent} />
          <BusArrow d="M 426 64 L 446 64" markerId={markerId} accent={accent} />
          <TopologyNode x={448} y={32} w={94} h={64} tag="SILICON RTL" label="Verilog Out" sub="Synthesizable" accent={accent} emphasized />

          <BusArrow d="M 369 96 L 369 128 L 221 128 L 221 106" markerId={markerId} accent={accent} dashed />
          <TopologyBadge x={52} y={140} w={206} label="REGRESSION & BENCHMARK SUITE" accent={accent} />
          <TopologyBadge x={286} y={140} w={222} label="C++ TO HARDWARE SYNTHESIS" accent={accent} />
        </>
      );

    case "depauw-eeg":
      return (
        <>
          <TopologyNode x={18} y={34} w={106} h={64} tag="STIMULUS" label="Visual Cue" sub="Controlled Trials" accent={accent} />
          <BusArrow d="M 124 66 L 146 66" markerId={markerId} accent={accent} />
          <TopologyNode x={148} y={26} w={122} h={80} tag="ACQUISITION" label="Java EEG Core" sub="Epoch Capture" accent={accent} emphasized />
          <BusArrow d="M 270 66 L 292 66" markerId={markerId} accent={accent} />
          <TopologyNode x={294} y={34} w={118} h={64} tag="STORAGE" label="MySQL Schema" sub="Stimulus-Wave DB" accent={accent} />
          <BusArrow d="M 412 66 L 434 66" markerId={markerId} accent={accent} />
          <TopologyNode x={436} y={34} w={106} h={64} tag="BIOMETRIC" label="Signal Match" sub="Correlation Auth" accent={accent} emphasized />

          <TopologyBadge x={48} y={140} w={212} label="CONTROLLED NEURAL PROTOCOL" accent={accent} />
          <TopologyBadge x={286} y={140} w={224} label="BRAINWAVE AUTHENTICATION" accent={accent} />
        </>
      );

    case "brain-silicon":
      return (
        <>
          <TopologyNode x={18} y={34} w={108} h={64} tag="STORE" label="Dive Telemetry" sub="Zero Re-Render" accent={accent} />
          <BusArrow d="M 126 66 L 148 66" markerId={markerId} accent={accent} />
          <TopologyNode x={150} y={26} w={126} h={80} tag="WEBGL / R3F" label="Cortex + 8 Stops" sub="GLSL + Instancing" accent={accent} emphasized />
          <BusArrow d="M 276 66 L 298 66" markerId={markerId} accent={accent} />
          <TopologyNode x={300} y={34} w={116} h={64} tag="SPATIAL HUD" label="5-Plane Stage" sub="Adaptive Shells" accent={accent} />
          <BusArrow d="M 416 66 L 438 66" markerId={markerId} accent={accent} />
          <TopologyNode x={440} y={34} w={102} h={64} tag="DELIVERY" label="Static Export" sub="WCAG AA + Light/Dark" accent={accent} emphasized />

          <TopologyBadge x={44} y={140} w={216} label="CATMULL-ROM AXON SPLINE" accent={accent} />
          <TopologyBadge x={284} y={140} w={232} label="THEME-SYNCED SHADER UNIFORMS" accent={accent} />
        </>
      );

    case "qstodian-iot":
      return (
        <>
          <TopologyNode x={18} y={34} w={108} h={64} tag="FACILITY" label="Space Sensors" sub="Commercial IoT" accent={accent} />
          <BusArrow d="M 126 66 L 148 66" markerId={markerId} accent={accent} />
          <TopologyNode x={150} y={26} w={126} h={80} tag="EDGE CLIENT" label="C++ Tablet Core" sub="Ops & Telemetry" accent={accent} emphasized />
          <BusArrow d="M 276 66 L 298 66" markerId={markerId} accent={accent} />
          <TopologyNode x={300} y={34} w={116} h={64} tag="ANALYTICS" label="Occupancy Hub" sub="QTotal / QSend" accent={accent} />
          <BusArrow d="M 416 66 L 438 66" markerId={markerId} accent={accent} />
          <TopologyNode x={440} y={34} w={102} h={64} tag="GTM LAUNCH" label="Web Portal" sub="Pilot Conversion" accent={accent} emphasized />

          <TopologyBadge x={54} y={140} w={204} label="QTOTAL · QSEND · QSELECT" accent={accent} />
          <TopologyBadge x={286} y={140} w={218} label="CONCEPT TO CUSTOMER PILOTS" accent={accent} />
        </>
      );

    case "depauw-vendor":
      return (
        <>
          <TopologyNode x={18} y={34} w={112} h={64} tag="INTAKE" label="Procurement" sub="Vendor Profiles" accent={accent} />
          <BusArrow d="M 130 66 L 154 66" markerId={markerId} accent={accent} />
          <TopologyNode x={156} y={26} w={128} h={80} tag="APPLICATION" label="CRUD Workspace" sub="Search & Filter" accent={accent} emphasized />
          <BusArrow d="M 284 66 L 308 66" markerId={markerId} accent={accent} />
          <TopologyNode x={310} y={34} w={114} h={64} tag="RELATIONAL DB" label="SQL Schema" sub="Contract States" accent={accent} />
          <BusArrow d="M 424 66 L 446 66" markerId={markerId} accent={accent} />
          <TopologyNode x={448} y={34} w={94} h={64} tag="AUDIT" label="Renewals" sub="Deliverable Log" accent={accent} emphasized />

          <TopologyBadge x={58} y={140} w={198} label="ROLE-ALIGNED WORKFLOWS" accent={accent} />
          <TopologyBadge x={284} y={140} w={216} label="CS SENIOR CAPSTONE SYSTEM" accent={accent} />
        </>
      );

    case "ai-energy":
      return (
        <>
          <TopologyNode x={18} y={34} w={110} h={64} tag="EDITORIAL" label="Staff Workflow" sub="Content Ops" accent={accent} />
          <BusArrow d="M 128 66 L 152 66" markerId={markerId} accent={accent} />
          <TopologyNode x={154} y={26} w={128} h={80} tag="WEB ARCH" label="Corporate IA" sub="HTML / CSS / WP" accent={accent} emphasized />
          <BusArrow d="M 282 66 L 306 66" markerId={markerId} accent={accent} />
          <TopologyNode x={308} y={34} w={116} h={64} tag="SYNDICATION" label="Live Feeds" sub="News & Social" accent={accent} />
          <BusArrow d="M 424 66 L 446 66" markerId={markerId} accent={accent} />
          <TopologyNode x={448} y={34} w={94} h={64} tag="GOVERNANCE" label="Partner Hub" sub="ISO14001 Ops" accent={accent} emphasized />

          <TopologyBadge x={54} y={140} w={206} label="RESPONSIVE SERVICE DISCOVERY" accent={accent} />
          <TopologyBadge x={286} y={140} w={220} label="INFRASTRUCTURE & DR BACKUP" accent={accent} />
        </>
      );
  }
}

export function ProjectBlueprintSvg({
  blueprintId,
  title,
  accent,
  className = "",
}: ProjectBlueprintSvgProps) {
  const uid = useId().replace(/:/g, "");
  const markerId = `blueprint-arrow-${blueprintId}-${uid}`;

  return (
    <div
      className={`rounded-lg border border-border-subtle bg-surface-inset/50 p-2.5 sm:p-3 overflow-hidden ${className}`.trim()}
    >
      <svg
        viewBox="0 0 560 190"
        role="img"
        aria-label={`${title} system architecture blueprint`}
        className="w-full h-auto block"
      >
        <defs>
          <marker
            id={markerId}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" className={ACCENT_SVG_FILL[accent]} />
          </marker>
          <pattern
            id={`grid-${uid}`}
            width="24"
            height="24"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 24 0 L 0 0 0 24"
              fill="none"
              className="stroke-border-subtle"
              strokeWidth="0.6"
              strokeOpacity="0.45"
            />
          </pattern>
        </defs>

        <rect width="560" height="190" rx="6" fill={`url(#grid-${uid})`} />

        {/* Corner calibration ticks */}
        <path
          d="M 10 18 L 10 10 L 18 10 M 542 10 L 550 10 L 550 18 M 10 172 L 10 180 L 18 180 M 542 180 L 550 180 L 550 172"
          fill="none"
          className={ACCENT_SVG_STROKE[accent]}
          strokeWidth="1.2"
          strokeOpacity="0.55"
        />

        {renderTopology(blueprintId, accent, markerId)}
      </svg>
    </div>
  );
}
