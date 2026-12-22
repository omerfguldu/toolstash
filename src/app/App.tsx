import { lazy, Suspense, useEffect, useState } from "react";

import { SidebarProvider } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { hasMod } from "@/lib/platform";
import { load, save } from "@/lib/storage";
import { tools } from "@/tools/registry";

import { CommandPalette } from "./CommandPalette";
import { Header } from "./Header";
import { PreferencesProvider, usePreferences } from "./preferences";
import { navigate, usePath } from "./router";
import { ToolSidebar } from "./ToolSidebar";

const screens = new Map(tools.map((tool) => [tool.id, lazy(tool.load)]));
const hasSidebar = tools.length > 1;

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
      className="h-svh min-h-0 flex-col overflow-hidden"
    >
      <Header tool={tool} hasSidebar={hasSidebar} onSearch={() => setPaletteOpen(true)} />
      <div className="flex min-h-0 flex-1">
        {hasSidebar && <ToolSidebar current={tool} />}
        <main className="min-w-0 flex-1">
          {visited.map((id) => {
            const Screen = screens.get(id)!;
            return (
              <div key={id} hidden={id !== tool.id} className="h-full">
                <Suspense>
                  <Screen active={id === tool.id} />
                </Suspense>
              </div>
            );
          })}
        </main>
      </div>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} tool={tool} />
    </SidebarProvider>
  );
}
