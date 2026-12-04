import { describe, it, expect, beforeAll } from "vitest";

beforeAll(() => {
  process.env.JWT_SECRET = "test_secret";
});

const { generateToken, verifyToken } = require("../../src/services/jwtService");

describe("jwtService", () => {
  it("генерирует токен с id и role", () => {
    const token = generateToken({ id: 1, role: "admin" });
    const decoded = verifyToken(token);
    expect(decoded.id).toBe(1);
    expect(decoded.role).toBe("admin");
  });

  it("бросает ошибку на невалидный токен", () => {
    expect(() => verifyToken("broken.token.here")).toThrow();
  });
});
