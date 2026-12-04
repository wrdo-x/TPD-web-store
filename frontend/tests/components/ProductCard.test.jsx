import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ProductCard from "../../src/components/ProductCard";

const renderCard = (product) =>
  render(
    <MemoryRouter>
      <ProductCard product={product} />
    </MemoryRouter>,
  );

describe("ProductCard", () => {
  it("рендерит название, категорию и цену", () => {
    renderCard({
      id: 1,
      name: "Футболка",
      price: 1500,
      category_name: "Одежда",
    });
    expect(screen.getByText("Футболка")).toBeInTheDocument();
    expect(screen.getByText("Одежда")).toBeInTheDocument();
    expect(screen.getByText(/1\s?500\s?₽/)).toBeInTheDocument();
  });

  it("показывает 'Цена не указана' при невалидной цене", () => {
    renderCard({ id: 2, name: "X", price: "abc" });
    expect(screen.getByText("Цена не указана")).toBeInTheDocument();
  });

  it("показывает заглушку при отсутствии изображения", () => {
    renderCard({ id: 3, name: "Без фото", price: 100 });
    expect(screen.getByText("Фото товара")).toBeInTheDocument();
    expect(screen.getByText("03")).toBeInTheDocument();
  });

  it("при ошибке загрузки изображения переключается на заглушку", () => {
    renderCard({
      id: 4,
      name: "С фото",
      price: 100,
      image: "http://x/img.jpg",
    });
    const img = screen.getByRole("img");
    fireEvent.error(img);
    expect(screen.getByText("Фото товара")).toBeInTheDocument();
  });

  it("ссылка ведёт на /product/:id", () => {
    renderCard({ id: 7, name: "Т", price: 100 });
    expect(screen.getByRole("link")).toHaveAttribute("href", "/product/7");
  });

  it("использует категорию по умолчанию, если её нет", () => {
    renderCard({ id: 8, name: "Без категории", price: 100 });
    expect(screen.getByText("Одежда")).toBeInTheDocument();
  });
});
