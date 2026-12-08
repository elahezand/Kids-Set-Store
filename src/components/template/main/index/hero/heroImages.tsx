"use client";

import Image from "next/image";
import styles from "./heroImages.module.css";

export const HERO_SLIDES = [
  {
    src: "/images/banner/banner-3-autumn-duo.webp",
    alt: "Two children wearing a floral dress and a striped tee with shorts",
    caption: "Sunny days, little adventures",
    shopLabel: "Shop summer styles",
    search: "summer",
  },
  {
    src: "/images/banner/banner-1-kids-lineup.webp",
    alt: "Four children wearing knitwear, a hoodie and jackets",
    caption: "Cozy layers for chilly days",
    shopLabel: "Shop cozy layers",
    search: "hoodie",
  },
  {
    src: "/images/banner/banner-2-girls-summer.webp",
    alt: "Two children wearing winter jackets, jeans and boots",
    caption: "Warm coats, little boots",
    shopLabel: "Shop warm jackets",
    search: "jacket",
  },
];

export default function HeroImages({ active, onSelect }: { active: number; onSelect: (index: number) => void }) {
  return (
    <>
      <div className="relative h-full overflow-hidden">
        {/* Images */}
        {HERO_SLIDES.map((slide, index) => (
          <div
            key={slide.src}
            aria-hidden={index !== active}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out motion-reduce:transition-none ${
              index === active ? "opacity-100" : "pointer-events-none opacity-0"
            }`}
          >
            <Image
              src={slide.src}
              alt={slide.alt}
              fill
              priority={index === 0}
              sizes="(min-width: 768px) 55vw, 100vw"
              className="-translate-x-8 translate-y-2 object-contain object-bottom px-9 pt-15 pb-5 md:-translate-x-14 md:translate-y-3 md:px-10 md:pt-[18%] md:pb-[2%] lg:-translate-x-20 lg:px-14"
            />
          </div>
        ))}

        {/* Slider navigation */}
        <div className="absolute inset-x-0 bottom-0 z-20 flex justify-center md:inset-x-auto md:right-8 md:bottom-3">
          {HERO_SLIDES.map((slide, index) => (
            <button
              key={slide.src}
              type="button"
              onClick={() => onSelect(index)}
              aria-label={`Show slide ${index + 1}`}
              aria-pressed={active === index}
              className="group grid h-8 min-w-8 place-items-center px-1 focus-visible:outline-2 focus-visible:outline-brand-800"
            >
              <span
                aria-hidden="true"
                className={`h-1 rounded-full transition-all duration-500 ${
                  active === index ? "w-8 bg-brand-800" : "w-3 bg-ink-950/50 group-hover:bg-brand-700"
                }`}
              />
            </button>
          ))}
        </div>
      </div>
      <div className={styles.mirrorCaption}>
        <span key={HERO_SLIDES[active].src} className={styles.ink}>
          {HERO_SLIDES[active].caption}
        </span>
      </div>
    </>
  );
}
