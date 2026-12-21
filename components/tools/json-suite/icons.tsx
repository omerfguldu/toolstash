import type { ReactNode } from "react";

interface SvgProps {
  size?: number;
  sw?: number;
  join?: boolean;
  className?: string;
  children: ReactNode;
}

function Svg({ size = 15, sw = 1.8, join = true, className, children }: SvgProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin={join ? "round" : undefined}
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

type P = { size?: number; className?: string };

export const IconExpand = (p: P) => (
  <Svg {...p}>
    <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
  </Svg>
);
export const IconCollapse = (p: P) => (
  <Svg sw={1.9} {...p}>
    <path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />
  </Svg>
);
export const IconCompare = (p: P) => (
  <Svg {...p}>
    <circle cx="6" cy="6" r="2.5" />
    <circle cx="18" cy="18" r="2.5" />
    <path d="M6 8.5V15a3 3 0 0 0 3 3h6.5" />
    <path d="M18 15.5V9a3 3 0 0 0-3-3H8.5" />
  </Svg>
);
export const IconArrowRight = (p: P) => (
  <Svg sw={2} join={false} size={13} {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Svg>
);
export const IconArrowLeft = (p: P) => (
  <Svg sw={1.9} size={14} {...p}>
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </Svg>
);
export const IconUndo = (p: P) => (
  <Svg sw={1.9} size={14} {...p}>
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
  </Svg>
);
export const IconRedo = (p: P) => (
  <Svg sw={2} size={14} {...p}>
    <path d="m15 14 5-5-5-5" />
    <path d="M20 9H10a6 6 0 0 0 0 12h3" />
  </Svg>
);
export const IconUpload = (p: P) => (
  <Svg {...p}>
    <path d="M12 15V4M7 9l5-5 5 5" />
    <path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />
  </Svg>
);
export const IconGlobe = (p: P) => (
  <Svg join={false} {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
  </Svg>
);
export const IconTrash = (p: P) => (
  <Svg {...p}>
    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
  </Svg>
);
export const IconFilter = (p: P) => (
  <Svg sw={1.9} {...p}>
    <path d="M4 5h16l-6 8v5l-4 2v-7z" />
  </Svg>
);
export const IconCheckCircle = (p: P) => (
  <Svg sw={2} {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="m8 12 3 3 5-6" />
  </Svg>
);
export const IconAlertCircle = (p: P) => (
  <Svg sw={2} join={false} {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v5M12 16h.01" />
  </Svg>
);
export const IconX = (p: P) => (
  <Svg sw={2} join={false} size={14} {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Svg>
);
export const IconBraces = (p: P) => (
  <Svg sw={1.7} size={22} {...p}>
    <path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1" />
    <path d="M16 21h1a2 2 0 0 0 2-2v-5a2 2 0 0 1 2-2 2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1" />
  </Svg>
);
export const IconReset = (p: P) => (
  <Svg sw={1.9} size={14} {...p}>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
  </Svg>
);
export const IconHistory = (p: P) => (
  <Svg sw={1.9} {...p}>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
    <path d="M12 7v5l3 2" />
  </Svg>
);
export const IconLayMid = (p: P) => (
  <svg width={p.size ?? 16} height={p.size ?? 16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="6" height="16" rx="1.5" />
    <rect x="10.5" y="4" width="3" height="16" rx="1" fill="currentColor" />
    <rect x="15" y="4" width="6" height="16" rx="1.5" />
  </svg>
);
export const IconLayTop = (p: P) => (
  <svg width={p.size ?? 16} height={p.size ?? 16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="3" width="18" height="4" rx="1" fill="currentColor" />
    <rect x="3" y="9.5" width="8" height="11" rx="1.5" />
    <rect x="13" y="9.5" width="8" height="11" rx="1.5" />
  </svg>
);
export const IconCheckSmall = (p: P) => (
  <Svg sw={3.5} size={9} {...p}>
    <path d="m5 12 5 5 9-10" />
  </Svg>
);
export const IconLines = (p: P) => (
  <Svg sw={1.9} size={14} {...p}>
    <path d="M4 6h16M8 12h12M8 18h9" />
  </Svg>
);
export const IconSparkle = (p: P) => (
  <Svg size={14} {...p}>
    <path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
    <path d="M18.5 15l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" />
  </Svg>
);
export const IconSparkleSingle = (p: P & { sw?: number }) => (
  <Svg size={16} {...p}>
    <path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
  </Svg>
);
export const IconCode = (p: P) => (
  <Svg sw={2} size={14} {...p}>
    <path d="m8 7-5 5 5 5M16 7l5 5-5 5" />
  </Svg>
);
export const IconTree = (p: P) => (
  <Svg sw={2} size={14} {...p}>
    <path d="M4 5h6M8 12h12M8 19h12M6 5v14h2M6 12h2" />
  </Svg>
);
export const IconTable = (p: P) => (
  <Svg sw={2} size={14} {...p}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M3 10h18M9 10v10" />
  </Svg>
);
export const IconDownload = (p: P) => (
  <Svg sw={1.9} {...p}>
    <path d="M12 4v11M7 10l5 5 5-5" />
    <path d="M4 19h16" />
  </Svg>
);
export const IconCopy = (p: P) => (
  <Svg sw={2} size={14} {...p}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15V5a2 2 0 0 1 2-2h8" />
  </Svg>
);
export const IconSearch = (p: P) => (
  <Svg sw={2} join={false} size={14} {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </Svg>
);
export const IconExpandAll = (p: P) => (
  <Svg sw={1.9} {...p}>
    <path d="m7 15 5 5 5-5M7 9l5-5 5 5" />
  </Svg>
);
export const IconCollapseAll = (p: P) => (
  <Svg sw={1.9} {...p}>
    <path d="m7 20 5-5 5 5M7 4l5 5 5-5" />
  </Svg>
);
export const IconChevronDown = (p: P) => (
  <Svg sw={2.4} size={12} {...p}>
    <path d="m6 9 6 6 6-6" />
  </Svg>
);
export const IconExternal = (p: P) => (
  <Svg sw={2} size={13} {...p}>
    <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  </Svg>
);
export const IconSchema = (p: P) => (
  <Svg size={14} {...p}>
    <path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z" />
    <path d="M14 3v5h5M10 13l-2 2 2 2M14 13l2 2-2 2" />
  </Svg>
);
export const IconBars = (p: P) => (
  <Svg sw={1.9} join={false} size={14} {...p}>
    <path d="M5 20V11M11 20V5M17 20v-6" />
  </Svg>
);
