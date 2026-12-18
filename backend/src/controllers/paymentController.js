const crypto = require("crypto");
const { YooCheckout } = require("@a2seven/yoo-checkout");
const db = require("../db/knex");

const shopId = process.env.YOOKASSA_SHOP_ID;
const secretKey = process.env.YOOKASSA_SECRET_KEY;
const clientReturnUrl =
  process.env.CLIENT_RETURN_URL || "http://localhost:5173/checkout";

let checkout = null;
if (shopId && secretKey) {
  checkout = new YooCheckout({ shopId, secretKey });
}

function mapPaymentMethodData() {
  return { type: "bank_card" };
}

function normalizeItems(items) {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => ({
      product_id: Number(item?.product_id ?? item?.id),
      size:
        typeof item?.size === "string" ? item.size.trim().toUpperCase() : "",
      quantity: Math.max(1, Math.floor(Number(item?.quantity) || 1)),
    }))
    .filter(
      (i) =>
        Number.isFinite(i.product_id) &&
        i.product_id > 0 &&
        i.size &&
        i.size.length <= 10,
    );
}

async function loadOrderLines(trx, normalizedItems, { lock = false } = {}) {
  const productIds = [...new Set(normalizedItems.map((i) => i.product_id))];

  let productsQuery = trx("products")
    .whereIn("id", productIds)
    .select("id", "name", "price");
  if (lock) productsQuery = productsQuery.forUpdate();
  const products = await productsQuery;
  const productsById = new Map(products.map((p) => [p.id, p]));

  let sizesQuery = trx("product_sizes")
    .whereIn("product_id", productIds)
    .select("id", "product_id", "size", "stock");
  if (lock) sizesQuery = sizesQuery.forUpdate();
  const sizes = await sizesQuery;
  const stockByKey = new Map(
    sizes.map((s) => [`${s.product_id}:${s.size}`, s]),
  );

  let totalAmount = 0;
  const lines = [];
  for (const item of normalizedItems) {
    const product = productsById.get(item.product_id);
    if (!product) throw new Error(`Товар #${item.product_id} недоступен`);

    const stockRow = stockByKey.get(`${item.product_id}:${item.size}`);
    if (!stockRow) {
      throw new Error(
        `Размер ${item.size} для товара "${product.name}" недоступен`,
      );
    }
    if (Number(stockRow.stock) < item.quantity) {
      throw new Error(
        `Недостаточно товара "${product.name}" (размер ${item.size}) на складе`,
      );
    }

    const price = Number(product.price);
    const lineTotal = price * item.quantity;
    totalAmount += lineTotal;
    lines.push({
      product_id: product.id,
      product_size_id: stockRow.id,
      product_name: product.name,
      size: item.size,
      price,
      quantity: item.quantity,
      total: lineTotal,
    });
  }

  return { lines, totalAmount };
}

async function reserveStock(trx, lines) {
  for (const line of lines) {
    await trx("product_sizes")
      .where({ id: line.product_size_id })
      .update({ stock: trx.raw("stock - ?", [line.quantity]) });
  }
}

async function insertOrder(
  trx,
  {
    userId,
    orderNumber,
    status,
    paymentMethod,
    phone,
    address,
    totalAmount,
    lines,
  },
) {
  const [order] = await trx("orders")
    .insert({
      user_id: userId,
      order_number: orderNumber,
      status,
      payment_method: paymentMethod,
      total_price: totalAmount,
      address: address || "Самовывоз",
      phone: phone || null,
    })
    .returning([
      "id",
      "order_number",
      "status",
      "total_price",
      "payment_method",
    ]);

  for (const line of lines) {
    await trx("order_items").insert({
      order_id: order.id,
      product_id: line.product_id,
      size: line.size,
      quantity: line.quantity,
      price: line.price,
    });
  }
  return order;
}

function generateOrderNumber() {
  return `ORD-${Date.now()}-${crypto.randomInt(1000, 9999)}`;
}

async function clearUserCart(trx, userId) {
  await trx("cart_items")
    .whereIn("cart_id", trx("carts").select("id").where({ user_id: userId }))
    .del();
}

/* ---------- POST /api/payments/create ---------- */
const createPayment = async (req, res) => {
  const userId = req.user?.id;
  const {
    paymentMethod = "card_online",
    items,
    phone,
    address,
  } = req.body || {};

  const normalized = normalizeItems(items);
  if (!normalized.length) {
    return res
      .status(400)
      .json({ error: "Корзина пуста или неверные позиции." });
  }

  try {
    const result = await db.transaction(async (trx) => {
      const { lines, totalAmount } = await loadOrderLines(trx, normalized, {
        lock: true,
      });

      if (paymentMethod === "on_delivery") {
        const orderNumber = generateOrderNumber();
        const order = await insertOrder(trx, {
          userId,
          orderNumber,
          status: "reserved",
          paymentMethod,
          phone,
          address,
          totalAmount,
          lines,
        });
        await reserveStock(trx, lines);
        await clearUserCart(trx, userId);
        return {
          order,
          paymentId: null,
          status: "reserved",
          confirmationUrl: null,
          message: "Заказ зарезервирован",
        };
      }

      if (!checkout) {
        throw new Error(
          "YooKassa не настроена. Заполните YOOKASSA_SHOP_ID и YOOKASSA_SECRET_KEY",
        );
      }

      const orderNumber = generateOrderNumber();
      const order = await insertOrder(trx, {
        userId,
        orderNumber,
        status: "pending_payment",
        paymentMethod,
        phone,
        address,
        totalAmount,
        lines,
      });

      const idempotenceKey = crypto.randomUUID();
      const payment = await checkout.createPayment(
        {
          amount: { value: totalAmount.toFixed(2), currency: "RUB" },
          payment_method_data: mapPaymentMethodData(),
          confirmation: {
            type: "redirect",
            return_url: `${clientReturnUrl}?order=${encodeURIComponent(orderNumber)}`,
          },
          capture: true,
          description: `Оплата заказа ${orderNumber}`,
          metadata: {
            userId: String(userId),
            orderNumber,
          },
        },
        idempotenceKey,
      );

      return {
        order,
        paymentId: payment?.id || null,
        status: "pending_payment",
        confirmationUrl: payment?.confirmation?.confirmation_url || null,
        message: "Платеж создан",
      };
    });

    return res.json(result);
  } catch (err) {
    console.error("createPayment:", err);
    return res
      .status(500)
      .json({ error: err.message || "Не удалось создать платеж" });
  }
};

/* ---------- GET /api/payments/status/:orderNumber ---------- */
const getOrderPaymentStatus = async (req, res) => {
  try {
    const userId = req.user?.id;
    const { orderNumber } = req.params;
    const order = await db("orders")
      .where({ user_id: userId, order_number: orderNumber })
      .first(
        "id",
        "order_number",
        "status",
        "total_price",
        "payment_method",
        "created_at",
      );
    if (!order) return res.status(404).json({ error: "Заказ не найден" });
    return res.json({ order });
  } catch (err) {
    console.error("getOrderPaymentStatus:", err);
    return res.status(500).json({ error: "Ошибка сервера" });
  }
};

/* ---------- POST /api/payments/webhook ---------- */
const webhook = async (req, res) => {
  try {
    const event = req.body?.event;
    const object = req.body?.object;
    const orderNumber = object?.metadata?.orderNumber;
    if (!event || !orderNumber) return res.status(200).json({ ok: true });

    if (checkout && object?.id) {
      const providerPayment = await checkout.getPayment(object.id);
      if (providerPayment?.metadata?.orderNumber !== orderNumber) {
        return res.status(200).json({ ok: true });
      }
    }

    if (event === "payment.succeeded") {
      await db.transaction(async (trx) => {
        const order = await trx("orders")
          .where({ order_number: orderNumber })
          .first("id", "user_id", "status");
        if (!order || order.status === "paid") return;

        const lines = await trx("order_items").where({ order_id: order.id });
        for (const line of lines) {
          const sizeRow = await trx("product_sizes")
            .where({ product_id: line.product_id, size: line.size })
            .first("id", "stock");
          if (!sizeRow || Number(sizeRow.stock) < Number(line.quantity)) {
            await trx("orders")
              .where({ id: order.id })
              .update({ status: "cancelled" });
            throw new Error("out_of_stock");
          }
          await trx("product_sizes")
            .where({ id: sizeRow.id })
            .update({ stock: trx.raw("stock - ?", [line.quantity]) });
        }
        await clearUserCart(trx, order.user_id);
        await trx("orders").where({ id: order.id }).update({ status: "paid" });
      });
    } else if (event === "payment.canceled") {
      await db("orders")
        .where({ order_number: orderNumber })
        .whereNot({ status: "paid" })
        .update({ status: "cancelled" });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("paymentWebhook:", err);
    return res.status(200).json({ ok: true });
  }
};

module.exports = {
  createPayment,
  getOrderPaymentStatus,
  webhook,
};
