import mongoose from "mongoose";
import Product from "@/model/product";
import logger from "@/utils/logger";
import { round2, shippingCostFor, formatMoney } from "@/utils/pricing";
export type EntityId = string | mongoose.Types.ObjectId;
type IdReference = EntityId | { _id?: EntityId } | null;
export type CartItem = {
  _id?: EntityId;
  productId?: IdReference;
  variantId?: IdReference;
  quantity?: number | string;
  toObject?: () => CartItem;
};
type Variant = {
  _id?: EntityId;
  attributes?: Map<string, string> | Record<string, string> | null;
  sku?: string;
  price?: number;
  stock?: number;
};
type SellableProduct = {
  _id: EntityId;
  title: string;
  slug?: string;
  images?: string[];
  price?: number;
  minPrice?: number;
  stock?: number;
  status: string;
  variants?: Variant[] & { id?: (id: EntityId) => Variant | null };
};
export type CartCoupon = {
  isActive?: boolean;
  startsAt?: Date | null;
  expiresAt?: Date | null;
  usageLimit?: number | null;
  usedCount: number;
  minOrderAmount?: number;
  type: string;
  amount?: number;
  maxDiscount?: number | null;
};

const referenceId = (value: IdReference | undefined) =>
  (value && typeof value === "object" && "_id" in value ? value._id : undefined) || value;

const isValidId = (id: string) => mongoose.Types.ObjectId.isValid(id);

const itemKey = (item: CartItem) =>
  `${String(referenceId(item.productId) || "")}::${String(referenceId(item.variantId) || "")}`;

const findVariant = (product: SellableProduct, variantId?: EntityId | null) => {
  if (!variantId || !product?.variants?.length) return null;
  return typeof product.variants.id === "function"
    ? product.variants.id(variantId)
    : product.variants.find((v) => String(v._id) === String(variantId)) || null;
};

const getVariantSnapshot = (product: SellableProduct, variantId?: EntityId | null) => {
  const variant = findVariant(product, variantId);
  if (!variant) return null;
  const attributes =
    variant.attributes instanceof Map ? Object.fromEntries(variant.attributes) : variant.attributes || null;
  return { attributes, sku: variant.sku };
};

const productInfoOf = (product: SellableProduct) => ({
  _id: product._id,
  title: product.title,
  slug: product.slug,
  images: product.images || [],
});

const getSellable = (product: SellableProduct, variantId?: EntityId | null) => {
  const hasVariants = Boolean(product.variants?.length);

  if (!hasVariants) {
    return {
      variantId: null,
      price: Number(product.price ?? product.minPrice),
      stock: product.stock == null ? Infinity : Number(product.stock),
      snapshot: null,
    };
  }

  if (!variantId) return { problem: { reason: "missing_variant_id" } };

  const variant = findVariant(product, variantId);
  if (!variant) return { problem: { reason: "variant_not_found" } };

  return {
    variantId,
    price: Number(variant.price),
    stock: Number(variant.stock),
    snapshot: getVariantSnapshot(product, variantId),
  };
};

const getCouponProblem = (couponDoc: CartCoupon | null | undefined, { subtotal = null }: { subtotal?: number | null } = {}) => {
  if (!couponDoc) return "Coupon not found";
  const now = new Date();
  if (!couponDoc.isActive) return "Coupon is inactive";
  if (couponDoc.startsAt && couponDoc.startsAt > now) return "Coupon has not started yet";
  if (couponDoc.expiresAt && couponDoc.expiresAt < now) return "Coupon has expired";
  if (couponDoc.usageLimit != null && couponDoc.usedCount >= couponDoc.usageLimit) {
    return "Coupon usage limit reached";
  }
  if (subtotal != null && couponDoc.minOrderAmount && subtotal < couponDoc.minOrderAmount) {
    return `This coupon needs an order of at least ${formatMoney(couponDoc.minOrderAmount)}`;
  }
  return null;
};

const calcCouponDiscount = (couponDoc: CartCoupon | null | undefined, subtotal: number) => {
  if (!couponDoc || getCouponProblem(couponDoc, { subtotal })) return 0;
  let discount = 0;
  if (couponDoc.type === "percent") {
    discount = (subtotal * Number(couponDoc.amount || 0)) / 100;
  } else if (couponDoc.type === "fixed") {
    discount = Number(couponDoc.amount || 0);
  }
  if (couponDoc.maxDiscount) discount = Math.min(discount, Number(couponDoc.maxDiscount));
  return round2(Math.min(discount, subtotal));
};

const mergeCartItems = (currentItems: readonly CartItem[], newItems?: readonly CartItem[] | null) => {
  const merged = currentItems.map((item) => {
    const plainItem = item.toObject?.() ?? item;

    return {
      ...plainItem,
      productId: referenceId(plainItem.productId),
      variantId: referenceId(plainItem.variantId) || null,
    };
  });

  for (const rawItem of newItems || []) {
    const newItem = rawItem.toObject?.() ?? rawItem;

    const normalized = {
      productId: referenceId(newItem.productId),

      variantId: referenceId(newItem.variantId) || null,

      quantity: Math.max(Number(newItem.quantity) || 1, 1),
    };

    const existing = merged.find((item) => itemKey(item) === itemKey(normalized));

    if (existing) {
      existing.quantity = Number(existing.quantity) + normalized.quantity;
    } else {
      merged.push(normalized);
    }
  }

  return merged;
};

const resolveItemVariants = async (rawItems: readonly CartItem[] | null | undefined, session?: mongoose.ClientSession | null) => {
  const normalized = (rawItems || []).map((item) => {
    const plainItem = item.toObject?.() ?? item;

    return {
      ...plainItem,
      productId: referenceId(plainItem.productId),
      variantId: referenceId(plainItem.variantId) || null,
      quantity: Number(plainItem.quantity) || 1,
    };
  });

  const needIds = [
    ...new Set(
      normalized
        .filter((i) => !i.variantId && i.productId)
        .map((i) => String(i.productId))
        .filter(isValidId)
    ),
  ];

  if (!needIds.length) return normalized;

  const products = await Product.find({
    _id: { $in: needIds },
  }).select("variants._id").session(session ?? null);

  const singleVariant = new Map<string, EntityId>();

  for (const product of products) {
    if (product.variants?.length === 1) {
      singleVariant.set(String(product._id), product.variants[0]._id);
    }
  }

  return normalized.map((item) =>
    !item.variantId && singleVariant.has(String(item.productId))
      ? {
          ...item,
          variantId: singleVariant.get(String(item.productId)),
        }
      : item
  );
};

const calculateCartTotals = async (rawItems: readonly CartItem[] | null | undefined, couponDoc: CartCoupon | null = null, shippingCost: number | null = null, session?: mongoose.ClientSession | null) => {
  const normalizedItems = [];
  const skippedItems = [];
  let subtotal = 0;

  const resolvedItems = await resolveItemVariants(rawItems, session);

  const items = mergeCartItems([], resolvedItems);

  const productIds = [...new Set(items.map((i) => String(i.productId || "")).filter((id) => id && isValidId(id)))];

  const products = productIds.length ? await Product.find({ _id: { $in: productIds } }).session(session ?? null) : [];

  const productMap = new Map(products.map((p) => [String(p._id), p]));

  for (const item of items) {
    if (!item.productId) {
      skippedItems.push({
        reason: "missing_product_id",
      });
      continue;
    }

    const product = productMap.get(String(item.productId));

    if (!product) {
      skippedItems.push({
        productId: item.productId,
        reason: "product_not_found",
      });
      continue;
    }

    if (!["active", "accepted"].includes(product.status)) {
      skippedItems.push({
        productId: item.productId,
        reason: "product_not_available",
        status: product.status,
      });
      continue;
    }

    const sellable = getSellable(product, typeof item.variantId === "string" || item.variantId instanceof mongoose.Types.ObjectId ? item.variantId : null);

    if (sellable.problem) {
      skippedItems.push({
        productId: item.productId,
        variantId: item.variantId,
        ...sellable.problem,
      });
      continue;
    }

    const { price, stock, snapshot } = sellable;
    const quantity = Number(item.quantity);

    const ref = {
      productId: item.productId,
      variantId: sellable.variantId,
    };

    if (!(stock > 0)) {
      skippedItems.push({
        ...ref,
        reason: "out_of_stock",
        stock,
      });
      continue;
    }

    if (stock < quantity) {
      skippedItems.push({
        ...ref,
        reason: "insufficient_stock",
        stock,
        requested: quantity,
      });
      continue;
    }

    if (!Number.isFinite(price)) {
      skippedItems.push({
        ...ref,
        reason: "price_not_available",
      });
      continue;
    }

    const discount = 0;
    const finalPrice = price;

    subtotal += finalPrice * quantity;

    normalizedItems.push({
      productId: product._id,
      variantId: sellable.variantId,
      quantity,
      price,
      discount,
      finalPrice,
      variantSnapshot: snapshot,
      shipsWithinDays: 3,
      productInfo: productInfoOf(product),
    });
  }

  if (skippedItems.length > 0) {
    logger.warn("[cart] skipped items while calculating totals:", skippedItems);
  }

  subtotal = round2(subtotal);

  const couponDiscount = calcCouponDiscount(couponDoc, subtotal);

  const shipping = round2(shippingCost ?? shippingCostFor(subtotal - couponDiscount));

  return {
    items: normalizedItems,
    skippedItems,
    pricing: {
      subtotal,
      discount: couponDiscount,
      shippingCost: shipping,
      total: round2(subtotal - couponDiscount + shipping),
    },
  };
};
export {
  mergeCartItems,
  calculateCartTotals,
  resolveItemVariants,
  itemKey,
  getCouponProblem,
};
