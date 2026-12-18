import { useLanguage } from "../i18n/language";
import { useState, useEffect, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";
import Textarea from "../components/ui/Textarea";
import Card from "../components/ui/Card";

const statusLabels = {
  new: "Новый",
  processing: "В обработке",
  shipped: "Отправлен",
  delivered: "Доставлен",
  cancelled: "Отменён",
};

function formatDate(value, locale) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export default function Profile() {
  const { t, locale, formatMoney } = useLanguage();
  const [user, setUser] = useState(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [message, setMessage] = useState("");

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState("");

  const navigate = useNavigate();

  useEffect(() => {
    api
      .get("/users/me")
      .then((res) => {
        setUser(res.data);
        setName(res.data.name || "");
        setPhone(res.data.phone || "");
        setAddress(res.data.address || "");
      })
      .catch(() => {
        localStorage.removeItem("token");
        navigate("/login");
      });
  }, [navigate]);

  const loadOrders = useCallback(() => {
    setOrdersLoading(true);
    setOrdersError("");
    api
      .get("/orders")
      .then((res) => setOrders(res.data.items || []))
      .catch((err) => {
        setOrdersError(
          err.response?.data?.error || "Не удалось загрузить заказы",
        );
      })
      .finally(() => setOrdersLoading(false));
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleUpdate = async (e) => {
    e.preventDefault();
    setMessage("");
    try {
      const res = await api.patch("/users/me", { name, phone, address });
      setUser(res.data);
      setMessage("Профиль успешно обновлён!");
      localStorage.setItem("user", JSON.stringify(res.data));
    } catch {
      setMessage("Ошибка при сохранении");
    }
  };

  const handleLogout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // ignore
    }
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/", { replace: true });
    window.location.reload();
  };

  if (!user) {
    return (
      <main className="min-h-[70vh] bg-[#f8f7f4]">
        <div className="mx-auto max-w-7xl px-5 py-20 text-center text-sm text-[#858078] md:px-8">
          {t("Загрузка...")}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f8f7f4]">
      <div className="mx-auto max-w-7xl px-5 py-10 md:px-8 md:py-14">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#292929] text-xl font-semibold text-white">
              {user.name ? user.name[0].toUpperCase() : "U"}
            </div>
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-[0.2em] text-[#a18b72]">
                {t("Личный кабинет")}
              </p>
              <h1 className="text-3xl font-semibold tracking-tight text-[#292929]">
                {user.name || t("Пользователь")}
              </h1>
              <p className="mt-1 text-sm text-[#858078]">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="rounded-md border border-[#d8d3cb] bg-white px-5 py-3 text-sm text-[#292929] transition hover:border-[#292929]"
          >
            {t("Выйти")}
          </button>
        </div>

        <div className="grid gap-8 lg:grid-cols-2">
          <Card className="p-6 sm:p-8">
            <h2 className="text-lg font-semibold text-[#292929]">
              {t("Личные данные")}
            </h2>
            <p className="mt-2 text-sm text-[#858078]">
              {t("Эти данные используются при оформлении заказа.")}
            </p>

            {message && (
              <div
                role="status"
                className="mt-5 rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
              >
                {t(message)}
              </div>
            )}

            <form onSubmit={handleUpdate} className="mt-6 space-y-5">
              <Input
                label={t("Имя")}
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Input
                label={t("Телефон")}
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+7 (999) 000-00-00"
              />
              <Textarea
                label={t("Адрес доставки")}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                rows="3"
                placeholder={t("Город, улица, дом, квартира")}
              />
              <Button type="submit" variant="primary" className="mt-2">
                {t("Сохранить изменения")}
              </Button>
            </form>
          </Card>

          <Card className="p-6 sm:p-8">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#292929]">
                {t("Заказы")}
              </h2>
              {orders.length > 0 && (
                <span className="text-xs text-[#858078]">
                  {t("Всего:")} {orders.length}
                </span>
              )}
            </div>

            {ordersLoading ? (
              <p className="mt-6 text-sm text-[#858078]">
                {t("Загрузка заказов...")}
              </p>
            ) : ordersError ? (
              <div
                role="alert"
                className="mt-6 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {t(ordersError)}
                <button
                  type="button"
                  onClick={loadOrders}
                  className="ml-3 underline"
                >
                  {t("Повторить")}
                </button>
              </div>
            ) : orders.length === 0 ? (
              <div className="mt-6 rounded-lg border border-dashed border-[#e3dfd8] p-8 text-center">
                <p className="text-sm text-[#858078]">
                  {t("Заказов пока нет.")}
                </p>
                <Link
                  to="/catalog"
                  className="mt-4 inline-block text-sm font-medium text-[#292929] underline underline-offset-4 hover:text-[#a18b72]"
                >
                  {t("Перейти в каталог")} →
                </Link>
              </div>
            ) : (
              <ul className="mt-6 space-y-4">
                {orders.map((order) => (
                  <li
                    key={order.id}
                    className="rounded-lg border border-[#e9e5de] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-[#292929]">
                          {t("Заказ №{0}", order.id)}
                        </p>
                        <p className="mt-1 text-xs text-[#858078]">
                          {formatDate(order.created_at, locale)}
                        </p>
                      </div>
                      <span className="rounded-full border border-[#e3dfd8] bg-[#f8f7f4] px-3 py-1 text-xs text-[#625e57]">
                        {t(statusLabels[order.status] || order.status)}
                      </span>
                    </div>

                    <ul className="mt-3 space-y-2 border-t border-[#eeeae4] pt-3">
                      {order.items.map((it, idx) => (
                        <li
                          key={`${order.id}-${idx}`}
                          className="flex items-center justify-between gap-3 text-sm"
                        >
                          <span className="min-w-0 truncate text-[#625e57]">
                            {it.name}
                            {it.size ? ` · ${it.size}` : ""} × {it.quantity}
                          </span>
                          <span className="shrink-0 text-[#292929]">
                            {formatMoney(it.price * it.quantity)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-3 flex justify-between border-t border-[#eeeae4] pt-3 text-sm font-semibold text-[#292929]">
                      <span>{t("Итого")}</span>
                      <span>{formatMoney(order.total_price)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </main>
  );
}
