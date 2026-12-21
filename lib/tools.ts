export type ToolIconId =
  | "json-suite"
  | "json-diff"
  | "converters"
  | "string-crypto"
  | "diff-checker"
  | "generators";

export interface Tool {
  href: string;
  badge: string;
  iconId: ToolIconId;
  label: string;
  description: string;
  group: string;
}

export const tools: Tool[] = [
  {
    href: "/json-formatter",
    badge: "{ }",
    iconId: "json-suite",
    label: "JSON Suite",
    description: "Formatlayıcı, minifier ve doğrulayıcı",
    group: "JSON & VERİ",
  },
  {
    href: "/json-diff",
    badge: "≠",
    iconId: "json-diff",
    label: "JSON Karşılaştırıcı",
    description: "İki JSON arasındaki semantik ve yapısal farklar",
    group: "JSON & VERİ",
  },
  {
    href: "/converters",
    badge: "⇄",
    iconId: "converters",
    label: "Dönüştürücü",
    description: "JSON, YAML, XML ve CSV dönüşümleri",
    group: "JSON & VERİ",
  },
  {
    href: "/string-crypto",
    badge: "Aa",
    iconId: "string-crypto",
    label: "String & Şifreleme",
    description: "Base64, URL kodlama ve JWT çözümleyici",
    group: "METİN & GÜVENLİK",
  },
  {
    href: "/diff-checker",
    badge: "±",
    iconId: "diff-checker",
    label: "Metin Karşılaştırıcı",
    description: "İki metin arasındaki farkları görselleştirir",
    group: "METİN & GÜVENLİK",
  },
  {
    href: "/generators",
    badge: "✧",
    iconId: "generators",
    label: "Üreticiler",
    description: "UUID, hash, QR kod ve Lorem Ipsum",
    group: "ÜRETİCİLER",
  },
];

export const toolGroups: { title: string; items: Tool[] }[] = [
  "JSON & VERİ",
  "METİN & GÜVENLİK",
  "ÜRETİCİLER",
].map((title) => ({
  title,
  items: tools.filter((tool) => tool.group === title),
}));

const GROUP_KEYS: Record<string, string> = {
  "JSON & VERİ": "json_data",
  "METİN & GÜVENLİK": "text_security",
  ÜRETİCİLER: "generators",
};

type I18nLike = { _: (id: string) => string };

/** Upper-case group heading, as shown in the sidebar. */
export function translateGroupTitle(i18n: I18nLike, title: string): string {
  const key = GROUP_KEYS[title];
  return key ? i18n._(`group.${key}`) : title;
}

/** Title-case group name, as shown in the header breadcrumb. */
export function translateGroupCrumb(i18n: I18nLike, title: string): string {
  const key = GROUP_KEYS[title];
  return key ? i18n._(`crumb.${key}`) : title;
}

/** Resolves the tool (and its group) that owns a given pathname, if any. */
export function findToolGroup(pathname: string): { tool: Tool; groupTitle: string } | null {
  const tool = tools.find((t) => t.href === pathname);
  return tool ? { tool, groupTitle: tool.group } : null;
}

/** Localised tool label, falling back to the Turkish source label. */
export function toolLabel(i18n: I18nLike, tool: Tool): string {
  const id = `tool.${tool.href.replace("/", "")}.label`;
  const t = i18n._(id);
  return t && t !== id ? t : tool.label;
}
