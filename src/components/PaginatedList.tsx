import { ComponentProps, ReactNode, RefObject } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";

type RowProps = Omit<ComponentProps<typeof motion.div>, "id" | "key" | "children">;

type Props<T extends { id: number }> = {
  items: T[];
  idPrefix: string;
  hasMore: boolean;
  scrollRef: RefObject<HTMLElement | null>;
  sentinelRef: RefObject<HTMLDivElement | null>;
  renderItem: (item: T) => ReactNode;
  getItemProps?: (item: T) => RowProps;
  emptyMessage: ReactNode;
  className?: string;
};

export default function PaginatedList<T extends { id: number }>({
  items, idPrefix, hasMore, scrollRef, sentinelRef, renderItem, getItemProps, emptyMessage, className = "",
}: Props<T>) {

  return (
    <MotionConfig reducedMotion="user">
      <section
        ref={scrollRef}
        className={`scroll-glass relative flex-1 space-y-2 overflow-y-auto overflow-x-hidden px-4 ${className}`}
      >
        <AnimatePresence initial={false} mode="popLayout">
          {items.map((item) => (
            <motion.div
                key={item.id}
              layout="position"
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 48, scale: 0.92, transition: { duration: 0.18 } }}
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
              {...getItemProps?.(item)}
              id={`${idPrefix}-${item.id}`}
            >
              {renderItem(item)}
            </motion.div>
          ))}
        </AnimatePresence>

        {!hasMore && items.length === 0 && (
          <p className="pt-8 text-center text-sm text-cyan-200/50">{emptyMessage}</p>
        )}

        {hasMore && <div ref={sentinelRef} className="h-px" />}
      </section>
    </MotionConfig>
  );
}