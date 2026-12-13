import type { SVGProps } from "react";

const baseProps: SVGProps<SVGSVGElement> = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  viewBox: "0 0 24 24",
};

export function IconPlus({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} {...baseProps} className={className}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function IconTransfer({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} {...baseProps} className={className}>
      <path d="M7 10h14l-4-4M17 14H3l4 4" />
    </svg>
  );
}

export function IconIncome({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} {...baseProps} className={className}>
      <path d="M7 7l10 10M17 7v10H7" />
    </svg>
  );
}

export function IconExpense({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} {...baseProps} className={className}>
      <path d="M7 17L17 7M7 7h10v10" />
    </svg>
  );
}

export function IconCalendar({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} {...baseProps} className={className}>
      <rect x="4" y="5" width="16" height="15" rx="3" />
      <path d="M4 10h16M8 3v4M16 3v4" />
    </svg>
  );
}

export function IconWallet({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} {...baseProps} className={className}>
      <rect x="3" y="6" width="18" height="13" rx="3" />
      <path d="M16 12.5h2.5" />
      <circle cx="16" cy="12.5" r="0.75" fill="currentColor" />
    </svg>
  );
}

export function IconCopy({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} {...baseProps} className={className}>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
    </svg>
  );
}

export function IconChevronLeft({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} {...baseProps} className={className}>
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );
}

export function IconChevronRight({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} {...baseProps} className={className}>
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}

export function IconRefresh({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} {...baseProps} className={className}>
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M21 21v-5h-5" />
    </svg>
  );
}

export function IconTrash({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} {...baseProps} className={className}>
      <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  );
}

export function IconTarget({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} {...baseProps} className={className}>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
    </svg>
  );
}
