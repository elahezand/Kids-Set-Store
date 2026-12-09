import mongoose from "mongoose";
import User from "@/model/user";
import WalletTransaction from "@/model/walletTransaction";
import logger from "@/utils/logger";
type WalletId = string | mongoose.Types.ObjectId;

const walletSpentOn = async (orderId: WalletId) => {
  const tx = await WalletTransaction.findOne({
    order: orderId,
    type: "spend",
  }).lean();

  return tx ? tx.amount : 0;
};

const spendFromWallet = async (userId: WalletId, orderId: WalletId, amount: number) => {
  if (!amount || amount <= 0) return 0;
  const alreadySpent = await walletSpentOn(orderId);

  if (alreadySpent > 0) {
    return alreadySpent;
  }

  const result = await User.updateOne(
    {
      _id: userId,
      "wallet.balance": { $gte: amount },
    },
    {
      $inc: {
        "wallet.balance": -amount,
      },
    }
  );

  if (result.modifiedCount === 0) {
    return 0;
  }

  try {
    await WalletTransaction.create({
      user: userId,
      order: orderId,
      type: "spend",
      amount,
    });

    return amount;
  } catch (err) {
    if (err instanceof mongoose.mongo.MongoServerError && err.code === 11000) {
      return amount;
    }

    await User.updateOne(
      { _id: userId },
      {
        $inc: {
          "wallet.balance": amount,
        },
      }
    );

    logger.error(`[wallet] could not record spend for order ${orderId}: ${err}`);

    throw err;
  }
};

const refundToWallet = async (userId: WalletId, orderId: WalletId, amount: number, note = "") => {
  if (!amount || amount <= 0) return 0;

  try {
    await WalletTransaction.create({ user: userId, order: orderId, type: "refund", amount, note });
  } catch (err) {
    if (err instanceof mongoose.mongo.MongoServerError && err.code === 11000) return 0;
    throw err;
  }

  await User.updateOne({ _id: userId }, { $inc: { "wallet.balance": amount } });
  return amount;
};

export { walletSpentOn, spendFromWallet, refundToWallet };
