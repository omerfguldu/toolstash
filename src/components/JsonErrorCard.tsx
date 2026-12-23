import { ChevronRightIcon } from "lucide-react";

import { ErrorCard } from "@/components/ErrorCard";
import { Button } from "@/components/ui/button";
import { fill } from "@/lib/i18n";
import type { JsonErrorStrings } from "@/lib/json/errorStrings";
import type { JsonError } from "@/lib/json/explain";

interface Props {
  error: JsonError;
  canRepair: boolean;
  onRepair: () => void;
  t: JsonErrorStrings;
}

/** Why the JSON cannot be read, where, and the offer to repair it */
export function JsonErrorCard({ error, canRepair, onRepair, t }: Props) {
  return (
    <ErrorCard
      title={fill(t.location, { line: error.line, column: error.column })}
      action={
        <Button onClick={onRepair} disabled={!canRepair}>
          {t.repair}
        </Button>
      }
    >
      <p>{fill(t[error.code], { x: error.x, y: error.y })}</p>
      {!canRepair && <p className="text-ink-secondary">{t.noRepair}</p>}
      {error.detail && (
        <details className="group mt-1 text-ink-secondary">
          <summary className="flex w-fit list-none items-center gap-1 rounded-sm type-caption max-md:min-h-10">
            {t.details}
            <ChevronRightIcon className="size-3 group-open:rotate-90" />
          </summary>
          <p className="mt-1 type-code break-words">{error.detail}</p>
        </details>
      )}
    </ErrorCard>
  );
}
