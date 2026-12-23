import { cn } from "cn";
import { ChevronDownIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { fill } from "@/lib/i18n";

import type { Rules as RuleSet } from "../engine/match";
import { readTolerance } from "../engine/number";
import type { DiffStrings } from "../strings";

interface Props {
  rules: RuleSet;
  /** Fields of the loaded documents that could identify array items */
  fields: string[];
  onChange: (rules: RuleSet) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** On a phone the popover has no button of its own and opens beside this one */
  anchor?: HTMLElement | null;
  t: DiffStrings;
}

function Check({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-8 cursor-pointer items-start gap-2 py-1.5 max-md:min-h-10">
      <Checkbox className="mt-px" checked={checked} onCheckedChange={(next) => onChange(next)} />
      <span>
        {label}
        {hint && <span className="block type-caption text-ink-muted">{hint}</span>}
      </span>
    </label>
  );
}

/** An absolute difference two numbers may have; applied as soon as what is typed is a number */
function Tolerance({
  value,
  onChange,
  t,
}: {
  value: string;
  onChange: (value: string) => void;
  t: DiffStrings;
}) {
  const [draft, setDraft] = useState(value);
  // A point with nothing behind it yet is not a mistake
  const invalid = readTolerance(draft.replace(/[.,]$/, "")) === null;
  return (
    <label className="flex min-h-8 items-center justify-between gap-2 py-1">
      {t.tolerance}
      <Input
        value={draft}
        inputMode="decimal"
        placeholder="0"
        spellCheck={false}
        aria-invalid={invalid}
        className="w-24 shrink-0 bg-surface text-right tabular-nums max-md:h-10"
        onChange={(event) => {
          setDraft(event.target.value);
          const next = readTolerance(event.target.value);
          if (next !== null && next !== value) onChange(next);
        }}
      />
    </label>
  );
}

/** Names of fields whose values do not count, as removable chips and a field to add one */
function IgnoredFields({
  names,
  onChange,
  t,
}: {
  names: string[];
  onChange: (names: string[]) => void;
  t: DiffStrings;
}) {
  const [draft, setDraft] = useState("");
  const [leaving, setLeaving] = useState<string[]>([]);
  // A chip goes after its fade, by which time the list may have changed
  const latest = useRef(names);
  useEffect(() => {
    latest.current = names;
  });

  function add() {
    const name = draft.trim();
    if (name && !names.includes(name)) onChange([...names, name]);
    setDraft("");
  }

  function remove(name: string) {
    setLeaving((was) => [...was, name]);
    setTimeout(() => {
      latest.current = latest.current.filter((other) => other !== name);
      onChange(latest.current);
      setLeaving((was) => was.filter((other) => other !== name));
    }, 120);
  }

  return (
    <div className="mt-2 flex flex-col gap-1.5 border-t pt-2">
      <span className="text-ink-muted">{t.ignoredFields}</span>
      {names.length > 0 && (
        <ul className="flex flex-wrap gap-1">
          {names.map((name) => (
            <li
              key={name}
              className={cn(
                "flex h-6 max-w-full items-center gap-0.5 rounded-xs bg-surface-sunken pl-2 transition-[opacity,scale] duration-[120ms] ease-out max-md:h-10 starting:scale-95 starting:opacity-0 motion-reduce:starting:scale-100",
                leaving.includes(name) && "scale-95 opacity-0 motion-reduce:scale-100",
              )}
            >
              <span className="truncate">{name}</span>
              <button
                type="button"
                aria-label={fill(t.stopIgnoring, { name })}
                onClick={() => remove(name)}
                className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-xs text-ink-secondary hover:text-ink max-md:size-10"
              >
                <XIcon className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Input
        value={draft}
        aria-label={t.addField}
        placeholder={t.addField}
        spellCheck={false}
        className="bg-surface max-md:h-10"
        onChange={(event) => setDraft(event.target.value)}
        onBlur={add}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
          event.preventDefault();
          add();
        }}
      />
    </div>
  );
}

/** What counts as a difference, and how the two sides are matched */
export function Rules({ rules, fields, onChange, open, onOpenChange, anchor, t }: Props) {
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
    <Popover open={open} onOpenChange={onOpenChange}>
      {anchor === undefined && (
        <PopoverTrigger render={<Button variant="ghost" />}>
          {t.rules}
          <ChevronDownIcon data-icon="inline-end" />
        </PopoverTrigger>
      )}
      <PopoverContent
        anchor={anchor}
        className="max-h-(--available-height) w-75 scroll-thin overflow-y-auto p-3 type-small"
      >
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
        <Check
          label={t.structureOnly}
          hint={t.structureHint}
          checked={rules.structureOnly}
          onChange={(structureOnly) => onChange({ ...rules, structureOnly })}
        />
        <Check
          label={t.nullMissing}
          checked={rules.nullMissing}
          onChange={(nullMissing) => onChange({ ...rules, nullMissing })}
        />
        <div className="mt-2 flex flex-col border-t pt-2">
          <Check
            label={t.ignoreCase}
            checked={rules.ignoreCase}
            onChange={(ignoreCase) => onChange({ ...rules, ignoreCase })}
          />
          <Check
            label={t.ignoreSpace}
            checked={rules.ignoreSpace}
            onChange={(ignoreSpace) => onChange({ ...rules, ignoreSpace })}
          />
          <Tolerance
            value={rules.tolerance}
            onChange={(tolerance) => onChange({ ...rules, tolerance })}
            t={t}
          />
        </div>
        <div className="mt-2 flex flex-col gap-1.5 border-t pt-2">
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
        <IgnoredFields
          names={rules.ignored}
          onChange={(ignored) => onChange({ ...rules, ignored })}
          t={t}
        />
      </PopoverContent>
    </Popover>
  );
}
