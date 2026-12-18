import { useLanguage } from "../i18n/language";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api";

// Форматирование цены
function formatPrice(price, locale) {
  const value = Number(price);

  if (!Number.isFinite(value)) {
    return "—";
  }

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 2,
  }).format(value);
}

// Отображение фотографии товара
function ProductImage({ image, name }) {
  const { t } = useLanguage();
  const [hasError, setHasError] = useState(false);

  if (!image || hasError) {
    return (
      <div
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-[#f3eee7] text-xs text-[#a18b72]"
        aria-label={t("Фотография отсутствует")}
      >
        {t("Фото")}
      </div>
    );
  }

  return (
    <img
      src={image}
      alt={t("Фотография товара: {0}", name)}
      loading="lazy"
      onError={() => setHasError(true)}
      className="h-14 w-14 shrink-0 rounded-lg border border-[#e9e5de] bg-white object-cover"
    />
  );
}

// Страница управления товарами
export default function AdminProducts() {
  const { t, locale } = useLanguage();
  const [products, setProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Загрузка товаров с Backend
  useEffect(() => {
    let isMounted = true;

    const loadProducts = async () => {
      try {
        const response = await api.get("/products", {
          params: {
            page: 1,
            limit: 100,
          },
        });

        if (!isMounted) return;

        const items = response.data?.items;

        if (!Array.isArray(items)) {
          throw new Error("Некорректный формат ответа сервера.");
        }

        setProducts(items);
        setError("");
      } catch (requestError) {
        if (!isMounted) return;

        setError(
          requestError.response?.data?.error ||
            "Не удалось загрузить товары. Проверьте подключение к серверу.",
        );
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    loadProducts();

    return () => {
      isMounted = false;
    };
  }, [reloadKey]);

  // Повторная загрузка
  const handleRetry = () => {
    setError("");
    setIsLoading(true);
    setReloadKey((key) => key + 1);
  };

  // Удаление товара
  const handleDelete = async (product) => {
    const confirmed = window.confirm(
      t("Вы действительно хотите удалить товар «{0}»?", product.name),
    );

    if (!confirmed) return;

    setDeletingId(product.id);
    setError("");

    try {
      await api.delete(`/products/${product.id}`);

      setProducts((currentProducts) =>
        currentProducts.filter(
          (item) => String(item.id) !== String(product.id),
        ),
      );
    } catch (deleteError) {
      const status = deleteError.response?.status;

      if (status === 401) {
        setError("Необходимо авторизоваться заново.");
      } else if (status === 403) {
        setError(t("У вас недостаточно прав для удаления товаров."));
      } else {
        setError(
          deleteError.response?.data?.error ||
            "Не удалось удалить товар. Попробуйте ещё раз.",
        );
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="rounded-xl border border-[#e9e5de] bg-white p-6 shadow-sm sm:p-8">
      {/* Заголовок */}
      <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold text-[#292929]">
            {t("Товары")}
          </h2>

          <p className="mt-2 text-sm text-[#858078]">
            {t("Управление ассортиментом интернет-магазина.")}
          </p>
        </div>

        {!isLoading && !error && (
          <span className="text-sm text-[#858078]">
            {t("Всего товаров:")} {products.length}
          </span>
        )}
      </div>

      {/* Кнопка добавления */}
      <div className="mb-6">
        <Link
          to="/admin/products/new"
          className="inline-flex rounded-lg bg-[#292929] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#45413c]"
        >
          {t("+ Добавить товар")}
        </Link>
      </div>

      {/* Ошибка */}
      {error && (
        <div
          role="alert"
          className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {t(error)}
        </div>
      )}

      {/* Загрузка */}
      {isLoading ? (
        <div className="py-12 text-center text-sm text-[#858078]">
          {t("Загружаем товары...")}
        </div>
      ) : error && products.length === 0 ? (
        <button
          type="button"
          onClick={handleRetry}
          className="rounded-lg bg-[#292929] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#45413c]"
        >
          {t("Повторить загрузку")}
        </button>
      ) : products.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-lg font-medium text-[#292929]">
            {t("Товаров пока нет")}
          </p>

          <p className="mt-2 text-sm text-[#858078]">
            {t("Добавленные товары появятся здесь.")}
          </p>

          <Link
            to="/admin/products/new"
            className="mt-5 inline-flex rounded-lg bg-[#292929] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#45413c]"
          >
            {t("Добавить первый товар")}
          </Link>
        </div>
      ) : (
        /* Таблица товаров */
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left">
            <thead>
              <tr className="border-b border-[#eeeae4] text-xs uppercase tracking-wider text-[#a18b72]">
                <th className="px-4 py-4">ID</th>
                <th className="px-4 py-4">{t("Товар")}</th>
                <th className="px-4 py-4">{t("Категория")}</th>
                <th className="px-4 py-4">{t("Цена")}</th>
                <th className="px-4 py-4">{t("Остатки")}</th>
                <th className="px-4 py-4 text-right">{t("Действия")}</th>
              </tr>
            </thead>

            <tbody>
              {products.map((product) => (
                <tr
                  key={product.id}
                  className="border-b border-[#f0ede8] transition hover:bg-[#faf9f7]"
                >
                  {/* ID */}
                  <td className="px-4 py-4 text-sm text-[#858078]">
                    {product.id}
                  </td>

                  {/* Товар */}
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      <ProductImage
                        key={`${product.id}-${product.image || "no-image"}`}
                        image={product.image}
                        name={product.name}
                      />

                      <span className="max-w-xs text-sm font-medium text-[#292929]">
                        {product.name}
                      </span>
                    </div>
                  </td>

                  {/* Категория */}
                  <td className="px-4 py-4 text-sm text-[#625e57]">
                    {product.category_name || t("Без категории")}
                  </td>

                  {/* Цена */}
                  <td className="px-4 py-4 text-sm font-medium text-[#292929]">
                    {formatPrice(product.price, locale)}
                  </td>

                  {/* Остатки */}
                  <td className="px-4 py-4 text-sm text-[#625e57]">
                    {(() => {
                      const entries = Object.entries(product.size_stock || {});
                      if (!entries.length)
                        return <span className="text-[#c4bfb5]">—</span>;
                      const total = entries.reduce(
                        (sum, [, n]) => sum + Number(n || 0),
                        0,
                      );
                      return (
                        <div>
                          <div className="font-medium text-[#292929]">
                            {total} {t("шт.")}
                          </div>
                          <div className="mt-1 text-xs text-[#858078]">
                            {entries
                              .map(([size, n]) => `${size}: ${n}`)
                              .join(" · ")}
                          </div>
                        </div>
                      );
                    })()}
                  </td>

                  {/* Действия */}
                  <td className="whitespace-nowrap px-4 py-4 text-right">
                    <Link
                      to={`/admin/products/${product.id}/edit`}
                      aria-label={t("Изменить {0}", product.name)}
                      className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-gray-100"
                    >
                      {t("Изменить")}
                    </Link>
                    <button
                      type="button"
                      disabled={deletingId === product.id}
                      onClick={() => handleDelete(product)}
                      className="rounded-lg px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                      aria-label={t("Удалить {0}", product.name)}
                    >
                      {deletingId === product.id
                        ? t("Удаление...")
                        : t("Удалить")}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Повторная загрузка при ошибке */}
      {!isLoading && products.length > 0 && error && (
        <button
          type="button"
          onClick={handleRetry}
          className="mt-5 rounded-lg bg-[#292929] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#45413c]"
        >
          {t("Повторить загрузку")}
        </button>
      )}
    </div>
  );
}
