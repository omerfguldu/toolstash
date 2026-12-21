"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CmdPalette } from "@/components/CmdPalette";
import { Header } from "@/components/Header";
import { Sidebar } from "@/components/Sidebar";
import { useHotkey } from "@/hooks/useHotkey";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { incrementUsage, type ToolUsage } from "@/lib/favorites";
import { tools } from "@/lib/tools";
import { HistoryProvider } from "@/hooks/useHistory";
import { FocusModeProvider, useFocusMode } from "@/hooks/useFocusMode";

function AppShellInner({ children }: { children: React.ReactNode }) {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const pathname = usePathname();
  const { focusMode, setFocusMode } = useFocusMode();

  useHotkey("mod+k", () => setPaletteOpen(true));

  // Visit counts feed the home page's "most used" ordering.
  const [, setUsage] = useLocalStorage<ToolUsage>("fnstack-tool-usage", {});
  useEffect(() => {
    if (tools.some((tool) => tool.href === pathname)) {
      setUsage((previous) => incrementUsage(previous, pathname));
    }
  }, [pathname, setUsage]);

  // Safety net: always restore chrome on navigation, even if the page that
  // enabled focus mode didn't clean up after itself.
  useEffect(() => {
    setFocusMode(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <div className="flex h-screen w-full overflow-hidden">
      {!focusMode && <Sidebar />}
      <div className="flex min-w-0 flex-1 flex-col">
        {!focusMode && <Header onOpenPalette={() => setPaletteOpen(true)} />}
        <div
          key={pathname}
          className="flex-1 overflow-y-auto animate-fade-in-page"
        >
          {children}
        </div>
      </div>
      <CmdPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <HistoryProvider>
      <FocusModeProvider>
        <AppShellInner>{children}</AppShellInner>
      </FocusModeProvider>
    </HistoryProvider>
  );
}
