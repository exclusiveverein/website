import * as React from "react";
import { cn } from "@/lib/utils";

export const inputClass = "h-10 max-w-full rounded-md border border-border bg-background px-3";
export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(inputClass, className)} {...props} />;
}
