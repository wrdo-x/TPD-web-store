const request = require("supertest");
const app = require("../../src/app");
const db = require("../../src/db/knex");

beforeEach(async () => {
  await db("users").del();
});

describe("POST /api/auth/register", () => {
  it("400 без email/пароля", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ email: "a@a.ru" });
    expect(res.status).toBe(400);
  });

  it("201 создаёт пользователя и возвращает токен", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ email: "test@test.ru", password: "123456", name: "Test" });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.role).toBe("user");
  });

  it("409 при повторном email", async () => {
    await request(app)
      .post("/api/auth/register")
      .send({ email: "dup@test.ru", password: "123456" });
    const res = await request(app)
      .post("/api/auth/register")
      .send({ email: "dup@test.ru", password: "123456" });
    expect(res.status).toBe(409);
  });
});

describe("POST /api/auth/login", () => {
  beforeEach(async () => {
    await request(app)
      .post("/api/auth/register")
      .send({ email: "login@test.ru", password: "123456", name: "U" });
  });

  it("200 с верными данными", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "login@test.ru", password: "123456" });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
  });

  it("401 с неверным паролем", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "login@test.ru", password: "wrong" });
    expect(res.status).toBe(401);
  });
});
