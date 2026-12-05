import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({ title, className, children, ...props }: Omit<React.ComponentProps<"section">, "title"> & { title?: React.ReactNode }) {
  return (
    <section className={cn("kante mb-4 min-w-0 bg-card p-5", className)} {...props}>
      {title && <h2 className="breit mb-3 text-lg">{title}</h2>}
      {children}
    </section>
  );
}
