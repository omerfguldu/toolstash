/** The items of the Copy menu, which on a phone are part of the "more" menu. */
import type { LucideIcon } from "lucide-react";
import { Fragment } from "react";

import {
  DropdownMenuCheckboxItem,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

import type { DiffStrings } from "../strings";

export interface ExportAction {
  id: string;
  label: keyof DiffStrings;
  icon: LucideIcon;
  run: () => void;
  disabled: boolean;
  /** A line separates one group from the next */
  group: number;
}

interface Props {
  actions: ExportAction[];
  mask: boolean;
  onMask: (mask: boolean) => void;
  t: DiffStrings;
}

export function ExportItems({ actions, mask, onMask, t }: Props) {
  return actions.map((action, i) => (
    <Fragment key={action.id}>
      {i > 0 && action.group !== actions[i - 1]!.group && <DropdownMenuSeparator />}
      <DropdownMenuItem className="h-8 gap-2 px-2" disabled={action.disabled} onClick={action.run}>
        <action.icon />
        {t[action.label]}
      </DropdownMenuItem>
      {action.id === "report" && (
        <DropdownMenuCheckboxItem
          className="h-8 gap-2 pl-8 text-ink-secondary"
          checked={mask}
          onCheckedChange={onMask}
        >
          {t.maskValues}
        </DropdownMenuCheckboxItem>
      )}
    </Fragment>
  ));
}
