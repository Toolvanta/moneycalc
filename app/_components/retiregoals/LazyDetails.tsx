"use client";

import { useState, type ReactNode } from "react";

/** A disclosure panel whose content mounts only once opened, so a React.lazy child loads on demand. */
export function LazyDetails({ summary, children }: { summary: string; children: () => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="rg-fieldset rg-lazy" onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary>{summary}</summary>
      {open && children()}
    </details>
  );
}
