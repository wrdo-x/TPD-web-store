const db = require("../db/knex");

const getFullImageUrl = (req, url) => {
  if (!url) return null;
  return `${req.protocol}://${req.get("host")}${url}`;
};

async function getOrCreateCart(userId) {
  let cart = await db("carts").where({ user_id: userId }).first();
  if (!cart) {
    const [created] = await db("carts")
      .insert({ user_id: userId })
      .returning("*");
    cart = created;
  }
  return cart;
}

async function buildCartResponse(req, cartId) {
  const rows = await db("cart_items")
    .join("products", "cart_items.product_id", "products.id")
    .leftJoin("product_images", function () {
      this.on("product_images.product_id", "products.id").andOn(
        "product_images.sort_order",
        "=",
        db.raw(
          "(SELECT MIN(sort_order) FROM product_images WHERE product_id = products.id)",
        ),
      );
    })
    .leftJoin("product_sizes", function () {
      this.on("product_sizes.product_id", "products.id").andOn(
        "product_sizes.size",
        "cart_items.size",
      );
    })
    .where("cart_items.cart_id", cartId)
    .select(
      "cart_items.id",
      "cart_items.product_id",
      "cart_items.size",
      "cart_items.quantity",
      "products.name",
      "products.price",
      "product_images.url as image_url",
      "product_sizes.stock",
    )
    .orderBy("cart_items.id", "asc");

  const items = rows.map((row) => {
    const price = Number(row.price);
    const stock = row.stock ?? 0;
    return {
      id: row.id,
      productId: row.product_id,
      name: row.name,
      price,
      image: getFullImageUrl(req, row.image_url),
      size: row.size,
      quantity: row.quantity,
      stock,
      available: stock >= row.quantity,
    };
  });

  const totalQuantity = items.reduce((sum, i) => sum + i.quantity, 0);
  const totalAmount = items.reduce((sum, i) => sum + i.price * i.quantity, 0);

  return { items, totalQuantity, totalAmount };
}

exports.getCart = async (req, res) => {
  try {
    const cart = await getOrCreateCart(req.user.id);
    res.json(await buildCartResponse(req, cart.id));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

exports.addItem = async (req, res) => {
  try {
    const { productId, size, quantity = 1 } = req.body || {};
    const pid = Number(productId);
    const qty = Math.max(1, Math.floor(Number(quantity) || 1));

    if (!Number.isSafeInteger(pid) || pid <= 0 || !size) {
      return res.status(400).json({ error: "Нужны productId и size" });
    }

    const product = await db("products").where({ id: pid }).first();
    if (!product) return res.status(404).json({ error: "Товар не найден" });

    const sizeRow = await db("product_sizes")
      .where({ product_id: pid, size })
      .first();
    if (!sizeRow) return res.status(400).json({ error: "Такого размера нет" });

    const stock = sizeRow.stock ?? 0;
    if (stock <= 0) return res.status(400).json({ error: "Нет в наличии" });

    const cart = await getOrCreateCart(req.user.id);

    const existing = await db("cart_items")
      .where({ cart_id: cart.id, product_id: pid, size })
      .first();

    if (existing) {
      const next = Math.min(existing.quantity + qty, stock);
      await db("cart_items")
        .where({ id: existing.id })
        .update({ quantity: next });
    } else {
      await db("cart_items").insert({
        cart_id: cart.id,
        product_id: pid,
        size,
        quantity: Math.min(qty, stock),
      });
    }

    res.json(await buildCartResponse(req, cart.id));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

exports.updateItem = async (req, res) => {
  try {
    const itemId = Number(req.params.id);
    const qty = Math.floor(Number(req.body?.quantity));

    if (!Number.isSafeInteger(itemId)) {
      return res.status(400).json({ error: "Неверный id" });
    }
    if (!Number.isFinite(qty)) {
      return res.status(400).json({ error: "Неверное количество" });
    }

    const cart = await getOrCreateCart(req.user.id);
    const item = await db("cart_items")
      .where({ id: itemId, cart_id: cart.id })
      .first();
    if (!item) return res.status(404).json({ error: "Позиция не найдена" });

    if (qty <= 0) {
      await db("cart_items").where({ id: itemId }).del();
    } else {
      const sizeRow = await db("product_sizes")
        .where({ product_id: item.product_id, size: item.size })
        .first();
      const stock = sizeRow?.stock ?? 0;
      const next = stock > 0 ? Math.min(qty, stock) : qty;
      await db("cart_items").where({ id: itemId }).update({ quantity: next });
    }

    res.json(await buildCartResponse(req, cart.id));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

exports.removeItem = async (req, res) => {
  try {
    const itemId = Number(req.params.id);
    const cart = await getOrCreateCart(req.user.id);
    await db("cart_items").where({ id: itemId, cart_id: cart.id }).del();
    res.json(await buildCartResponse(req, cart.id));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

exports.clearCart = async (req, res) => {
  try {
    const cart = await getOrCreateCart(req.user.id);
    await db("cart_items").where({ cart_id: cart.id }).del();
    res.json({ items: [], totalQuantity: 0, totalAmount: 0 });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

exports.mergeCart = async (req, res) => {
  try {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const cart = await getOrCreateCart(req.user.id);

    for (const raw of items) {
      const pid = Number(raw?.productId);
      const size = raw?.size;
      const qty = Math.max(1, Math.floor(Number(raw?.quantity) || 1));
      if (!Number.isSafeInteger(pid) || pid <= 0 || !size) continue;

      const product = await db("products").where({ id: pid }).first();
      if (!product) continue;

      const sizeRow = await db("product_sizes")
        .where({ product_id: pid, size })
        .first();
      if (!sizeRow || (sizeRow.stock ?? 0) <= 0) continue;

      const stock = sizeRow.stock;
      const existing = await db("cart_items")
        .where({ cart_id: cart.id, product_id: pid, size })
        .first();

      if (existing) {
        const next = Math.min(existing.quantity + qty, stock);
        await db("cart_items")
          .where({ id: existing.id })
          .update({ quantity: next });
      } else {
        await db("cart_items").insert({
          cart_id: cart.id,
          product_id: pid,
          size,
          quantity: Math.min(qty, stock),
        });
      }
    }

    res.json(await buildCartResponse(req, cart.id));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};
