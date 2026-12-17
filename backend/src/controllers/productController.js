const db = require("../db/knex");
const fs = require("fs");

// Хелпер для формирования полного URL картинки
const getFullImageUrl = (req, url) => {
  if (!url) return null;
  return `${req.protocol}://${req.get("host")}${url}`;
};

exports.getFullImageUrl = getFullImageUrl;

exports.getSizes = async (req, res) => {
  try {
    const rows = await db("product_sizes").distinct("size").orderBy("size");
    res.json(rows.map((row) => row.size));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Не удалось получить размеры." });
  }
};

exports.getProducts = async (req, res) => {
  try {
    const { category, search, page = 1, limit = 12 } = req.query;
    const { size, minPrice, maxPrice, sort } = req.query;
    if (![page, limit].every(value => Number.isSafeInteger(Number(value)) && Number(value) > 0) ||
        [minPrice, maxPrice].some(value => value !== undefined && !/^\d+(\.\d{1,2})?$/.test(value)) ||
        (minPrice !== undefined && maxPrice !== undefined && Number(minPrice) > Number(maxPrice))) {
      return res.status(400).json({ error: "Проверьте номер страницы и диапазон цен." });
    }

    let query = db("products")
      .join("categories", "products.category_id", "categories.id")
      .select(
        "products.*",
        "categories.name as category_name",
        "categories.slug as category_slug",
      );

    if (category) {
      query = query.where("categories.slug", category);
    }
    if (search) {
      query = query.whereRaw("strpos(lower(products.name), lower(?)) > 0", [search.trim()]);
    }

    if (size) query.whereIn("products.id", db("product_sizes").select("product_id").where({ size }));
    if (minPrice !== undefined) query.where("products.price", ">=", minPrice);
    if (maxPrice !== undefined) query.where("products.price", "<=", maxPrice);

    const countQuery = query.clone().clearSelect().count("* as total").first();
    const { total } = await countQuery;

    const pages = Math.ceil(Number(total) / limit);
    const currentPage = Math.min(Number(page), Math.max(1, pages));
    if (sort === "price-asc" || sort === "price-desc") {
      query.orderBy("products.price", sort === "price-asc" ? "asc" : "desc");
    }
    const products = await query
      .limit(limit)
      .offset((currentPage - 1) * limit)
      .orderBy("products.created_at", "desc")
      .orderBy("products.id", "desc");

    // Для каждого товара подтягиваем картинку и размеры
    for (let product of products) {
      const image = await db("product_images")
        .where({ product_id: product.id })
        .orderBy("sort_order", "asc")
        .first();

      product.image = getFullImageUrl(req, image ? image.url : null);

      // Получаем размеры (ОБЯЗАТЕЛЬНО для фильтра в каталоге)
      const sizesData = await db("product_sizes")
        .where({ product_id: product.id })
        .select("size"); // Убедись, что колонка называется 'size'

      product.sizes = sizesData.map((s) => s.size);
    }

    res.json({
      items: products,
      total: parseInt(total),
      page: currentPage,
      pages,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Ошибка сервера при получении товаров" });
  }
};

exports.getProductById = async (req, res) => {
  try {
    const { id } = req.params;

    const product = await db("products")
      .join("categories", "products.category_id", "categories.id")
      .select("products.*", "categories.name as category_name")
      .where("products.id", id)
      .first();

    if (!product) {
      return res.status(404).json({ error: "Товар не найден" });
    }

    const sizesData = await db("product_sizes").where({ product_id: id });
    const images = await db("product_images")
      .where({ product_id: id })
      .orderBy("sort_order", "asc")
      .orderBy("id", "asc");

    const sizeStock = Object.create(null);
    for (const {size, stock} of sizesData) {
      sizeStock[size] = (sizeStock[size] ?? 0) + Number(stock ?? 0);
    }
    res.json({
      ...product,
      sizes: [...new Set(sizesData.map(row => row.size))],
      size_stock: sizeStock,
      images: images.map((img) => getFullImageUrl(req, img.url)),
      image_items: images.map(img => ({ id: img.id, url: getFullImageUrl(req, img.url) })),
      image: images.length > 0 ? getFullImageUrl(req, images[0].url) : null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

exports.createProduct = async (req, res) => {
  try {
    const { name, description, price, category_id } = req.body;

    // Проверка на наличие файлов (req.files - это массив, если используется .array())
    if (!name || !price || !category_id) {
      if (req.files && req.files.length > 0) {
        req.files.forEach((file) => fs.unlink(file.path, () => {}));
      }
      return res
        .status(400)
        .json({ error: "Название, цена и категория обязательны" });
    }

    const [newProduct] = await db("products")
      .insert({
        name,
        description,
        price,
        category_id: Number(category_id),
      })
      .returning("*");

    // Сохраняем изображения
    if (req.files && req.files.length > 0) {
      const imagesToInsert = req.files.map((file, index) => ({
        product_id: newProduct.id,
        url: `/uploads/products/${file.filename}`,
        sort_order: index,
      }));

      await db("product_images").insert(imagesToInsert);

      newProduct.image = getFullImageUrl(req, imagesToInsert[0].url);
      newProduct.images = imagesToInsert.map((img) =>
        getFullImageUrl(req, img.url),
      );
    }

    res.status(201).json(newProduct);
  } catch (err) {
    console.error(err);
    if (req.files && req.files.length > 0) {
      req.files.forEach((file) => fs.unlink(file.path, () => {}));
    }
    res.status(500).json({ error: "Ошибка при создании товара" });
  }
};

exports.deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await db("products").where({ id }).del();
    if (!deleted) return res.status(404).json({ error: "Товар не найден" });
    res.json({ message: "Товар успешно удален" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Ошибка при удалении товара" });
  }
};
