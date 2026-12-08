import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    department: {
      type: mongoose.Types.ObjectId,
      ref: "Department",
      required: true,
    },
    title: {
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

const SubDepartmentModel = mongoose.models.SubDepartment || mongoose.model("SubDepartment", schema);

export default SubDepartmentModel;
