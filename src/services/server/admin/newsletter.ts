import Newsletter from "@/model/newsletter";
import { type ListQuery, listLimit, buildListQuery } from "@/utils/listQuery";
import { paginate } from "@/utils/paginate";

const getAll = async (searchParams?: URLSearchParams | ListQuery | null) => {
  const query =
    searchParams instanceof URLSearchParams ? Object.fromEntries(searchParams.entries()) : searchParams || {};

  return paginate(Newsletter, {
    limit: listLimit(query),
    cursor: query.cursor || null,
    filters: buildListQuery(query, { search: ["email"] }),
    sort: { _id: -1 },
  });
};

const countAll = () => Newsletter.countDocuments();

export { getAll, countAll };
