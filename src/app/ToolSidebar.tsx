import { PinIcon, PinOffIcon, SearchIcon } from "lucide-react";
import { lazy, Suspense } from "react";

import { SlidingThumb } from "@/components/SlidingThumb";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { modLabel } from "@/lib/platform";
import { tools } from "@/tools/registry";
import { categories, type ToolDefinition } from "@/tools/types";

import { usePreferences } from "./preferences";
import { navigate } from "./router";
import { SidebarToggle } from "./SidebarToggle";
import { shellStrings } from "./strings";

// Seldom opened, and its menu code would weigh on every first load
const SettingsMenu = lazy(() => import("./SettingsMenu"));

interface Props {
  current: ToolDefinition;
  onSearch: () => void;
}

export function ToolSidebar({ current, onSearch }: Props) {
  const { lang, pinned, togglePin } = usePreferences();
  const { setOpenMobile } = useSidebar();
  const t = shellStrings[lang];
  const currentPinned = pinned.includes(current.id);

  const groups = sidebarGroups(pinned, t);

  return (
    <Sidebar className="group-data-[side=left]:border-r-0">
      <div className="appear flex min-h-0 flex-1 flex-col">
        <div className="mt-2 flex h-12 shrink-0 items-center gap-2 pr-2 pl-4">
          <Mark />
          <span className="mr-auto type-heading text-ink">Toolstash</span>
          <SidebarToggle place="brand" />
        </div>

        <Button
          variant="outline"
          onClick={() => {
            setOpenMobile(false);
            onSearch();
          }}
          aria-keyshortcuts={modLabel === "⌘" ? "Meta+K" : "Control+K"}
          className="mx-2 mb-1 justify-start px-2 type-small font-normal text-ink-muted shadow-control hover:text-ink-muted"
        >
          <SearchIcon />
          {t.search}
          <Kbd className="ml-auto border bg-surface max-md:hidden">{modLabel} K</Kbd>
        </Button>

        <SidebarContent className="relative scroll-thin">
          <SlidingThumb selector="[data-active]" className="rounded-md bg-accent-soft" />
          {groups.map((group) => (
            <SidebarGroup key={group.id} className="px-2 py-1">
              {group.label ? (
                <SidebarGroupLabel className="type-small font-normal text-ink-muted">
                  {group.label}
                </SidebarGroupLabel>
              ) : (
                group.ruled && <div aria-hidden="true" className="mx-2 mb-2 border-t" />
              )}
              <SidebarGroupContent>
                <SidebarMenu className="gap-0.5">
                  {group.items.map((tool) => {
                    const Icon = tool.icon;
                    // A pinned tool is listed twice; only one of the two is marked as current
                    const active =
                      tool.id === current.id && (group.id === "pinned") === currentPinned;
                    const isPinned = pinned.includes(tool.id);
                    return (
                      <SidebarMenuItem key={tool.id}>
                        <SidebarMenuButton
                          isActive={active}
                          aria-current={active ? "page" : undefined}
                          className="data-active:bg-transparent data-active:font-normal data-active:text-accent-text data-active:hover:bg-transparent data-active:hover:text-accent-text data-active:active:bg-transparent"
                          // The link's text is the button's children
                          // oxlint-disable-next-line jsx-a11y/control-has-associated-label
                          render={<a href={tool.path} />}
                          onClick={(event) => {
                            if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                            event.preventDefault();
                            navigate(tool.path);
                            setOpenMobile(false);
                          }}
                        >
                          <Icon />
                          <span>{tool.name[lang]}</span>
                        </SidebarMenuButton>
                        <SidebarMenuAction
                          showOnHover
                          aria-label={isPinned ? t.unpinTool : t.pinTool}
                          title={isPinned ? t.unpinTool : t.pinTool}
                          onClick={() => togglePin(tool.id)}
                          // Touch screens have no hover, so the button is always there
                          className="[@media(hover:none)]:opacity-100!"
                        >
                          {isPinned ? <PinOffIcon /> : <PinIcon />}
                        </SidebarMenuAction>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>

        <div className="mx-2 shrink-0 border-t py-2">
          <Suspense fallback={<div className="h-8 max-md:h-10" />}>
            <SettingsMenu />
          </Suspense>
        </div>
      </div>
    </Sidebar>
  );
}

interface Group {
  id: string;
  label?: string;
  /** A line above, where an unnamed block follows a named group */
  ruled?: boolean;
  items: ToolDefinition[];
}

/** A category is named once it holds two tools; until then lone tools share an unnamed block */
function sidebarGroups(pinned: string[], t: (typeof shellStrings)[keyof typeof shellStrings]) {
  const groups: Group[] = [];
  const kept = pinned.flatMap((id) => tools.filter((tool) => tool.id === id));
  if (kept.length) groups.push({ id: "pinned", label: t.pinned, items: kept });

  let lone: Group | undefined;
  let named = kept.length > 0;
  for (const category of categories) {
    const items = tools.filter((tool) => tool.category === category);
    if (items.length > 1) {
      groups.push({ id: category, label: t[category], items });
      lone = undefined;
      named = true;
    } else if (items.length === 1) {
      if (!lone) {
        lone = { id: category, ruled: named, items: [] };
        groups.push(lone);
      }
      lone.items.push(...items);
    }
  }
  return groups;
}

/** A T built from three blocks: tools, stacked */
function Mark() {
  return (
    <span
      aria-hidden="true"
      className="flex size-6 shrink-0 items-center justify-center rounded-md bg-ink"
    >
      <svg viewBox="0 0 16 16" className="size-4 fill-surface">
        <rect x="2.5" y="2.5" width="11" height="3" rx="1" />
        <rect x="6" y="6.5" width="4" height="3" rx="1" />
        <rect x="6" y="10.5" width="4" height="3" rx="1" />
      </svg>
    </span>
  );
}
