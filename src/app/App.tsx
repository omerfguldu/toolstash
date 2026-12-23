import { lazy, Suspense, useEffect, useState } from "react";

import { ToolbarLead } from "@/components/toolbarLead";
import { SidebarProvider } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { hasMod } from "@/lib/platform";
import { load, save } from "@/lib/storage";
import { tools } from "@/tools/registry";

import { CommandPalette } from "./CommandPalette";
import { PanelLead } from "./PanelLead";
import { PhoneBar } from "./PhoneBar";
import { PreferencesProvider, usePreferences } from "./preferences";
import { navigate, usePath } from "./router";
import { ToolSidebar } from "./ToolSidebar";

const screens = new Map(tools.map((tool) => [tool.id, lazy(tool.load)]));

export default function App() {
  return (
    <PreferencesProvider>
      <TooltipProvider>
        <Toaster timeout={4000} limit={1}>
          <Shell />
        </Toaster>
      </TooltipProvider>
    </PreferencesProvider>
  );
}

function Shell() {
  const { lang } = usePreferences();
  const path = usePath();
  const match = tools.find((tool) => tool.path === path);
  // Any other address, "/" included, opens the last used tool. There is no home page.
  const tool = match ?? tools.find((t) => t.id === load("tool", "", () => true)) ?? tools[0];

  const [sidebarOpen, setSidebarOpen] = useState(() =>
    load("sidebar", true, (v) => typeof v === "boolean"),
  );
  const [paletteOpen, setPaletteOpen] = useState(false);

  const openSearch = () => setPaletteOpen(true);

  // A tool stays mounted once opened, so switching tools keeps its content and undo history
  const [visited, setVisited] = useState([tool.id]);
  if (!visited.includes(tool.id)) setVisited([...visited, tool.id]);

  useEffect(() => {
    if (!match) navigate(tool.path, { replace: true });
  }, [match, tool.path]);

  useEffect(() => {
    save("tool", tool.id);
    document.title = `${tool.name[lang]} - Toolstash`;
  }, [tool, lang]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!hasMod(event) || event.key.toLowerCase() !== "k" || event.isComposing) return;
      event.preventDefault();
      if (!event.repeat) setPaletteOpen((open) => !open);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <SidebarProvider
      open={sidebarOpen}
      onOpenChange={(open) => {
        setSidebarOpen(open);
        save("sidebar", open);
      }}
      className="h-svh min-h-0 overflow-hidden"
    >
      <ToolSidebar current={tool} onSearch={openSearch} />
      <div className="flex min-w-0 flex-1 flex-col">
        <PhoneBar tool={tool} onSearch={openSearch} />
        {/* The one raised panel: the tool on screen, from its toolbar to its status bar */}
        <main className="mx-2 mb-2 min-h-0 flex-1 overflow-hidden rounded-xl border bg-surface shadow-panel md:mt-2 md:ml-0">
          {visited.map((id) => {
            const Screen = screens.get(id)!;
            const definition = tools.find((t) => t.id === id)!;
            return (
              <div key={id} hidden={id !== tool.id} className="h-full">
                <ToolbarLead value={<PanelLead tool={definition} onSearch={openSearch} />}>
                  <Suspense>
                    <div className="screen h-full">
                      <Screen active={id === tool.id} />
                    </div>
                  </Suspense>
                </ToolbarLead>
              </div>
            );
          })}
        </main>
      </div>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} tool={tool} />
    </SidebarProvider>
  );
}
