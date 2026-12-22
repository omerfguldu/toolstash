import type { LucideIcon } from "lucide-react";
import type { ComponentType } from "react";

import type { Localized } from "@/lib/i18n";

/** Sidebar groups, in display order. A group without tools is not shown. */
export const categories = ["formatters", "converters", "encoders", "downloaders", "other"] as const;

export type Category = (typeof categories)[number];

export interface ToolProps {
  /** False while another tool is on screen. An inactive tool keeps its state but ignores the page. */
  active: boolean;
}

export interface ToolDefinition {
  /** Also the storage key for pins and the last used tool */
  id: string;
  path: `/${string}`;
  category: Category;
  icon: LucideIcon;
  name: Localized;
  load: () => Promise<{ default: ComponentType<ToolProps> }>;
}
