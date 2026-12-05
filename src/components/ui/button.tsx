import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva("kante kante-s inline-flex cursor-pointer items-center justify-center whitespace-nowrap font-semibold transition-[filter,background-color] disabled:cursor-not-allowed disabled:opacity-50", {
  variants: {
    variant: {
      default: "brand text-white hover:brightness-110",
      outline: "bg-foreground/[.06] hover:bg-foreground/[.12]",
    },
    size: { default: "h-11 px-5", sm: "h-9 px-3.5 text-sm" },
  },
  defaultVariants: { variant: "default", size: "default" },
});

export function Button({ className, variant, size, asChild, ...props }: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
