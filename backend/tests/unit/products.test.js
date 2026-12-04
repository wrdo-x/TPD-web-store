const request = require("supertest");
const app = require("../../src/app");
const db = require("../../src/db/knex");

let categoryId;

beforeEach(async () => {
  await db("product_images").del();
  await db("product_sizes").del();
  await db("products").del();
  await db("categories").del();

  const [cat] = await db("categories")
    .insert({ name: "Футболки", slug: "futbolki" })
    .returning("id");
  categoryId = cat.id;

  await db("products").insert([
    { name: "Футболка A", price: 1000, category_id: categoryId },
    { name: "Футболка B", price: 2000, category_id: categoryId },
    { name: "Худи C", price: 3000, category_id: categoryId },
  ]);
});

describe("GET /api/products", () => {
  it("возвращает список с пагинацией", async () => {
    const res = await request(app).get("/api/products?page=1&limit=2");
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(2);
    expect(res.body.total).toBe(3);
    expect(res.body.pages).toBe(2);
  });

  it("фильтрует по цене", async () => {
    const res = await request(app).get(
      "/api/products?minPrice=1500&maxPrice=2500",
    );
    expect(res.status).toBe(200);
    expect(
      res.body.items.every((p) => p.price >= 1500 && p.price <= 2500),
    ).toBe(true);
  });

  it("ищет по названию (регистронезависимо)", async () => {
    const res = await request(app).get("/api/products?search=худи");
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].name).toMatch(/Худи/i);
  });

  it("400 при некорректной пагинации", async () => {
    const res = await request(app).get("/api/products?page=-1");
    expect(res.status).toBe(400);
  });

  it("400 при minPrice > maxPrice", async () => {
    const res = await request(app).get(
      "/api/products?minPrice=5000&maxPrice=100",
    );
    expect(res.status).toBe(400);
  });
});
