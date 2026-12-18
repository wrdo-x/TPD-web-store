import { useLanguage } from "../i18n/language";
import { useRef } from "react";
import { Link } from "react-router-dom";
import CartContents from "./CartContents";
import { useCart } from "./cartContext";

export default function MiniCart() {
  const { t, formatMoney } = useLanguage();
  const { count, total } = useCart();
  const dialog = useRef(null);
  const close = () => dialog.current.close();

  return (
    <>
      <button type="button" onClick={() => dialog.current.showModal()} aria-haspopup="dialog"
        className="flex items-center gap-2 text-sm font-medium hover:text-[#665540]">{t("Корзина")} <span className="min-w-5 rounded-full bg-[#292929] px-1.5 py-0.5 text-center text-xs text-white">{count}</span>
      </button>
      <dialog ref={dialog} aria-labelledby="mini-cart-title"
        className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-[28rem] bg-[#f8f7f4] p-5 text-[#292929] backdrop:bg-black/40 sm:p-6">
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-[#e7e4de] pb-4">
            <h2 id="mini-cart-title" className="text-xl font-semibold">{t("Корзина")}</h2>
            <button type="button" onClick={close} className="rounded border border-[#dedbd5] px-3 py-1 text-xl" aria-label={t("Закрыть корзину")}>×</button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto"><CartContents onNavigate={close} /></div>
          <div className="border-t border-[#e7e4de] pt-4">
            <p className="mb-3 flex justify-between font-semibold"><span>{t("Итого")}</span><span>{formatMoney(total)}</span></p>
            <Link to={count ? "/cart" : "/catalog"} onClick={close}
              className="block rounded bg-[#292929] px-4 py-3 text-center text-sm text-white">
              {count ? t("Открыть корзину") : t("Перейти в каталог")}
            </Link>
          </div>
        </div>
      </dialog>
    </>
  );
}
