import Ticket from "@/model/ticket";
import Department from "@/model/department";
import SubDepartment from "@/model/subDepartment";
import { idFilter, type ListQuery, listLimit, buildListQuery } from "@/utils/listQuery";
import { paginate } from "@/utils/paginate";

const TICKET_STATUS = { answered: true, waiting: false };

const getAllTickets = async ({ status, ...query }: ListQuery = {}) =>
  paginate(Ticket, {
    limit: listLimit(query, 15, 50),
    cursor: query.cursor || null,
    filters: {
      ...buildListQuery(query, {
        base: { parent: null, ...idFilter(query, "user"), ...idFilter(query, "department") },
        search: ["title"],
      }),
      ...(status === "answered" || status === "waiting" ? { isAnswer: TICKET_STATUS[status] } : {}),
    },
    select: "title priority isAnswer department subDepartment user createdAt",
    populate: [
      { path: "user", select: "username phone email" },
      { path: "department", select: "title", model: Department },
      { path: "subDepartment", select: "title", model: SubDepartment },
    ],
    sort: { _id: -1 },
  });

export { getAllTickets };
