import {
  CopyIcon,
  CopyPlusIcon,
  EyeOffIcon,
  PencilIcon,
  PlusIcon,
  RouteIcon,
  Trash2Icon,
  type LucideIcon,
} from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { fill } from "@/lib/i18n";

import type { TreeRow } from "../engine/views";
import type { JsonStrings } from "../strings";

interface Props {
  anchor: HTMLElement;
  row: TreeRow;
  rows: TreeRow[];
  t: JsonStrings;
  onClose: () => void;
  onStartEdit: (field: "key" | "value") => void;
  onAdd: () => void;
  onEdit: (type: "duplicate" | "mask" | "delete") => void;
  onKeyEdit: (type: "maskKey" | "deleteKey") => void;
  onCopy: (what: "value" | "path") => void;
}

export function RowMenu({ anchor, row, rows, t, onClose, onStartEdit, ...actions }: Props) {
  const container = row.kind === "object" || row.kind === "array";
  const isRoot = row.depth === 0;
  const key = typeof row.name === "string" ? row.name : null;
  // "Every" is only worth offering when the key is repeated, as in a list of objects
  const repeated = key !== null && rows.filter((r) => r.name === key).length > 1;
  // The menu never moves focus by itself: "edit" has to leave it in the new field
  const item = (label: string, Icon: LucideIcon, run: () => void, destructive = false) => (
    <DropdownMenuItem
      className="h-8"
      variant={destructive ? "destructive" : "default"}
      onClick={() => {
        anchor.focus();
        run();
      }}
    >
      <Icon />
      {label}
    </DropdownMenuItem>
  );

  return (
    <DropdownMenu
      open
      onOpenChange={(open, details) => {
        if (open) return;
        if (details.reason === "escape-key") anchor.focus();
        onClose();
      }}
    >
      <DropdownMenuContent anchor={anchor} finalFocus={false} className="w-auto min-w-52 type-body">
        <DropdownMenuGroup>
          {!container && item(t.editValue, PencilIcon, () => onStartEdit("value"))}
          {key !== null && item(t.renameKey, PencilIcon, () => onStartEdit("key"))}
          {container && item(t.addInside, PlusIcon, actions.onAdd)}
          {!isRoot && item(t.duplicate, CopyPlusIcon, () => actions.onEdit("duplicate"))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {item(t.maskValue, EyeOffIcon, () => actions.onEdit("mask"))}
          {repeated &&
            item(fill(t.maskEvery, { x: key }), EyeOffIcon, () => actions.onKeyEdit("maskKey"))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {item(t.copyValue, CopyIcon, () => actions.onCopy("value"))}
          {item(t.copyPath, RouteIcon, () => actions.onCopy("path"))}
        </DropdownMenuGroup>
        {!isRoot && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              {item(t.remove, Trash2Icon, () => actions.onEdit("delete"), true)}
              {repeated &&
                item(
                  fill(t.removeEvery, { x: key }),
                  Trash2Icon,
                  () => actions.onKeyEdit("deleteKey"),
                  true,
                )}
            </DropdownMenuGroup>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
