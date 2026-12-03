const express = require("express");
const db = require("../db/knex");
const auth = require("../middleware/authMiddleware");
const admin = require("../middleware/adminMiddleware");

const router = express.Router();
const fields = ["id", "name", "slug"];

function handle(action) {
  return (req, res, next) => action(req, res).catch(next);
}

async function list(req, res) {
  res.json(await db("categories").select(fields).orderBy("name").orderBy("id"));
}

router.get("/categories", handle(list));
router.use("/admin/categories", auth, admin);
router.get("/admin/categories", handle(list));

async function save(req, res) {
  const name = req.body?.name;
  const slug = req.body?.slug;
  if (typeof name !== "string" || !name.trim() || name.trim().length > 100 ||
      typeof slug !== "string" || slug.length > 100 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    return res.status(400).json({ error: "Введите название и код категории из латинских букв, цифр и дефисов." });
  }
  const values = { name: name.trim(), slug };
  try {
    const id = req.params.id;
    const [category] = id
      ? await db("categories").where({ id }).update(values).returning(fields)
      : await db("categories").insert(values).returning(fields);
    if (!category) return res.status(404).json({ error: "Категория не найдена." });
    res.status(id ? 200 : 201).json(category);
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ error: "Этот код уже занят." });
    throw error;
  }
}

router.post("/admin/categories", handle(save));
router.patch("/admin/categories/:id", handle(save));
router.delete("/admin/categories/:id", handle(async (req, res) => {
  const { id } = req.params;
  const status = await db.transaction(async (trx) => {
    const category = await trx("categories").where({ id }).forUpdate().first();
    if (!category) return 404;
    if (await trx("products").where({ category_id: id }).first("id")) return 409;
    await trx("categories").where({ id }).del();
    return 204;
  });
  if (status === 204) return res.sendStatus(204);
  res.status(status).json({ error: status === 409
    ? "Категория содержит товары. Удалить можно только пустую категорию."
    : "Категория не найдена." });
}));

router.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  console.error(error);
  res.status(500).json({ error: "Ошибка при работе с категориями." });
});

module.exports = router;
