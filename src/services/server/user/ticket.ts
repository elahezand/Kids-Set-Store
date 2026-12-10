import { isValidObjectId, type Types } from "mongoose";
import Ticket from "@/model/ticket";
import Department from "@/model/department";
import SubDepartment from "@/model/subDepartment";
import { type ListQuery, listLimit, buildListQuery } from "@/utils/listQuery";
import { paginate } from "@/utils/paginate";
import { ticketValidationSchema } from "@/validators/ticket";
import { getTicketThread } from "@/services/server/shared/ticket";

const TICKET_STATUS = { answered: true, waiting: false };

const getMyTickets = async (userId: string | Types.ObjectId, { status, ...query }: ListQuery = {}) =>
  paginate(Ticket, {
    limit: listLimit(query, 10, 50),
    cursor: query.cursor || null,
    filters: {
      ...buildListQuery(query, {
        base: { user: userId, parent: null },
        search: ["title"],
      }),
      ...((status === "answered" || status === "waiting") ? { isAnswer: TICKET_STATUS[status] } : {}),
    },
    select: "title priority isAnswer department subDepartment createdAt",
    populate: [
      { path: "department", select: "title", model: Department },
      { path: "subDepartment", select: "title", model: SubDepartment },
    ],
    sort: { _id: -1 },
  });

const getMyTicket = (ticketId: string | Types.ObjectId, userId: string | Types.ObjectId) => getTicketThread(ticketId, { ownerId: userId });

const getDepartments = async () => {
  const [departments, subDepartments] = await Promise.all([
    Department.find({ isActive: { $ne: false } })
      .sort({ order: 1, title: 1 })
      .select("title")
      .lean(),
    SubDepartment.find().sort({ title: 1 }).select("title department").lean(),
  ]);

  const byDepartment = new Map<string, { _id: Types.ObjectId; title: string }[]>();
  for (const sub of subDepartments) {
    const key = String(sub.department);
    const topics = byDepartment.get(key) ?? [];
    topics.push({ _id: sub._id, title: sub.title });
    byDepartment.set(key, topics);
  }

  return {
    success: true as const,
    data: departments.map((department) => ({
      _id: department._id,
      title: department.title,
      subDepartments: byDepartment.get(String(department._id)) ?? [],
    })),
  };
};

const createTicket = async (userId: string | Types.ObjectId, body: unknown) => {
  const parsed = ticketValidationSchema.safeParse(body);
  if (!parsed.success) {
    return {
      success: false as const,
      status: 422,
      message: "Validation failed",
      details: parsed.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    };
  }

  const { title, department, subDepartment, priority, content } = parsed.data;

  if (!isValidObjectId(department) || !isValidObjectId(subDepartment)) {
    return { success: false as const, status: 422, message: "Choose a valid department" };
  }

  const sub = await SubDepartment.findOne({ _id: subDepartment, department }).select("_id").lean();
  if (!sub) {
    return { success: false as const, status: 422, message: "Sub-department does not match the department" };
  }

  const ticket = await Ticket.create({
    user: userId,
    title,
    department,
    subDepartment,
    priority,
    content,
    isAnswer: false,
    parent: null,
  });

  return { success: true as const, data: ticket.toJSON() };
};

export { getMyTickets, getMyTicket, getDepartments, createTicket };
