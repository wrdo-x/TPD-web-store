import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api";
import useCatalogData from "../hooks/useCatalogData";

const inputClass = "mt-1 w-full rounded-lg border border-gray-300 p-3";
const sizeInputClass =
  "w-full rounded-lg border border-[#e5e0d8] px-3 py-2 text-sm outline-none focus:border-[#a18b72]";

function buildInitialSizes(product) {
  const sizes = Array.isArray(product.sizes) ? product.sizes : [];
  const stockBySize = product.stockBySize || {};
  return sizes.map((size) => ({
    size: String(size).trim().toUpperCase(),
    stock: Number(stockBySize[size] ?? 0),
  }));
}

function ProductImagesEditor({ product, onReload }) {
  const fileInputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [localImages, setLocalImages] = useState(
    () => product.imageItems || [],
  );

  useEffect(() => {
    setLocalImages(product.imageItems || []);
  }, [product.imageItems]);

  const MAX_IMAGES = 5;
  const canAdd = localImages.length < MAX_IMAGES;

  const handleUpload = async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    setError("");

    const allowed = ["image/jpeg", "image/png", "image/webp"];
    for (const f of files) {
      if (!allowed.includes(f.type)) {
        setError(`Файл ${f.name}: только JPG, PNG или WEBP.`);
        event.target.value = "";
        return;
      }
      if (f.size > 1024 * 1024) {
        setError(`Файл ${f.name} больше 1 МБ.`);
        event.target.value = "";
        return;
      }
    }

    const formData = new FormData();
    files.forEach((f) => formData.append("images", f));

    setBusy(true);
    try {
      const { data } = await api.post(
        `/admin/products/${product.id}/images`,
        formData,
      );
      setLocalImages(data.imageItems || []);
      onReload?.();
    } catch (err) {
      setError(
        err.response?.data?.error || "Не удалось загрузить изображения.",
      );
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDelete = async (image) => {
    if (!window.confirm("Удалить это изображение?")) return;
    setError("");
    setBusy(true);
    try {
      const { data } = await api.delete(
        `/admin/products/${product.id}/images/${image.id}`,
      );
      setLocalImages(data.imageItems || []);
      onReload?.();
    } catch (err) {
      setError(err.response?.data?.error || "Не удалось удалить изображение.");
    } finally {
      setBusy(false);
    }
  };

  const move = async (index, delta) => {
    const next = [...localImages];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setError("");
    setBusy(true);
    try {
      const { data } = await api.patch(
        `/admin/products/${product.id}/images/order`,
        { order: next.map((img) => img.id) },
      );
      setLocalImages(data.imageItems || []);
      onReload?.();
    } catch (err) {
      setError(err.response?.data?.error || "Не удалось изменить порядок.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-medium text-[#292929]">
          Фотографии товара ({localImages.length}/{MAX_IMAGES})
        </span>
      </div>

      <div className="rounded-xl border border-[#e5e0d8] bg-[#faf9f7] p-4">
        {error && (
          <p role="alert" className="mb-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {localImages.length > 0 && (
          <div className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {localImages.map((img, index) => (
              <div key={img.id} className="relative group">
                <img
                  src={img.url}
                  alt={`Фото ${index + 1}`}
                  className="h-32 w-full rounded-lg border border-[#e9e5de] bg-white object-cover"
                />
                {index === 0 && (
                  <span className="absolute left-2 top-2 rounded bg-[#292929] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-white">
                    Главная
                  </span>
                )}
                <div className="absolute right-1 top-1 flex gap-1 opacity-0 transition group-hover:opacity-100">
                  <button
                    type="button"
                    disabled={busy || index === 0}
                    onClick={() => move(index, -1)}
                    title="Влево"
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-xs text-[#292929] shadow disabled:opacity-40"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    disabled={busy || index === localImages.length - 1}
                    onClick={() => move(index, 1)}
                    title="Вправо"
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-xs text-[#292929] shadow disabled:opacity-40"
                  >
                    →
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDelete(img)}
                    title="Удалить"
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-red-500 text-xs text-white shadow hover:bg-red-600 disabled:opacity-40"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {canAdd && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={handleUpload}
              disabled={busy}
              className="block w-full text-sm text-[#625e57] file:mr-4 file:rounded-lg file:border-0 file:bg-[#292929] file:px-4 file:py-2.5 file:text-sm file:font-medium file:text-white hover:file:bg-[#45413c] disabled:opacity-50"
            />
            <p className="mt-2 text-xs text-[#858078]">
              JPG, PNG или WEBP, до 1 МБ. Можно выбрать несколько сразу. Первая
              картинка — главная в каталоге.
            </p>
          </>
        )}
        {!canAdd && (
          <p className="text-xs text-[#858078]">
            Достигнут лимит {MAX_IMAGES} изображений. Удалите лишние, чтобы
            добавить новые.
          </p>
        )}
      </div>
    </div>
  );
}

function EditForm({ product, categories, onReload }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sizes, setSizes] = useState(() => buildInitialSizes(product));

  const updateSizeRow = (index, field, value) => {
    setSizes((current) =>
      current.map((row, i) => (i === index ? { ...row, [field]: value } : row)),
    );
    setError("");
  };

  const addSizeRow = () => {
    setSizes((current) => [...current, { size: "", stock: 0 }]);
  };

  const removeSizeRow = (index) => {
    const row = sizes[index];
    const isExisting = (product.sizes || [])
      .map((s) => String(s).toUpperCase())
      .includes(String(row?.size || "").toUpperCase());
    if (isExisting) {
      const ok = window.confirm(
        `Удалить размер «${row.size}»? Позиции этого размера в корзинах покупателей станут недоступны.`,
      );
      if (!ok) return;
    }
    setSizes((current) => current.filter((_, i) => i !== index));
  };

  const validateSizes = () => {
    const seen = new Set();
    for (const row of sizes) {
      const size = String(row.size || "")
        .trim()
        .toUpperCase();
      if (!size) return "Укажите размер или удалите пустую строку.";
      if (size.length > 10) return "Размер — до 10 символов.";
      if (seen.has(size)) return `Размер «${size}» указан дважды.`;
      seen.add(size);
      const stock = Number(row.stock);
      if (!Number.isFinite(stock) || stock < 0)
        return `Некорректный остаток для размера «${size}».`;
    }
    return "";
  };

  async function save(event) {
    event.preventDefault();
    setError("");

    const form = new FormData(event.currentTarget);
    const changes = {};

    for (const [field, value] of form) {
      if (field === "sizes") continue;
      const original = product[field];
      if (field === "price") {
        if (Number(value) !== Number(original)) changes.price = value;
      } else {
        if (String(value) !== String(original ?? "")) changes[field] = value;
      }
    }

    const sizesError = validateSizes();
    if (sizesError) {
      setError(sizesError);
      return;
    }

    const normalizedSizes = sizes.map((row) => ({
      size: String(row.size).trim().toUpperCase(),
      stock: Math.max(0, Math.floor(Number(row.stock) || 0)),
    }));

    const sizesChanged =
      JSON.stringify(normalizedSizes) !==
      JSON.stringify(buildInitialSizes(product));

    if (!Object.keys(changes).length && !sizesChanged) {
      navigate("/admin/products");
      return;
    }

    if (sizesChanged) {
      changes.sizes = normalizedSizes;
    }

    setBusy(true);
    try {
      await api.patch(`/admin/products/${product.id}`, changes);
      navigate("/admin/products", { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || "Не удалось сохранить товар.");
      setBusy(false);
    }
  }

  return (
    <>
      <ProductImagesEditor product={product} onReload={onReload} />

      <form onSubmit={save} className="mt-6">
        <fieldset disabled={busy} className="grid gap-4">
          <label>
            Название
            <input
              className={inputClass}
              name="name"
              required
              maxLength={255}
              defaultValue={product.name}
            />
          </label>
          <label>
            Описание
            <textarea
              className={inputClass}
              name="description"
              rows={3}
              defaultValue={product.description ?? ""}
            />
          </label>
          <label>
            Цена, ₽
            <input
              className={inputClass}
              name="price"
              type="number"
              step="0.01"
              min="0.01"
              max="99999999.99"
              required
              defaultValue={product.price}
            />
          </label>
          <label>
            Категория
            <select
              className={inputClass}
              name="category_id"
              required
              defaultValue={product.category_id ?? ""}
            >
              {product.category_id == null && (
                <option value="" disabled>
                  Выберите категорию
                </option>
              )}
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>

          {/* Размеры и остатки */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium text-[#292929]">
                Размеры и остатки
              </span>
              <button
                type="button"
                onClick={addSizeRow}
                className="rounded-md border border-[#d8d3cb] bg-white px-3 py-1.5 text-xs text-[#292929] transition hover:border-[#292929]"
              >
                + Добавить размер
              </button>
            </div>
            <div className="rounded-xl border border-[#e5e0d8] bg-[#faf9f7] p-4">
              {sizes.length === 0 ? (
                <p className="text-sm text-[#858078]">
                  У товара нет размеров. Добавьте хотя бы один — иначе он будет
                  недоступен для покупки.
                </p>
              ) : (
                <ul className="space-y-2">
                  {sizes.map((row, index) => {
                    const isExisting = (product.sizes || [])
                      .map((s) => String(s).toUpperCase())
                      .includes(String(row.size || "").toUpperCase());
                    return (
                      <li
                        key={index}
                        className="grid grid-cols-[minmax(0,1fr)_120px_auto] items-center gap-2"
                      >
                        <input
                          type="text"
                          placeholder="Например, M"
                          maxLength={10}
                          value={row.size}
                          readOnly={isExisting}
                          onChange={(e) =>
                            updateSizeRow(index, "size", e.target.value)
                          }
                          className={`${sizeInputClass} ${
                            isExisting ? "bg-white text-[#292929]" : ""
                          }`}
                          title={
                            isExisting
                              ? "Размер уже существует — можно менять только остаток"
                              : undefined
                          }
                        />
                        <input
                          type="number"
                          min="0"
                          step="1"
                          placeholder="0"
                          value={row.stock}
                          onChange={(e) =>
                            updateSizeRow(index, "stock", e.target.value)
                          }
                          className={sizeInputClass}
                        />
                        <button
                          type="button"
                          onClick={() => removeSizeRow(index)}
                          aria-label="Удалить размер"
                          title={
                            isExisting
                              ? "Удалить размер из товара"
                              : "Убрать новый размер"
                          }
                          className="rounded-md px-2 py-2 text-sm text-[#918777] transition hover:text-[#292929]"
                        >
                          ×
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="mt-3 text-xs text-[#858078]">
                Остаток 0 — размер будет показан как «нет в наличии». Удаление
                размера уберёт его из товара; позиции в корзинах станут
                недоступны.
              </p>
            </div>
          </div>

          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}
          <div className="flex items-center gap-4">
            <button
              type="submit"
              className="rounded-lg bg-[#292929] px-5 py-3 text-white"
            >
              {busy ? "Сохраняем…" : "Сохранить"}
            </button>
            <Link to="/admin/products" className="underline">
              Отмена
            </Link>
          </div>
        </fieldset>
      </form>
    </>
  );
}

export default function AdminProductEdit({ id }) {
  const product = useCatalogData(`/products/${id}`);
  const categories = useCatalogData("/categories");
  const failed = [product, categories].find((request) => request.error);
  return (
    <section className="rounded-xl border border-[#e9e5de] bg-white p-6">
      <h2 className="text-xl font-semibold">Редактирование товара</h2>
      {failed ? (
        <p role="alert">
          {failed.error}{" "}
          <button className="underline" onClick={failed.retry}>
            Повторить
          </button>
        </p>
      ) : product.data && categories.data ? (
        <EditForm
          key={product.data.id}
          product={product.data}
          categories={categories.data}
          onReload={product.retry}
        />
      ) : (
        <p role="status">Загружаем товар…</p>
      )}
    </section>
  );
}
