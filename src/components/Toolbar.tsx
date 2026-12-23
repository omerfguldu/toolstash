import { cn } from "cn";
import { use, type ReactNode } from "react";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import { ToolbarLead } from "./toolbarLead";

interface ToolbarProps {
  children: ReactNode;
  /** Too many controls for a narrow window: the tool's name is then left to the sidebar */
  dense?: boolean;
}

/** Primary controls first; anything with ml-auto goes to the right */
export function Toolbar({ children, dense }: ToolbarProps) {
  const lead = use(ToolbarLead);
  return (
    <div
      data-dense={dense || undefined}
      className="@container/toolbar flex min-h-12 shrink-0 flex-wrap items-center gap-2 border-b py-[7px] pr-2 pl-2 md:pl-4"
    >
      {lead}
      {children}
    </div>
  );
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  /** `name` is read out instead of a label that is only an abbreviation */
  options: readonly { value: T; label: string; name?: string }[];
  onChange: (value: T) => void;
  /** Takes the whole width, in equal parts */
  stretch?: boolean;
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  stretch,
}: SegmentedProps<T>) {
  return (
    <ToggleGroup
      aria-label={label}
      variant="segmented"
      spacing={0.5}
      value={[value]}
      onValueChange={([next]) => next && onChange(next as T)}
      className={cn("rounded-lg! bg-surface-sunken p-0.5", stretch && "w-full")}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          aria-label={option.name}
          className={cn(stretch && "flex-1")}
        >
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
