import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({ title, className, children, ...props }: Omit<React.ComponentProps<"section">, "title"> & { title?: React.ReactNode }) {
  return (
    <section className={cn("mb-3 min-w-0 rounded-xl border border-t-4 border-border border-t-primary bg-card p-4", className)} {...props}>
      {title && <h2 className="mb-2 text-lg font-bold">{title}</h2>}
      {children}
    </section>
  );
}
