import {
  BinaryIcon,
  BracesIcon,
  GitCompareArrowsIcon,
  ImageIcon,
  KeyRoundIcon,
  ShapesIcon,
} from "lucide-react";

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
  {
    id: "diff",
    path: "/diff",
    category: "formatters",
    icon: GitCompareArrowsIcon,
    name: { en: "JSON compare", tr: "JSON karşılaştırma" },
    load: () => import("./diff/DiffTool"),
  },
  {
    id: "image",
    path: "/image",
    category: "converters",
    icon: ImageIcon,
    name: { en: "Image converter", tr: "Görsel dönüştürücü" },
    load: () => import("./image/ImageTool"),
  },
  {
    id: "jwt",
    path: "/jwt",
    category: "encoders",
    icon: KeyRoundIcon,
    name: { en: "JWT", tr: "JWT" },
    load: () => import("./jwt/JwtTool"),
  },
  {
    id: "base64",
    path: "/base64",
    category: "encoders",
    icon: BinaryIcon,
    name: { en: "Base64 / URL", tr: "Base64 / URL" },
    load: () => import("./base64/Base64Tool"),
  },
  {
    id: "svg",
    path: "/svg",
    category: "encoders",
    icon: ShapesIcon,
    name: { en: "SVG to Base64", tr: "SVG → Base64" },
    load: () => import("./svg/SvgTool"),
  },
];
