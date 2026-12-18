import { useLanguage } from "../i18n/language";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api";

const initialForm = { name: "", description: "", price: "", category_id: "" };
const productsUrl = "/admin/products";
const sizeInputClass =
  "w-full rounded-lg border border-[#e5e0d8] px-3 py-2 text-sm outline-none focus:border-[#a18b72]";

export default function AdminProductForm() {
  const { t } = useLanguage();
  const fileInputRef = useRef(null);

  const [form, setForm] = useState(initialForm);
  const [categories, setCategories] = useState([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [imagePreviews, setImagePreviews] = useState([]);
  const [imageFiles, setImageFiles] = useState([]);

  const [sizes, setSizes] = useState([{ size: "S", stock: 10 }]);

  useEffect(() => {
    const controller = new AbortController();
    const loadCategories = async () => {
      try {
        const { data: loadedCategories } = await api.get("/categories", {
          signal: controller.signal,
        });
        setCategories(loadedCategories);

        if (loadedCategories.length > 0) {
          setForm((current) => ({
            ...current,
            category_id: current.category_id || loadedCategories[0].id,
          }));
        } else {
          setCategoriesError("Категории не найдены.");
        }
      } catch (requestError) {
        if (controller.signal.aborted) return;
        setCategoriesError(
          requestError.message || "Не удалось загрузить категории.",
        );
      } finally {
        if (!controller.signal.aborted) setIsLoadingCategories(false);
      }
    };
    loadCategories();
    return () => controller.abort();
  }, []);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setError("");
    setSuccess("");
  };

  const handleImagesChange = (event) => {
    const files = Array.from(event.target.files);
    if (files.length === 0) return;

    setError("");
    setSuccess("");

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    const validFiles = [];
    const newPreviews = [];

    if (files.length > 5) {
      setError("Можно загрузить не более 5 фотографий за раз.");
      event.target.value = "";
      return;
    }

    for (const file of files) {
      if (!allowedTypes.includes(file.type)) {
        setError(t("Файл {0} имеет недопустимый формат.", file.name));
        continue;
      }
      if (file.size > 1024 * 1024) {
        setError(t("Файл {0} превышает 1 МБ.", file.name));
        continue;
      }
      validFiles.push(file);
      newPreviews.push(URL.createObjectURL(file));
    }

    setImageFiles(validFiles);
    setImagePreviews(newPreviews);
  };

  const handleRemoveImage = (index) => {
    const newFiles = [...imageFiles];
    const newPreviews = [...imagePreviews];
    URL.revokeObjectURL(newPreviews[index]);
    newFiles.splice(index, 1);
    newPreviews.splice(index, 1);
    setImageFiles(newFiles);
    setImagePreviews(newPreviews);
    if (newFiles.length === 0 && fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const updateSizeRow = (index, field, value) => {
    setSizes((current) =>
      current.map((row, i) => (i === index ? { ...row, [field]: value } : row)),
    );
    setError("");
    setSuccess("");
  };

  const addSizeRow = () => {
    setSizes((current) => [...current, { size: "", stock: 0 }]);
  };

  const removeSizeRow = (index) => {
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

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    const price = Number(form.price);
    if (!form.name.trim()) return setError("Введите название товара.");
    if (!Number.isFinite(price) || price <= 0)
      return setError("Введите корректную цену больше нуля.");
    if (!form.category_id) return setError("Выберите категорию товара.");

    const sizesError = validateSizes();
    if (sizesError) return setError(sizesError);

    const normalizedSizes = sizes.map((row) => ({
      size: String(row.size).trim().toUpperCase(),
      stock: Math.max(0, Math.floor(Number(row.stock) || 0)),
    }));

    const formData = new FormData();
    formData.append("name", form.name.trim());
    formData.append("description", form.description.trim());
    formData.append("price", String(price));
    formData.append("category_id", String(Number(form.category_id)));
    formData.append("sizes", JSON.stringify(normalizedSizes));

    imageFiles.forEach((file) => {
      formData.append("images", file);
    });

    setIsSubmitting(true);

    try {
      await api.post("/products", formData);
      setSuccess("Товар успешно добавлен!");
      setForm((current) => ({
        ...initialForm,
        category_id: current.category_id,
      }));
      setSizes([{ size: "S", stock: 10 }]);

      imagePreviews.forEach((url) => URL.revokeObjectURL(url));
      setImageFiles([]);
      setImagePreviews([]);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (requestError) {
      setError(
        requestError.response?.data?.error || "Не удалось добавить товар.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="rounded-xl border border-[#e9e5de] bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-8">
        <Link
          to={productsUrl}
          className="text-sm text-[#8f795f] hover:text-[#292929]"
        >
          {t("← Вернуться к товарам")}
        </Link>
        <h2 className="mt-5 text-2xl font-semibold text-[#292929]">
          {t("Добавить товар")}
        </h2>
      </div>

      {error && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {t(error)}
        </div>
      )}
      {success && (
        <div className="mb-6 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          {t(success)}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className="mb-2 block text-sm font-medium text-[#292929]">
            {t("Название товара *")}
          </label>
          <input
            type="text"
            name="name"
            value={form.name}
            onChange={handleChange}
            required
            className="w-full rounded-lg border border-[#e5e0d8] px-4 py-3 text-sm outline-none focus:border-[#a18b72]"
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-[#292929]">
            {t("Описание")}
          </label>
          <textarea
            name="description"
            value={form.description}
            onChange={handleChange}
            rows={5}
            className="w-full resize-y rounded-lg border border-[#e5e0d8] px-4 py-3 text-sm outline-none focus:border-[#a18b72]"
          />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <label className="block text-sm font-medium text-[#292929]">
              {t("Размеры и остатки *")}
            </label>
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
                  "Добавьте хотя бы один размер — иначе товар будет недоступен для покупки.",
                )}
              </p>
            ) : (
              <ul className="space-y-2">
                {sizes.map((row, index) => (
                  <li
                    key={index}
                    className="grid grid-cols-[minmax(0,1fr)_120px_auto] items-center gap-2"
                  >
                    <input
                      type="text"
                      placeholder={t("Например, M")}
                      maxLength={10}
                      value={row.size}
                      onChange={(e) =>
                        updateSizeRow(index, "size", e.target.value)
                      }
                      className={sizeInputClass}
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
                      aria-label={t("Убрать размер")}
                      className="rounded-md px-2 py-2 text-sm text-[#918777] transition hover:text-[#292929]"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-[#858078]">
              {t("Остаток 0 — размер будет показан как «нет в наличии».")}
            </p>
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-[#292929]">
            {t("Фотографии товара (до 5 шт.)")}
          </label>
          <div className="rounded-xl border border-dashed border-[#cfc5b8] bg-[#faf9f7] p-5">
            {imagePreviews.length > 0 && (
              <div className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
                {imagePreviews.map((preview, index) => (
                  <div key={index} className="relative group">
                    <img
                      src={preview}
                      alt={t("Превью {0}", index + 1)}
                      className="h-32 w-full rounded-lg border border-[#e9e5de] object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(index)}
                      className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-red-500 text-xs text-white opacity-0 transition hover:bg-red-600 group-hover:opacity-100"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={handleImagesChange}
              className="block w-full text-sm text-[#625e57] file:mr-4 file:rounded-lg file:border-0 file:bg-[#292929] file:px-4 file:py-2.5 file:text-sm file:font-medium file:text-white hover:file:bg-[#45413c]"
            />
            <p className="mt-2 text-xs text-[#858078]">
              {t("JPG, PNG или WEBP. Максимум 5 файлов по 1 МБ.")}
            </p>
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-[#292929]">
            {t("Цена (₽) *")}
          </label>
          <input
            type="number"
            name="price"
            step="0.01"
            min="0.01"
            value={form.price}
            onChange={handleChange}
            required
            className="w-full rounded-lg border border-[#e5e0d8] px-4 py-3 text-sm outline-none focus:border-[#a18b72]"
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-[#292929]">
            {t("Категория *")}
          </label>
          <select
            aria-label={t("Категория")}
            disabled={isLoadingCategories || !categories.length}
            name="category_id"
            value={form.category_id}
            onChange={handleChange}
            required
            className="w-full rounded-lg border border-[#e5e0d8] px-4 py-3 text-sm outline-none focus:border-[#a18b72]"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {isLoadingCategories && <p>{t("Загружаем категории…")}</p>}
          {categoriesError && (
            <p role="alert">
              {t(categoriesError)}{" "}
              <Link className="underline" to="/admin/categories">
                {t("Редактор категорий")}
              </Link>
            </p>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-[#eeeae4] pt-6 sm:flex-row">
          <button
            type="submit"
            disabled={isSubmitting || !categories.length}
            className="rounded-lg bg-[#292929] px-6 py-3 text-sm font-medium text-white hover:bg-[#45413c] disabled:opacity-50"
          >
            {isSubmitting ? t("Добавление...") : t("Добавить товар")}
          </button>
          <Link
            to={productsUrl}
            className="rounded-lg border border-[#e5e0d8] px-6 py-3 text-center text-sm font-medium text-[#625e57] hover:bg-[#f8f7f4]"
          >
            {t("Отмена")}
          </Link>
        </div>
      </form>
    </div>
  );
}
