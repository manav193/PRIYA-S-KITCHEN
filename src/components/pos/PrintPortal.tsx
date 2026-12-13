"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Mounts printable 80mm thermal slip content directly onto `#pos-print-root`
 * under `document.body` so `@media print` isolates the receipt cleanly with
 * zero modal scroll clipping or background ink.
 */
export default function PrintPortal({ children }: { children: ReactNode }) {
  const [container, setContainer] = useState<HTMLElement | null>(null);

  useEffect(() => {
    let el = document.getElementById("pos-print-root");
    if (!el) {
      el = document.createElement("div");
      el.id = "pos-print-root";
      document.body.appendChild(el);
    }
    setContainer(el);
  }, []);

  if (!container) return null;
  return createPortal(children, container);
}
