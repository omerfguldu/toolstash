import { ChevronDownIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import type { Rules as RuleSet } from "../engine/match";
import type { DiffStrings } from "../strings";

interface Props {
  rules: RuleSet;
  /** Fields of the loaded documents that could identify array items */
  fields: string[];
  onChange: (rules: RuleSet) => void;
  t: DiffStrings;
}

function Check({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-8 cursor-pointer items-center gap-2 max-md:min-h-10">
      <Checkbox checked={checked} onCheckedChange={(next) => onChange(next)} />
      {label}
    </label>
  );
}

/** What counts as a difference, and how the two sides are matched */
export function Rules({ rules, fields, onChange, t }: Props) {
  // A remembered field stays listed even when these documents do not have it
  const names = [...new Set([...fields, rules.match])].filter(
    (name) => name !== "auto" && name !== "none",
  );
  const options = [
    { value: "auto", label: t.matchAuto },
    { value: "none", label: t.matchNone },
    ...names.map((name) => ({ value: name, label: name })),
  ];
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="ghost" />}>
        {t.rules}
        <ChevronDownIcon data-icon="inline-end" />
      </PopoverTrigger>
      <PopoverContent className="w-75 p-3 type-small">
        <Check
          label={t.ignoreOrder}
          checked={rules.ignoreOrder}
          onChange={(ignoreOrder) => onChange({ ...rules, ignoreOrder })}
        />
        <Check
          label={t.sortKeys}
          checked={rules.sortKeys}
          onChange={(sortKeys) => onChange({ ...rules, sortKeys })}
        />
        <div className="mt-2 flex flex-col gap-1 border-t pt-2">
          <span className="text-ink-muted">{t.matchBy}</span>
          <Select
            items={options}
            value={rules.match}
            onValueChange={(match) => match && onChange({ ...rules, match: match as string })}
          >
            <SelectTrigger aria-label={t.matchBy} className="w-full bg-surface">
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false} align="start">
              <SelectGroup>
                {options.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </PopoverContent>
    </Popover>
  );
}
