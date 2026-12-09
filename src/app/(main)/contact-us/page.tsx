import SectionHeader from "@/components/modules/main/sectionHeader";
import HomeSectionMotion from "@/components/template/main/index/homeSectionMotion";
import Image from "next/image";
import { LuMail, LuMapPin, LuPhone } from "react-icons/lu";
import Breadcrumb from "@/components/modules/main/breadcrumb";
import ContactForm from "@/components/template/main/contact-us/contactForm";
import Map from "@/components/template/main/contact-us/map";
import * as infoService from "@/services/server/public/info";
import type { Metadata } from "next";
import type { IconType } from "react-icons";
import type { SiteInfo } from "@/types";

export const metadata: Metadata = {
  title: "Contact Us | SET KIDS",
  description: "Get in touch with Set Kids for questions, feedback or support.",
  openGraph: {
    title: "Contact Us | SET KIDS",
    description: "Get in touch with Set Kids for questions, feedback or support.",
    type: "website",
  },
};

interface ContactLine {
  Icon: IconType;
  text: string;
  href?: string;
}

export default async function ContactPage() {
  const info = (await infoService.getSiteInfo()) as SiteInfo | null;

  const details = [
    info?.address && { Icon: LuMapPin, text: info.address },
    info?.phone && { Icon: LuPhone, text: info.phone, href: `tel:${info.phone.replace(/[^\d+]/g, "")}` },
    info?.email && { Icon: LuMail, text: info.email, href: `mailto:${info.email}` },
  ].filter((line): line is ContactLine => Boolean(line));

  return (
    <HomeSectionMotion className="page-container text-text dark:text-gray-100">
      <Breadcrumb route="contact-us" title="Contact Us" />
      <SectionHeader as="h1" title="Contact Us" />
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-12">
        <div className="storefront-surface flex flex-col items-center justify-center gap-6">
          <div data-home-item className="relative w-full overflow-hidden bg-brand-50 px-4 pt-8 sm:px-8 dark:bg-ink-800">
            <div
              aria-hidden="true"
              className="absolute -top-14 -right-8 size-44 rounded-full bg-brand-100 dark:bg-ink-700"
            />
            <p className="relative text-center text-sm font-semibold text-brand-600 dark:text-brand-300">
              We&apos;d love to hear from you
            </p>
            <Image
              src="/images/about-kids.webp"
              alt="Five smiling kids lying on the floor in colorful sweaters"
              width={1074}
              height={396}
              sizes="(min-width: 768px) 50vw, 100vw"
              priority
              className="relative mt-4 h-auto w-full"
            />
          </div>

          {details.length > 0 && (
            <ul className="flex w-full flex-col gap-3 rounded-2xl bg-brand-50 p-5 text-sm dark:bg-ink-800">
              {details.map(({ Icon, text, href }) => (
                <li key={text} data-home-item className="flex items-center gap-3">
                  <Icon className="size-4 shrink-0 text-brand-600 dark:text-brand-300" />
                  {href ? (
                    <a href={href} className="hover:text-brand-600 dark:hover:text-brand-200">
                      {text}
                    </a>
                  ) : (
                    <span>{text}</span>
                  )}
                </li>
              ))}
            </ul>
          )}

          <div data-home-item className="w-full">
            <ContactForm />
          </div>
        </div>
        <div data-home-item className="h-[350px] overflow-hidden sm:h-[450px] md:h-full">
          <Map />
        </div>
      </div>
    </HomeSectionMotion>
  );
}
