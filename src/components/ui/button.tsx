import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium cursor-pointer transition-[transform,background-color,border-color,color,box-shadow] duration-[var(--motion-base)] ease-[var(--ease-standard)] hover:-translate-y-0.5 active:translate-y-0 active:duration-[var(--motion-instant)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-paper disabled:pointer-events-none disabled:opacity-50 disabled:hover:translate-y-0 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",  {
    variants: {
      variant: {
                // Primary CTA — Brand Purple
        default:
          "bg-brand-purple text-white shadow-sm hover:bg-brand-purple/90 active:translate-y-px",
          // Secondary — Ink
        secondary:
          "bg-ink text-paper shadow-sm hover:bg-ink/90 active:translate-y-px",
        // Outline — Ink border
        outline:
          "border border-ink/20 bg-transparent text-ink hover:bg-ink hover:text-paper",
        // Ghost
        ghost:
          "bg-transparent text-ink hover:bg-ink/5",
        // Sage (RSVP / free actions)
        sage:
          "bg-sage text-white shadow-sm hover:bg-sage/90 active:translate-y-px",
        destructive:
          "bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
        link: "text-ink underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-5 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-12 rounded-xl px-7 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
