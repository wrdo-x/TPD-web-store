import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";
import CartItemRow from "../components/cart/CartItemRow";
import CartSummary from "../components/cart/CartSummary";

export default function CartPage() {
  const { items, totalQuantity, totalAmount, loading, error, clear, refresh } =
    useCart();

  return (
    <main className="min-h-screen bg-[#f8f7f4]">
      <div className="mx-auto max-w-7xl px-5 py-10 md:px-8 md:py-14">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-3 text-xs font-medium uppercase tracking-[0.2em] text-[#a18b72]">
              Ваш заказ
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-[#292929] md:text-4xl">
              Корзина
            </h1>
          </div>
          {items.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm("Очистить корзину?")) clear();
              }}
              className="rounded-md border border-[#d8d3cb] bg-white px-5 py-3 text-sm text-[#292929] transition hover:border-[#292929]"
            >
              Очистить
            </button>
          )}
        </div>

        {loading && !items.length ? (
          <p className="py-20 text-center text-sm text-[#858078]">
            Загрузка корзины...
          </p>
        ) : error ? (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700"
          >
            {error}
            <button type="button" onClick={refresh} className="ml-3 underline">
              Повторить
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-[#e9e5de] bg-white p-12 text-center">
            <p className="text-lg text-[#292929]">В корзине пока ничего нет.</p>
            <p className="mt-2 text-sm text-[#858078]">
              Выберите что-нибудь из каталога — мы сохраним выбор.
            </p>
            <Link
              to="/catalog"
              className="mt-6 inline-block bg-[#292929] px-7 py-4 text-sm font-medium text-white transition hover:bg-[#45413c]"
            >
              В каталог →
            </Link>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="space-y-4">
              {items.map((item) => (
                <CartItemRow
                  key={item.id ?? `${item.productId}:${item.size}`}
                  item={item}
                />
              ))}
            </div>
            <CartSummary
              totalQuantity={totalQuantity}
              totalAmount={totalAmount}
            />
          </div>
        )}
      </div>
    </main>
  );
}
