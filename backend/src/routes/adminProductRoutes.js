const router = require("express").Router();
const db = require("../db/knex");
const auth = require("../middleware/authMiddleware");
const admin = require("../middleware/adminMiddleware");
const { receivePhotos, removedIds, updateProductWithPhotos } = require("../services/productPhotoService");
const { getProductById } = require("../controllers/productController");

const validId = value => /^[1-9]\d*$/.test(String(value)) && Number(value) <= 2147483647;

router.patch("/:id", auth, admin, receivePhotos, async (req, res) => {
  const { id } = req.params;
  const body = req.body || {};
  const changes = {};
  const invalid = message => res.status(400).json({ error: message });

  if (!validId(id)) return invalid("Некорректный ID товара.");
  if ("name" in body) {
    if (typeof body.name !== "string" || !body.name.trim() || body.name.trim().length > 255) {
      return invalid("Введите название длиной до 255 символов.");
    }
    changes.name = body.name.trim();
  }
  if ("description" in body) {
    if (typeof body.description !== "string") return invalid("Проверьте описание товара.");
    changes.description = body.description.trim();
  }
  if ("price" in body) {
    if (!["string", "number"].includes(typeof body.price) || !/^\d{1,8}(\.\d{1,2})?$/.test(body.price) || Number(body.price) <= 0) {
      return invalid("Введите положительную цену с точностью до копеек.");
    }
    changes.price = Number(body.price);
  }
  if ("category_id" in body) {
    if (!["string", "number"].includes(typeof body.category_id) || !validId(body.category_id)) return invalid("Выберите категорию.");
    changes.category_id = Number(body.category_id);
  }


  try {
    const files = req.files ?? [];
    const remove = removedIds(body.remove_image_ids);
    if (!Object.keys(changes).length && !files.length && !remove.length) {
      return invalid("Не переданы поля для изменения.");
    }
    if (files.length || remove.length) {
      await updateProductWithPhotos(id, changes, remove, files);
    } else {
      const updated = await db("products").where({ id }).update(changes);
      if (!updated) return res.status(404).json({ error: "Товар не найден." });
    }
    return getProductById(req, res);
  } catch (error) {
    if (error.status === 400 || error.status === 404) return res.status(error.status).json({ error: error.message });
    if (error.code === "23503") return invalid("Выбранная категория больше не существует.");
    console.error(error);
    res.status(500).json({ error: "Не удалось обновить товар." });
  }
});

module.exports = router;
