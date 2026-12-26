"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./icons";

/**
 * The site's main button. After React Bits "SpecularButton" (its light follows the pointer), without its
 * canvas and its own clock: at rest the light is --sun, the same light that crosses the scene behind it.
 */
export function PillLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="pill"
      onPointerMove={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--spot", String((e.clientX - box.left) / box.width));
      }}
      onPointerLeave={(e) => e.currentTarget.style.removeProperty("--spot")}
    >
      <span>{children}</span>
      <span className="pill-end"><Icon name="arrow" /></span>
    </Link>
  );
}
