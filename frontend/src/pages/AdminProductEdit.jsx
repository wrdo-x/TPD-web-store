import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api";
import useCatalogData from "../hooks/useCatalogData";

const inputClass = "mt-1 w-full rounded-lg border border-gray-300 p-3";

function EditForm({ product, categories }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const changes = {};
    for (const [field, value] of form) {
      if (value !== String(product[field] ?? "")) changes[field] = value;
    }
    if (!Object.keys(changes).length) {
      navigate("/admin/products");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.patch(`/admin/products/${product.id}`, changes);
      navigate("/admin/products", { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || "Не удалось сохранить товар.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="mt-4">
      <fieldset disabled={busy} className="grid gap-4">
        <label>Название
          <input className={inputClass} name="name" required maxLength={255} defaultValue={product.name} />
        </label>
        <label>Описание
          <textarea className={inputClass} name="description" rows={3} defaultValue={product.description ?? ""} />
        </label>
        <label>Цена, ₽
          <input className={inputClass} name="price" type="number" step="0.01" min="0.01" max="99999999.99"
            required defaultValue={product.price} />
        </label>
        <label>Категория
          <select className={inputClass} name="category_id" required defaultValue={product.category_id}>
            {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </label>
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <div className="flex items-center gap-4">
          <button type="submit" className="rounded-lg bg-[#292929] px-5 py-3 text-white">
            {busy ? "Сохраняем…" : "Сохранить"}
          </button>
          <Link to="/admin/products" className="underline">Отмена</Link>
        </div>
      </fieldset>
    </form>
  );
}

export default function AdminProductEdit({ id }) {
  const product = useCatalogData(`/products/${id}`);
  const categories = useCatalogData("/categories");
  const failed = [product, categories].find(request => request.error);
  return (
    <section className="rounded-xl border border-[#e9e5de] bg-white p-6">
      <h2 className="text-xl font-semibold">Редактирование товара</h2>
      {failed ? <p role="alert">{failed.error} <button className="underline" onClick={failed.retry}>Повторить</button></p>
        : product.data && categories.data ? <EditForm product={product.data} categories={categories.data} />
        : <p role="status">Загружаем товар…</p>}
    </section>
  );
}
