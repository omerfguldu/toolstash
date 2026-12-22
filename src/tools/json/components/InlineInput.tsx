import { useEffect, useRef, useState } from "react";

interface Props {
  label: string;
  initial: string;
  /** byKey says Enter or Escape closed the field, so focus has to be put somewhere */
  onCommit: (value: string, byKey: boolean) => void;
  onCancel: (byKey: boolean) => void;
}

/** A field that takes the place of a key or value in the tree */
export function InlineInput({ label, initial, onCommit, onCancel }: Props) {
  const [value, setValue] = useState(initial);
  const input = useRef<HTMLInputElement>(null);
  // Enter and Escape remove the field, which also blurs it
  const settled = useRef(false);

  useEffect(() => {
    // A menu that opened this field hands focus back one frame after closing
    const timer = setTimeout(() => input.current?.select(), 30);
    input.current?.focus();
    return () => clearTimeout(timer);
  }, []);

  const settle = (keep: boolean, byKey: boolean) => {
    if (settled.current) return;
    settled.current = true;
    if (keep && value !== initial) onCommit(value, byKey);
    else onCancel(byKey);
  };

  return (
    <input
      ref={input}
      aria-label={label}
      value={value}
      size={Math.min(60, Math.max(6, value.length + 1))}
      autoComplete="off"
      autoCapitalize="off"
      spellCheck={false}
      onChange={(event) => setValue(event.target.value)}
      onBlur={() => settle(true, false)}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        settle(event.key === "Enter", true);
      }}
      className="h-6 rounded-sm border border-hairline-strong bg-surface px-1 type-code text-ink max-md:h-10"
    />
  );
}
