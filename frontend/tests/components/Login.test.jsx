import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Login from "../../src/pages/Login";
import api from "../../src/api";

vi.mock("../../src/api");

const mockNavigate = vi.fn();
vi.mock("react-router-dom", async (orig) => ({
  ...(await orig()),
  useNavigate: () => mockNavigate,
}));

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  Object.defineProperty(window, "location", {
    value: { reload: vi.fn() },
    writable: true,
  });
});

describe("Login", () => {
  it("показывает ошибку при неверных данных", async () => {
    api.post.mockRejectedValueOnce({
      response: { data: { error: "Неверный email или пароль" } },
    });

    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/Электронная почта/i), {
      target: { value: "a@a.ru" },
    });
    fireEvent.change(screen.getByLabelText(/Пароль/i), {
      target: { value: "123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Войти/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Неверный email или пароль",
    );
  });

  it("сохраняет токен и редиректит user на /profile", async () => {
    api.post.mockResolvedValueOnce({
      data: { token: "tok", user: { role: "user" } },
    });

    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/Электронная почта/i), {
      target: { value: "a@a.ru" },
    });
    fireEvent.change(screen.getByLabelText(/Пароль/i), {
      target: { value: "123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Войти/i }));

    await waitFor(() => {
      expect(localStorage.getItem("token")).toBe("tok");
      expect(mockNavigate).toHaveBeenCalledWith("/profile", { replace: true });
    });
  });

  it("редиректит admin на /admin", async () => {
    api.post.mockResolvedValueOnce({
      data: { token: "tok", user: { role: "admin" } },
    });

    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/Электронная почта/i), {
      target: { value: "admin@a.ru" },
    });
    fireEvent.change(screen.getByLabelText(/Пароль/i), {
      target: { value: "123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Войти/i }));

    await waitFor(() =>
      expect(mockNavigate).toHaveBeenCalledWith("/admin", { replace: true }),
    );
  });

  it("переключает видимость пароля", () => {
    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>,
    );
    const input = screen.getByLabelText(/Пароль/i);
    expect(input).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("button", { name: /Показать/i }));
    expect(input).toHaveAttribute("type", "text");
  });
});
