import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../api";
import { useCart } from "../cart/cartContext";
import { useLanguage } from "../i18n/language";

const LAST_ORDER_KEY = "lastCheckoutOrderNumber";

function statusLabel(status, t) {
  switch (status) {
    case "paid":
      return t("Оплачен");
    case "reserved":
      return t("Зарезервирован");
    case "cancelled":
      return t("Отменён");
    case "pending_payment":
      return t("Ожидает оплаты");
    default:
      return status || "—";
  }
}

export default function CheckoutPage() {
  const { t, locale, formatMoney } = useLanguage();
  const cart = useCart();
  const [searchParams] = useSearchParams();

  const [paymentMethod, setPaymentMethod] = useState("card_online");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [activeOrderNumber, setActiveOrderNumber] = useState(() => {
    return (
      searchParams.get("order") || localStorage.getItem(LAST_ORDER_KEY) || ""
    );
  });
  const [activeOrderStatus, setActiveOrderStatus] = useState("");
  const [statusLoading, setStatusLoading] = useState(false);

  const fetchStatus = async (orderNumber, { silent } = {}) => {
    if (!orderNumber) return;
    if (!silent) setStatusLoading(true);
    try {
      const { data } = await api.get(
        `/payments/status/${encodeURIComponent(orderNumber)}`,
      );
      const status = data?.order?.status || "";
      setActiveOrderStatus(status);
      if (status === "paid") {
        await cart.reload?.();
      }
    } catch (err) {
      setError(
        err.response?.data?.error || "Не удалось получить статус оплаты.",
      );
    } finally {
      if (!silent) setStatusLoading(false);
    }
  };

  useEffect(() => {
    const orderNumber = searchParams.get("order");
    if (!orderNumber) return;
    setActiveOrderNumber(orderNumber);
    localStorage.setItem(LAST_ORDER_KEY, orderNumber);
    fetchStatus(orderNumber);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const total = cart.total || 0;
  const formattedTotal = useMemo(
    () =>
      formatMoney
        ? formatMoney(total)
        : `${new Intl.NumberFormat(locale).format(total)} ₽`,
    [total, locale, formatMoney],
  );

  const canSubmit = cart.items.length > 0 && !submitting && !cart.busy;

  const submitOrder = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError("");

    try {
      const items = cart.items.map((item) => ({
        product_id: item.product.id,
        size: item.size,
        quantity: item.quantity,
      }));
      const { data } = await api.post("/payments/create", {
        paymentMethod,
        items,
      });

      const orderNumber = data?.order?.order_number || "";
      if (orderNumber) {
        setActiveOrderNumber(orderNumber);
        localStorage.setItem(LAST_ORDER_KEY, orderNumber);
      }

      if (paymentMethod === "card_online" && data?.confirmationUrl) {
        window.location.assign(data.confirmationUrl);
        return;
      }
      if (paymentMethod === "card_online") {
        throw new Error("Не удалось получить ссылку на оплату.");
      }

      setActiveOrderStatus(data?.order?.status || "");
      await cart.reload?.();
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.message ||
          "Не удалось оформить заказ.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f8f7f4]">
      <div className="mx-auto max-w-3xl px-5 py-10 md:px-8 md:py-14">
        <p className="mb-3 text-xs font-medium uppercase tracking-[0.2em] text-[#a18b72]">
          {t("Оформление заказа")}
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-[#292929] md:text-4xl">
          {t("Оформление заказа")}
        </h1>

        {activeOrderNumber && (
          <section className="mt-8 rounded-xl border border-[#e9e5de] bg-white p-6">
            <h2 className="text-lg font-semibold text-[#292929]">
              {t("Заказ")}
            </h2>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs text-[#858078]">{t("Номер заказа")}</p>
                <p className="text-base font-medium text-[#292929]">
                  {activeOrderNumber}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded-full border border-[#e3dfd8] bg-[#f8f7f4] px-3 py-1 text-xs text-[#625e57]">
                  {t("Статус")}: {statusLabel(activeOrderStatus, t)}
                </span>
                <button
                  type="button"
                  onClick={() => fetchStatus(activeOrderNumber)}
                  disabled={statusLoading}
                  className="rounded-md border border-[#d8d3cb] bg-white px-4 py-2 text-sm text-[#292929] transition hover:border-[#292929] disabled:opacity-50"
                >
                  {statusLoading ? t("Проверяем...") : t("Проверить статус")}
                </button>
              </div>
            </div>
          </section>
        )}

        {cart.loading ? (
          <p className="mt-8 text-sm text-[#858078]">
            {t("Загружаем корзину…")}
          </p>
        ) : cart.loadError ? (
          <p className="mt-8 text-sm text-red-700">{t(cart.loadError)}</p>
        ) : cart.items.length === 0 ? (
          <p className="mt-8 text-sm text-[#858078]">
            {t("Корзина пуста. Добавьте товары и вернитесь к оплате.")}
          </p>
        ) : (
          <form onSubmit={submitOrder} className="mt-8 space-y-6">
            <section className="rounded-xl border border-[#e9e5de] bg-white p-6">
              <h2 className="text-lg font-semibold text-[#292929]">
                {t("Способ получения")}
              </h2>
              <label className="mt-4 flex items-center gap-3 text-sm text-[#292929]">
                <input type="radio" checked readOnly />
                <span>{t("Самовывоз")}</span>
              </label>
            </section>

            <section className="rounded-xl border border-[#e9e5de] bg-white p-6">
              <h2 className="text-lg font-semibold text-[#292929]">
                {t("Способ оплаты")}
              </h2>
              <div className="mt-4 space-y-3">
                {[
                  { value: "card_online", label: t("Карта (онлайн)") },
                  { value: "on_delivery", label: t("Оплата при получении") },
                ].map((m) => (
                  <label
                    key={m.value}
                    className="flex items-center gap-3 text-sm text-[#292929]"
                  >
                    <input
                      type="radio"
                      name="payment_method"
                      value={m.value}
                      checked={paymentMethod === m.value}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                    />
                    <span>{m.label}</span>
                  </label>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-[#e9e5de] bg-white p-6">
              <h2 className="text-lg font-semibold text-[#292929]">
                {t("Итог")}
              </h2>
              <div className="mt-4 flex justify-between text-base font-semibold text-[#292929]">
                <span>{t("К оплате")}</span>
                <span>{formattedTotal}</span>
              </div>
            </section>

            {error && (
              <p role="alert" className="text-sm text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={!canSubmit}
              className="w-full bg-[#292929] px-6 py-4 text-sm font-medium text-white transition hover:bg-[#45413c] disabled:opacity-50"
            >
              {submitting ? t("Оформляем заказ...") : t("Подтвердить заказ")}
            </button>
          </form>
        )}

        <div className="mt-8">
          <Link
            to="/cart"
            className="text-sm text-[#858078] underline underline-offset-4 hover:text-[#292929]"
          >
            ← {t("Вернуться в корзину")}
          </Link>
        </div>
      </div>
    </main>
  );
}
