import type { ToolIconId } from "@/lib/tools";

const PATHS: Record<ToolIconId, React.ReactNode> = {
  "json-suite": (
    <>
      <path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1" />
      <path d="M16 21h1a2 2 0 0 0 2-2v-5a2 2 0 0 1 2-2 2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1" />
    </>
  ),
  "json-diff": (
    <>
      <circle cx="6" cy="6" r="2.5" />
      <circle cx="18" cy="18" r="2.5" />
      <path d="M6 8.5V15a3 3 0 0 0 3 3h6.5" />
      <path d="M18 15.5V9a3 3 0 0 0-3-3H8.5" />
    </>
  ),
  converters: (
    <>
      <path d="M4 8h15l-3-3" />
      <path d="M20 16H5l3 3" />
    </>
  ),
  "string-crypto": (
    <>
      <path d="M4 18 8.5 6 13 18" />
      <path d="M5.6 14h5.8" />
      <path d="M16 12.5a2.5 2.5 0 1 1 0 5.5 2.5 2.5 0 0 1 0-5.5zM18.5 12v6" />
    </>
  ),
  "diff-checker": <path d="M12 5v8M8 9h8M8 19h8" />,
  generators: (
    <>
      <path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
      <path d="M18.5 15l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" />
    </>
  ),
};

export function ToolIcon({ id, strokeWidth = 1.8 }: { id: ToolIconId; strokeWidth?: number }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
      aria-hidden="true"
    >
      {PATHS[id]}
    </svg>
  );
}
