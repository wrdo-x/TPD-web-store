import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Register from "../../src/pages/Register";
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

describe("Register", () => {
  it("показывает ошибку, если пароли не совпадают", async () => {
    render(
      <MemoryRouter>
        <Register />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/Имя/i), {
      target: { value: "Тест" },
    });
    fireEvent.change(screen.getByLabelText(/Электронная почта/i), {
      target: { value: "a@a.ru" },
    });
    fireEvent.change(screen.getByLabelText(/^Пароль/i), {
      target: { value: "123" },
    });
    fireEvent.change(screen.getByLabelText(/Повторите пароль/i), {
      target: { value: "456" }, // пароли не совпадают
    });

    fireEvent.click(
      screen.getByRole("button", { name: /Зарегистрироваться/i }),
    );

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Пароли не совпадают.");
    expect(api.post).not.toHaveBeenCalled();
  });

  it("после подтверждения почты сохраняет токен и открывает профиль", async () => {
    api.post.mockResolvedValueOnce({ data: { message: "Код отправлен" } });
    api.post.mockResolvedValueOnce({
      data: { token: "tok", user: { role: "user" } },
    });

    render(
      <MemoryRouter>
        <Register />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/Имя/i), {
      target: { value: "Тест" },
    });
    fireEvent.change(screen.getByLabelText(/Электронная почта/i), {
      target: { value: "a@a.ru" },
    });
    fireEvent.change(screen.getByLabelText(/^Пароль/i), {
      target: { value: "123" },
    });
    fireEvent.change(screen.getByLabelText(/Повторите пароль/i), {
      target: { value: "123" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Зарегистрироваться/i }),
    );

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith("/auth/register", {
        name: "Тест",
        email: "a@a.ru",
        password: "123",
      });
    });
    expect(localStorage.getItem("token")).toBeNull();
    fireEvent.change(await screen.findByLabelText(/Код из письма/), {
      target: { value: "123456" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Подтвердить" }));
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith("/auth/verify-email", {
        email: "a@a.ru",
        code: "123456",
      });
      expect(localStorage.getItem("token")).toBe("tok");
      expect(mockNavigate).toHaveBeenCalledWith("/profile");
    });
  });

  it("показывает ошибку API при регистрации", async () => {
    api.post.mockRejectedValueOnce({
      response: { data: { error: "Email уже занят" } },
    });

    render(
      <MemoryRouter>
        <Register />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/Имя/i), {
      target: { value: "Тест" },
    });
    fireEvent.change(screen.getByLabelText(/Электронная почта/i), {
      target: { value: "a@a.ru" },
    });
    fireEvent.change(screen.getByLabelText(/^Пароль/i), {
      target: { value: "123" },
    });
    fireEvent.change(screen.getByLabelText(/Повторите пароль/i), {
      target: { value: "123" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Зарегистрироваться/i }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Email уже занят",
    );
  });
});
