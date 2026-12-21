"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useLingui } from "@lingui/react";
import { useEffect, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { LogoMark, Wordmark } from "@/components/Logo";
import { ToolIcon } from "@/components/ToolIcon";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { GITHUB_REPO_URL } from "@/lib/site";
import { toolGroups, toolLabel, translateGroupTitle, type Tool } from "@/lib/tools";
import { cn } from "@/lib/utils";

function GithubIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.2.5-2.3 1.3-3.1-.2-.4-.6-1.6 0-3.2 0 0 1-.3 3.4 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8.1 3.2.8.8 1.3 1.9 1.3 3.2 0 4.6-2.8 5.6-5.5 5.9.5.4.9 1.1.9 2.2v3.3c0 .3.1.7.8.6A12 12 0 0 0 12 .3" />
    </svg>
  );
}

const StarIcon = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="var(--fs-star)" aria-hidden="true">
    <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z" />
  </svg>
);

const PanelIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M9 4v16" />
  </svg>
);

const STARS_KEY = "fnstack-gh-stars";
const STARS_TTL = 6 * 60 * 60 * 1000;

/** Real stargazer count from the GitHub API, cached for a few hours; null while unknown or offline. */
function useGithubStars(): number | null {
  const [stars, setStars] = useState<number | null>(null);
  useEffect(() => {
    let cancelled = false;
    try {
      const cached = JSON.parse(localStorage.getItem(STARS_KEY) ?? "null") as { n: number; at: number } | null;
      if (cached) setStars(cached.n);
      if (cached && Date.now() - cached.at < STARS_TTL) return;
    } catch {
      // ignore unreadable cache
    }
    const repo = new URL(GITHUB_REPO_URL).pathname.replace(/^\//, "");
    fetch(`https://api.github.com/repos/${repo}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { stargazers_count?: number } | null) => {
        if (cancelled || typeof d?.stargazers_count !== "number") return;
        setStars(d.stargazers_count);
        localStorage.setItem(STARS_KEY, JSON.stringify({ n: d.stargazers_count, at: Date.now() }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return stars;
}

const fmtStars = (n: number) => (n < 1000 ? String(n) : `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`);

function NavLink({
  tool,
  isActive,
  collapsed,
}: {
  tool: Tool;
  isActive: boolean;
  collapsed: boolean;
}) {
  const { i18n } = useLingui();
  const label = toolLabel(i18n, tool);

  return (
    <Link
      href={tool.href}
      title={collapsed ? label : undefined}
      className={cn(
        "flex shrink-0 items-center rounded-[8px] transition-colors duration-150",
        collapsed ? "mx-auto size-[38px] justify-center" : "h-[34px] gap-[10px] px-[10px]",
        isActive
          ? "bg-(--fs-accent-bg) text-(--fs-accent-text)"
          : "text-(--fs-text-2) hover:bg-(--fs-hover)",
      )}
    >
      <ToolIcon id={tool.iconId} strokeWidth={isActive ? 1.9 : 1.8} />
      <span
        className={cn(
          "flex-1 truncate whitespace-nowrap text-[13.5px]",
          isActive ? "font-semibold" : "font-medium",
          collapsed && "hidden",
        )}
      >
        {label}
      </span>
    </Link>
  );
}

function GroupTitle({ children, first, collapsed }: { children: React.ReactNode; first?: boolean; collapsed: boolean }) {
  if (collapsed) return first ? null : <div className="h-3" />;
  return (
    <div
      className={cn(
        "px-[10px] pb-[6px] text-[11px] font-semibold tracking-[0.07em] text-(--fs-muted-2)",
        first ? "pt-[6px]" : "pt-[18px]",
      )}
    >
      {children}
    </div>
  );
}

const segWrap = "flex rounded-[8px] bg-(--fs-chip) p-[2px]";
const segBtn = (on: boolean) =>
  cn(
    "flex h-7 cursor-pointer items-center justify-center rounded-[6px] border-none text-[12px]",
    on
      ? "bg-(--fs-card) font-semibold text-(--fs-text) shadow-(--fs-shadow-lay)"
      : "bg-transparent font-medium text-(--fs-muted)",
  );

export function Sidebar() {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const { locale, setLanguage } = useLanguage();
  const [collapsed, setCollapsed] = useLocalStorage("sidebar-collapsed", false);
  const { i18n } = useLingui();
  const stars = useGithubStars();

  // Server render and the pre-hydration client render can't know the
  // persisted theme yet, so both assume the app's `defaultTheme` ("dark")
  // until mounted — matching output avoids a hydration mismatch.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isDark = mounted ? resolvedTheme === "dark" : true;

  const langButtons = (
    <>
      <button
        type="button"
        onClick={() => setLanguage("tr")}
        aria-label={i18n._("sidebar.switch_tr")}
        title="Türkçe"
        className={cn(segBtn(locale === "tr"), collapsed ? "w-full" : "flex-1")}
      >
        TR
      </button>
      <button
        type="button"
        onClick={() => setLanguage("en")}
        aria-label={i18n._("sidebar.switch_en")}
        title="English"
        className={cn(segBtn(locale === "en"), collapsed ? "w-full" : "flex-1")}
      >
        EN
      </button>
    </>
  );

  const themeButtons = (
    <>
      <button
        type="button"
        onClick={() => setTheme("light")}
        aria-label={i18n._("sidebar.switch_light")}
        title={i18n._("sidebar.theme_light")}
        className={cn(segBtn(!isDark), "w-8", !isDark && "text-(--fs-sun)")}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      </button>
      <button
        type="button"
        onClick={() => setTheme("dark")}
        aria-label={i18n._("sidebar.switch_dark")}
        title={i18n._("sidebar.theme_dark")}
        className={cn(segBtn(isDark), "w-8", isDark && "text-(--fs-accent-text)")}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
        </svg>
      </button>
    </>
  );

  return (
    <aside
      className={cn(
        "fs-chrome sticky top-0 flex h-full shrink-0 flex-col border-r border-(--fs-chrome-border) bg-(--fs-card) text-(--fs-text) transition-[width] duration-150 ease-in-out",
        collapsed ? "w-[72px]" : "w-[248px]",
      )}
    >
      <div
        className={cn(
          "flex h-14 shrink-0 items-center gap-[10px] border-b border-(--fs-chrome-border)",
          collapsed ? "justify-center px-2" : "pl-[18px] pr-[14px]",
        )}
      >
        {!collapsed && (
          <>
            <LogoMark size={28} />
            <Wordmark className="flex-1 whitespace-nowrap text-[16px]" />
          </>
        )}
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={i18n._(collapsed ? "sidebar.expand" : "sidebar.collapse")}
          title={i18n._(collapsed ? "sidebar.expand" : "sidebar.collapse")}
          className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[7px] border-none bg-transparent text-(--fs-muted-2) hover:bg-(--fs-chip) hover:text-(--fs-text-2)"
        >
          <PanelIcon />
        </button>
      </div>

      <nav className="flex flex-1 flex-col gap-[2px] overflow-y-auto px-[10px] py-[14px]">
        {toolGroups.map((group, gi) => (
          <div key={group.title} className="contents">
            <GroupTitle first={gi === 0} collapsed={collapsed}>
              {translateGroupTitle(i18n, group.title)}
            </GroupTitle>
            {group.items.map((tool) => (
              <NavLink key={tool.href} tool={tool} isActive={pathname === tool.href} collapsed={collapsed} />
            ))}
          </div>
        ))}
      </nav>

      <div className="flex flex-col gap-[10px] border-t border-(--fs-chrome-border) p-3">
        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
          title={i18n._("sidebar.github_star_short")}
          className={cn(
            "flex items-center rounded-[10px] border border-(--fs-chrome-border) text-(--fs-text) hover:border-(--fs-chrome-border-hover) hover:bg-(--fs-chrome-hover)",
            collapsed ? "mx-auto size-10 justify-center" : "gap-[10px] px-3 py-[10px]",
          )}
        >
          <GithubIcon />
          {!collapsed && (
            <>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-semibold">{i18n._("sidebar.github_star_short")}</div>
                <div className="text-[11.5px] text-(--fs-muted-2)">{i18n._("sidebar.github_sub")}</div>
              </div>
              {stars !== null && (
                <div className="flex items-center gap-1 rounded-[6px] bg-(--fs-hover) px-[7px] py-[3px] text-[12px] font-semibold text-(--fs-text-2)">
                  <StarIcon size={11} />
                  {fmtStars(stars)}
                </div>
              )}
            </>
          )}
        </a>
        {collapsed ? (
          <>
            <div className={cn(segWrap, "flex-col gap-[2px]")}>{langButtons}</div>
            <div className={cn(segWrap, "flex-col items-center gap-[2px]")}>{themeButtons}</div>
          </>
        ) : (
          <div className="flex gap-2">
            <div className={cn(segWrap, "flex-1")}>{langButtons}</div>
            <div className={segWrap}>{themeButtons}</div>
          </div>
        )}
      </div>
    </aside>
  );
}
