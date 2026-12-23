import {
  LanguagesIcon,
  MonitorIcon,
  MoonIcon,
  PanelLeftIcon,
  PinIcon,
  PinOffIcon,
  SunIcon,
  type LucideIcon,
} from "lucide-react";
import { useRef } from "react";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { useSidebar } from "@/components/ui/sidebar";
import { score } from "@/lib/search";
import { tools } from "@/tools/registry";
import type { ToolDefinition } from "@/tools/types";

import { commandsFor } from "./commands";
import { usePreferences, type Theme } from "./preferences";
import { navigate } from "./router";
import { shellStrings } from "./strings";

interface Item {
  id: string;
  label: string;
  keywords: string[];
  icon: LucideIcon;
  checked?: boolean;
  run: () => void;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tool: ToolDefinition;
}

export function CommandPalette({ open, onOpenChange, tool }: Props) {
  const { lang } = usePreferences();
  const t = shellStrings[lang];
  // A command runs after the palette is gone, so it can move the focus without losing it again
  const pending = useRef<() => void>(null);

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(isOpen) => {
        if (isOpen) return;
        const run = pending.current;
        pending.current = null;
        // The dialog hands focus back one frame after closing; the command has to come later
        if (run) requestAnimationFrame(() => setTimeout(run, 0));
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="top-[14vh] max-w-[calc(100%-2rem)] translate-y-0 gap-0 overflow-hidden rounded-2xl border bg-(--palette) p-0 shadow-dialog ring-0 material sm:max-w-[640px]"
      >
        <DialogTitle className="sr-only">{t.search}</DialogTitle>
        <PaletteBody
          tool={tool}
          onPick={(run) => {
            pending.current = run;
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function PaletteBody({
  tool,
  onPick,
}: {
  tool: ToolDefinition;
  onPick: (run: () => void) => void;
}) {
  const { lang, setLang, theme, setTheme, pinned, togglePin } = usePreferences();
  const t = shellStrings[lang];
  const { en, tr } = shellStrings;
  const { toggleSidebar } = useSidebar();
  const own = commandsFor(tool.id);
  const isPinned = pinned.includes(tool.id);

  const themeItem = (value: Theme, icon: LucideIcon): Item => ({
    id: `theme-${value}`,
    label: t[value],
    keywords: [en[value], tr[value], en.theme, tr.theme],
    icon,
    checked: theme === value,
    run: () => setTheme(value),
  });

  const groups: { heading: string; items: Item[] }[] = [
    {
      heading: t.tools,
      items: tools.map((other) => ({
        id: `tool-${other.id}`,
        label: other.name[lang],
        keywords: [other.name.en, other.name.tr, other.id],
        icon: other.icon,
        checked: other.id === tool.id,
        run: () => navigate(other.path),
      })),
    },
    { heading: t.view, items: own.filter((c) => c.group === "view") },
    { heading: t.transform, items: own.filter((c) => c.group === "transform") },
    {
      heading: t.actions,
      items: [
        ...own.filter((c) => c.group === "actions"),
        {
          id: "sidebar",
          label: t.sidebarToggle,
          keywords: [en.sidebarToggle, tr.sidebarToggle],
          icon: PanelLeftIcon,
          run: toggleSidebar,
        },
        // Pinning matters only once there is more than one tool
        ...(tools.length > 1
          ? [
              {
                id: "pin",
                label: isPinned ? t.unpinTool : t.pinTool,
                keywords: isPinned ? [en.unpinTool, tr.unpinTool] : [en.pinTool, tr.pinTool],
                icon: isPinned ? PinOffIcon : PinIcon,
                run: () => togglePin(tool.id),
              },
            ]
          : []),
      ],
    },
    {
      heading: t.theme,
      items: [
        themeItem("light", SunIcon),
        themeItem("dark", MoonIcon),
        themeItem("system", MonitorIcon),
      ],
    },
    {
      heading: t.language,
      items: (["en", "tr"] as const).map((value) => ({
        id: `lang-${value}`,
        label: value === "en" ? "English" : "Türkçe",
        keywords: [
          value === "en" ? "English İngilizce" : "Türkçe Turkish",
          en.language,
          tr.language,
        ],
        icon: LanguagesIcon,
        checked: lang === value,
        run: () => setLang(value),
      })),
    },
  ];

  return (
    <Command
      label={t.search}
      // Ctrl+K belongs to the palette itself
      vimBindings={false}
      loop
      filter={(_value, query, keywords) => score(keywords ?? [], query)}
      className="rounded-none! bg-transparent p-0"
    >
      <CommandInput placeholder={t.search} />
      <CommandList className="max-h-[min(60vh,28rem)] scroll-thin p-2">
        <CommandEmpty>{t.noCommands}</CommandEmpty>
        {groups.map(
          (group) =>
            group.items.length > 0 && (
              <CommandGroup key={group.heading} heading={group.heading} className="p-0">
                {group.items.map(({ id, label, keywords, icon: Icon, checked, run }) => (
                  <CommandItem
                    key={id}
                    value={id}
                    keywords={[label, ...keywords]}
                    data-checked={checked}
                    onSelect={() => onPick(run)}
                  >
                    <Icon />
                    <span>{label}</span>
                    <Kbd className="order-last hidden border bg-surface md:group-data-selected/command-item:inline-flex">
                      {t.keyEnter}
                    </Kbd>
                  </CommandItem>
                ))}
              </CommandGroup>
            ),
        )}
      </CommandList>
      <div
        aria-hidden="true"
        className="hidden gap-4 border-t px-4 py-2 type-caption text-ink-muted md:flex"
      >
        <span className="flex items-center gap-1">
          <Kbd className="border bg-surface">↑</Kbd>
          <Kbd className="border bg-surface">↓</Kbd>
          {t.hintMove}
        </span>
        <span className="flex items-center gap-1">
          <Kbd className="border bg-surface">{t.keyEnter}</Kbd>
          {t.hintSelect}
        </span>
        <span className="flex items-center gap-1">
          <Kbd className="border bg-surface">{t.keyEsc}</Kbd>
          {t.hintClose}
        </span>
      </div>
    </Command>
  );
}
