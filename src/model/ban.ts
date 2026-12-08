import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    phone: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        const { _id, __v, ...fields } = ret;
        return { ...fields, id: _id.toString() };
      },
    },
  }
);

const Ban = mongoose.models.Ban || mongoose.model("Ban", schema);

export default Ban;
