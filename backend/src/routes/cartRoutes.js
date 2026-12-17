const router = require("express").Router();
const db = require("../db/knex");
const auth = require("../middleware/authMiddleware");
const { getFullImageUrl } = require("../controllers/productController");

const positiveInt = value => Number.isInteger(value) && value > 0 && value <= 2147483647;
const cents = price => Math.round(Number(price) * 100);

async function getCart(req, trx, cartId) {
  const rows = await trx("cart_items as item")
    .join("products as product", "product.id", "item.product_id")
    .leftJoin("categories as category", "category.id", "product.category_id")
    .where("item.cart_id", cartId)
    .select("item.id", "item.product_id", "item.size", "item.quantity", "product.name", "product.price",
      "category.name as category_name",
      trx("product_images").select("url").whereColumn("product_id", "product.id")
        .orderBy("sort_order").orderBy("id").limit(1).as("image"),
      trx("product_sizes").sum("stock").whereColumn("product_id", "product.id")
        .whereColumn("size", "item.size").as("stock"))
    .orderBy("item.id");

  const items = rows.map(row => ({
    id: row.id,
    product: {
      id: row.product_id,
      name: row.name,
      price: Number(row.price),
      category_name: row.category_name,
      image: getFullImageUrl(req, row.image),
    },
    size: row.size,
    quantity: row.quantity,
    stock: Number(row.stock ?? 0),
    subtotal: cents(row.price) * row.quantity / 100,
  }));
  return { id: cartId, items, total: items.reduce((sum, item) => sum + cents(item.subtotal), 0) / 100 };
}

function withCart(action) {
  return async (req, res) => {
    try {
      const result = await db.transaction(async trx => {
        // Один пользователь не может одновременно создать две корзины или перезаписать количество.
        const user = await trx("users").where({ id: req.user.id }).forUpdate().first("id");
        if (!user) return { status: 401, error: "Войдите в аккаунт снова." };
        let cart = await trx("carts").where({ user_id: user.id }).orderBy("id").first("id");
        if (!cart) {
          [cart] = await trx("carts").insert({ user_id: user.id }).returning("id");
        }
        const { status, error } = await action(req, trx, cart.id);
        if (error || status === 204) return { status, error };
        return { status, data: await getCart(req, trx, cart.id) };
      });
      if (result.error) return res.status(result.status).json({ error: result.error });
      if (result.status === 204) return res.status(204).end();
      res.status(result.status).json(result.data);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Не удалось обновить корзину." });
    }
  };
}

router.use(auth);
router.get("/", withCart(async () => ({ status: 200 })));
router.post("/items", withCart(async (req, trx, cartId) => {
  const { product_id, size, quantity = 1 } = req.body ?? {};
  if (!positiveInt(product_id) || typeof size !== "string" || !size.trim() || size.length > 10 || !positiveInt(quantity)) {
    return { status: 400, error: "Укажите товар, размер и количество." };
  }
  const itemKey = { cart_id: cartId, product_id, size };
  const existing = await trx("cart_items").where(itemKey).first("id", "quantity");
  const next = (existing?.quantity ?? 0) + quantity;
  const variant = await trx("product_sizes").where({ product_id, size }).sum("stock as stock").first();
  if (next > Number(variant?.stock ?? 0)) return { status: 409, error: "Недостаточно товара выбранного размера." };

  if (existing) await trx("cart_items").where({ id: existing.id }).update({ quantity: next });
  else await trx("cart_items").insert({ ...itemKey, quantity });
  return { status: 201 };
}));

router.patch("/items/:id", withCart(async (req, trx, cartId) => {
  const id = Number(req.params.id);
  const quantity = req.body?.quantity;
  if (!positiveInt(id) || !positiveInt(quantity)) return { status: 400, error: "Укажите целое количество больше нуля." };
  const item = await trx("cart_items").where({ id, cart_id: cartId }).first();
  if (!item) return { status: 404, error: "Позиция в корзине не найдена." };
  if (quantity > item.quantity) {
    const variant = await trx("product_sizes").where({ product_id: item.product_id, size: item.size }).sum("stock as stock").first();
    if (quantity > Number(variant?.stock ?? 0)) return { status: 409, error: "Недостаточно товара выбранного размера." };
  }
  await trx("cart_items").where({ id, cart_id: cartId }).update({ quantity });
  return { status: 200 };
}));

router.delete("/items/:id", withCart(async (req, trx, cartId) => {
  const id = Number(req.params.id);
  if (!positiveInt(id)) return { status: 400, error: "Некорректная позиция корзины." };
  const deleted = await trx("cart_items").where({ id, cart_id: cartId }).del();
  return deleted ? { status: 204 } : { status: 404, error: "Позиция в корзине не найдена." };
}));

module.exports = router;
