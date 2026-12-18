const db = require("../db/knex");
const { getFullImageUrl } = require("./productController");

exports.getOrders = async (req, res) => {
  try {
    const orders = await db("orders")
      .where({ user_id: req.user.id })
      .orderBy("created_at", "desc")
      .orderBy("id", "desc");

    if (!orders.length) {
      return res.json({ items: [] });
    }

    const orderIds = orders.map((o) => o.id);

    const rows = await db("order_items")
      .leftJoin("products", "order_items.product_id", "products.id")
      .whereIn("order_items.order_id", orderIds)
      .select(
        "order_items.order_id",
        "order_items.product_id",
        "order_items.size",
        "order_items.quantity",
        "order_items.price",
        "products.name",
      )
      .orderBy("order_items.id", "asc");

    const productIds = [
      ...new Set(rows.map((r) => r.product_id).filter(Boolean)),
    ];
    const imageByProduct = {};
    if (productIds.length) {
      const imgs = await db("product_images")
        .whereIn("product_id", productIds)
        .orderBy("sort_order", "asc")
        .orderBy("id", "asc");
      for (const img of imgs) {
        if (!imageByProduct[img.product_id])
          imageByProduct[img.product_id] = img.url;
      }
    }

    const itemsByOrder = {};
    for (const row of rows) {
      if (!itemsByOrder[row.order_id]) itemsByOrder[row.order_id] = [];
      itemsByOrder[row.order_id].push({
        productId: row.product_id,
        name: row.name || "Товар удалён",
        size: row.size,
        quantity: row.quantity,
        price: Number(row.price),
        image: getFullImageUrl(req, imageByProduct[row.product_id] || null),
      });
    }

    res.json({
      items: orders.map((o) => ({
        id: o.id,
        status: o.status,
        total_price: Number(o.total_price),
        address: o.address,
        phone: o.phone,
        created_at: o.created_at,
        items: itemsByOrder[o.id] || [],
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};
