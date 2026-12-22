import { CopyIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import type { Indent, Mode } from "../engine/process";
import type { JsonStrings } from "../strings";

interface Props {
  mode: Mode;
  onMode: (mode: Mode) => void;
  indent: Indent;
  onIndent: (indent: Indent) => void;
  canCopy: boolean;
  onCopy: () => void;
  onClear: () => void;
  t: JsonStrings;
}

export function Toolbar({ mode, onMode, indent, onIndent, canCopy, onCopy, onClear, t }: Props) {
  const indents = [
    { value: "2", label: t.sp2 },
    { value: "4", label: t.sp4 },
    { value: "tab", label: t.tab },
  ];

  return (
    <div className="flex min-h-12 shrink-0 flex-wrap items-center gap-2 px-2 py-2 md:px-4">
      <ToggleGroup
        aria-label={t.outputStyle}
        variant="segmented"
        spacing={0.5}
        value={[mode]}
        onValueChange={([next]) => next && onMode(next as Mode)}
        className="rounded-lg! bg-surface-sunken p-0.5"
      >
        <ToggleGroupItem value="format">{t.format}</ToggleGroupItem>
        <ToggleGroupItem value="minify">{t.minify}</ToggleGroupItem>
      </ToggleGroup>

      <Select items={indents} value={indent} onValueChange={(v) => v && onIndent(v as Indent)}>
        <SelectTrigger aria-label={t.indent} className="bg-surface">
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false} align="start">
          <SelectGroup>
            {indents.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <div className="ml-auto flex items-center gap-2">
        <Button variant="outline" onClick={onCopy} disabled={!canCopy}>
          <CopyIcon data-icon="inline-start" />
          {t.copy}
        </Button>
        <Button variant="ghost" onClick={onClear}>
          {t.clear}
        </Button>
      </div>
    </div>
  );
}
