"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-campo text-sm font-medium transition-colors disabled:cursor-not-allowed [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "primary",
        accent: "primary",
        destructive: "bg-atraso text-sobre-campus",
        outline: "border border-linha text-campus hover:border-campus",
        secondary: "bg-folha text-tinta",
        glass: "border border-linha text-campus hover:border-campus",
        ghost: "text-campus hover:bg-folha",
        link: "action",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 px-3 text-xs rounded-lg",
        lg: "h-11 px-5 text-sm rounded-xl",
        icon: "h-9 w-9 rounded-xl",
        "icon-sm": "h-8 w-8 rounded-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const ForwardButton = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement>>(({ className, ...props }, ref) => {
  return <button className={className} ref={ref} {...props} />;
});
ForwardButton.displayName = "ForwardButton";

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? ForwardButton : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
