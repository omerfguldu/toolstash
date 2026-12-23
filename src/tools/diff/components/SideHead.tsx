import { cn } from "cn";
import { CircleCheckIcon, CircleXIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatBytes, type Lang } from "@/lib/i18n";

import type { Side } from "../engine/process";
import type { DiffStrings } from "../strings";

interface Props {
  label: string;
  name: string | null;
  side: Side | null;
  /** Offered while the input is on screen */
  onOpen?: () => void;
  t: DiffStrings;
  lang: Lang;
  className?: string;
}

/** Which side this is, where it came from and whether it can be read */
export function SideHead({ label, name, side, onOpen, t, lang, className }: Props) {
  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-2 px-3 type-small whitespace-nowrap max-md:min-h-11 max-md:gap-1.5",
        className,
      )}
    >
      <h2 className="text-ink-muted transition-colors duration-[120ms] group-focus-within/side:text-ink">
        {label}
      </h2>
      {name && <span className="min-w-0 truncate font-medium">{name}</span>}
      {side?.status === "ok" && (
        <>
          <span className="type-caption text-ink-muted max-lg:hidden">
            {formatBytes(lang, side.size)}
          </span>
          <span className="appear flex items-center gap-1 type-caption text-ink-secondary">
            <CircleCheckIcon className="size-3.5 text-success" />
            <span className="max-xl:sr-only">{t.valid}</span>
          </span>
        </>
      )}
      {side?.status === "error" && (
        <span className="appear flex items-center gap-1 type-caption">
          <CircleXIcon className="size-3.5 text-error" />
          {t.invalid}
        </span>
      )}
      {onOpen && (
        <Button variant="ghost" size="sm" className="ml-auto font-normal" onClick={onOpen}>
          {t.openFile}
        </Button>
      )}
    </div>
  );
}
