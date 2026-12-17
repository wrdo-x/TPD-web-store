const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const multer = require("multer");
const db = require("../db/knex");

const directory = path.join(__dirname, "..", "uploads", "products");
const prefix = "/uploads/products/";
const limit = 5;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024, files: limit, fields: 5, parts: 11 },
}).array("images", limit);

function receivePhotos(req, res, next) {
  if (!req.is("multipart/form-data")) return next();
  upload(req, res, error => {
    if (!error) return next();
    const message = error.code === "LIMIT_FILE_SIZE"
      ? "Фотография должна быть не больше 1 МБ."
      : "Проверьте фотографии. Можно загрузить до 5 файлов.";
    return res.status(400).json({ error: message });
  });
}

function extension({ mimetype, buffer }) {
  if (mimetype === "image/jpeg" && buffer.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) return ".jpg";
  if (mimetype === "image/png" && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return ".png";
  if (mimetype === "image/webp" && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") return ".webp";
}

function invalid(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

function removedIds(value) {
  if (value === undefined) return [];
  let ids;
  try {
    ids = JSON.parse(value);
  } catch {
    throw invalid("Проверьте список удаляемых фотографий.");
  }
  if (!Array.isArray(ids) || ids.some(id => !Number.isInteger(id) || id < 1 || id > 2147483647)) {
    throw invalid("Проверьте список удаляемых фотографий.");
  }
  return ids;
}

async function updateProductWithPhotos(id, changes, remove, files) {
  const stored = [];
  let deleted = [];
  try {
    const photos = files.map(file => {
      const ext = extension(file);
      if (!ext) throw invalid("Выберите изображение JPG, PNG или WEBP.");
      return { buffer: file.buffer, name: randomUUID() + ext };
    });

    await db.transaction(async trx => {
      const product = await trx("products").where({ id }).forUpdate().first("id");
      if (!product) throw invalid("Товар не найден.", 404);
      const current = await trx("product_images").where({ product_id: id }).orderBy("sort_order").orderBy("id");
      deleted = current.filter(image => remove.includes(image.id));
      const remaining = current.filter(image => !remove.includes(image.id));
      if (photos.length && remaining.length + photos.length > limit) {
        throw invalid("У товара может быть не больше 5 фотографий. Удалите лишние.");
      }
      if (Object.keys(changes).length) await trx("products").where({ id }).update(changes);
      if (deleted.length) await trx("product_images").where({ product_id: id }).whereIn("id", deleted.map(image => image.id)).del();

      if (photos.length) await fs.mkdir(directory, { recursive: true });
      const lastOrder = remaining.reduce((max, image) => Math.max(max, image.sort_order ?? 0), -1);
      const rows = [];
      for (const [index, photo] of photos.entries()) {
        const file = path.join(directory, photo.name);
        const handle = await fs.open(file, "wx");
        stored.push(file);
        try {
          await handle.writeFile(photo.buffer);
        } finally {
          await handle.close();
        }
        rows.push({ product_id: id, url: prefix + photo.name, sort_order: lastOrder + index + 1 });
      }
      if (rows.length) await trx("product_images").insert(rows);
    });
  } catch (error) {
    await Promise.allSettled(stored.map(file => fs.unlink(file)));
    throw error;
  }

  // Удаляем с диска только локальные загрузки, на которые больше нет ссылок.
  await Promise.allSettled(deleted.map(async image => {
    const name = image.url.startsWith(prefix) ? image.url.slice(prefix.length) : "";
    if (!/^(?:\d+-\d+|[\da-f-]{36})\.(?:jpe?g|png|webp)$/i.test(name)) return;
    if (await db("product_images").where({ url: image.url }).first("id")) return;
    await fs.unlink(path.join(directory, name));
  }));
}

module.exports = { receivePhotos, removedIds, updateProductWithPhotos };
