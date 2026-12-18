import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useCallback,
} from "react";
import api from "../api";

const CartContext = createContext(null);
const GUEST_KEY = "cart";

const isAuth = () => Boolean(localStorage.getItem("token"));

function readGuest() {
  try {
    const raw = JSON.parse(localStorage.getItem(GUEST_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function writeGuest(items) {
  localStorage.setItem(GUEST_KEY, JSON.stringify(items));
}

function guestTotals(items) {
  const totalQuantity = items.reduce(
    (s, i) => s + (Number(i.quantity) || 0),
    0,
  );
  const totalAmount = items.reduce(
    (s, i) => s + (Number(i.price) || 0) * (Number(i.quantity) || 0),
    0,
  );
  return { totalQuantity, totalAmount };
}

const initialState = {
  items: [],
  totalQuantity: 0,
  totalAmount: 0,
  loading: false,
  error: "",
};

function reducer(state, action) {
  switch (action.type) {
    case "SET":
      return { ...state, ...action.payload, loading: false, error: "" };
    case "LOADING":
      return { ...state, loading: true, error: "" };
    case "ERROR":
      return { ...state, loading: false, error: action.payload };
    default:
      return state;
  }
}

export function CartProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  const applyGuest = useCallback(() => {
    const items = readGuest();
    const { totalQuantity, totalAmount } = guestTotals(items);
    dispatch({
      type: "SET",
      payload: { items, totalQuantity, totalAmount },
    });
  }, []);

  const refresh = useCallback(async () => {
    if (!isAuth()) {
      applyGuest();
      return;
    }
    dispatch({ type: "LOADING" });
    try {
      const { data } = await api.get("/cart");
      dispatch({ type: "SET", payload: data });
    } catch (err) {
      dispatch({
        type: "ERROR",
        payload: err.response?.data?.error || "Ошибка загрузки корзины",
      });
    }
  }, [applyGuest]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const add = useCallback(
    async ({ productId, size, quantity = 1, product }) => {
      if (!productId || !size) return;
      if (isAuth()) {
        dispatch({ type: "LOADING" });
        try {
          const { data } = await api.post("/cart/items", {
            productId,
            size,
            quantity,
          });
          dispatch({ type: "SET", payload: data });
        } catch (err) {
          dispatch({
            type: "ERROR",
            payload: err.response?.data?.error || "Не удалось добавить",
          });
        }
        return;
      }
      const items = readGuest();
      const idx = items.findIndex(
        (i) => i.productId === productId && i.size === size,
      );
      if (idx !== -1) {
        items[idx].quantity = (Number(items[idx].quantity) || 1) + quantity;
      } else {
        items.push({
          productId,
          size,
          quantity,
          name: product?.name,
          price: Number(product?.price) || 0,
          image: product?.image || null,
          stock: product?.stockBySize?.[size],
        });
      }
      writeGuest(items);
      applyGuest();
    },
    [applyGuest],
  );

  const update = useCallback(
    async (idOrKey, quantity) => {
      if (isAuth()) {
        dispatch({ type: "LOADING" });
        try {
          const { data } = await api.patch(`/cart/items/${idOrKey}`, {
            quantity,
          });
          dispatch({ type: "SET", payload: data });
        } catch (err) {
          dispatch({
            type: "ERROR",
            payload: err.response?.data?.error || "Не удалось изменить",
          });
        }
        return;
      }
      const items = readGuest();
      const idx = items.findIndex(
        (i) => `${i.productId}:${i.size}` === idOrKey,
      );
      if (idx === -1) return;
      if (quantity <= 0) items.splice(idx, 1);
      else items[idx].quantity = quantity;
      writeGuest(items);
      applyGuest();
    },
    [applyGuest],
  );

  const remove = useCallback(
    async (idOrKey) => {
      if (isAuth()) {
        dispatch({ type: "LOADING" });
        try {
          const { data } = await api.delete(`/cart/items/${idOrKey}`);
          dispatch({ type: "SET", payload: data });
        } catch (err) {
          dispatch({
            type: "ERROR",
            payload: err.response?.data?.error || "Не удалось удалить",
          });
        }
        return;
      }
      const items = readGuest().filter(
        (i) => `${i.productId}:${i.size}` !== idOrKey,
      );
      writeGuest(items);
      applyGuest();
    },
    [applyGuest],
  );

  const clear = useCallback(async () => {
    if (isAuth()) {
      dispatch({ type: "LOADING" });
      try {
        const { data } = await api.delete("/cart");
        dispatch({ type: "SET", payload: data });
      } catch (err) {
        dispatch({
          type: "ERROR",
          payload: err.response?.data?.error || "Не удалось очистить",
        });
      }
      return;
    }
    writeGuest([]);
    applyGuest();
  }, [applyGuest]);

  const value = {
    ...state,
    add,
    update,
    remove,
    clear,
    refresh,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
