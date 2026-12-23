/** View, folding, rules and the ways out. On a phone the last three gather into one menu. */
import { cn } from "cn";
import {
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  EllipsisIcon,
  EraserIcon,
  FilterIcon,
  SlidersHorizontalIcon,
} from "lucide-react";
import { useState } from "react";

import { Segmented, Toolbar } from "@/components/Toolbar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import type { Rules as RuleSet } from "../engine/match";
import type { DiffStrings } from "../strings";
import { ExportItems, type ExportAction } from "./ExportItems";
import { Rules } from "./Rules";

export type View = "aligned" | "list";

interface Props {
  view: View;
  onView: (view: View) => void;
  onlyDifferences: boolean;
  onOnlyDifferences: (only: boolean) => void;
  /** There is a result on screen */
  compared: boolean;
  rules: RuleSet;
  fields: string[];
  onRules: (rules: RuleSet) => void;
  actions: ExportAction[];
  mask: boolean;
  onMask: (mask: boolean) => void;
  /** Both inputs are empty */
  empty: boolean;
  onClear: () => void;
  mobile: boolean;
  t: DiffStrings;
}

export function CompareToolbar({
  view,
  onView,
  onlyDifferences,
  onOnlyDifferences,
  compared,
  rules,
  fields,
  onRules,
  actions,
  mask,
  onMask,
  empty,
  onClear,
  mobile,
  t,
}: Props) {
  const [rulesOpen, setRulesOpen] = useState(false);
  // Kept as state: the rules popover opens beside it on a phone
  const [more, setMore] = useState<HTMLButtonElement | null>(null);
  const items = <ExportItems actions={actions} mask={mask} onMask={onMask} t={t} />;

  return (
    <Toolbar dense>
      <Segmented
        label={t.view}
        value={view}
        options={[
          { value: "aligned", label: t.aligned },
          { value: "list", label: t.list },
        ]}
        onChange={onView}
      />
      <Button
        variant="outline"
        aria-pressed={onlyDifferences}
        disabled={!compared || view === "list"}
        onClick={() => onOnlyDifferences(!onlyDifferences)}
        title={t.onlyDifferences}
        className="aria-pressed:border-hairline-strong aria-pressed:bg-surface-sunken"
      >
        <CheckIcon
          data-icon="inline-start"
          className={cn(
            "@max-[340px]/toolbar:hidden",
            onlyDifferences ? "text-accent-text" : "opacity-25",
          )}
        />
        {/* The narrowest phones have room for the sign only */}
        <FilterIcon
          className={cn("@min-[340px]/toolbar:hidden", onlyDifferences && "text-accent-text")}
        />
        <span className="@max-[340px]/toolbar:sr-only">{t.onlyDifferences}</span>
      </Button>
      <Rules
        rules={rules}
        fields={fields}
        onChange={onRules}
        open={rulesOpen}
        onOpenChange={setRulesOpen}
        anchor={mobile ? more : undefined}
        t={t}
      />
      {mobile ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                ref={setMore}
                variant="ghost"
                size="icon"
                className="ml-auto"
                aria-label={t.more}
              />
            }
          >
            <EllipsisIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuItem
              className="gap-2 px-2"
              // The menu has to be gone before the popover takes over its place
              onClick={() => setTimeout(() => setRulesOpen(true), 180)}
            >
              <SlidersHorizontalIcon />
              {t.copyRules}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {items}
            <DropdownMenuSeparator />
            <DropdownMenuItem className="gap-2 px-2" disabled={empty} onClick={onClear}>
              <EraserIcon />
              {t.clear}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="outline"
                  className="ml-auto"
                  title={t.copy}
                  disabled={actions.every((action) => action.disabled)}
                />
              }
            >
              <CopyIcon data-icon="inline-start" />
              <span className="@max-[620px]/toolbar:sr-only">{t.copy}</span>
              <ChevronDownIcon data-icon="inline-end" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              {items}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="ghost" title={t.clear} disabled={empty} onClick={onClear}>
            <EraserIcon className="@min-[620px]/toolbar:hidden" />
            <span className="@max-[620px]/toolbar:sr-only">{t.clear}</span>
          </Button>
        </>
      )}
    </Toolbar>
  );
}
