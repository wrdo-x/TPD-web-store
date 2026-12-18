import { useLanguage } from "../i18n/language";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api";
import useCatalogData from "../hooks/useCatalogData";

const inputClass = "mt-1 w-full rounded-lg border border-gray-300 p-3";
const sizeInputClass =
  "w-full rounded-lg border border-[#e5e0d8] px-3 py-2 text-sm outline-none focus:border-[#a18b72]";

function buildInitialSizes(product) {
  const sizes = Array.isArray(product.sizes) ? product.sizes : [];
  const stock = product.size_stock || {};
  return sizes.map((size) => ({
    size: String(size).trim().toUpperCase(),
    stock: Number(stock[size] ?? 0),
  }));
}

function EditForm({ product, categories, onReload }) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [sizes, setSizes] = useState(() => buildInitialSizes(product));
  const [currentImages, setCurrentImages] = useState(
    () => product.image_items || [],
  );
  const [newFiles, setNewFiles] = useState([]);
  const [removeIds, setRemoveIds] = useState([]);

  useEffect(() => {
    setSizes(buildInitialSizes(product));
    setCurrentImages(product.image_items || []);
  }, [product]);

  const updateSizeRow = (index, field, value) => {
    setSizes((current) =>
      current.map((row, i) => (i === index ? { ...row, [field]: value } : row)),
    );
    setError("");
  };

  const addSizeRow = () => {
    setSizes((current) => [...current, { size: "", stock: 0 }]);
  };

  const removeSizeRow = async (index) => {
    const row = sizes[index];
    const isExisting = (product.sizes || [])
      .map((s) => String(s).toUpperCase())
      .includes(String(row?.size || "").toUpperCase());

    if (isExisting) {
      const ok = window.confirm(
        t(
          "Удалить размер «{0}»? Позиции этого размера в корзинах покупателей станут недоступны.",
          row.size,
        ),
      );
      if (!ok) return;
    }

    const nextSizes = sizes.filter((_, i) => i !== index);

    if (isExisting) {
      setBusy(true);
      setError("");
      try {
        const normalized = nextSizes.map((r) => ({
          size: String(r.size).trim().toUpperCase(),
          stock: Math.max(0, Math.floor(Number(r.stock) || 0)),
        }));
        const { data } = await api.patch(`/admin/products/${product.id}`, {
          sizes: normalized,
        });
        setSizes(buildInitialSizes(data));
        setCurrentImages(data.image_items || []);
        if (typeof onReload === "function") onReload();
      } catch (err) {
        setError(err.response?.data?.error || "Не удалось удалить размер.");
      } finally {
        setBusy(false);
      }
      return;
    }

    setSizes(nextSizes);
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

  const handleFiles = (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    setError("");
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    for (const f of files) {
      if (!allowed.includes(f.type)) {
        setError(t("Файл {0} имеет недопустимый формат.", f.name));
        event.target.value = "";
        return;
      }
      if (f.size > 1024 * 1024) {
        setError(t("Файл {0} превышает 1 МБ.", f.name));
        event.target.value = "";
        return;
      }
    }
    setNewFiles(files);
  };

  const toggleRemoveImage = (imgId) => {
    setRemoveIds((current) =>
      current.includes(imgId)
        ? current.filter((id) => id !== imgId)
        : [...current, imgId],
    );
  };

  async function save(event) {
    event.preventDefault();
    setError("");

    const sizesError = validateSizes();
    if (sizesError) {
      setError(sizesError);
      return;
    }

    const normalizedSizes = sizes.map((row) => ({
      size: String(row.size).trim().toUpperCase(),
      stock: Math.max(0, Math.floor(Number(row.stock) || 0)),
    }));

    const formEl = event.currentTarget;
    const name = formEl.elements.name.value;
    const description = formEl.elements.description.value;
    const price = formEl.elements.price.value;
    const category_id = formEl.elements.category_id.value;

    const changes = {};
    if (name !== product.name) changes.name = name;
    if (description !== (product.description ?? ""))
      changes.description = description;
    if (Number(price) !== Number(product.price)) changes.price = price;
    if (Number(category_id) !== Number(product.category_id))
      changes.category_id = category_id;

    const initialSizesJson = JSON.stringify(buildInitialSizes(product));
    const sizesChanged = JSON.stringify(normalizedSizes) !== initialSizesJson;
    const hasPhotoChanges = newFiles.length > 0 || removeIds.length > 0;

    if (!Object.keys(changes).length && !sizesChanged && !hasPhotoChanges) {
      navigate("/admin/products");
      return;
    }

    if (sizesChanged) changes.sizes = normalizedSizes;

    setBusy(true);
    try {
      if (hasPhotoChanges) {
        const fd = new FormData();
        Object.entries(changes).forEach(([k, v]) => {
          if (k === "sizes") fd.append("sizes", JSON.stringify(v));
          else fd.append(k, String(v));
        });
        if (sizesChanged) fd.append("sizes", JSON.stringify(normalizedSizes));
        if (removeIds.length)
          fd.append("remove_image_ids", JSON.stringify(removeIds));
        newFiles.forEach((f) => fd.append("images", f));

        await api.patch(`/admin/products/${product.id}`, fd);
      } else {
        await api.patch(`/admin/products/${product.id}`, changes);
      }
      navigate("/admin/products", { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || "Не удалось сохранить товар.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="mt-4">
      <fieldset disabled={busy} className="grid gap-4">
        <label>
          {t("Название")}
          <input
            className={inputClass}
            name="name"
            required
            maxLength={255}
            defaultValue={product.name}
          />
        </label>
        <label>
          {t("Описание")}
          <textarea
            className={inputClass}
            name="description"
            rows={3}
            defaultValue={product.description ?? ""}
          />
        </label>
        <label>
          {t("Цена, ₽")}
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
          {t("Категория")}
          <select
            className={inputClass}
            name="category_id"
            required
            defaultValue={product.category_id ?? ""}
          >
            {product.category_id == null && (
              <option value="" disabled>
                {t("Выберите категорию")}
              </option>
            )}
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-medium text-[#292929]">
              {t("Размеры и остатки")}
            </span>
            <button
              type="button"
              onClick={addSizeRow}
              className="rounded-md border border-[#d8d3cb] bg-white px-3 py-1.5 text-xs text-[#292929] transition hover:border-[#292929]"
            >
              {t("+ Добавить размер")}
            </button>
          </div>
          <div className="rounded-xl border border-[#e5e0d8] bg-[#faf9f7] p-4">
            {sizes.length === 0 ? (
              <p className="text-sm text-[#858078]">
                {t(
                  "У товара нет размеров. Добавьте хотя бы один — иначе он будет недоступен для покупки.",
                )}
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
                        placeholder={t("Например, M")}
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
                            ? t(
                                "Размер уже существует — можно менять только остаток",
                              )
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
                        aria-label={t("Удалить размер")}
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
              {t(
                "Остаток 0 — размер будет показан как «нет в наличии». Удаление размера уберёт его из товара.",
              )}
            </p>
          </div>
        </div>

        <div>
          <span className="text-sm font-medium text-[#292929]">
            {t("Фотографии товара")}
          </span>
          <div className="mt-2 rounded-xl border border-[#e5e0d8] bg-[#faf9f7] p-4">
            {currentImages.length > 0 && (
              <div className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
                {currentImages.map((img) => {
                  const marked = removeIds.includes(img.id);
                  return (
                    <div key={img.id} className="relative group">
                      <img
                        src={img.url}
                        alt=""
                        className={`h-32 w-full rounded-lg border border-[#e9e5de] object-cover transition ${
                          marked ? "opacity-40 line-through" : ""
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => toggleRemoveImage(img.id)}
                        className={`absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full text-xs shadow ${
                          marked
                            ? "bg-green-500 text-white"
                            : "bg-red-500 text-white"
                        }`}
                        title={
                          marked
                            ? t("Отменить удаление")
                            : t("Удалить изображение")
                        }
                      >
                        {marked ? "↺" : "✕"}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFiles}
              className="block w-full text-sm text-[#625e57] file:mr-4 file:rounded-lg file:border-0 file:bg-[#292929] file:px-4 file:py-2.5 file:text-sm file:font-medium file:text-white hover:file:bg-[#45413c]"
            />
            <p className="mt-2 text-xs text-[#858078]">
              {t("JPG, PNG или WEBP, до 1 МБ. Новые фото добавятся в конец.")}
            </p>
          </div>
        </div>

        {error && (
          <p role="alert" className="text-red-700">
            {t(error)}
          </p>
        )}
        <div className="flex items-center gap-4">
          <button
            type="submit"
            className="rounded-lg bg-[#292929] px-5 py-3 text-white"
          >
            {busy ? t("Сохраняем…") : t("Сохранить")}
          </button>
          <Link to="/admin/products" className="underline">
            {t("Отмена")}
          </Link>
        </div>
      </fieldset>
    </form>
  );
}

export default function AdminProductEdit({ id }) {
  const { t } = useLanguage();
  const product = useCatalogData(`/products/${id}`);
  const categories = useCatalogData("/categories");
  const failed = [product, categories].find((request) => request.error);
  return (
    <section className="rounded-xl border border-[#e9e5de] bg-white p-6">
      <h2 className="text-xl font-semibold">{t("Редактирование товара")}</h2>
      {failed ? (
        <p role="alert">
          {t(failed.error)}{" "}
          <button className="underline" onClick={failed.retry}>
            {t("Повторить")}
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
        <p role="status">{t("Загружаем товар…")}</p>
      )}
    </section>
  );
}
