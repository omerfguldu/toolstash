import { PanelLeftIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";

import { usePreferences } from "./preferences";
import { shellStrings } from "./strings";

/** Where the button sits: in the sidebar, in a tool's toolbar, or in the phone top bar */
type Place = "brand" | "toolbar" | "phone";

/** The button just used disappears with the change, so focus moves to the one that takes over */
function focusToggle(place: Place) {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const buttons = document.querySelectorAll<HTMLElement>(`[data-toggle="${place}"]`);
      // Every open tool has a toolbar; only the one on screen has a box
      [...buttons].find((button) => button.getClientRects().length)?.focus();
    }),
  );
}

export function SidebarToggle({ place, className }: { place: Place; className?: string }) {
  const { lang } = usePreferences();
  const { open, isMobile, toggleSidebar } = useSidebar();

  return (
    <Button
      variant="ghost"
      size="icon"
      data-toggle={place}
      className={className}
      aria-label={shellStrings[lang].sidebarToggle}
      onClick={() => {
        toggleSidebar();
        // The phone's drawer hands focus back by itself
        if (!isMobile) focusToggle(open ? "toolbar" : "brand");
      }}
    >
      <PanelLeftIcon />
    </Button>
  );
}
