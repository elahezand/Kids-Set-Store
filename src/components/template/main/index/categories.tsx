import Link from "next/link";
import { LuArrowUpRight } from "react-icons/lu";
import { PiCoatHanger, PiSneakerFill } from "react-icons/pi";
import SectionHeader from "@/components/modules/main/sectionHeader";
import { ROUTES } from "@/utils/constants";
import type { CategoryNode } from "@/types";
import styles from "./categories.module.css";

export default function Categories({ categories = [] }: { categories?: CategoryNode[] }) {
  if (!categories.length) return null;

  return (
    <section className="home-container home-section home-section--categories" aria-label="Shop by category">
      <SectionHeader title="Shop by category" href={ROUTES.products} linkLabel="All products" />

      <ul className={styles.rack}>
        {categories.map((category) => (
          <li key={category.id} className={styles.hangingCard} data-category={category.slug}>
            <PiCoatHanger aria-hidden="true" className={styles.hanger} />
            <Link href={ROUTES.category(category.slug)} className={styles.categoryLink}>
              <span aria-hidden="true" className={styles.garment} />
              {/^(shoes?|footwear)$/.test(category.slug) && (
                <PiSneakerFill aria-hidden="true" className={styles.sneaker} />
              )}
              <span className="mx-auto mt-1 flex w-fit max-w-full items-center gap-1.5 px-1 py-1 text-shop-brown dark:text-shop-cream">
                <span
                  className={`${styles.categoryLabel} min-w-0 text-sm leading-tight font-bold wrap-anywhere sm:text-base`}
                >
                  {category.title}
                </span>
                <LuArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-brand-700 dark:text-brand-300" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
