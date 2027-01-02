import { useId, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Dictionary } from "@/services/dictionaries/api";

export default function DictionarySelect({
  dictionaries,
  value,
  onChange,
}: {
  dictionaries: Dictionary[];
  value: number | null;
  onChange: (id: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const current = dictionaries.find((d) => d.id === value);

  const openList = () => {
    setActive(Math.max(0, dictionaries.findIndex((d) => d.id === value)));
    setOpen(true);
  };

  const choose = (id: number) => {
    onChange(id);
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return openList();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => Math.min(Math.max(i + step, 0), dictionaries.length - 1));
    } else if (open && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      const d = dictionaries[active];
      if (d) choose(d.id);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div
      className="relative self-start mt-1"
      data-select-open={open || undefined}
      onMouseDown={(e) => e.preventDefault()}
    >
      <button
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        aria-label="Dictionary"
        onClick={(e) => {
          e.currentTarget.focus();
          if (open) setOpen(false);
          else openList();
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
       className={`flex w-28 cursor-pointer items-center justify-between gap-2 rounded-xl border
          px-3 py-1 text-sm text-cyan-100 transition-colors
          focus-visible:outline-2 focus-visible:outline-cyan-300/60 ${
            open
              ? "border-cyan-400/60 bg-cyan-400/20"
              : "border-cyan-400/30 bg-cyan-400/10 hover:bg-cyan-400/15"
          }`}
      >
        <span className={current ? "" : "text-white/40"}>
          {current?.title ?? "Choose a dictionary"}
        </span>
        <ChevronDown
          size={14}
          strokeWidth={2}
          className={`shrink-0 text-cyan-200/60 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label="Dictionary"
          className="absolute right-0 top-full z-50 mt-1 flex flex-col w-28 gap-0.5 rounded-xl border border-white/10 bg-slate-900 p-1.5 shadow-lg"
        >
          {dictionaries.map((d, i) => (
            <button
              key={d.id}
              id={`${listId}-${i}`}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={d.id === value}
              onMouseEnter={() => setActive(i)}
              onClick={() => choose(d.id)}
              className={`flex w-full cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-lg px-2.5 py-2
                text-left text-xs transition-colors ${
                  i === active ? "bg-white/10 text-cyan-100" : "text-cyan-200/80"
                }`}
            >
              {d.id === value ? <Check size={14} strokeWidth={2} /> : <span className="w-3.5" />}
              {d.title}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}