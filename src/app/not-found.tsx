import Link from "next/link";
import SectionHeader from "@/components/modules/main/sectionHeader";
import { ROUTES } from "@/utils/constants";

export default function NotFound() {
  return (
    <div className="page-container flex flex-1 items-center justify-center">
      <div className="w-full max-w-3xl py-10 sm:py-16">
        <SectionHeader
          as="h1"
          title="Page not found"
          eyebrow="404"
          description="This page may have moved. You can head back home or browse the collection."
        />
        <div className="flex flex-wrap justify-center gap-3">
          <Link href={ROUTES.home} className="btn btn-primary">
            Back to home
          </Link>
          <Link href={ROUTES.products} className="btn btn-secondary">
            Shop the collection
          </Link>
        </div>
      </div>
    </div>
  );
}
