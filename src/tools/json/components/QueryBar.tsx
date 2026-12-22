import { XIcon } from "lucide-react";
import { useEffect, type RefObject } from "react";

import { Button } from "@/components/ui/button";

import type { JsonStrings } from "../strings";

interface Props {
  inputRef: RefObject<HTMLInputElement | null>;
  value: string;
  invalid: boolean;
  note: string;
  onChange: (value: string) => void;
  onClose: () => void;
  t: JsonStrings;
}

/** No focus ring: like the palette search, the caret and a stronger underline show focus */
export function QueryBar({ inputRef, value, invalid, note, onChange, onClose, t }: Props) {
  // The bar is opened by a command, so typing should go straight into it
  useEffect(() => inputRef.current?.focus(), [inputRef]);

  return (
    <search className="flex h-10 shrink-0 items-center gap-2 border-b pr-1 pl-3 focus-within:border-hairline-strong max-md:h-11">
      <input
        ref={inputRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={t.query}
        aria-invalid={invalid}
        placeholder="$.languages[0]"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        className="h-full min-w-0 flex-1 bg-transparent type-code text-ink placeholder:text-ink-muted focus-visible:outline-hidden"
      />
      <output className="shrink-0 type-caption text-ink-muted">{note}</output>
      <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label={t.closeQuery}>
        <XIcon />
      </Button>
    </search>
  );
}
