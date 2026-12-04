import Image from "next/image";
import { SITE_NAME } from "@/utils/constants";

interface SiteLogoProps {
  className?: string;
  markOnly?: boolean;
}

export default function SiteLogo({ className = "", markOnly = false }: SiteLogoProps) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap ${className}`}>
      <Image
        src="/images/setkids-tag-mark.webp"
        alt={markOnly ? "" : SITE_NAME}
        width={44}
        height={44}
        unoptimized
        className="size-[1.65em] shrink-0 object-contain"
      />
      {!markOnly && (
        <span aria-hidden="true" className="leading-none font-extrabold tracking-[-0.06em]">
          <span className="text-brand-600 dark:text-coral-300">SET</span>
          <span className="text-shop-brown dark:text-shop-cream">KIDS</span>
        </span>
      )}
    </span>
  );
}
