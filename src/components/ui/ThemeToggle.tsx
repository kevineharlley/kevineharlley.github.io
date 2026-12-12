"use client";

import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};

// Binary "bit" register switch for full dark/light theme selection (0 = dark, 1 = light).
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  // Inert placeholder matching exact dimensions prevents layout shift prior to client mount.
  if (!mounted) {
    return (
      <div
        aria-hidden="true"
        className="w-16 h-8 rounded-full border border-quaternary/25 bg-quaternary/5"
      />
    );
  }

  const isLight = resolvedTheme === "light";

  return (
    <button
      type="button"
      onClick={() => setTheme(isLight ? "dark" : "light")}
      role="switch"
      aria-checked={isLight}
      aria-label={isLight ? "Switch to dark theme" : "Switch to light theme"}
      className="relative w-16 h-8 rounded-full border border-border-subtle bg-surface-inset/70 font-mono text-xs text-fg-strong hover:border-primary transition-colors duration-200 cursor-pointer"
    >
      <span
        aria-hidden="true"
        className={`absolute left-2 top-1/2 -translate-y-1/2 ${!isLight ? "opacity-100" : "opacity-45"}`}
      >
        0
      </span>
      <span
        aria-hidden="true"
        className={`absolute right-2 top-1/2 -translate-y-1/2 ${isLight ? "opacity-100" : "opacity-45"}`}
      >
        1
      </span>
      <span
        aria-hidden="true"
        className={`absolute top-0.5 left-0.5 w-6.5 h-6.5 rounded-full bg-primary transition-transform duration-200 ${
          isLight ? "translate-x-8" : "translate-x-0"
        }`}
      />
    </button>
  );
}
