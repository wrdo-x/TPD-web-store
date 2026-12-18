import { useLanguage } from "../i18n/language";
import { useState } from "react";
import api from "../api";
import useCatalogData from "../hooks/useCatalogData";

const empty = { name: "", slug: "" };
const url = "/admin/categories";
const inputClass = "rounded-lg border border-gray-300 px-3 py-2";

export default function AdminCategories() {
  const { t } = useLanguage();
  const { data, error, retry } = useCatalogData(url);
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function submit(event) {
    event.preventDefault();
    await mutate(async () => {
      const body = { name: form.name.trim(), slug: form.slug.trim() };
      if (form.id) await api.patch(`${url}/${form.id}`, body);
      else await api.post(url, body);
      setForm(empty);
    }, "Категория сохранена.");
  }

  async function remove(category) {
    if (!window.confirm(t("Удалить категорию «{0}»?", category.name))) return;
    await mutate(async () => {
      await api.delete(`${url}/${category.id}`);
      if (form.id === category.id) setForm(empty);
    }, "Категория удалена.");
  }

  async function mutate(action, message) {
    setBusy(true);
    setNotice("");
    try {
      await action();
      retry();
      setNotice(message);
    } catch (requestError) {
      setNotice(requestError.response?.data?.error || "Не удалось выполнить операцию.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-5 rounded-xl border border-[#e9e5de] bg-white p-6">
      <h2 className="text-xl font-semibold">{t("Категории товаров")}</h2>
      <form onSubmit={submit}>
        <fieldset disabled={busy} className="grid gap-3">
          <legend className="mb-3 font-medium">{form.id ? t("Редактирование категории") : t("Новая категория")}</legend>
          <label className="grid gap-1 text-sm">{t("Название")} <input required maxLength={100} className={inputClass} value={form.name}
              onChange={event => setForm({ ...form, name: event.target.value })} />
          </label>
          <label className="grid gap-1 text-sm">{t("Код в ссылке")} <input required maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder={t("Например, t-shirts")}
              title={t("Строчные латинские буквы и цифры, разделённые дефисами")} className={inputClass} value={form.slug}
              onChange={event => setForm({ ...form, slug: event.target.value })} />
          </label>
          <div className="flex gap-4">
            <button type="submit" className="rounded-md bg-[#292929] px-5 py-2 text-white">
              {form.id ? t("Сохранить") : t("Добавить")}
            </button>
            {form.id && <button type="button" onClick={() => setForm(empty)}>{t("Отмена")}</button>}
          </div>
        </fieldset>
      </form>
      <p role="status">{t(notice)}</p>
      {error ? <p role="alert">{t(error)} <button className="underline" onClick={retry}>{t("Повторить")}</button></p>
        : !data ? <p>{t("Загружаем категории…")}</p> : !data.length ? <p>{t("Пока нет категорий.")}</p> :
          <ul className="divide-y divide-gray-200">
            {data.map(category => <li key={category.id} className="flex flex-wrap items-center gap-4 py-3">
              <div className="min-w-0 flex-1 break-words"><b>{category.name}</b><p className="text-sm text-gray-500">{category.slug}</p></div>
              <button disabled={busy} className="text-sm underline" onClick={() => { setForm(category); setNotice(""); }}>{t("Изменить")}</button>
              <button disabled={busy} className="text-sm text-red-700" onClick={() => remove(category)}>{t("Удалить")}</button>
            </li>)}
          </ul>}
    </section>
  );
}
