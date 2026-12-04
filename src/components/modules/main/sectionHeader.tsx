import Link from "next/link";
import { LuArrowRight } from "react-icons/lu";
import { PiCoatHanger } from "react-icons/pi";

interface SectionHeaderProps {
  title: string;
  eyebrow?: string;
  description?: string;
  href?: string;
  linkLabel?: string;
  as?: "h1" | "h2";
}

export default function SectionHeader({
  title,
  eyebrow,
  description,
  href,
  linkLabel = "View all",
  as: Heading = "h2",
}: SectionHeaderProps) {
  return (
    <header className="mb-8 grid items-end gap-x-3 gap-y-1 text-center sm:mb-11 sm:grid-cols-[minmax(0,1fr)_minmax(0,3fr)_minmax(0,1fr)]">
      <div className="min-w-0 sm:col-start-2 sm:row-start-1">
        <div className="inline-flex max-w-full flex-col items-center">
          <div aria-hidden="true" className="flex flex-col items-center text-brand-700 dark:text-coral-400">
            <PiCoatHanger className="-mb-3 size-14 sm:-mb-[15px] sm:size-[4.25rem]" />
            <span className="h-1.5 w-9 border-x-2 border-current sm:w-11" />
          </div>
          <Heading className="rounded-sm bg-shop-heading px-3 py-1 text-center text-3xl leading-tight font-extrabold tracking-tight text-shop-brown sm:px-4 sm:text-4xl dark:bg-shop-heading-dark dark:text-shop-cream">
            {title}
          </Heading>
          {eyebrow && (
            <p className="mt-0.5 text-center text-xs font-semibold tracking-[0.15em] text-brand-700 uppercase dark:text-brand-300">
              {eyebrow}
            </p>
          )}
        </div>
        {description && (
          <p className="mx-auto mt-2 max-w-[52ch] text-sm text-gray-700 sm:text-base dark:text-gray-300">
            {description}
          </p>
        )}
      </div>

      {href && (
        <Link
          href={href}
          className="group inline-flex min-h-9 items-center gap-1.5 justify-self-center text-sm font-semibold text-brand-700 hover:text-brand-900 sm:col-start-3 sm:row-start-1 sm:justify-self-end dark:text-brand-300 dark:hover:text-shop-cream"
        >
          <span className="bg-[linear-gradient(currentColor,currentColor)] bg-[length:0%_1.5px] bg-left-bottom bg-no-repeat pb-0.5 transition-[background-size] duration-300 group-hover:bg-[length:100%_1.5px]">
            {linkLabel}
          </span>
          <LuArrowRight
            className="size-4 transition-transform duration-300 group-hover:translate-x-1"
            aria-hidden="true"
          />
        </Link>
      )}
    </header>
  );
}
