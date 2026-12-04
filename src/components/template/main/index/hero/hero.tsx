import Image from "next/image";
import Link from "next/link";
import { LuArrowRight, LuArrowUpRight, LuRuler } from "react-icons/lu";
import HeroImages from "@/components/template/main/index/hero/heroImages";
import { ROUTES } from "@/utils/constants";

export default function Hero() {
  return (
    <section aria-labelledby="hero-heading" className="w-full">
      <div className="relative isolate overflow-hidden bg-shop-heading [--hero-photo-height:clamp(19rem,80vw,27rem)]">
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
          <div className="order-2 relative z-10 flex flex-col items-start justify-center self-center px-5 py-7 sm:px-8 sm:py-9 md:order-1 md:ps-[clamp(2rem,4vw,4rem)] md:pe-0">
            <span className="mb-3 flex items-center gap-3 text-[10px] font-semibold tracking-[0.2em] text-brand-700 md:mb-5 md:tracking-[0.25em]">
              <span aria-hidden="true" className="h-px w-7 bg-current" />
              LITTLE EVERYDAY STORIES
            </span>

            <h1
              id="hero-heading"
              className="font-serif text-[clamp(2.35rem,8vw,3.3rem)] leading-[1.04] font-bold tracking-[-0.055em] text-shop-brown [text-shadow:0_1px_0_#fff6e8] md:text-[clamp(2.9rem,5vw,5.3rem)]"
            >
              Little looks.
              <br />
              <span className="font-medium text-brand-700 italic">Big moments.</span>
            </h1>

            <p className="mt-4 max-w-[38ch] text-sm leading-6 text-shop-brown sm:text-base md:mt-5 md:max-w-[31ch] md:leading-7">
              Thoughtfully chosen styles for little personalities. Everyday comfort, made for growing up.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 md:mt-8 md:gap-6">
              <Link
                href={ROUTES.products}
                className="group inline-flex items-center gap-2 rounded-full bg-brand-800 px-4 py-3 text-sm font-medium text-white shadow-sm transition duration-300 hover:-translate-y-0.5 hover:bg-brand-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-700 md:gap-3 md:px-7 md:py-3.5"
              >
                Shop collection
                <LuArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-1" />
              </Link>

              <a
                href="#new-arrivals"
                className="group inline-flex items-center gap-1.5 text-sm font-medium text-ink-950 transition-colors hover:text-brand-800"
              >
                New arrivals
                <LuArrowUpRight
                  aria-hidden="true"
                  className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </a>

              <Link
                href={ROUTES.sizeGuide}
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-ink-950 underline underline-offset-4 hover:text-brand-800"
              >
                <LuRuler aria-hidden="true" className="size-4" />
                Size guide
              </Link>
            </div>

            <div className="mt-10 hidden items-center gap-3 text-[10px] tracking-[0.18em] text-ink-800 md:flex">
              <span>NEW SEASON</span>
              <span className="h-px w-8 bg-ink-800/50" />
              <span>AGES 0–14</span>
            </div>
          </div>

          {/* Hero images */}
          <div className="order-1 h-(--hero-photo-height) min-w-0 md:order-2 md:h-auto">
            <HeroImages />
          </div>
        </div>
      </div>
    </section>
  );
}
