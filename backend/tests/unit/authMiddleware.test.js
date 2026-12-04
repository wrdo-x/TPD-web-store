import { describe, it, expect, vi } from "vitest";
const authMiddleware = require("../../src/middleware/authMiddleware");
const jwtService = require("../../src/services/jwtService");

const mockRes = () => {
  const res = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe("authMiddleware", () => {
  it("401 без заголовка Authorization", () => {
    const req = { headers: {} };
    const res = mockRes();
    const next = vi.fn();
    authMiddleware(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("401 при невалидном токене", () => {
    const req = { headers: { authorization: "Bearer bad" } };
    const res = mockRes();
    const next = vi.fn();
    authMiddleware(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it("пропускает с валидным токеном и кладёт user в req", () => {
    const token = jwtService.generateToken({ id: 5, role: "user" });
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = mockRes();
    const next = vi.fn();
    authMiddleware(req, res, next);
    expect(next).toHaveBeenCalled();
    expect(req.user.id).toBe(5);
  });
});
