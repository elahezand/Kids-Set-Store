import type { Types } from "mongoose";
import Contact from "@/model/contact";
import { listLimit, buildListQuery, type ListQuery } from "@/utils/listQuery";
import { paginate } from "@/utils/paginate";
import sendEmail from "@/utils/sendEmail";

const POPULATE = [{ path: "answeredBy", select: "username" }];

const escapeHtml = (text = "") =>
  String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const getContacts = async (query: ListQuery = {}) => {
  const [result, unreadCount] = await Promise.all([
    paginate(Contact, {
      limit: listLimit(query),
      cursor: query.cursor || null,
      filters: buildListQuery(query, { statuses: ["pending", "answered"], search: ["name", "email", "phone", "body"] }),
      populate: POPULATE,
      sort: { _id: -1 },
    }),
    Contact.countDocuments({ status: "pending" }),
  ]);

  return { ...result, meta: { unreadCount } };
};

const getContactById = async (id: string, adminId: string | Types.ObjectId) => {
  const contact = await Contact.findById(id);

  if (!contact) {
    return {
      success: false as const,
      status: 404,
      message: "Message not found",
    };
  }

  if (contact.status === "new") {
    contact.status = "read";
    contact.readAt = new Date();
    contact.handledBy = adminId;

    await contact.save();
  }

  await contact.populate(POPULATE);

  return {
    success: true as const,
    data: contact,
  };
};

const answerContact = async (id: string, adminId: string | Types.ObjectId, answer: string) => {
  const contact = await Contact.findById(id);

  if (!contact) {
    return {
      success: false as const,
      status: 404,
      message: "Contact not found",
    };
  }

  if (contact.status === "answered") {
    return {
      success: false as const,
      status: 400,
      message: "Already answered",
    };
  }

  contact.status = "answered";
  contact.answer = answer;
  contact.answeredBy = adminId;
  contact.answeredAt = new Date();

  await contact.save();

  setImmediate(() => {
    sendEmail(
      contact.email,
      `Dear ${contact.name}`,
      `<p style="white-space: pre-line;">${escapeHtml(answer)}</p>`
    ).catch((err) => console.error("Contact answer email failed:", err));
  });

  await contact.populate(POPULATE);

  return {
    success: true as const,
    data: contact,
  };
};

const updateContact = async (id: string, adminId: string | Types.ObjectId, data: { status?: "new" | "pending" | "answered"; adminNote?: string | null }) => {
  const contact = await Contact.findById(id);

  if (!contact) {
    return {
      success: false as const,
      status: 404,
      message: "Message not found",
    };
  }

  const { status, adminNote } = data;

  const now = new Date();

  if (adminNote !== undefined) {
    contact.adminNote = adminNote || null;
  }

  if (status && status !== contact.status) {
    contact.status = status;
    contact.handledBy = adminId;

    if (!contact.readAt && status !== "new") {
      contact.readAt = now;
    }

    if (status === "answered") {
      contact.answeredAt = now;
    }

    if (status === "new") {
      contact.readAt = null;
    }
  }

  await contact.save();

  await contact.populate(POPULATE);

  return {
    success: true as const,
    data: contact,
  };
};

const deleteContact = async (id: string) => {
  const contact = await Contact.findByIdAndDelete(id);

  if (!contact) {
    return {
      success: false as const,
      status: 404,
      message: "Message not found",
    };
  }

  return {
    success: true as const,
  };
};

export { getContacts, getContactById, answerContact, updateContact, deleteContact };
