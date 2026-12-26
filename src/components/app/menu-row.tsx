import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";

export function MenuRow({
  icon,
  label,
  desc,
  badge,
  destructive,
  disabled,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  desc?: string;
  badge?: string;
  destructive?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`w-full bg-surface border border-line rounded-2xl p-3.5 flex items-center gap-3 text-left transition-all active:scale-[0.98] ${
        disabled ? "opacity-50 cursor-not-allowed" : "hover:bg-sand/40"
      }`}
    >
      <span
        className={`w-9 h-9 shrink-0 rounded-full grid place-items-center ${
          destructive ? "bg-destructive/10 text-destructive" : "bg-sand text-terra"
        }`}
      >
        {icon}
      </span>
      <span className="flex-1 min-w-0">
        <span
          className={`block text-[13.5px] font-medium ${destructive ? "text-destructive" : "text-ink"}`}
        >
          {label}
        </span>
        {desc && <span className="block text-[11px] text-muted mt-0.5">{desc}</span>}
      </span>
      {badge && <span className="text-[11px] text-muted shrink-0">{badge}</span>}
      <ChevronRight size={16} className="text-muted shrink-0" />
    </button>
  );
}
