import mongoose from "mongoose";
const { Schema, Types } = mongoose;
import { notifyUser, orderStatusMessage, NOTIFY_LINKS } from "@/utils/notify";
const orderItemSchema = new Schema({
  productId: { type: Types.ObjectId, ref: "Product", required: true },
  variantId: { type: Types.ObjectId, default: null },

  quantity: { type: Number, required: true, min: 1 },

  price: { type: Number, required: true, min: 0 },
  discount: { type: Number, default: 0, min: 0, max: 100 },
  finalPrice: { type: Number, required: true, min: 0 },
  productSnapshot: {
    title: { type: String, required: true },
    image: { type: String, default: null },
    slug: { type: String, default: null },
  },
  variantSnapshot: {
    attributes: { type: Map, of: String, default: null },
    sku: { type: String, default: null },
  },

  isCanceled: { type: Boolean, default: false },
  canceledAt: { type: Date, default: null },
  stockReserved: { type: Boolean, default: false },
  estimatedShipBy: { type: Date, default: null },
});

const orderCouponSchema = new Schema(
  {
    couponId: { type: Types.ObjectId, ref: "Coupon", required: true },
    code: { type: String, uppercase: true, trim: true },
    type: { type: String, enum: ["fixed", "percent"] },
    amount: { type: Number, min: 0 },
    maxDiscount: { type: Number, min: 0, default: null },
  },
  { _id: false }
);

const pricingSchema = new Schema(
  {
    subtotal: { type: Number, default: 0, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    shippingCost: { type: Number, default: 0, min: 0 },
    walletUsed: { type: Number, default: 0, min: 0 },
    total: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const shippingAddressSchema = new Schema(
  {
    fullName: { type: String, trim: true },
    name: { type: String, trim: true, required(this: { fullName?: string }): boolean { return !this.fullName; } },
    postalCode: { type: String, default: null },
    address: { type: String, required: true, trim: true },
    state: { type: String },
    city: { type: String, required: true },
    phone: { type: String, default: null },
  },
  { _id: false }
);

const orderSchema = new Schema(
  {
    orderNumber: { type: String, default: () => "SK-" + new Types.ObjectId().toHexString().toUpperCase() },
    user: { type: Types.ObjectId, ref: "User", required: true, index: true },
    items: {
      type: [orderItemSchema],
      validate: [(arr: unknown[]) => arr.length > 0, "Order items required"],
    },
    discountCode: { type: String, default: null },
    couponId: { type: Types.ObjectId, ref: "Coupon", default: null },
    coupon: { type: orderCouponSchema, default: null },
    pricing: { type: pricingSchema, required: true },
    shippingAddress: { type: shippingAddressSchema, required: true },
    paymentMethod: { type: String, enum: ["online", "cash", "zarinpal", "wallet"], required: true },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded"],
      default: "pending",
    },
    payment: {
      authority: { type: String, default: null },
      refId: { type: String, default: null },
      paidAt: { type: Date, default: null },
    },
    status: {
      type: String,
      enum: ["created", "processing", "shipped", "completed", "cancelled"],
      default: "created",
    },
    statusHistory: { type: [{
      _id: false,
      status: { type: String, required: true },
      by: { type: String, enum: ["user", "admin", "system"], default: "system" },
      at: { type: Date, default: Date.now },
    }], default: undefined },
    gatewayState: { type: String, enum: ["not-started", "starting", "ready", "failed", "unknown"], default: "not-started" },
    paymentDeadline: { type: Date, default: null },
    gatewayStartedAt: { type: Date, default: null },
    amountRials: { type: Number, default: null },
    couponCounted: { type: Boolean, default: false },
    fundsReleasedAt: { type: Date, default: null },
    revertedAt: { type: Date, default: null },
    idempotencyKey: { type: String, default: null },
    finalizedAt: { type: Date, default: null },
    trackingCode: { type: String, trim: true, default: null },
    shippedAt: { type: Date, default: null },
    expectedDeliveryAt: { type: Date, default: null },
    autoCompletedAt: { type: Date, default: null },
    cashOverdueNotifiedAt: { type: Date, default: null },
    refundedAt: { type: Date, default: null },
    refundAmount: { type: Number, default: 0, min: 0 },
    buyerConfirmedAt: { type: Date, default: null },
    canceledAt: { type: Date, default: null },
    canceledBy: { type: String, enum: ["user", "admin", "system", null], default: null },
    cancelReason: { type: String, default: null },
    verifyLockedUntil: { type: Date, default: null },
    refundDestination: { type: String, enum: ["wallet", "gateway", null], default: null },
    refundStatus: { type: String, enum: ["none", "required", "refunded"], default: "none" },
    isDelivered: { type: Boolean, default: false },
    deliveredAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false }
);

orderSchema.index({ orderNumber: 1 }, { unique: true, partialFilterExpression: { orderNumber: { $type: "string" } } });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index(
  { user: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } } }
);
orderSchema.index({ "payment.authority": 1 });
orderSchema.index({ paymentStatus: 1, paymentDeadline: 1, _id: 1 });

const notifyStatus = (userId: mongoose.Types.ObjectId, orderId: mongoose.Types.ObjectId, status: string) =>
  notifyUser(userId, orderStatusMessage(orderId, status), {
    type: "order_status",
    link: NOTIFY_LINKS.userOrders,
  });

orderSchema.pre("save", function () {
  this.$locals.statusChanged = this.isModified("status");
  if (this.$locals.statusChanged) {
    if (!this.statusHistory) this.set("statusHistory", []);
    this.statusHistory?.push({ status: this.status, by: this.$locals.statusActor ?? "system" });
  }
});

orderSchema.post("save", async function (doc) {
  if (doc.$locals.statusChanged && !doc.$locals?.skipStatusNotify) await notifyStatus(doc.user, doc._id, doc.status);
});

type StatusQuery = mongoose.Query<unknown, unknown>;
const previousStatus = new WeakMap<StatusQuery, string>();

async function rememberPrevStatus(this: StatusQuery) {
  const doc = await this.model.findOne(this.getQuery()).select("status").lean();
  if (doc?.status) previousStatus.set(this, doc.status);
  const status = newStatusOf(this);
  if (doc && status && status !== doc.status) {
    const update = this.getUpdate();
    if (!update || Array.isArray(update)) return;
    update.$push ??= {};
    update.$push.statusHistory ??= { status, by: "system", at: new Date() };
  }
}

const newStatusOf = (query: StatusQuery): string | undefined => {
  const update = query.getUpdate();
  if (!update || Array.isArray(update)) return;
  return update.status ?? update.$set?.status;
};

orderSchema.pre("findOneAndUpdate", rememberPrevStatus);
orderSchema.post("findOneAndUpdate", async function (doc) {
  const newStatus = newStatusOf(this);
  if (!doc || !newStatus || newStatus === previousStatus.get(this)) return;
  await notifyStatus(doc.user, doc._id, newStatus);
});

orderSchema.pre("updateOne", rememberPrevStatus);
orderSchema.post("updateOne", async function () {
  const newStatus = newStatusOf(this);
  if (!newStatus || newStatus === previousStatus.get(this)) return;
  const doc = await this.model.findOne(this.getQuery()).select("user").lean();
  if (doc) await notifyStatus(doc.user, doc._id, newStatus);
});

export type OrderDocument = mongoose.HydratedDocument<mongoose.InferSchemaType<typeof orderSchema>>;

const Order = mongoose.models.Order || mongoose.model("Order", orderSchema);
export default Order;
