import { useLanguage } from "../i18n/language";
import { Link } from "react-router-dom";
import CartContents from "../cart/CartContents";
import { useCart } from "../cart/cartContext";

export default function Cart() {
  const { t, formatMoney } = useLanguage();
  const { count, total, items } = useCart();

  const hasItems = items.length > 0;

  return (
    <section className="mx-auto max-w-5xl px-5 py-10 md:px-8">
      <h1 className="mb-6 text-3xl font-semibold">{t("Корзина")}</h1>
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="rounded-xl border border-[#e7e4de] bg-white px-4">
          <CartContents />
        </div>
        <aside className="h-fit rounded-xl border border-[#e7e4de] bg-white p-4">
          <h2 className="mb-3 font-semibold">{t("Сумма корзины")}</h2>
          <p className="mb-2 flex justify-between text-sm">
            <span>{t("Количество")}</span>
            <span>
              {count} {t("шт.")}
            </span>
          </p>
          <p className="mb-4 flex justify-between font-semibold">
            <span>{t("Итого")}</span>
            <span>{formatMoney(total)}</span>
          </p>

          {hasItems && (
            <Link
              to="/checkout"
              className="mb-3 block rounded bg-[#292929] px-4 py-3 text-center text-sm font-medium text-white transition hover:bg-[#45413c]"
            >
              {t("Оформить заказ")}
            </Link>
          )}

          <Link to="/catalog" className="text-sm underline">
            {t("Продолжить покупки")}
          </Link>
        </aside>
      </div>
    </section>
  );
}
