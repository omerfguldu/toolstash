import { cn } from "cn";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function StatusBar({ children }: { children: ReactNode }) {
  return (
    <footer className="flex h-7 shrink-0 items-center gap-4 border-t px-3 type-caption whitespace-nowrap text-ink-muted">
      {children}
    </footer>
  );
}

const tones = {
  success: ["bg-success-soft", "text-success"],
  warning: ["bg-warning-soft", "text-warning"],
  error: ["bg-error-soft", "text-error"],
  neutral: ["bg-surface-sunken", "text-ink-muted"],
} as const;

interface BadgeProps {
  tone: keyof typeof tones;
  icon: LucideIcon;
  children: ReactNode;
}

/** The text stays in ink; only the icon carries the colour */
export function StatusBadge({ tone, icon: Icon, children }: BadgeProps) {
  const [background, colour] = tones[tone];
  return (
    <span className={cn("flex items-center gap-1 rounded-full px-2 py-0.5 text-ink", background)}>
      <Icon className={cn("size-3", colour)} />
      {children}
    </span>
  );
}
