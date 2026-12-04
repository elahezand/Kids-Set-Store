import { Suspense } from "react";
import Hero from "@/components/template/main/index/hero/hero";
import HomeSectionMotion from "@/components/template/main/index/homeSectionMotion";
import {
  ArticlesSection,
  BestSellersSection,
  CategoriesSection,
  CustomerReviewsSection,
  LatestSection,
  PromoteSection,
} from "@/components/template/main/index/homeSections";
import PromoText from "@/components/template/main/index/promoText";
import SaleCord from "@/components/template/main/index/saleCord";
import ScrollStar from "@/components/template/main/index/scrollStar/scrollStar";
import SectionSkeleton from "@/components/template/main/index/sectionSkeleton";
import TrustStrip from "@/components/template/main/index/trustStrip";
import { SITE_URL } from "@/utils/constants";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "SET KIDS | Kids Clothing Store",
  description: "New arrivals, best sellers and stylish outfits for kids - shop online with fast delivery.",
  ...(SITE_URL && { alternates: { canonical: SITE_URL } }),
  openGraph: {
    title: "SET KIDS | Kids Clothing Store",
    description: "New arrivals, best sellers and stylish outfits for kids.",
    type: "website",
  },
};

export default function Home() {
  return (
    <div>
      <ScrollStar />
      <div>
        <div className="relative">
          <Hero />
          <SaleCord />
        </div>
        <TrustStrip />
      </div>
      <div className="home-motion mt-10 flex flex-col gap-16 pb-12 sm:mt-20 sm:gap-28 sm:pb-16 lg:mt-24 lg:gap-36 lg:pb-20">
        <Suspense fallback={<SectionSkeleton variant="block" />}>
          <HomeSectionMotion><CategoriesSection /></HomeSectionMotion>
        </Suspense>

        <Suspense fallback={<SectionSkeleton />}>
          <HomeSectionMotion><LatestSection /></HomeSectionMotion>
        </Suspense>

        <Suspense fallback={<SectionSkeleton />}>
          <HomeSectionMotion><BestSellersSection /></HomeSectionMotion>
        </Suspense>

        <Suspense fallback={null}>
          <HomeSectionMotion><CustomerReviewsSection /></HomeSectionMotion>
        </Suspense>

        <HomeSectionMotion><PromoText /></HomeSectionMotion>

        <Suspense fallback={<SectionSkeleton count={3} />}>
          <HomeSectionMotion><ArticlesSection /></HomeSectionMotion>
        </Suspense>

        <Suspense fallback={<SectionSkeleton variant="block" />}>
          <HomeSectionMotion><PromoteSection /></HomeSectionMotion>
        </Suspense>
      </div>
    </div>
  );
}
