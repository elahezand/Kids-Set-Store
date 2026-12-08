"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { LuArrowRight, LuArrowUpRight, LuRuler } from "react-icons/lu";
import HeroImages, { HERO_SLIDES } from "@/components/template/main/index/hero/heroImages";
import { ROUTES } from "@/utils/constants";

export default function Hero() {
  const [active, setActive] = useState(0);
  const [shopLinkHovered, setShopLinkHovered] = useState(false);
  const [shopLinkFocused, setShopLinkFocused] = useState(false);
  const slide = HERO_SLIDES[active];

  useEffect(() => {
    if (shopLinkHovered || shopLinkFocused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => setActive((current) => (current + 1) % HERO_SLIDES.length), 6500);
    return () => window.clearTimeout(timer);
  }, [active, shopLinkHovered, shopLinkFocused]);

  return (
    <section aria-labelledby="hero-heading" className="w-full">
      <div className="relative isolate overflow-hidden bg-shop-canvas [--hero-photo-height:clamp(19rem,80vw,27rem)]">
        <div className="absolute inset-x-0 top-0 -z-10 h-(--hero-photo-height) md:inset-0 md:h-auto">
          <Image
            src="/images/banner/fitting-room-ivory.webp"
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover object-right md:object-fill"
          />
        </div>
        <div className="mx-auto grid max-w-[1440px] md:min-h-[720px] md:grid-cols-2">
          {/* Text content */}
          <div className="order-2 relative z-10 flex min-w-0 flex-col items-start justify-center self-center py-7 ps-4 pe-5 sm:py-9 sm:ps-6 sm:pe-8 md:order-1 md:ps-[clamp(1.25rem,2.5vw,2.75rem)]">
            <span className="mb-3 flex items-center gap-3 text-[10px] font-semibold tracking-[0.2em] text-shop-brown md:mb-5 md:tracking-[0.25em]">
              <span aria-hidden="true" className="h-px w-7 bg-shop-wood" />
              THE SET KIDS FITTING ROOM
            </span>

            <h1
              id="hero-heading"
              className="max-w-full font-serif text-[clamp(1.85rem,7.5vw,3.1rem)] leading-[1.16] font-bold tracking-[-0.03em] text-shop-brown md:text-[clamp(2.7rem,4.7vw,5rem)]"
            >
              Little looks.
              <br />
              Big moments.
            </h1>

            <p className="mt-4 max-w-[38ch] text-sm leading-6 text-shop-brown sm:text-base md:mt-5 md:max-w-[31ch] md:leading-7">
              Thoughtfully chosen styles for little personalities. Everyday comfort for growing kids.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 md:mt-8 md:gap-6">
              <Link
                href={`${ROUTES.products}?q=${encodeURIComponent(slide.search)}`}
                onMouseEnter={() => setShopLinkHovered(true)}
                onMouseLeave={() => setShopLinkHovered(false)}
                onFocus={() => setShopLinkFocused(true)}
                onBlur={() => setShopLinkFocused(false)}
                className="group inline-flex min-h-11 items-center gap-2 rounded-full bg-shop-curtain px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-shop-curtain md:gap-3 md:px-7 md:py-3.5"
              >
                {slide.shopLabel}
                <LuArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <div className="flex basis-full flex-wrap items-center gap-x-5 md:basis-auto md:gap-x-6">
                <a
                  href="#new-arrivals"
                  className="group inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-shop-brown underline-offset-4 hover:underline"
                >
                  New arrivals
                  <LuArrowUpRight
                    aria-hidden="true"
                    className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  />
                </a>

                <Link
                  href={ROUTES.sizeGuide}
                  className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-shop-brown underline-offset-4 hover:underline"
                >
                  <LuRuler aria-hidden="true" className="size-4" />
                  Size guide
                </Link>
              </div>
            </div>

            <div className="mt-10 hidden items-center gap-3 text-[10px] tracking-[0.18em] text-ink-800 md:flex">
              <span>NEW SEASON</span>
              <span className="h-px w-8 bg-ink-800/50" />
              <span>AGES 0–14</span>
            </div>
          </div>

          {/* Hero images */}
          <div className="order-1 h-(--hero-photo-height) min-w-0 border-b border-shop-wood/60 md:order-2 md:h-auto md:border-0">
            <HeroImages active={active} onSelect={setActive} />
          </div>
        </div>
      </div>
    </section>
  );
}
