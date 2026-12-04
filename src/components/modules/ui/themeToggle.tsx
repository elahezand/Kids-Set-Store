"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IoMoon, IoSunny } from "react-icons/io5";
import SiteLogo from "./siteLogo";

export default function ThemeToggle({ animate = false }: { animate?: boolean }) {
  const [isDark, setIsDark] = useState(false);
  const [transition, setTransition] = useState<"cover" | "reveal" | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setIsDark(root.classList.contains("dark"));
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    sync();
    return () => {
      observer.disconnect();
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  const applyTheme = (next: boolean) => {
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {}
  };

  const toggleTheme = () => {
    if (timer.current !== null) return;
    const next = !document.documentElement.classList.contains("dark");
    if (!animate) {
      applyTheme(next);
      return;
    }

    setTransition("cover");
    timer.current = window.setTimeout(() => {
      applyTheme(next);
      setTransition("reveal");
      timer.current = window.setTimeout(() => {
        setTransition(null);
        timer.current = null;
      }, 240);
    }, 420);
  };

  return (
    <>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Dark mode"
        aria-pressed={isDark}
        aria-disabled={transition !== null}
        title={isDark ? "Switch to light mode" : "Switch to dark mode"}
        className="relative flex h-7 w-[52px] shrink-0 items-center rounded-full bg-black/15 px-1 transition-colors duration-300 dark:bg-white/20"
      >
        <span
          className={`flex h-5 w-5 items-center justify-center rounded-full bg-white text-sun-500 shadow transition-transform duration-300 ${isDark ? "translate-x-[24px]" : "translate-x-0"}`}
        >
          {isDark ? <IoMoon className="text-xs" /> : <IoSunny className="text-xs" />}
        </span>
      </button>
      {transition &&
        createPortal(
          <div
            aria-hidden="true"
            className={`theme-transition fixed inset-0 z-[20000] grid place-items-center bg-shop-canvas dark:bg-ink-950 ${transition === "reveal" ? "theme-transition-reveal" : ""}`}
          >
            <SiteLogo markOnly className="text-6xl sm:text-7xl" />
          </div>,
          document.body
        )}
    </>
  );
}
