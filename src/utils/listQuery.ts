import mongoose from "mongoose";

import { paginate, type PaginationModel, type PaginationOptions } from "@/utils/paginate";
export type ListQuery = Record<string, unknown> & { cursor?: string };
type ListFilters = {
  dateField?: string;
  statuses?: readonly (string | number)[];
  statusField?: string;
  search?: readonly string[];
  ids?: Readonly<Record<string, string>>;
  base?: Record<string, unknown>;
};
type ListOptions = ListFilters & Omit<PaginationOptions, "limit" | "cursor"> & {
  defaultLimit?: number;
  maxLimit?: number;
};

const escapeRegex = (text: unknown) => String(text).replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");

const toDate = (value: string | number) => (/^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? new Date(`${value}T00:00:00`) : new Date(value));

const startOfDay = (value: string | number) => {
  const date = toDate(value);
  if (Number.isNaN(date.getTime())) return null;
  date.setHours(0, 0, 0, 0);
  return date;
};

const endOfDay = (value: string | number) => {
  const date = toDate(value);
  if (Number.isNaN(date.getTime())) return null;
  date.setHours(23, 59, 59, 999);
  return date;
};

const dateRangeFilter = (query: ListQuery = {}, field = "createdAt") => {
  const range: { $gte?: Date; $lte?: Date } = {};

  if (query.preset && query.preset !== "all") {
    const presets: Record<string, number | undefined> = { today: 0, "7d": 6, "30d": 29, "90d": 89 };
    const days = presets[String(query.preset)];
    if (days !== undefined) {
      const from = new Date();
      from.setDate(from.getDate() - days);
      from.setHours(0, 0, 0, 0);
      return { [field]: { $gte: from } };
    }
  }

  const from = query.from ? startOfDay(query.from as string | number) : null;
  const to = query.to ? endOfDay(query.to as string | number) : null;
  if (from) range.$gte = from;
  if (to) range.$lte = to;

  return Object.keys(range).length ? { [field]: range } : {};
};

const searchFilter = (query: ListQuery = {}, fields: readonly string[] = []) => {
  const term = String(query.q || "").trim();
  if (!term || !fields.length) return {};

  const regex = new RegExp(escapeRegex(term.slice(0, 100)), "i");
  return fields.length === 1 ? { [fields[0]]: regex } : { $or: fields.map((field) => ({ [field]: regex })) };
};

const statusFilter = (query: ListQuery = {}, allowed: readonly (string | number)[] = [], field = "status") => {
  const value = query[field];
  if (!value || value === "all") return {};
  return allowed.length && !allowed.some((entry) => entry === value) ? {} : { [field]: value };
};

const idFilter = (query: ListQuery = {}, param: string, field = param) => {
  const value = query[param];
  return typeof value === "string" && mongoose.Types.ObjectId.isValid(value) ? { [field]: new mongoose.Types.ObjectId(value) } : {};
};

const buildListQuery = (query: ListQuery = {}, options: ListFilters = {}) => {
  const { dateField = "createdAt", statuses = [], statusField = "status", search = [], ids = {}, base = {} } = options;

  const idFilters = Object.entries(ids).reduce(
    (acc, [param, field]) => ({ ...acc, ...idFilter(query, param, field) }),
    {}
  );

  return {
    ...base,
    ...dateRangeFilter(query, dateField),
    ...statusFilter(query, statuses, statusField),
    ...searchFilter(query, search),
    ...idFilters,
  };
};

const listLimit = (query: ListQuery = {}, fallback = 20, max = 100) => Math.min(Math.max(Number(query.limit) || fallback, 1), max);

const paginateList = <Row>(
  Model: PaginationModel<Row>,
  query: ListQuery = {},
  options: ListOptions = {},
) =>
  paginate<Row>(Model, {
    limit: listLimit(query, options.defaultLimit, options.maxLimit),
    cursor: query.cursor || null,
    filters: {
      ...buildListQuery(query, options),
      ...options.filters,
    },
    sort: options.sort ?? { _id: -1 },
    populate: options.populate ?? null,
    select: options.select ?? null,
  });


export { paginateList, buildListQuery, dateRangeFilter, searchFilter, statusFilter, idFilter, listLimit };
