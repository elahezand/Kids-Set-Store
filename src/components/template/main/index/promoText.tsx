import Link from "next/link";
import { PiBackpack, PiDress, PiHoodie, PiPants, PiSneaker, PiTShirt } from "react-icons/pi";
import { ROUTES } from "@/utils/constants";

const items = [
  { icon: PiTShirt, label: "T-shirts", q: "shirt" },
  { icon: PiDress, label: "Dresses", q: "dress" },
  { icon: PiHoodie, label: "Hoodies", q: "hoodie" },
  { icon: PiPants, label: "Pants", q: "pants" },
  { icon: PiSneaker, label: "Shoes", q: "shoe" },
  { icon: PiBackpack, label: "Bags", q: "bag" },
];

const marqueeWords = ["Hoodies", "Denim", "Dresses", "Jackets", "Shoes", "Knitwear", "Basics", "Accessories"];

export default function PromoText() {
  return (
    <section
      aria-labelledby="promo-heading"
      className="full-bleed section-y relative isolate overflow-hidden bg-ink-900 pb-0 text-shop-cream dark:bg-ink-950"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_12%_0%,var(--color-brand-800),transparent_60%),radial-gradient(ellipse_at_100%_100%,var(--color-ink-700),transparent_60%)] dark:opacity-70"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle,var(--color-shop-cream)_1px,transparent_1.5px)] bg-size-[22px_22px] opacity-20 [mask-image:radial-gradient(ellipse_at_center,black,transparent_78%)]"
      />
      <div className="home-container relative grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div data-aos="fade-right">
          <h2
            id="promo-heading"
            className="max-w-[16ch] font-shabnam-bold text-3xl leading-tight text-white sm:text-4xl lg:text-5xl dark:text-shop-cream"
          >
            Dress your little ones beautifully, every day.
          </h2>

          <p className="mt-4 max-w-[46ch] text-base leading-7 text-shop-cream/85 sm:text-lg">
            Comfortable, durable and playful clothing for kids - picked by parents, tested by children, and priced so a
            growth spurt is never a problem.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link href={ROUTES.products} className="btn btn-lg btn-primary rounded-full px-7">
              Shop the collection
            </Link>
            <Link
              href={ROUTES.contact}
              className="btn btn-lg rounded-full border border-shop-cream/50 bg-transparent px-7 text-shop-cream transition-colors hover:bg-shop-cream hover:text-ink-900 focus-visible:ring-brand-300"
            >
              Contact us
            </Link>
          </div>
        </div>

        <div data-aos="fade-left">
          <p className="mb-4 text-base font-semibold">Shop by item</p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {items.map(({ icon: Icon, label, q }) => (
              <li key={label}>
                <Link
                  href={`/products?q=${encodeURIComponent(q)}`}
                  className="group flex flex-col items-center gap-3 rounded-2xl bg-shop-surface px-4 py-5 text-center transition-colors hover:bg-shop-canvas dark:bg-ink-900 dark:hover:bg-ink-800"
                >
                  <span className="flex size-14 items-center justify-center rounded-full bg-brand-100 text-brand-700 transition-colors group-hover:bg-brand-700 group-hover:text-shop-cream dark:bg-brand-800 dark:text-shop-cream dark:group-hover:bg-brand-700">
                    <Icon className="size-7" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-bold text-text-dark dark:text-gray-100 sm:text-base">{label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="relative mt-12 flex overflow-hidden border-t border-shop-cream/20 py-5 text-shop-cream">
        <ul className="marquee-track flex shrink-0 items-center gap-10 pr-10 text-lg font-semibold tracking-wide sm:text-xl">
          {[...marqueeWords, ...marqueeWords].map((word, i) => (
            <li key={`${word}-${i}`} className="flex shrink-0 items-center gap-10 whitespace-nowrap">
              {word}
              <span aria-hidden="true" className="size-1.5 rounded-full bg-brand-300" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
