import { useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";

export const LANGUAGES = [
  { code: "en", label: "English", native: "English" },
  { code: "zh", label: "Chinese", native: "中文" },
  { code: "ko", label: "Korean", native: "한국어" },
] as const;

export type LanguageCode = (typeof LANGUAGES)[number]["code"];

export default function LanguageSelect({
  id,
  label,
  value,
  onChange,
  disabledCode,
  placeholder = "Select…",
  className = "",
}: {
  id?: string;
  label?: string;
  value: string;
  onChange: (code: LanguageCode) => void;
  disabledCode?: string;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const current = LANGUAGES.find((l) => l.code === value);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? LANGUAGES.filter((l) =>
        [l.label, l.code, l.native].some((s) => s.toLowerCase().includes(q))
      )
    : LANGUAGES;

  const openList = () => {
    setQuery("");
    setActive(Math.max(0, LANGUAGES.findIndex((l) => l.code === value)));
    setOpen(true);
  };

  const choose = (code: LanguageCode) => {
    if (code === disabledCode) return;
    onChange(code);
    setOpen(false);
  };

  const onInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const l = filtered[active];
      if (l) choose(l.code);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div
      className={`relative ${className}`}
      data-select-open={open || undefined}
      onMouseDown={(e) => {
        if (e.target !== inputRef.current) e.preventDefault();
      }}
    >
      <button
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        title={label}
        onClick={() => (open ? setOpen(false) : openList())}
        className={`flex w-full items-center justify-between gap-1 rounded-lg px-2 py-1 text-xs transition-colors
          focus-visible:outline-2 focus-visible:outline-cyan-300/60 ${
          open ? "bg-cyan-400/15 text-cyan-100" : "text-cyan-100 hover:bg-white/6"
        }`}
      >
        <span className={current ? "" : "text-white/30"}>{current?.native ?? placeholder}</span>
        <ChevronDown
          size={12}
          strokeWidth={1.75}
          className={`shrink-0 text-cyan-200/60 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-50 mt-1 min-w-32 rounded-xl border border-white/10 bg-slate-900 p-1.5 shadow-lg">
          <div className="flex items-center gap-2 border-b border-white/10 px-2.5 pb-2 pt-1.5">
            <Search size={14} strokeWidth={1.75} className="shrink-0 text-cyan-200/50" />
            <input
              ref={inputRef}
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={onInputKeyDown}
              onBlur={() => setOpen(false)}
              placeholder="Search…"
              aria-label={label ? `Search ${label.toLowerCase()}` : "Search languages"}
              autoComplete="off"
              className="w-full bg-transparent text-xs text-white placeholder:text-white/30 focus:outline-none"
            />
          </div>

          <div role="listbox" aria-label={label} className="flex flex-col gap-0.5 pt-1.5">
            {filtered.length === 0 && (
              <p className="px-2.5 py-3 text-xs text-white/40">No language found.</p>
            )}
            {filtered.map((l, i) => {
              const selected = l.code === value;
              const disabled = l.code === disabledCode;
              return (
                <button
                  key={l.code}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  aria-label={l.label}
                  disabled={disabled}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(l.code)}
                  className={`flex w-full items-center gap-2.5 whitespace-nowrap rounded-lg px-2.5 py-2
                    text-left text-xs transition-colors ${
                    i === active ? "bg-white/10 text-cyan-100" : "text-cyan-200/80"
                  } ${disabled ? "cursor-not-allowed opacity-40" : "cursor-pointer"}`}
                >
                  {selected ? <Check size={14} strokeWidth={2} /> : <span />}
                  {l.native}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}