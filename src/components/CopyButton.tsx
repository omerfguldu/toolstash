import { cn } from "cn";
import { CheckIcon, CopyIcon } from "lucide-react";
import { useEffect, useState, type ComponentProps, type ReactNode } from "react";

import { Button } from "@/components/ui/button";

type Props = Omit<ComponentProps<typeof Button>, "onClick" | "onCopy" | "children"> & {
  /** Resolves to true when something really went to the clipboard */
  onCopy: () => Promise<boolean>;
  children: ReactNode;
};

const ICON =
  "col-start-1 row-start-1 transition-[opacity,scale] duration-(--duration-base) ease-out motion-reduce:scale-100";

/** A copy button whose icon turns into a check for a moment */
export function CopyButton({ onCopy, children, ...props }: Props) {
  const [copied, setCopied] = useState(0);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(0), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <Button
      {...props}
      // A new number each time, so a second click keeps the check for its full time
      onClick={() => void onCopy().then((done) => done && setCopied((n) => n + 1))}
    >
      <span data-icon="inline-start" className="grid">
        <CopyIcon className={cn(ICON, copied > 0 && "scale-50 opacity-0")} />
        <CheckIcon className={cn(ICON, copied === 0 && "scale-50 opacity-0")} />
      </span>
      {children}
    </Button>
  );
}
