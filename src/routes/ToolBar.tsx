// ToolBar.tsx
import type { ComponentProps } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils"; // created by shadcn init

/** Slim controls row under the NavBar. Put whatever you like inside. */
export function ToolBar({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={className}
      {...props}
    />
  );
}

type ToolButtonProps = Omit<ComponentProps<"button">, "children"> & {
  icon: LucideIcon;
  label: string;
  pressed?: boolean;
};

export function ToolButton({
  icon: Icon,
  label,
  pressed,
  className,
  ...props
}: ToolButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-pressed={pressed}
      className={cn(
        "cursor-pointer flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-cyan-300/60",
        pressed
          ? "bg-cyan-400/15 text-cyan-100"
          : "text-cyan-200/80 hover:bg-white/10 hover:text-cyan-100",
        className
      )}
      {...props}
    >
      <Icon size={14} strokeWidth={1.75} />
      {label}
    </button>
  );
}