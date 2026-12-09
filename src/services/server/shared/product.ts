import type { Types } from "mongoose";
import Product from "@/model/product";
const findProductForDetail = (id: string | Types.ObjectId) => Product.findById(id).populate("categoryPath", "_id title slug").lean();

const PROTECTED_FIELDS = ["status", "price", "metrics", "slug", "shortIdentifier"];

export { PROTECTED_FIELDS, findProductForDetail };
