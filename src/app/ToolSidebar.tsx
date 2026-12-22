import { PinIcon, PinOffIcon } from "lucide-react";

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
import { tools } from "@/tools/registry";
import { categories, type ToolDefinition } from "@/tools/types";

import { usePreferences } from "./preferences";
import { navigate } from "./router";
import { shellStrings } from "./strings";

export function ToolSidebar({ current }: { current: ToolDefinition }) {
  const { lang, pinned, togglePin } = usePreferences();
  const { setOpenMobile } = useSidebar();
  const t = shellStrings[lang];
  const currentPinned = pinned.includes(current.id);

  const groups = [
    {
      id: "pinned" as const,
      items: pinned.flatMap((id) => tools.filter((tool) => tool.id === id)),
    },
    ...categories.map((id) => ({ id, items: tools.filter((tool) => tool.category === id) })),
  ].filter((group) => group.items.length > 0);

  return (
    <Sidebar className="top-12 h-[calc(100svh-3rem)]!">
      <SidebarContent className="scroll-thin pt-1">
        {groups.map((group) => (
          <SidebarGroup key={group.id} className="px-2 py-1">
            <SidebarGroupLabel className="type-small font-normal text-ink-muted">
              {t[group.id]}
            </SidebarGroupLabel>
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
                        className="data-active:bg-accent-soft data-active:font-normal data-active:text-accent-text"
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
    </Sidebar>
  );
}
