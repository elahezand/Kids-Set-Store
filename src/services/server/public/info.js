import { cache } from "react";
import connectToDB from "@/configs/db";
import Info from "@/model/info";
import { remember, CACHE_KEYS } from "@/utils/cache";
import { toPlain } from "@/utils/format";

const getInfo = async () => remember(CACHE_KEYS.info, 600, () => Info.findOne({ key: "main" }).lean());

const demoSiteInfo = {
  key: "main",
  address: "Set Kids Demo Showroom · London, United Kingdom",
  email: "hello@setkids.example",
  phone: "",
  logo: "/images/setkids-tag-mark.webp",
  socials: {},
};

const getSiteInfo = cache(async () => {
  if (process.env.SET_KIDS_DEMO_CONTACT !== "false") return demoSiteInfo;

  try {
    await connectToDB();
    return toPlain(await getInfo());
  } catch (error) {
    console.error("[site-info] could not load site info:", error);
    return null;
  }
});

const infoService = {
  getInfo,
  getSiteInfo,
};

export default infoService;
