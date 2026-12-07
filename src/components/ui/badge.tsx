import * as React from "react";
import { cn } from "../../lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "secondary" | "destructive" | "outline" | "success" | "warning" | "primary";
}

const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = "default", ...props }, ref) => {
    const variants = {
      default: "bg-white/10 text-white border border-white/10",
      secondary: "bg-white/5 text-white border border-white/10",
      destructive: "bg-red-500/20 text-red-400 border border-red-500/30",
      outline: "border border-white/20 bg-transparent",
      success: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30",
      warning: "bg-amber-500/20 text-amber-400 border border-amber-500/30",
      primary: "bg-primary/20 text-primary border border-primary/30",
    };

    return (
      <span
        ref={ref}
        className={cn(
          "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors",
          variants[variant],
          className
        )}
        {...props}
      />
    );
  }
);
Badge.displayName = "Badge";

export { Badge };