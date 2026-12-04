const request = require("supertest");
const app = require("../../src/app");
const db = require("../../src/db/knex");
const { generateToken } = require("../../src/services/jwtService");

const adminToken = () => generateToken({ id: 1, role: "admin" });
const userToken = () => generateToken({ id: 2, role: "user" });

beforeEach(async () => {
  await db("products").del();
  await db("categories").del();
});

describe("categories", () => {
  it("GET /api/categories публичный", async () => {
    await db("categories").insert({ name: "Обувь", slug: "obuv" });
    const res = await request(app).get("/api/categories");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });

  it("POST /api/admin/categories — 403 для user", async () => {
    const res = await request(app)
      .post("/api/admin/categories")
      .set("Authorization", `Bearer ${userToken()}`)
      .send({ name: "Куртки", slug: "kurtki" });
    expect(res.status).toBe(403);
  });

  it("POST /api/admin/categories — 201 для admin", async () => {
    const res = await request(app)
      .post("/api/admin/categories")
      .set("Authorization", `Bearer ${adminToken()}`)
      .send({ name: "Куртки", slug: "kurtki" });
    expect(res.status).toBe(201);
    expect(res.body.slug).toBe("kurtki");
  });

  it("POST /api/admin/categories — 400 при невалидном slug", async () => {
    const res = await request(app)
      .post("/api/admin/categories")
      .set("Authorization", `Bearer ${adminToken()}`)
      .send({ name: "Куртки", slug: "Куртки!" });
    expect(res.status).toBe(400);
  });

  it("DELETE занятой категории — 409", async () => {
    const [cat] = await db("categories")
      .insert({ name: "A", slug: "a" })
      .returning("id");
    await db("products").insert({ name: "P", price: 100, category_id: cat.id });
    const res = await request(app)
      .delete(`/api/admin/categories/${cat.id}`)
      .set("Authorization", `Bearer ${adminToken()}`);
    expect(res.status).toBe(409);
  });

  it("DELETE пустой категории — 204", async () => {
    const [cat] = await db("categories")
      .insert({ name: "B", slug: "b" })
      .returning("id");
    const res = await request(app)
      .delete(`/api/admin/categories/${cat.id}`)
      .set("Authorization", `Bearer ${adminToken()}`);
    expect(res.status).toBe(204);
  });
});
