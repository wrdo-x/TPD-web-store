const router = require("express").Router();
const path = require("path");
const fs = require("fs");

const db = require("../db/knex");
const auth = require("../middleware/authMiddleware");
const admin = require("../middleware/adminMiddleware");
const upload = require("../middleware/uploadMiddleware");
const { getProductById } = require("../controllers/productController");

const validId = (value) =>
  /^[1-9]\d*$/.test(String(value)) && Number(value) <= 2147483647;

const uploadDir = path.join(__dirname, "..", "uploads", "products");
const MAX_IMAGES = 5;

function parseSizes(raw) {
  if (raw === undefined || raw === null) return null;
  let arr = raw;
  if (typeof raw === "string") {
    try {
      arr = JSON.parse(raw);
    } catch {
      return "invalid";
    }
  }
  if (!Array.isArray(arr)) return "invalid";

  const seen = new Set();
  const result = [];
  for (const item of arr) {
    if (!item || typeof item !== "object") return "invalid";
    const size =
      typeof item.size === "string" ? item.size.trim().toUpperCase() : "";
    if (!size || size.length > 10) return "invalid";
    if (seen.has(size)) return "invalid";
    seen.add(size);
    const stockNum = Number(item.stock);
    if (!Number.isFinite(stockNum) || stockNum < 0) return "invalid";
    result.push({ size, stock: Math.floor(stockNum) });
  }
  return result;
}

function removeFileByUrl(url) {
  if (!url || typeof url !== "string") return;
  const filename = path.basename(url);
  const full = path.join(uploadDir, filename);
  fs.unlink(full, () => {});
}

/* ---------- PATCH /api/admin/products/:id ---------- */
router.patch("/:id", auth, admin, async (req, res) => {
  const { id } = req.params;
  const body = req.body || {};
  const changes = {};
  const invalid = (message) => res.status(400).json({ error: message });

  if (!validId(id)) return invalid("Некорректный ID товара.");

  if ("name" in body) {
    if (
      typeof body.name !== "string" ||
      !body.name.trim() ||
      body.name.trim().length > 255
    ) {
      return invalid("Введите название длиной до 255 символов.");
    }
    changes.name = body.name.trim();
  }
  if ("description" in body) {
    if (typeof body.description !== "string")
      return invalid("Проверьте описание товара.");
    changes.description = body.description.trim();
  }
  if ("price" in body) {
    if (
      !["string", "number"].includes(typeof body.price) ||
      !/^\d{1,8}(\.\d{1,2})?$/.test(body.price) ||
      Number(body.price) <= 0
    ) {
      return invalid("Введите положительную цену с точностью до копеек.");
    }
    changes.price = Number(body.price);
  }
  if ("category_id" in body) {
    if (
      !["string", "number"].includes(typeof body.category_id) ||
      !validId(body.category_id)
    )
      return invalid("Выберите категорию.");
    changes.category_id = Number(body.category_id);
  }

  const parsedSizes = parseSizes(body.sizes);
  if (parsedSizes === "invalid") {
    return invalid("Проверьте размеры и остатки.");
  }
  const hasSizes = Array.isArray(parsedSizes);

  if (!Object.keys(changes).length && !hasSizes) {
    return invalid("Не переданы поля для изменения.");
  }

  try {
    const product = await db("products").where({ id }).first();
    if (!product) return res.status(404).json({ error: "Товар не найден." });

    if (Object.keys(changes).length) {
      await db("products").where({ id }).update(changes);
    }

    if (hasSizes) {
      const existing = await db("product_sizes").where({ product_id: id });
      const existingBySize = Object.fromEntries(
        existing.map((e) => [String(e.size).trim().toUpperCase(), e]),
      );
      const desiredBySize = Object.fromEntries(
        parsedSizes.map((s) => [s.size, s]),
      );

      // 1) Удалить размеры, которых нет в присланном списке
      const toDelete = existing
        .filter((e) => !desiredBySize[String(e.size).trim().toUpperCase()])
        .map((e) => e.id);
      if (toDelete.length) {
        await db("product_sizes").whereIn("id", toDelete).del();
      }

      // 2) Обновить существующие / добавить новые
      for (const s of parsedSizes) {
        const prev = existingBySize[s.size];
        if (prev) {
          if (prev.stock !== s.stock) {
            await db("product_sizes")
              .where({ id: prev.id })
              .update({ stock: s.stock });
          }
        } else {
          await db("product_sizes").insert({
            product_id: Number(id),
            size: s.size,
            stock: s.stock,
          });
        }
      }
    }

    return getProductById(req, res);
  } catch (error) {
    if (error.code === "23503")
      return invalid("Выбранная категория больше не существует.");
    console.error(error);
    res.status(500).json({ error: "Не удалось обновить товар." });
  }
});

/* ---------- POST /api/admin/products/:id/images ---------- */
router.post(
  "/:id/images",
  auth,
  admin,
  upload.array("images", 5),
  async (req, res) => {
    const { id } = req.params;
    const cleanup = () => {
      if (req.files?.length) {
        req.files.forEach((f) => fs.unlink(f.path, () => {}));
      }
    };

    if (!validId(id)) {
      cleanup();
      return res.status(400).json({ error: "Некорректный ID товара." });
    }

    try {
      const product = await db("products").where({ id }).first();
      if (!product) {
        cleanup();
        return res.status(404).json({ error: "Товар не найден." });
      }

      const existing = await db("product_images").where({ product_id: id });
      if (existing.length >= MAX_IMAGES) {
        cleanup();
        return res
          .status(400)
          .json({ error: `Максимум ${MAX_IMAGES} изображений на товар.` });
      }

      const files = req.files || [];
      if (!files.length) {
        return res.status(400).json({ error: "Выберите хотя бы один файл." });
      }

      const freeSlots = MAX_IMAGES - existing.length;
      const toInsertFiles = files.slice(0, freeSlots);

      const maxSort = existing.reduce(
        (max, img) => Math.max(max, img.sort_order ?? 0),
        -1,
      );

      const rows = toInsertFiles.map((file, index) => ({
        product_id: Number(id),
        url: `/uploads/products/${file.filename}`,
        sort_order: maxSort + 1 + index,
      }));

      await db("product_images").insert(rows);

      if (files.length > freeSlots) {
        files.slice(freeSlots).forEach((f) => fs.unlink(f.path, () => {}));
      }

      return getProductById(req, res);
    } catch (err) {
      cleanup();
      console.error(err);
      res.status(500).json({ error: "Не удалось загрузить изображения." });
    }
  },
);

/* ---------- DELETE /api/admin/products/:id/images/:imageId ---------- */
router.delete("/:id/images/:imageId", auth, admin, async (req, res) => {
  const { id, imageId } = req.params;
  if (!validId(id) || !validId(imageId)) {
    return res.status(400).json({ error: "Некорректный ID." });
  }

  try {
    const img = await db("product_images")
      .where({ id: imageId, product_id: id })
      .first();
    if (!img) {
      return res.status(404).json({ error: "Изображение не найдено." });
    }

    await db("product_images").where({ id: imageId }).del();
    removeFileByUrl(img.url);

    return getProductById(req, res);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Не удалось удалить изображение." });
  }
});

/* ---------- PATCH /api/admin/products/:id/images/order ---------- */
// body: { order: [imageId1, imageId2, ...] }
router.patch("/:id/images/order", auth, admin, async (req, res) => {
  const { id } = req.params;
  const order = req.body?.order;

  if (!validId(id)) {
    return res.status(400).json({ error: "Некорректный ID товара." });
  }
  if (!Array.isArray(order)) {
    return res
      .status(400)
      .json({ error: "Передайте массив order с id изображений." });
  }

  try {
    const existing = await db("product_images").where({ product_id: id });
    if (!existing.length) {
      return res.status(404).json({ error: "У товара нет изображений." });
    }

    const existingIds = new Set(existing.map((img) => img.id));
    const orderedIds = [];

    for (const rawId of order) {
      const numId = Number(rawId);
      if (existingIds.has(numId) && !orderedIds.includes(numId)) {
        orderedIds.push(numId);
      }
    }

    for (const img of existing) {
      if (!orderedIds.includes(img.id)) orderedIds.push(img.id);
    }

    for (let i = 0; i < orderedIds.length; i += 1) {
      await db("product_images")
        .where({ id: orderedIds[i], product_id: id })
        .update({ sort_order: i });
    }

    return getProductById(req, res);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Не удалось изменить порядок изображений." });
  }
});

module.exports = router;
