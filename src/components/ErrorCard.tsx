import type { ReactNode } from "react";

interface Props {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}

/** Anchored to the bottom of the input pane */
export function ErrorCard({ title, children, action }: Props) {
  return (
    <output className="absolute inset-x-3 bottom-3 z-10 flex animate-in items-start gap-3 rounded-lg border bg-error-soft p-3 text-ink duration-[160ms] ease-out fade-in-0 slide-in-from-bottom-1">
      <div className="min-w-0 flex-1 type-small">
        <p className="type-body font-medium">{title}</p>
        {children}
      </div>
      {action}
    </output>
  );
}
