/** One menu for every row, in both views, opened next to the button that asked. */
import { BracesIcon, CopyIcon, EyeIcon, EyeOffIcon, TextCursorInputIcon } from "lucide-react";
import { useRef } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { jsonPath } from "@/lib/json/path";

import type { Entry } from "../engine/rows";
import type { DiffStrings } from "../strings";

export interface RowMenuState {
  entry: number;
  anchor: HTMLElement;
  /** Set for a row of the list: the difference it stands for */
  change?: number;
}

type Range = { from: number; to: number };

interface Props {
  menu: RowMenuState | null;
  entry: Entry | null;
  /** The result on screen is older than the inputs */
  stale: boolean;
  ignored: string[];
  onClose: () => void;
  onShowAligned: (change: number) => void;
  onCopy: (text: string) => void;
  onCopyValue: (side: 0 | 1, range: Range) => void;
  onShowInInput: (ranges: (Range | null)[]) => void;
  onToggleIgnored: (name: string) => void;
  t: DiffStrings;
}

const ITEM = "h-8 gap-2 px-2";

export function RowMenu({
  menu,
  entry,
  stale,
  ignored,
  onClose,
  onShowAligned,
  onCopy,
  onCopyValue,
  onShowInInput,
  onToggleIgnored,
  t,
}: Props) {
  // Set when an item moves focus elsewhere, so the closing menu must not take it back
  const movingOn = useRef(false);
  const last = entry?.path.at(-1);
  /** The name the row's value can be ignored by, when it is a member of an object */
  const field = typeof last === "object" ? last.key : null;

  return (
    <DropdownMenu
      open={!!menu && !!entry}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DropdownMenuContent
        anchor={menu?.anchor}
        align="end"
        className="min-w-55"
        finalFocus={() => {
          if (movingOn.current) {
            movingOn.current = false;
            return false;
          }
          return menu?.anchor.closest<HTMLElement>("[data-row], [data-change]") ?? true;
        }}
      >
        {menu && entry && (
          <DropdownMenuGroup>
            {menu.change !== undefined && (
              <DropdownMenuItem
                className={ITEM}
                onClick={() => {
                  movingOn.current = true;
                  onShowAligned(menu.change!);
                }}
              >
                <BracesIcon />
                {t.showAligned}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem className={ITEM} onClick={() => onCopy(jsonPath(entry.path))}>
              <CopyIcon />
              {t.copyPath}
            </DropdownMenuItem>
            {([0, 1] as const).map((i) => {
              // A stale result has offsets into a text that is gone
              const range = stale ? null : i ? entry.b : entry.a;
              return (
                range && (
                  <DropdownMenuItem key={i} className={ITEM} onClick={() => onCopyValue(i, range)}>
                    <CopyIcon />
                    {i ? t.copyTarget : t.copySource}
                  </DropdownMenuItem>
                )
              );
            })}
            <DropdownMenuItem className={ITEM} onClick={() => onShowInInput([entry.a, entry.b])}>
              <TextCursorInputIcon />
              {t.showInInput}
            </DropdownMenuItem>
            {field !== null && (
              <DropdownMenuItem className={ITEM} onClick={() => onToggleIgnored(field)}>
                {ignored.includes(field) ? <EyeIcon /> : <EyeOffIcon />}
                {ignored.includes(field) ? t.compareField : t.ignoreField}
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
