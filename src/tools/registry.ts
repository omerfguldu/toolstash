import { BracesIcon } from "lucide-react";

import type { ToolDefinition } from "./types";

/** Every tool in the app. Adding an entry here gives it a page, a sidebar item and a palette command. */
export const tools: readonly [ToolDefinition, ...ToolDefinition[]] = [
  {
    id: "json",
    path: "/json",
    category: "formatters",
    icon: BracesIcon,
    name: { en: "JSON", tr: "JSON" },
    load: () => import("./json/JsonTool"),
  },
];
