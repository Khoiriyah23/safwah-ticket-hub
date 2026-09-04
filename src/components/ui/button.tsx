import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium cursor-pointer transition-[transform,background-color,border-color,color,box-shadow] duration-[var(--motion-fast)] ease-[var(--ease-standard)] hover:-translate-y-0.5 active:translate-y-0 active:duration-[var(--motion-instant)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-purple focus-visible:ring-offset-2 focus-visible:ring-offset-paper disabled:pointer-events-none disabled:opacity-50 disabled:hover:translate-y-0 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // Primary CTA — Brand Purple
        default:
          "bg-brand-purple text-white shadow-purple hover:bg-purple-500 active:translate-y-px active:shadow-xs",
        // Secondary — light purple/navy tint, not a solid fill
        secondary:
          "bg-navy-050 text-navy-900 hover:bg-purple-050",
        // Outline — hairline border, purple on hover
        outline:
          "border border-[--hairline-strong] bg-transparent text-navy-900 hover:border-brand-purple hover:bg-purple-050",
        // Ghost
        ghost:
          "bg-transparent text-navy-900 hover:bg-navy-050",
        // Sage (RSVP / free actions)
        sage:
          "bg-sage text-white shadow-sm hover:bg-sage/90 active:translate-y-px",
        // Destructive — ember, scoped to this role only per brand decision
        destructive:
          "bg-ember text-white shadow-sm hover:bg-ember/90 active:translate-y-px",
        // On-gradient — for buttons sitting on a purple/gold gradient background
        onGradient:
          "bg-white/95 text-navy-900 shadow-sm hover:bg-white",
        link: "text-navy-900 underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 px-5 py-2",
        sm: "h-9 rounded-lg px-3 text-xs",
        lg: "h-[52px] rounded-xl px-7 text-base",
        icon: "h-11 w-11",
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