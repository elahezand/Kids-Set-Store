import { Query } from "@tanstack/react-query";
import mongoose from "mongoose";

export type ListQuery = Record<string, unknown> & { cursor?: string };

type ListFilters = {
  dateField?: string;
  statuses?: readonly (string | number)[];
  statusField?: string;
  search?: readonly string[];
  base?: Record<string, unknown>;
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

const dateRangeFilter = (query: ListQuery = {}) => {
  const range: { $gte?: Date; $lte?: Date } = {};

  if (query.preset && query.preset !== "all") {
    const presets: Record<string, number | undefined> = { today: 0, "7d": 6, "30d": 29, "90d": 89 };
    const days = presets[String(query.preset)];

    if (days !== undefined) {
      const from = new Date();
      from.setDate(from.getDate() - days);
      from.setHours(0, 0, 0, 0);
      return {"createdAt" : { $gte: from } };
    }
  }

  const from = query.from ? startOfDay(query.from as string | number) : null;
  const to = query.to ? endOfDay(query.to as string | number) : null;

  if (from) range.$gte = from;
  if (to) range.$lte = to;

  return Object.keys(range).length ? { "createdAt": range } : {};
};

const searchFilter = (query: ListQuery = {}, search: readonly string[] = []) => {
  const term = String(query.q || "").trim();
  if (!term || !search.length) return {};

  return search.length === 1 ? { [search[0]]: { $regex: escapeRegex(term.slice(0, 100)), $options: "i" } } : { $or: search.map((field) => ({ [field]: { $regex: escapeRegex(term.slice(0, 100)), $options: "i" } })) };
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
  const {statuses = [], statusField = "status", search = [], base = {} } = options;

  return {
    ...base,
    ...dateRangeFilter(query),
    ...statusFilter(query, statuses, statusField),
    ...searchFilter(query, search),
  };
};

const listLimit = (query: ListQuery = {}, fallback = 20, max = 100) => Math.min(Math.max(Number(query.limit) || fallback, 1), max);

export { buildListQuery, dateRangeFilter, searchFilter, statusFilter, idFilter, listLimit };
