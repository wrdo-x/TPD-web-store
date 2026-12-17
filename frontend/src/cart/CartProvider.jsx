import { useEffect, useRef, useState } from "react";
import api from "../api";
import { CartContext } from "./cartContext";

function guestItems() {
  try {
    const saved = JSON.parse(localStorage.getItem("cart") || "[]");
    if (!Array.isArray(saved)) return [];
    return saved.filter(item => item && Number(item.productId) > 0 && typeof item.size === "string" &&
      Number.isInteger(Number(item.quantity)) && Number(item.quantity) > 0).map(item => ({
      id: JSON.stringify([Number(item.productId), item.size]),
      product: { id: Number(item.productId), name: item.name, price: Number(item.price), image: item.image },
      size: item.size,
      quantity: Number(item.quantity),
      stock: item.stock ?? null,
    }));
  } catch {
    return [];
  }
}

function saveGuestItems(items) {
  localStorage.setItem("cart", JSON.stringify(items.map(item => ({
    productId: item.product.id, name: item.product.name, price: item.product.price,
    image: item.product.image, size: item.size, quantity: item.quantity, stock: item.stock,
  }))));
}

export default function CartProvider({ children }) {
  const account = Boolean(localStorage.getItem("token"));
  const [items, setItems] = useState(() => account ? [] : guestItems());
  const [loading, setLoading] = useState(account);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  function load(signal) {
    return api.get("/cart", { signal }).then(({ data }) => {
      if (!signal?.aborted) {
        setItems(data.items);
        setLoadError("");
      }
    }).catch(error => {
      if (!signal?.aborted) setLoadError(error.response?.data?.error || "Не удалось загрузить корзину.");
    }).finally(() => {
      if (!signal?.aborted) setLoading(false);
    });
  }

  useEffect(() => {
    if (!account) return;
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [account]);

  async function change(server, guestChange) {
    if (pending.current) throw new Error("Подождите, корзина обновляется.");
    pending.current = true;
    setBusy(true);
    try {
      const next = account ? await server() : guestChange();
      if (!account) saveGuestItems(next);
      setItems(next);
      setLoadError("");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function add(product, size) {
    return change(
      async () => (await api.post("/cart/items", { product_id: product.id, size, quantity: 1 })).data.items,
      () => {
        const id = JSON.stringify([Number(product.id), size]);
        const old = items.find(item => item.id === id);
        const quantity = (old?.quantity ?? 0) + 1;
        const stock = product.size_stock?.[size] ?? null;
        if (stock !== null && quantity > stock) throw new Error("Недостаточно товара выбранного размера.");
        const next = { id, product, size, quantity, stock };
        return old ? items.map(item => item.id === id ? next : item) : [...items, next];
      },
    );
  }

  function setQuantity(item, quantity) {
    return change(
      async () => (await api.patch(`/cart/items/${item.id}`, { quantity })).data.items,
      () => items.map(row => row.id === item.id ? { ...row, quantity } : row),
    );
  }

  function remove(item) {
    const next = () => items.filter(row => row.id !== item.id);
    return change(async () => {
      await api.delete(`/cart/items/${item.id}`);
      return next();
    }, next);
  }

  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const total = items.reduce((sum, item) => sum + Math.round(Number(item.product.price) * 100) * item.quantity, 0) / 100;
  function reload() {
    setLoading(true);
    setLoadError("");
    return load();
  }

  const cart = { items, count, total, busy, loading, loadError, reload, add, setQuantity, remove };
  return <CartContext.Provider value={cart}>{children}</CartContext.Provider>;
}
