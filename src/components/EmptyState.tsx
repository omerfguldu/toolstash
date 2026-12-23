import type { ReactNode } from "react";

interface Props {
  title: string;
  hint: ReactNode;
  /** Quiet links under the text */
  children?: ReactNode;
}

/** Sits over an empty input editor without taking its clicks */
export function EmptyState({ title, hint, children }: Props) {
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 px-6 text-center">
      <p className="type-display">{title}</p>
      <p className="type-small text-ink-muted">{hint}</p>
      {children && <div className="pointer-events-auto mt-2 flex gap-1">{children}</div>}
    </div>
  );
}
