import { isValidObjectId } from "mongoose";

const validateObjectId = (id: unknown) => {
  return isValidObjectId(id);
};

export default validateObjectId;
