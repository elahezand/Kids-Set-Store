"use client";

import { useEffect, useMemo, useState } from "react";
import { LuSlidersHorizontal } from "react-icons/lu";
import { HiSearch, HiX } from "react-icons/hi";
import { useQueryParams } from "@/services/client/listing";
import { CURRENCY } from "@/utils/format";
import type {
  CategoryFilter,
  CategoryNode,
  CategoryOption,
  ListingFilterKey,
  ListingSort,
  SelectOption,
} from "@/types";

const MAX_PRICE = 400;
const VARIANT_SLUGS = ["size", "color"];

const SORTS: SelectOption<ListingSort>[] = [
  { value: "latest", label: "Latest" },
  { value: "popularity", label: "Top rated" },
  { value: "bestSelling", label: "Best selling" },
  { value: "price", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
];
const isVariantFilter = (filter: CategoryFilter) => VARIANT_SLUGS.includes(filter.slug);

const flatten = (nodes: CategoryNode[] = [], depth = 0): CategoryOption[] =>
  nodes.flatMap((node) => [
    { slug: node.slug, label: `${"- ".repeat(depth)}${node.title}` },
    ...flatten(node.children, depth + 1),
  ]);

const parseSpecs = (raw: string | null): Record<string, string> => {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

const controlClass =
  "w-full rounded-xl border border-brand-200 bg-shop-surface px-4 py-2.5 text-sm text-text outline-none transition-all focus:border-brand-400 dark:border-white/15 dark:bg-ink-900 dark:focus:border-brand-300 dark:text-gray-100 sm:text-base";

interface FilterSectionProps {
  categories?: CategoryNode[];
  categoryFilters?: CategoryFilter[];
}

export default function FilterSection({ categories = [], categoryFilters = [] }: FilterSectionProps) {
  const { get, update, clear, isPending, searchParams } = useQueryParams<ListingFilterKey>();

  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState(get("q"));
  const [maxPrice, setMaxPrice] = useState(get("max") || String(MAX_PRICE));

  useEffect(() => {
    setSearch(searchParams.get("q") ?? "");
    setMaxPrice(searchParams.get("max") || String(MAX_PRICE));
  }, [searchParams]);

  const specs = useMemo(() => parseSpecs(searchParams.get("filter")), [searchParams]);

  const set = (changes: Partial<Record<ListingFilterKey, string>>, drop: string[] = []) => update(changes, drop);

  const commitPrice = () => set({ max: maxPrice === String(MAX_PRICE) ? "" : maxPrice });

  const changeCategory = (slug: string) => set({ category: slug, size: "", color: "", material: "", filter: "" });

  const valueOf = (filter: CategoryFilter) =>
    isVariantFilter(filter) ? get(filter.slug as ListingFilterKey) : (specs[filter.slug] ?? "");

  const setFilterValue = (filter: CategoryFilter, value: string) => {
    if (isVariantFilter(filter)) {
      set({ [filter.slug]: value } as Partial<Record<ListingFilterKey, string>>);
      return;
    }

    const next = { ...specs };
    if (value) next[filter.slug] = value;
    else delete next[filter.slug];

    set({ filter: Object.keys(next).length ? JSON.stringify(next) : "" }, ["material"]);
  };

  const choiceFilters = categoryFilters.filter((f) => f.type === "select" || f.type === "radio");
  const booleanFilters = categoryFilters.filter((f) => f.type === "boolean");

  const categoriesBySlug = flatten(categories);
  const appliedFilters = [
    get("q") && `Search: ${get("q")}`,
    get("category") &&
      (categoriesBySlug.find(({ slug }) => slug === get("category"))?.label.replace(/^(?:- )+/, "") ?? get("category")),
    get("max") && `Up to ${get("max")} ${CURRENCY}`,
    get("inStock") === "true" && "In stock",
    get("onSale") === "true" && "On sale",
    ...categoryFilters.flatMap((filter) => {
      const value = valueOf(filter);
      if (!value) return [];
      if (filter.type === "boolean") return value === "true" ? [filter.name] : [];
      const option = filter.options?.find((item) => item.value === value);
      return [`${filter.name}: ${option?.label ?? value}`];
    }),
  ].filter(Boolean);

  return (
    <div
      className={`mb-4 bg-shop-surface p-3 sm:p-4 transition-opacity dark:bg-ink-800/60 ${isPending ? "opacity-70" : ""}`}
      aria-busy={isPending}
    >
      <form
        id="catalog-search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          set({ q: search.trim() });
        }}
        className="mb-3 flex scroll-mt-24 gap-2"
      >
        <div className="relative flex-1">
          <HiSearch className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products..."
            aria-label="Search products"
            maxLength={100}
            className={`${controlClass} pl-10`}
          />
        </div>
        <button type="submit" className="btn btn-secondary px-6" disabled={isPending}>
          Search
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn btn-secondary"
          aria-expanded={showFilters}
          aria-controls="catalog-filters"
          onClick={() => setShowFilters(!showFilters)}
        >
          <LuSlidersHorizontal aria-hidden="true" size={16} /> Filters
        </button>
        <select
          aria-label="Sort"
          value={get("sort")}
          onChange={(e) => set({ sort: e.target.value })}
          className={controlClass + " sm:w-auto"}
        >
          <option value="">Sort: newest</option>
          {SORTS.map((sort) => (
            <option key={sort.value} value={sort.value}>
              {sort.label}
            </option>
          ))}
        </select>
      </div>
      <div id="catalog-filters" className={showFilters ? "mt-3" : "hidden"}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <select
            aria-label="Category"
            value={get("category")}
            onChange={(e) => changeCategory(e.target.value)}
            className={controlClass}
          >
            <option value="">All categories</option>
            {categoriesBySlug.map((option) => (
              <option key={option.slug} value={option.slug}>
                {option.label}
              </option>
            ))}
          </select>

          <label className={`${controlClass} flex flex-col gap-1`}>
            <span className="text-xs text-gray-600 dark:text-gray-300">
              Max price: {maxPrice} {CURRENCY}
            </span>
            <input
              type="range"
              min="0"
              max={MAX_PRICE}
              step="5"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              onPointerUp={commitPrice}
              onKeyUp={commitPrice}
              className="w-full accent-brand-500"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className={`${controlClass} flex cursor-pointer items-center gap-2`}>
              <input
                type="checkbox"
                className="checkbox"
                checked={get("inStock") === "true"}
                onChange={(e) => set({ inStock: e.target.checked ? "true" : "" })}
              />
              In stock
            </label>

            <label className={`${controlClass} flex cursor-pointer items-center gap-2`}>
              <input
                type="checkbox"
                className="checkbox"
                checked={get("onSale") === "true"}
                onChange={(e) => set({ onSale: e.target.checked ? "true" : "" })}
              />
              On sale
            </label>
          </div>
        </div>

        {(choiceFilters.length > 0 || booleanFilters.length > 0) && (
          <div className="mt-3 border-t border-brand-100 pt-3 dark:border-white/10">
            {choiceFilters.length > 0 && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {choiceFilters.map((filter) => (
                  <select
                    key={filter.slug}
                    aria-label={filter.name}
                    value={valueOf(filter)}
                    onChange={(e) => setFilterValue(filter, e.target.value)}
                    className={controlClass}
                  >
                    <option value="">{`Any ${filter.name.toLowerCase()}`}</option>
                    {filter.options.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                ))}
              </div>
            )}

            {booleanFilters.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {booleanFilters.map((filter) => {
                  const active = valueOf(filter) === "true";
                  return (
                    <button
                      key={filter.slug}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFilterValue(filter, active ? "" : "true")}
                      className={`rounded-full border-2 px-4 py-1.5 text-sm font-medium transition-colors ${
                        active
                          ? "border-brand-600 bg-brand-600 text-white"
                          : "border-brand-200 bg-shop-surface text-text hover:border-brand-400 dark:bg-ink-800 dark:text-gray-100"
                      }`}
                    >
                      {filter.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {appliedFilters.length > 0 && (
        <ul aria-label="Active filters" className="mt-3 flex flex-wrap gap-2">
          {appliedFilters.map((label, index) => (
            <li
              key={index}
              className="bg-brand-100 px-2.5 py-1 text-xs text-shop-brown dark:bg-ink-900 dark:text-shop-cream"
            >
              {label}
            </li>
          ))}
        </ul>
      )}
      {appliedFilters.length > 0 && (
        <button
          type="button"
          onClick={() => {
            setSearch("");
            clear();
          }}
          className="mt-3 inline-flex items-center gap-1 text-sm text-gray-700 hover:text-brand-600 dark:text-gray-300"
        >
          <HiX className="size-4" />
          Clear filters
        </button>
      )}
    </div>
  );
}
