import Newsletter from "@/model/newsletter";
import { paginateList, type ListQuery } from "@/utils/listQuery";

const getAll = async (searchParams?: URLSearchParams | ListQuery | null) => {
  const query =
    searchParams instanceof URLSearchParams ? Object.fromEntries(searchParams.entries()) : searchParams || {};

  return paginateList(Newsletter, query, { search: ["email"] });
};

const countAll = () => Newsletter.countDocuments();

export { getAll, countAll };
