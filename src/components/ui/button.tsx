import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold cursor-pointer select-none transition-[transform,background-color,border-color,box-shadow,color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.955] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:stroke-[1.75]",
  {
    variants: {
      variant: {
        default:
          "luxury-sheen bg-gradient-to-br from-emerald-600 via-primary to-teal-600 text-primary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_5px_16px_-4px_rgba(5,150,105,0.48)] hover:-translate-y-0.5 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.44),0_12px_26px_-6px_rgba(5,150,105,0.52),0_0_0_3px_rgba(16,185,129,0.14)] active:translate-y-0 active:shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_2px_8px_-2px_rgba(5,150,105,0.38)]",
        luxury:
          "luxury-sheen border border-amber-200/45 bg-[linear-gradient(135deg,#047857_0%,#059669_45%,#0d9488_85%,#0f766e_100%)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_8px_24px_-6px_rgba(5,150,105,0.58),0_4px_14px_-6px_rgba(217,119,6,0.34)] hover:-translate-y-0.5 hover:border-amber-200/75 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_14px_30px_-6px_rgba(5,150,105,0.62),0_0_0_3px_rgba(16,185,129,0.2)] active:translate-y-0",
        destructive:
          "luxury-sheen bg-gradient-to-br from-rose-600 to-destructive text-destructive-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_4px_14px_-4px_rgba(220,38,38,0.42)] hover:-translate-y-0.5 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.36),0_10px_22px_-6px_rgba(220,38,38,0.46),0_0_0_3px_rgba(220,38,38,0.12)] active:translate-y-0",
        outline:
          "border border-border bg-card text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_1px_3px_rgba(15,23,42,0.04)] hover:border-primary/45 hover:bg-accent/60 hover:text-accent-foreground hover:-translate-y-0.5 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_8px_20px_-8px_rgba(5,150,105,0.25),0_0_0_2px_rgba(16,185,129,0.08)] active:translate-y-0 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]",
        secondary:
          "bg-secondary text-secondary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] hover:bg-secondary/85 hover:-translate-y-0.5 hover:shadow-[0_6px_16px_-6px_rgba(5,150,105,0.2)] active:translate-y-0",
        ghost:
          "hover:bg-accent/65 hover:text-accent-foreground hover:shadow-[0_2px_10px_-4px_rgba(5,150,105,0.18)]",
        link: "text-primary underline-offset-4 hover:underline active:scale-100",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-10 rounded-xl px-6",
        icon: "h-9 w-9",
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
