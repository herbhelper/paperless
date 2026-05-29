import { cn } from "@/lib/utils";
import { type ButtonHTMLAttributes, forwardRef } from "react";

const variants = {
  default: "bg-primary text-primary-foreground hover:bg-primary-glow shadow-sm hover:shadow-md hover:-translate-y-px",
  accent: "bg-accent-gradient text-accent-foreground hover:shadow-[0_0_0_1px_hsl(189_57%_58%/0.4),0_12px_40px_-8px_hsl(189_57%_58%/0.4)] font-semibold hover:-translate-y-px",
  outline: "border border-border bg-card/70 backdrop-blur hover:bg-card hover:border-foreground/30",
  ghost: "hover:bg-secondary hover:text-foreground",
  destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
} as const;

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants };

export const Button = forwardRef<HTMLButtonElement, Props>(
  ({ className, variant = "default", ...props }, ref) => (
    <button
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        "disabled:pointer-events-none disabled:opacity-50 h-9 px-4",
        variants[variant],
        className,
      )}
      {...props}
    />
  ),
);
Button.displayName = "Button";
