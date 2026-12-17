import { useLanguage } from "../i18n/language";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api";
import useCatalogData from "../hooks/useCatalogData";

const inputClass = "mt-1 w-full rounded-lg border border-gray-300 p-3";

// Браузер может указать тип по расширению, даже если внутри другой формат.
async function preparePhoto(file) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const starts = (...signature) => signature.every((byte, i) => bytes[i] === byte);
  const header = String.fromCharCode(...bytes);
  const type = starts(255, 216, 255) ? "image/jpeg"
    : starts(137, 80, 78, 71, 13, 10, 26, 10) ? "image/png"
    : header.startsWith("RIFF") && header.slice(8) === "WEBP" ? "image/webp" : null;
  if (!type) throw new Error("format");
  const ext = type === "image/jpeg" ? "jpg" : type.slice(6);
  const fixed = new File([file], file.name.replace(/\.[^.]+$/, "") + "." + ext, { type });
  const image = new Image();
  image.src = URL.createObjectURL(fixed);
  try {
    await image.decode();
    return fixed;
  } finally {
    URL.revokeObjectURL(image.src);
  }
}

const imageLimit = 5;

function NewPhoto({ file }) {
  const img = useRef(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    img.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <img ref={img} alt={file.name} className="aspect-square w-full rounded-md bg-[#eeeae4] object-contain" />;
}

function EditForm({ product, categories }) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [removed, setRemoved] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [photoError, setPhotoError] = useState("");
  const photoSequence = useRef(0);
  const existing = product.image_items ?? [];
  const count = existing.length - removed.length + photos.length;

  const [checking, setChecking] = useState(false);
  const [badFile, setBadFile] = useState("");

  async function choosePhotos(event) {
    const files = Array.from(event.target.files);
    event.target.value = "";
    setPhotoError("");
    setError("");
    setBadFile("");
    if (count + files.length > imageLimit) {
      setPhotoError("Можно оставить не больше 5 фотографий. Сначала уберите лишние.");
      return;
    }
    setChecking(true);
    const incoming = [];
    for (const file of files) {
      try {
        if (file.size > 1024 * 1024) throw new Error("size");
        incoming.push({ id: ++photoSequence.current, file: await preparePhoto(file) });
      } catch {
        setBadFile(file.name);
        setPhotoError(file.size > 1024 * 1024
          ? "Фотография должна быть не больше 1 МБ."
          : "Не удалось прочитать фото. Экспортируйте его в JPG, PNG или WEBP.");
        setChecking(false);
        return;
      }
    }
    setPhotos(previous => [...previous, ...incoming]);
    setChecking(false);
  }

  async function save(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const changes = {};
    for (const [field, value] of form) {
      if (value !== String(product[field] ?? "")) changes[field] = value;
    }
    if (!Object.keys(changes).length && !photos.length && !removed.length) {
      navigate("/admin/products");
      return;
    }
    setBusy(true);
    setError("");
    try {
      let payload = changes;
      if (photos.length || removed.length) {
        payload = new FormData();
        for (const [field, value] of Object.entries(changes)) payload.append(field, value);
        payload.append("remove_image_ids", JSON.stringify(removed));
        for (const { file } of photos) payload.append("images", file);
      }
      await api.patch(`/admin/products/${product.id}`, payload);
      navigate("/admin/products", { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || "Не удалось сохранить товар.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="mt-4">
      <fieldset disabled={busy || checking} className="grid gap-4">
        <label>{t("Название")} <input className={inputClass} name="name" required maxLength={255} defaultValue={product.name} />
        </label>
        <label>{t("Описание")} <textarea className={inputClass} name="description" rows={3} defaultValue={product.description ?? ""} />
        </label>
        <label>{t("Цена, ₽")} <input className={inputClass} name="price" type="number" step="0.01" min="0.01" max="99999999.99"
            required defaultValue={product.price} />
        </label>
        <label>{t("Категория")} <select className={inputClass} name="category_id" required defaultValue={product.category_id}>
            {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </label>
        <section aria-labelledby="product-photos" className="rounded-lg border border-[#e7e4de] p-4">
          <h3 id="product-photos" className="font-medium">{t("Фотографии товара (")}{count} / {imageLimit})</h3>
          <p className="mt-1 text-sm text-gray-600">{t("Первая фотография будет обложкой. JPG, PNG или WEBP до 1 МБ.")}</p>
          {(existing.length > 0 || photos.length > 0) && (
            <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {existing.map((image, index) => {
                const marked = removed.includes(image.id);
                return (
                  <li key={image.id} className="min-w-0">
                    <img src={image.url} alt={t("Фото товара {0}", index + 1)}
                      className={`aspect-square w-full rounded-md bg-[#eeeae4] object-contain ${marked ? "opacity-35" : ""}`} />
                    <button type="button" disabled={marked && count >= imageLimit}
                      onClick={() => setRemoved(ids => marked ? ids.filter(id => id !== image.id) : [...ids, image.id])}
                      aria-label={t("{0} фото {1}", marked ? t("Вернуть") : t("Удалить"), index + 1)}
                      className="mt-1 text-sm underline disabled:opacity-40">
                      {marked ? t("Вернуть") : t("Удалить")}
                    </button>
                  </li>
                );
              })}
              {photos.map(({ id, file }) => (
                <li key={id} className="min-w-0">
                  <NewPhoto file={file} />
                  <button type="button" onClick={() => { setError(""); setPhotos(list => list.filter(photo => photo.id !== id)); }}
                    aria-label={t("Убрать {0}", file.name)} className="mt-1 text-sm underline">{t("Убрать")}</button>
                </li>
              ))}
            </ul>
          )}
          <label className="mt-4 block text-sm">
            <span className="font-medium">{t("Добавить фотографии")}</span>
            <input type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={count >= imageLimit}
              onChange={choosePhotos} className="mt-2 block w-full text-sm file:mr-3 file:rounded-md file:border file:border-gray-300 file:bg-white file:px-3 file:py-2 disabled:opacity-40" />
          </label>
          {photoError && <p role="alert" className="mt-2 text-sm text-red-700">{badFile && <strong>{badFile} — </strong>}{t(photoError)}</p>}
        </section>
        {error && <p role="alert" className="text-red-700">{t(error)}</p>}
        <div className="flex items-center gap-4">
          <button type="submit" className="rounded-lg bg-[#292929] px-5 py-3 text-white">
            {busy ? t("Сохраняем…") : t("Сохранить")}
          </button>
          <Link to="/admin/products" className="underline">{t("Отмена")}</Link>
        </div>
      </fieldset>
    </form>
  );
}

export default function AdminProductEdit({ id }) {
  const { t } = useLanguage();
  const product = useCatalogData(`/products/${id}`);
  const categories = useCatalogData("/categories");
  const failed = [product, categories].find(request => request.error);
  return (
    <section className="rounded-xl border border-[#e9e5de] bg-white p-6">
      <h2 className="text-xl font-semibold">{t("Редактирование товара")}</h2>
      {failed ? <p role="alert">{t(failed.error)} <button className="underline" onClick={failed.retry}>{t("Повторить")}</button></p>
        : product.data && categories.data ? <EditForm product={product.data} categories={categories.data} />
        : <p role="status">{t("Загружаем товар…")}</p>}
    </section>
  );
}
