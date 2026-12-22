import type { LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import type { Theme } from "./preferences";

interface Props {
  label: string;
  value: Theme;
  options: readonly { value: Theme; label: string; icon: LucideIcon }[];
  onChange: (theme: Theme) => void;
}

/** The theme on a phone: one button, since three would not fit beside each other */
export default function ThemeMenu({ label, value, options, onChange }: Props) {
  const current = options.find((option) => option.value === value)!;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" />}
        aria-label={`${label}: ${current.label}`}
      >
        <current.icon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-40">
        <DropdownMenuRadioGroup value={value} onValueChange={(next) => onChange(next as Theme)}>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value} closeOnClick>
              <option.icon />
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
