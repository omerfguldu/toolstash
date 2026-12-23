import { Settings2Icon } from "lucide-react";

import { Segmented } from "@/components/Toolbar";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import { usePreferences } from "./preferences";
import { shellStrings } from "./strings";

/** Preferences that are set once and then left alone */
export default function SettingsMenu() {
  const { lang, setLang, theme, setTheme } = usePreferences();
  const t = shellStrings[lang];

  return (
    <Popover>
      <PopoverTrigger
        render={<Button variant="ghost" className="w-full justify-start gap-2 px-2 font-normal" />}
      >
        <Settings2Icon />
        {t.settings}
      </PopoverTrigger>
      <PopoverContent side="top" aria-label={t.settings} className="flex w-60 flex-col gap-1 p-3">
        <p className="type-small text-ink-muted">{t.language}</p>
        <Segmented
          label={t.language}
          value={lang}
          onChange={setLang}
          stretch
          options={[
            { value: "en", label: "EN", name: "English" },
            { value: "tr", label: "TR", name: "Türkçe" },
          ]}
        />
        <p className="mt-2 type-small text-ink-muted">{t.theme}</p>
        <Segmented
          label={t.theme}
          value={theme}
          onChange={setTheme}
          stretch
          options={[
            { value: "light", label: t.light },
            { value: "dark", label: t.dark },
            { value: "system", label: t.system },
          ]}
        />
      </PopoverContent>
    </Popover>
  );
}
