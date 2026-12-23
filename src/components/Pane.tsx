import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";

interface Props extends ComponentProps<"section"> {
  title: string;
  /** Sits on the right of the header */
  actions?: ReactNode;
}

export function Pane({ title, actions, className, children, ...props }: Props) {
  return (
    <section
      aria-label={title}
      className={cn("group/pane flex h-full min-h-0 flex-col overflow-hidden", className)}
      {...props}
    >
      <header className="flex h-9 shrink-0 items-center gap-3 border-b px-3 type-small text-ink-muted transition-colors duration-[120ms] group-focus-within/pane:text-ink max-md:h-11">
        <h2>{title}</h2>
        {actions}
      </header>
      {children}
    </section>
  );
}
