import { useLanguage } from "../i18n/language";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useCart } from "./cartContext";

const stepClass = "h-8 w-8 rounded border border-[#dedbd5] bg-white hover:bg-[#f4f1ed] disabled:opacity-40";

function CartItem({ item, busy, setQuantity, remove, onNavigate }) {
  const { t, formatMoney } = useLanguage();
  const { product, size, quantity, stock } = item;
  const label = t("{0}, размер {1}", product.name, size);
  return (
    <li className="flex items-start gap-3 border-b border-[#e7e4de] py-4">
      <Link to={`/product/${product.id}`} onClick={onNavigate} aria-label={product.name}
        className="grid h-20 w-16 shrink-0 place-items-center overflow-hidden rounded bg-[#eeeae4]">
        {product.image && <img src={product.image} alt="" className="h-full w-full object-contain" />}
      </Link>
      <div className="min-w-0 flex-1">
        <Link to={`/product/${product.id}`} onClick={onNavigate} className="break-words font-medium hover:underline">
          {product.name}
        </Link>
        <p className="mt-1 text-sm text-gray-600">{t("Размер")} {size} · {formatMoney(product.price)}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button type="button" className={stepClass} disabled={busy || quantity <= 1}
            aria-label={t("Уменьшить количество: {0}", label)} onClick={() => setQuantity(item, quantity - 1)}>−</button>
          <span className="min-w-6 text-center tabular-nums">{quantity}</span>
          <button type="button" className={stepClass} disabled={busy || (stock != null && quantity >= stock)}
            aria-label={t("Увеличить количество: {0}", label)} onClick={() => setQuantity(item, quantity + 1)}>+</button>
          <button type="button" className="px-1 text-sm text-red-700 underline disabled:opacity-40"
            disabled={busy} aria-label={t("Удалить: {0}", label)} onClick={() => remove(item)}>{t("Удалить")}</button>
        </div>
        {stock != null && quantity > stock && <p className="mt-2 text-sm text-red-700">{t("Доступно")} {stock} {t("шт.")}</p>}
      </div>
      <span className="pt-1 text-sm font-medium">{formatMoney(product.price * quantity)}</span>
    </li>
  );
}

export default function CartContents({ onNavigate }) {
  const { t } = useLanguage();
  const cart = useCart();
  const [error, setError] = useState("");

  async function perform(action, ...args) {
    setError("");
    try {
      await action(...args);
    } catch (err) {
      setError(err.response?.data?.error || err.message || "Не удалось обновить корзину.");
    }
  }

  if (cart.loading) return <p role="status" className="py-5">{t("Загружаем корзину…")}</p>;
  if (cart.loadError) return <p role="alert" className="py-5">
    {t(cart.loadError)} <button type="button" onClick={cart.reload} className="underline">{t("Повторить")}</button>
  </p>;
  return (
    <>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{t(error)}</p>}
      {cart.items.length ? (
        <ul className="my-2">
          {cart.items.map(item => <CartItem key={item.id} item={item} busy={cart.busy} onNavigate={onNavigate}
            setQuantity={(...args) => perform(cart.setQuantity, ...args)} remove={row => perform(cart.remove, row)} />)}
        </ul>
      ) : <p className="py-5 text-gray-600">{t("В корзине пока пусто.")}</p>}
    </>
  );
}
