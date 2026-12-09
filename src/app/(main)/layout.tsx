import ShowFooter from "@/components/modules/main/footer/showFooter";
import Navbar from "@/components/modules/main/navbar/navbar";
import AosInit from "@/components/modules/ui/aosInit";
import * as infoService from "@/services/server/public/info";
import type { ReactNode } from "react";
import type { SiteInfo } from "@/types";

export default async function MainLayout({ children }: { children: ReactNode }) {
  const info = (await infoService.getSiteInfo()) as SiteInfo | null;

  return (
    <>
      <AosInit />
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <Navbar />
      <main id="main-content" className="storefront-canvas min-h-[60vh] flex-1 pt-[72px]">
        {children}
      </main>
      <ShowFooter info={info} />
    </>
  );
}
