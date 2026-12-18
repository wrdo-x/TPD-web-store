import { Link } from "react-router-dom";

const fmt = new Intl.NumberFormat("ru-RU");

export default function CartSummary({ totalQuantity, totalAmount }) {
  return (
    <aside className="h-fit rounded-xl border border-[#e9e5de] bg-white p-6 lg:sticky lg:top-6">
      <h2 className="text-lg font-semibold text-[#292929]">Ваш заказ</h2>

      <div className="mt-5 space-y-3 text-sm">
        <div className="flex justify-between text-[#625e57]">
          <span>Товаров</span>
          <span>{totalQuantity} шт.</span>
        </div>
        <div className="flex justify-between border-t border-[#e9e5de] pt-3 text-base font-semibold text-[#292929]">
          <span>Итого</span>
          <span>{fmt.format(Number(totalAmount) || 0)} ₽</span>
        </div>
      </div>

      <Link
        to="/checkout"
        className="mt-6 block w-full bg-[#292929] px-6 py-4 text-center text-sm font-medium text-white transition hover:bg-[#45413c]"
      >
        Оформить заказ
      </Link>

      <Link
        to="/catalog"
        className="mt-4 block text-center text-sm text-[#858078] underline underline-offset-4 transition hover:text-[#292929]"
      >
        ← Продолжить покупки
      </Link>
    </aside>
  );
}
