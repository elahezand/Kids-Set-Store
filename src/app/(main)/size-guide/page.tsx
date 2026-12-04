import Link from "next/link";
import Breadcrumb from "@/components/modules/main/breadcrumb";
import { ROUTES } from "@/utils/constants";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Kids’ Size Guide | SET KIDS",
  description: "Learn how to measure for baby clothes, kids’ clothing and shoes before choosing a size.",
};

const MEASUREMENTS = [
  {
    name: "Height",
    instruction: "Stand your child against a wall without shoes. Measure from the floor to the top of their head.",
  },
  {
    name: "Chest",
    instruction: "Wrap a soft tape around the fullest part of the chest, under the arms. Keep the tape level and snug.",
  },
  {
    name: "Waist",
    instruction: "Measure around the natural waist, where the body creases when your child bends to the side.",
  },
  {
    name: "Hips",
    instruction: "With feet together, measure around the fullest part of the hips and seat.",
  },
];

const SIZE_LABELS = [
  { label: "Baby sizes, e.g. 6–12M", meaning: "The label gives an age range in months. Check length or height first." },
  {
    label: "Toddler sizes, e.g. 2T",
    meaning: "T stands for toddler. Compare height and waist with the item’s measurements.",
  },
  {
    label: "Kids’ sizes, e.g. 6 or 7–8Y",
    meaning:
      "Check what the item’s label means and compare it with your child’s measurements. Age alone is only a starting point.",
  },
  {
    label: "Shoe sizes, e.g. EU or UK",
    meaning: "EU, UK and US labels use different scales. Match foot length to the chart for that pair.",
  },
];

export default function SizeGuidePage() {
  return (
    <div className="page-container max-w-5xl">
      <Breadcrumb title="Size guide" />
      <header className="shop-heading-band storefront-heading">
        <h1>Kids’ Size Guide</h1>
        <p className="mt-2 max-w-[62ch] text-sm text-shop-cream/90 sm:text-base">
          Take a few measurements, then use them to choose a size for baby clothes, kids’ outfits or shoes.
        </p>
      </header>

      <nav
        aria-label="On this page"
        className="mb-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-brand-700 dark:text-brand-300"
      >
        <a href="#clothing" className="underline underline-offset-4">
          Measure clothing sizes
        </a>
        <a href="#shoes" className="underline underline-offset-4">
          Measure shoe sizes
        </a>
        <a href="#size-labels" className="underline underline-offset-4">
          Read size labels
        </a>
      </nav>

      <div className="space-y-5 sm:space-y-7">
        <section id="clothing" className="storefront-surface scroll-mt-24">
          <h2 className="text-xl font-bold sm:text-2xl">How to measure for clothing</h2>
          <p className="mt-2 text-sm text-gray-700 dark:text-gray-300">
            Use a soft tape over light clothes, without pulling it tight. Write the measurements down in centimeters.
          </p>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            {MEASUREMENTS.map(({ name, instruction }) => (
              <div key={name} className="bg-brand-50 p-4 dark:bg-ink-800">
                <dt className="font-bold text-shop-brown dark:text-shop-cream">{name}</dt>
                <dd className="mt-1 text-sm leading-6 text-gray-700 dark:text-gray-300">{instruction}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-gray-700 dark:text-gray-300">
            For babies who cannot stand yet, measure their length while they lie flat, from the top of the head to the
            heel.
          </p>
        </section>

        <section id="shoes" className="storefront-surface scroll-mt-24">
          <h2 className="text-xl font-bold sm:text-2xl">How to measure for shoes</h2>
          <ol className="mt-3 list-decimal space-y-2 ps-5 text-sm leading-6 text-gray-700 dark:text-gray-300">
            <li>Put on the socks your child will wear with the shoes and have them stand on a sheet of paper.</li>
            <li>Mark the back of the heel and the tip of the longest toe. Measure the distance between the marks.</li>
            <li>Repeat on the other foot. Compare the longer measurement with the item’s shoe chart, if provided.</li>
          </ol>
        </section>

        <section id="size-labels" className="storefront-surface scroll-mt-24">
          <h2 className="text-xl font-bold sm:text-2xl">What the size labels mean</h2>
          <dl className="mt-4 divide-y divide-brand-200 dark:divide-white/10">
            {SIZE_LABELS.map(({ label, meaning }) => (
              <div key={label} className="py-2.5">
                <dt className="text-sm font-bold text-shop-brown dark:text-shop-cream">{label}</dt>
                <dd className="mt-1 text-sm leading-6 text-gray-700 dark:text-gray-300">{meaning}</dd>
              </div>
            ))}
          </dl>
          <h3 className="mt-4 font-bold">Between two sizes?</h3>
          <p className="mt-2 text-sm leading-6 text-gray-700 dark:text-gray-300">
            Check whether the item lists body or garment measurements. Compare body measurements with your notes and
            garment measurements with a similar piece that already fits. For clothing, consider the larger size if the
            smaller one would be tight or if you plan to layer underneath. For shoes, follow the fit guidance for that
            pair.
          </p>
        </section>
      </div>

      <Link href={ROUTES.products} className="btn btn-primary mt-6">
        Shop the collection
      </Link>
    </div>
  );
}
