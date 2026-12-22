import { ChevronRightIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { fill } from "@/lib/i18n";

import type { JsonError } from "../engine/process";
import type { JsonStrings } from "../strings";

interface Props {
  error: JsonError;
  canRepair: boolean;
  onRepair: () => void;
  t: JsonStrings;
}

export function ErrorCard({ error, canRepair, onRepair, t }: Props) {
  return (
    <output className="absolute inset-x-3 bottom-3 z-10 flex animate-in items-start gap-3 rounded-lg border bg-error-soft p-3 text-ink duration-[160ms] ease-out fade-in-0 slide-in-from-bottom-1">
      <div className="min-w-0 flex-1 type-small">
        <p className="type-body font-medium">
          {fill(t.location, { line: error.line, column: error.column })}
        </p>
        <p>{fill(t[error.code], { x: error.x, y: error.y })}</p>
        {!canRepair && <p className="text-ink-secondary">{t.noRepair}</p>}
        {error.detail && (
          <details className="group mt-1 text-ink-secondary">
            <summary className="flex w-fit cursor-pointer list-none items-center gap-1 rounded-sm type-caption">
              {t.details}
              <ChevronRightIcon className="size-3 group-open:rotate-90" />
            </summary>
            <p className="mt-1 type-code break-words">{error.detail}</p>
          </details>
        )}
      </div>
      <Button onClick={onRepair} disabled={!canRepair}>
        {t.repair}
      </Button>
    </output>
  );
}
