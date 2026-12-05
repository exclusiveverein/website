import * as React from "react";
import { cn } from "@/lib/utils";

export const inputClass = "h-11 max-w-full border-b-2 border-border bg-foreground/[.04] px-3 text-base outline-none focus:border-primary";
export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(inputClass, className)} {...props} />;
}
