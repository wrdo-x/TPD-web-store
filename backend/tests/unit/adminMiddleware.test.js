import { describe, it, expect, vi } from "vitest";
const adminMiddleware = require("../../src/middleware/adminMiddleware");

const mockRes = () => {
  const res = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe("adminMiddleware", () => {
  it("403 для роли user", () => {
    const req = { user: { role: "user" } };
    const res = mockRes();
    const next = vi.fn();
    adminMiddleware(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("пропускает admin", () => {
    const req = { user: { role: "admin" } };
    const res = mockRes();
    const next = vi.fn();
    adminMiddleware(req, res, next);
    expect(next).toHaveBeenCalled();
  });
});
