import type { ReactNode } from "react";

/** Title block shared by the secondary pages, so every page starts the same way. */
export default function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="space-y-2">
      <h1 className="text-3xl font-semibold tracking-tight text-balance">{title}</h1>
      {children && <p className="max-w-2xl text-base leading-relaxed text-pretty text-muted-foreground">{children}</p>}
    </header>
  );
}
