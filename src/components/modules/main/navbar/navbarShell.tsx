"use client";

import { useEffect, useState, type ReactNode } from "react";

const SCROLL_THRESHOLD = 24;

export default function NavbarShell({ children }: { children: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setScrolled(window.scrollY > SCROLL_THRESHOLD);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <nav
      data-scrolled={scrolled}
      className={`fixed inset-x-0 top-0 z-[9999] mx-auto h-[72px] border-b border-brand-100 bg-shop-surface text-shop-brown transition-shadow dark:border-white/10 dark:bg-ink-950 dark:text-white ${
        scrolled ? "shadow-card" : ""
      }`}
    >
      {children}
    </nav>
  );
}
