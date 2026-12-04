import Link from "next/link";
import { LuRefreshCw, LuRuler, LuShieldCheck, LuTruck } from "react-icons/lu";
import { ROUTES } from "@/utils/constants";

const PROMISES = [
  { icon: LuTruck, title: "Shipping & delivery", text: "Costs, timing and tracking", href: ROUTES.rules + "#shipping" },
  { icon: LuRefreshCw, title: "Returns & exchanges", text: "How to request a return", href: ROUTES.rules + "#returns" },
  { icon: LuShieldCheck, title: "Kid-safe fabrics", text: "Soft, tested, skin-friendly" },
  { icon: LuRuler, title: "Size guide", text: "How to measure · Sizes 0–14", href: ROUTES.sizeGuide },
];

export default function TrustStrip() {
  return (
    <section aria-label="Why shop with us" className="w-full bg-shop-surface py-6 dark:bg-ink-800">
      <ul className="home-container grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-4">
        {PROMISES.map(({ icon: Icon, title, text, href }) => {
          const content = (
            <>
              <Icon className="mt-0.5 size-6 shrink-0 text-brand-600 dark:text-brand-300" aria-hidden="true" />
              <div>
                <p className="text-sm font-bold text-text-dark sm:text-base dark:text-gray-100">{title}</p>
                <p className="text-xs text-gray-700 sm:text-sm dark:text-gray-300">{text}</p>
              </div>
            </>
          );
          return (
            <li key={title}>
              {href ? (
                <Link
                  href={href}
                  className="flex items-start gap-3 underline-offset-4 hover:underline focus-visible:underline"
                >
                  {content}
                </Link>
              ) : (
                <div className="flex items-start gap-3">{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
