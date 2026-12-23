import { CopyButton } from "@/components/CopyButton";
import { Segmented, Toolbar as Bar } from "@/components/Toolbar";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import type { Indent, Mode } from "../engine/process";
import type { JsonStrings } from "../strings";

interface Props {
  mode: Mode;
  onMode: (mode: Mode) => void;
  indent: Indent;
  onIndent: (indent: Indent) => void;
  canCopy: boolean;
  onCopy: () => Promise<boolean>;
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
    <Bar>
      <Segmented
        label={t.outputStyle}
        value={mode}
        onChange={onMode}
        options={[
          { value: "format", label: t.format },
          { value: "minify", label: t.minify },
        ]}
      />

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
        <CopyButton variant="outline" onCopy={onCopy} disabled={!canCopy}>
          {t.copy}
        </CopyButton>
        <Button variant="ghost" onClick={onClear}>
          {t.clear}
        </Button>
      </div>
    </Bar>
  );
}
