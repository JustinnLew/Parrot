import { useState } from "react";

export interface ExtraOption {
    key: string;
    label: string;
    /** Shown instead of `label` while `onSelect` is pending. */
    busyLabel?: string;
    /** Receives the trimmed query. The query is cleared once it resolves. */
    onSelect: (query: string) => void | Promise<void>;
}

export interface SearchBarProps<T> {
    items: T[];
    getKey: (item: T) => string | number;
    /** Text that is searched and shown as the primary label. */
    getText: (item: T) => string;
    onSelect: (item: T) => void;
    /** Called with the trimmed query; return [] to show no extra options. */
    extraOptions?: (query: string) => ExtraOption[];
    placeholder?: string;
    maxResults?: number;
}

export default function SearchBar<T>({
    items,
    getKey,
    getText,
    onSelect,
    extraOptions,
    placeholder = "Search...",
    maxResults = 8,
}: SearchBarProps<T>) {
    const [query, setQuery] = useState("");
    const [active, setActive] = useState(0);
    const [busyKey, setBusyKey] = useState<string | null>(null);
    const trimmed = query.trim();

    const extras: ExtraOption[] = trimmed ? (extraOptions?.(trimmed) ?? []) : [];

    const matches: T[] = [];
    if (trimmed) {
        const q = trimmed.toLowerCase();
        for (const item of items) {
            if (getText(item).toLowerCase().includes(q)) {
                matches.push(item);
                if (matches.length >= maxResults) break;
            }
        }
    }

    // Extras come first, then matches.
    const total = extras.length + matches.length;

    async function runExtra(option: ExtraOption) {
        if (busyKey) return;
        setBusyKey(option.key);
        try {
            await option.onSelect(trimmed);
            setQuery("");
        } finally {
            setBusyKey(null);
        }
    }

    function choose(index: number) {
        if (index < extras.length) return runExtra(extras[index]);
        const matchIndex = index - extras.length;
        if (matchIndex < matches.length) {
            onSelect(matches[matchIndex]);
            setQuery("");
        }
    }

    function onKeyDown(e: React.KeyboardEvent) {
        if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => (a + 1) % total);
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => (a - 1 + total) % total);
        } else if (e.key === "Enter") {
            choose(active);
        } else if (e.key === "Escape") {
            setQuery("");
        }
    }

    return (
        <div className="flex px-5 mt-1 mb-3 flex-col">
            <input
                type="text"
                value={query}
                className="flex-1 border border-white/40 focus:border-purple-400/70
                ring-0 focus:ring focus:ring-purple-400/30 transition-all duration-200
                rounded-md py-1.5 px-1.5 text-sm focus:outline-hidden"
                placeholder={placeholder}
                onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                }}
                onKeyDown={onKeyDown}
            />
            {trimmed !== "" && total > 0 && (
                <div className="mt-1 max-h-64 overflow-y-auto rounded-md border border-white/20">
                    {extras.map((opt, i) => (
                        <SearchOption
                            key={opt.key}
                            active={active === i}
                            onHover={() => setActive(i)}
                            onClick={() => choose(i)}
                            primary={
                                busyKey === opt.key
                                    ? (opt.busyLabel ?? opt.label)
                                    : opt.label
                            }
                        />
                    ))}
                    {matches.map((item, i) => {
                        const index = extras.length + i;
                        return (
                            <SearchOption
                                key={getKey(item)}
                                active={active === index}
                                onHover={() => setActive(index)}
                                onClick={() => choose(index)}
                                primary={getText(item)}
                            />
                        );
                    })}
                </div>
            )}
            <hr className="border-b border-y-0 border-white/30 pb-2 mb-1 mt-2" />
        </div>
    );
}

function SearchOption({
    primary,
    secondary,
    active,
    onHover,
    onClick,
}: {
    primary: string;
    secondary?: string;
    active: boolean;
    onHover: () => void;
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            onMouseEnter={onHover}
            onClick={onClick}
            className={`flex w-full items-center justify-between gap-3 px-2 py-1.5 text-left text-sm ${
                active ? "bg-white/10" : ""
            }`}
        >
            <span className="truncate">{primary}</span>
            {secondary && <span className="truncate opacity-60">{secondary}</span>}
        </button>
    );
}