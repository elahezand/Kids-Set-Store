import { isValidObjectId, type Types } from "mongoose";
import Ticket from "@/model/ticket";
import "@/model/department";
import "@/model/subDepartment";

const AUTHOR = { path: "user", select: "username email role" };

type TicketAuthor = { _id: string | Types.ObjectId; role?: string | string[] | null };

const isAdminUser = (user: TicketAuthor) =>
  Array.isArray(user.role) ? user.role.includes("ADMIN") : user.role === "ADMIN";

const getTicketThread = async (id: string | Types.ObjectId, { ownerId }: { ownerId?: string | Types.ObjectId } = {}) => {
  if (!isValidObjectId(id)) {
    return { success: false as const, status: 400, message: "Invalid ticket id" };
  }

  const ticket = await Ticket.findOne({
    _id: id,
    parent: null,
    ...(ownerId ? { user: ownerId } : {}),
  })
    .populate(AUTHOR)
    .populate("department", "title")
    .populate("subDepartment", "title")
    .lean();

  if (!ticket) {
    return { success: false as const, status: 404, message: "Ticket not found" };
  }

  const children = await Ticket.find({ parent: ticket._id })
    .sort({ createdAt: 1 })
    .select("content user createdAt")
    .populate(AUTHOR)
    .lean();

  return { success: true as const, data: { ...ticket, children } };
};

const createAnswer = async (ticketId: string | Types.ObjectId, author: TicketAuthor, content: string) => {
  if (!isValidObjectId(ticketId)) {
    return { success: false as const, status: 400, message: "Invalid ticket id" };
  }

  const byAdmin = isAdminUser(author);

  const ticket = await Ticket.findOne({
    _id: ticketId,
    parent: null,
    ...(byAdmin ? {} : { user: author._id }),
  });

  if (!ticket) {
    return { success: false as const, status: 404, message: "Ticket not found" };
  }

  const answer = await Ticket.create({
    parent: ticket._id,
    title: `Re: ${ticket.title}`,
    content,
    user: author._id,
    priority: ticket.priority,
    department: ticket.department,
    subDepartment: ticket.subDepartment,
    isAnswer: byAdmin,
  });

  ticket.isAnswer = byAdmin;
  await ticket.save();

  return { success: true as const, data: answer.toJSON() };
};

export { getTicketThread, createAnswer };
