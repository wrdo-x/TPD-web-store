const db = require("../db/knex");

const getFullImageUrl = (req, url) => {
  if (!url) return null;
  return `${req.protocol}://${req.get("host")}${url}`;
};

exports.getOrders = async (req, res) => {
  try {
    const orders = await db("orders")
      .where({ user_id: req.user.id })
      .orderBy("created_at", "desc");

    if (!orders.length) {
      return res.json({ items: [] });
    }

    const orderIds = orders.map((o) => o.id);

    const rows = await db("order_items")
      .leftJoin("products", "order_items.product_id", "products.id")
      .leftJoin("product_images", function () {
        this.on("product_images.product_id", "products.id").andOn(
          "product_images.sort_order",
          "=",
          db.raw(
            "(SELECT MIN(sort_order) FROM product_images WHERE product_id = products.id)",
          ),
        );
      })
      .whereIn("order_items.order_id", orderIds)
      .select(
        "order_items.order_id",
        "order_items.product_id",
        "order_items.size",
        "order_items.quantity",
        "order_items.price",
        "products.name",
        "product_images.url as image_url",
      )
      .orderBy("order_items.id", "asc");

    const itemsByOrder = {};
    for (const row of rows) {
      if (!itemsByOrder[row.order_id]) itemsByOrder[row.order_id] = [];
      itemsByOrder[row.order_id].push({
        productId: row.product_id,
        name: row.name,
        size: row.size,
        quantity: row.quantity,
        price: Number(row.price),
        image: getFullImageUrl(req, row.image_url),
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
