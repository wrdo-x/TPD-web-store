import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import useCatalogData from "../hooks/useCatalogData";

const field = "rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm focus:border-[#a18b72]";
const pageSize = 8;
const priceFormat = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });
const sizeOrder = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"];

function getPaginationItems(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, "...", totalPages];
  }
  if (currentPage >= totalPages - 3) {
    return [
      1,
      "...",
      totalPages - 4,
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
      totalPages,
    ];
  }
  return [
    1,
    "...",
    currentPage - 1,
    currentPage,
    currentPage + 1,
    "...",
    totalPages,
  ];
}

export default function Catalog() {
  const [params, setParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const categories = useCatalogData("/categories");
  const sizes = useCatalogData("/products/sizes");
  const get = key => params.get(key) || "";
  const requestedCategory = get("category");
  // Старые ссылки с главной страницы содержат название вместо кода категории.
  const category = categories.data?.find(item => item.slug === requestedCategory)
    || categories.data?.find(item => item.name === requestedCategory);
  const query = new URLSearchParams({ limit: String(pageSize) });
  if (requestedCategory) query.set("category", category?.slug || requestedCategory);
  for (const key of ["search", "size", "sort", "minPrice", "maxPrice"]) {
    if (get(key).trim()) query.set(key, get(key).trim());
  }
  const page = Number(get("page"));
  if (Number.isSafeInteger(page) && page > 1) query.set("page", String(page));
  const priceError = get("minPrice") && get("maxPrice") && Number(get("minPrice")) > Number(get("maxPrice"));
  const result = useCatalogData(!priceError && (!requestedCategory || categories.data)
    ? `/products?${query}` : null);
  const totalPages = result.data?.pages || 0;
  const currentPage = result.data?.page || 1;
  const firstItem = (currentPage - 1) * pageSize + 1;
  const search = get("search").trim();
  const activeFilters = [
    ["category", category?.name || requestedCategory],
    ["size", get("size") && `Размер ${get("size")}`],
    ["minPrice", get("minPrice") && `От ${priceFormat.format(Number(get("minPrice")))} ₽`],
    ["maxPrice", get("maxPrice") && `До ${priceFormat.format(Number(get("maxPrice")))} ₽`],
    ["search", search && `Поиск «${search}»`],
  ].filter(([, label]) => label);
  const filterCount = activeFilters.filter(([key]) => key !== "search").length;
  const paginationItems = getPaginationItems(currentPage, totalPages);
  const update = (key, value, replace = false) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace });
  };
  const handlePageChange = page => update("page", page > 1 ? String(page) : "");
  const problem = [categories, sizes, result].find(resource => resource.error);
  const sortedSizes = [...(sizes.data || [])].sort((a, b) => {
    const rank = s => sizeOrder.includes(s) ? sizeOrder.indexOf(s) : sizeOrder.length;
    return rank(a) - rank(b) || a.localeCompare(b);
  });

  return (
    <main className="min-h-screen bg-[#f8f7f4]">
      <div className="mx-auto max-w-7xl px-5 py-12 md:px-8">
        <h1 className="mb-8 text-4xl font-semibold">Каталог</h1>
        <div className="mb-4 grid grid-cols-[auto_minmax(0,1fr)] items-stretch gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:gap-3">
          <input type="search" aria-label="Поиск по названию" placeholder="Поиск по названию товара"
            className={field + " col-span-2 min-w-0 sm:col-span-1"} value={get("search")}
            onChange={event => update("search", event.target.value, true)} />
          <button type="button" aria-expanded={filtersOpen} aria-controls="catalog-filters"
            onClick={() => setFiltersOpen(open => !open)}
            className={field + " inline-flex items-center justify-center gap-2 font-medium hover:border-[#a18b72]"}>
            {filterCount ? `Фильтры (${filterCount})` : "Фильтры"}
            <span aria-hidden="true" className={`size-2 border-b border-r border-current transition-transform ${filtersOpen ? "-rotate-[135deg]" : "rotate-45"}`} />
          </button>
          <select aria-label="Сортировка" className={field + " min-w-0"} value={get("sort")}
            onChange={event => update("sort", event.target.value)}>
            <option value="">По умолчанию</option>
            <option value="price-asc">Сначала дешевле</option>
            <option value="price-desc">Сначала дороже</option>
          </select>
        </div>
        <div id="catalog-filters" hidden={!filtersOpen} className="mb-5 rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="grid gap-1 text-sm">Категория
              <select className={field} value={category?.slug || requestedCategory}
                onChange={event => update("category", event.target.value)}>
                <option value="">Все категории</option>
                {requestedCategory && !category && <option value={requestedCategory}>{requestedCategory}</option>}
                {categories.data?.map(item => <option key={item.id} value={item.slug}>{item.name}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm">Размер
              <select className={field} value={get("size")} onChange={event => update("size", event.target.value)}>
                <option value="">Все размеры</option>
                {sortedSizes.map(size => <option key={size}>{size}</option>)}
              </select>
            </label>
            <fieldset className="min-w-0 sm:col-span-2 lg:col-span-1">
              <legend className="mb-1 text-sm">Цена, ₽</legend>
              <div className="grid grid-cols-2 gap-2">
                {[["minPrice", "От"], ["maxPrice", "До"]].map(([key, label]) => (
                  <label key={key} className="flex min-w-0 items-center gap-2 rounded-lg border border-gray-200 px-3 focus-within:border-[#a18b72]">
                    <span className="text-sm text-gray-500">{label}</span>
                    <input type="number" min="0" step="0.01" inputMode="decimal"
                      className="w-full min-w-0 py-3 text-sm outline-none" value={get(key)}
                      onChange={event => update(key, event.target.value, true)} />
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        </div>
        {(activeFilters.length > 0 || get("sort")) && (
          <div role="group" aria-label="Активные параметры каталога" className="mb-5 flex flex-wrap items-center gap-2">
            {activeFilters.map(([key, label]) => (
              <button key={key} type="button" aria-label={`Снять фильтр: ${label}`}
                onClick={() => update(key, "")}
                className="inline-flex max-w-full items-center gap-2 rounded-full border border-gray-300 bg-white px-3 py-1.5 text-sm hover:border-gray-600">
                <span className="truncate">{label}</span><span aria-hidden="true">×</span>
              </button>
            ))}
            <button type="button" className="px-2 text-sm underline" onClick={() => setParams({})}>Сбросить всё</button>
          </div>
        )}
        {problem && <p role="alert">{problem.error} <button className="underline" onClick={problem.retry}>Повторить</button></p>}
        {priceError ? <p role="alert">Минимальная цена должна быть меньше максимальной или равна ей.</p>
          : result.data ? <>
            <p role="status" className="mb-5 text-sm text-gray-600">{result.data.items.length
                ? `Показаны ${firstItem}–${firstItem + result.data.items.length - 1} из ${result.data.total}`
                : "Найдено товаров: 0"}</p>
            {result.data.items.length ? <div className="grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4">
              {result.data.items.map(product => <ProductCard key={product.id} product={product} />)}
            </div> : <div className="rounded-xl bg-white p-10 text-center">
              <p>Товары не найдены</p>
              {search && <button type="button" className="mt-3 text-sm underline"
                onClick={() => update("search", "")}>Очистить поиск</button>}
            </div>}
          </> : !problem && <p role="status">Загружаем товары…</p>}
        {totalPages > 1 && (
          <nav aria-label="Страницы каталога" className="mt-12 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
              className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm text-[#625e57] transition hover:border-[#292929] disabled:opacity-40"
            >
              Назад
            </button>
            {paginationItems.map((item, index) =>
              item === "..." ? (
                <span key={`ellipsis-${index}`} className="px-2 text-gray-400">
                  ...
                </span>
              ) : (
                <button
                  key={item}
                  aria-current={currentPage === item ? "page" : undefined}
                  type="button"
                  onClick={() => handlePageChange(item)}
                  className={`h-10 min-w-10 rounded-lg border px-3 text-sm transition ${currentPage === item ? "border-[#292929] bg-[#292929] text-white" : "border-gray-200 bg-white text-[#625e57] hover:border-[#292929]"}`}
                >
                  {item}
                </button>
              ),
            )}
            <button
              type="button"
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm text-[#625e57] transition hover:border-[#292929] disabled:opacity-40"
            >
              Вперёд
            </button>
          </nav>
        )}
      </div>
    </main>
  );
}
