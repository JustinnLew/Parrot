import { AnimatePresence, motion } from "motion/react";
import { FolderPlus, X } from "lucide-react";

export default function SelectionBar({
  count,
  onAddToDeck,
  onClear,
}: {
  count: number;
  onAddToDeck: () => void;
  onClear: () => void;
}) {
  return (
    <AnimatePresence>
      {count > 0 && (
        <motion.div
          key="selection-bar"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24, transition: { duration: 0.15 } }}
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
          className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex justify-center px-4"
        >
          <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-purple-300/80 bg-blue-950/70 py-1.5 pl-4 pr-1.5 text-sm text-white shadow-lg backdrop-blur-xl">
            <span className="mr-2 tabular-nums">{count} selected</span>
            <button
              type="button"
              onClick={onAddToDeck}
              className="flex items-center gap-1.5 rounded-xl bg-cyan-400/20 px-3 py-1.5 text-white transition-colors hover:bg-cyan-400/30 focus-visible:outline-2 focus-visible:outline-cyan-300/60"
            >
              <FolderPlus size={14} strokeWidth={1.75} />
              Add to deck
            </button>
            <button
              type="button"
              onClick={onClear}
              aria-label="Clear selection"
              title="Clear selection"
              className="rounded-xl p-1.5 text-cyan-200/50 transition-colors hover:bg-white/10 hover:text-cyan-100 focus-visible:outline-2 focus-visible:outline-cyan-300/60"
            >
              <X size={14} strokeWidth={1.75} />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}