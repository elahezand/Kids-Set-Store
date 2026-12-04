import type { ReactNode } from "react";
import { LuShirt } from "react-icons/lu";
import SiteLogo from "@/components/modules/ui/siteLogo";

export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="storefront-auth-page">
      <div className="page-container">
        <div className="storefront-auth">
          <div className="storefront-auth__header">
            <SiteLogo className="relative z-1 text-2xl sm:text-3xl" />
            <LuShirt className="storefront-auth__shirt" aria-hidden="true" />
          </div>
          <div className="storefront-auth__form">{children}</div>
        </div>
      </div>
    </div>
  );
}
