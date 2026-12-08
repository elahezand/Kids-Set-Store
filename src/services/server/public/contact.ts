import Contact from "@/model/contact";
import type { contactSchema } from "@/validators/contact";
import type { infer as Infer } from "zod";

const createContact = async (data: Infer<typeof contactSchema>) => {
  return Contact.create(data);
};

const contacrService = {
  createContact,
};

export default contacrService;
