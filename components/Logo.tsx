import { cn } from "@/lib/utils";

/** App-icon tile: three stacked bars, top one shifted right (the "new tool" on the stash). */
export function LogoMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      <rect width="48" height="48" rx="12" fill="#4F46E5" />
      <rect x="10" y="30" width="24" height="7" rx="2.5" fill="#fff" />
      <rect x="10" y="21.5" width="24" height="7" rx="2.5" fill="#A5B4FC" />
      <rect x="14" y="11.5" width="24" height="7" rx="2.5" fill="#34D399" />
    </svg>
  );
}

/** Two-weight, lower-case wordmark: "tool" 500, "stash" 700. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex tracking-[-0.035em]", className)}>
      <span className="font-medium text-(--fs-wordmark-tool)">tool</span>
      <span className="font-bold text-(--fs-text)">stash</span>
    </span>
  );
}
