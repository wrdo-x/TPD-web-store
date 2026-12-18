import { Link } from "react-router-dom";
import { useCart } from "../../context/CartContext";

const fmt = new Intl.NumberFormat("ru-RU");

export default function CartItemRow({ item }) {
  const { update, remove } = useCart();
  const key = item.id ?? `${item.productId}:${item.size}`;
  const price = Number(item.price) || 0;
  const stock = item.stock;

  return (
    <article className="flex gap-4 rounded-xl border border-[#e9e5de] bg-white p-4 sm:p-5">
      <Link
        to={`/product/${item.productId}`}
        className="h-24 w-20 shrink-0 overflow-hidden rounded-lg bg-[#e9e4dc] sm:h-28 sm:w-24"
      >
        {item.image ? (
          <img
            src={item.image}
            alt={item.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-[#a99a87]">
            {String(item.productId).padStart(2, "0")}
          </div>
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              to={`/product/${item.productId}`}
              className="block truncate text-sm font-medium text-[#292929] hover:text-[#a18b72]"
            >
              {item.name}
            </Link>
            <p className="mt-1 text-xs text-[#858078]">
              Размер: {item.size}
              {typeof stock === "number" && (
                <span className="ml-2">Осталось: {stock} шт.</span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => remove(key)}
            aria-label="Удалить"
            className="shrink-0 text-sm text-[#918777] transition hover:text-[#292929]"
          >
            ×
          </button>
        </div>

        <div className="mt-auto flex items-end justify-between gap-3 pt-3">
          <div className="inline-flex items-center rounded-md border border-[#d8d3cb]">
            <button
              type="button"
              onClick={() => update(key, item.quantity - 1)}
              className="px-3 py-2 text-sm text-[#292929] transition hover:bg-[#f1ede6]"
              aria-label="Уменьшить"
            >
              −
            </button>
            <span className="min-w-10 px-2 text-center text-sm font-medium">
              {item.quantity}
            </span>
            <button
              type="button"
              onClick={() => update(key, item.quantity + 1)}
              disabled={typeof stock === "number" && item.quantity >= stock}
              className="px-3 py-2 text-sm text-[#292929] transition hover:bg-[#f1ede6] disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Увеличить"
            >
              +
            </button>
          </div>
          <p className="text-sm font-semibold text-[#292929]">
            {fmt.format(price * item.quantity)} ₽
          </p>
        </div>
      </div>
    </article>
  );
}
