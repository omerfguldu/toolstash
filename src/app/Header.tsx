import { MonitorIcon, MoonIcon, PanelLeftIcon, SearchIcon, SunIcon } from "lucide-react";
import { lazy, Suspense } from "react";

import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { useSidebar } from "@/components/ui/sidebar";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useIsMobile } from "@/hooks/use-mobile";
import type { Lang } from "@/lib/i18n";
import { modLabel } from "@/lib/platform";
import type { ToolDefinition } from "@/tools/types";

import { usePreferences, type Theme } from "./preferences";
import { shellStrings } from "./strings";

// Only a phone shows it, and the menu code would weigh on every first load
const ThemeMenu = lazy(() => import("./ThemeMenu"));

interface Props {
  tool: ToolDefinition;
  hasSidebar: boolean;
  onSearch: () => void;
}

export function Header({ tool, hasSidebar, onSearch }: Props) {
  const { lang, setLang, theme, setTheme } = usePreferences();
  const { toggleSidebar } = useSidebar();
  const t = shellStrings[lang];
  const themes: [Theme, typeof SunIcon][] = [
    ["light", SunIcon],
    ["dark", MoonIcon],
    ["system", MonitorIcon],
  ];
  const isMobile = useIsMobile();

  return (
    <header className="z-20 flex h-12 shrink-0 items-center gap-2 border-b bg-canvas/72 px-2 material max-[359px]:gap-1 max-[359px]:px-1 md:px-4">
      {hasSidebar && (
        <Button variant="ghost" size="icon-sm" onClick={toggleSidebar} aria-label={t.sidebarToggle}>
          <PanelLeftIcon />
        </Button>
      )}
      <span className="type-heading max-sm:hidden">Toolstash</span>
      {/* A long name wraps on a phone: Turkish labels are never cut off */}
      <h1 className="min-w-0 type-body text-ink-muted max-[480px]:text-[13px] max-[480px]:leading-tight">
        {tool.name[lang]}
      </h1>

      <div className="ml-auto flex items-center gap-1.5 max-[359px]:gap-1 md:gap-2">
        <Button
          variant="outline"
          onClick={onSearch}
          aria-label={t.search}
          aria-keyshortcuts={modLabel === "⌘" ? "Meta+K" : "Control+K"}
          className="font-normal text-ink-muted hover:text-ink-muted max-md:size-10 max-md:px-0 md:w-56 md:justify-start"
        >
          <SearchIcon />
          <span className="max-md:hidden">{t.search}</span>
          <span className="ml-auto flex gap-1 max-md:hidden">
            <Kbd className="border bg-surface">{modLabel}</Kbd>
            <Kbd className="border bg-surface">K</Kbd>
          </span>
        </Button>

        <ToggleGroup
          aria-label={t.language}
          variant="segmented"
          spacing={0.5}
          value={[lang]}
          onValueChange={([next]) => next && setLang(next as Lang)}
          className="rounded-lg! bg-surface-sunken p-0.5"
        >
          <ToggleGroupItem value="en" aria-label="English" className="px-2! type-caption">
            EN
          </ToggleGroupItem>
          <ToggleGroupItem value="tr" aria-label="Türkçe" className="px-2! type-caption">
            TR
          </ToggleGroupItem>
        </ToggleGroup>

        {isMobile ? (
          <Suspense fallback={<span className="size-10" />}>
            <ThemeMenu
              label={t.theme}
              value={theme}
              options={themes.map(([value, icon]) => ({ value, icon, label: t[value] }))}
              onChange={setTheme}
            />
          </Suspense>
        ) : (
          <ToggleGroup
            aria-label={t.theme}
            variant="segmented"
            spacing={0.5}
            value={[theme]}
            onValueChange={([next]) => next && setTheme(next as Theme)}
            className="rounded-lg! bg-surface-sunken p-0.5"
          >
            {themes.map(([value, Icon]) => (
              <ToggleGroupItem
                key={value}
                value={value}
                aria-label={t[value]}
                title={t[value]}
                className="px-1.5!"
              >
                <Icon />
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}
      </div>
    </header>
  );
}
