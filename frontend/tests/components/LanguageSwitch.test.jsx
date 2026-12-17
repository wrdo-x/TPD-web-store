import { afterEach, describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import LanguageProvider from "../../src/i18n/LanguageProvider";
import LanguageSwitch from "../../src/i18n/LanguageSwitch";
import { translate } from "../../src/i18n/language";

afterEach(() => {
  vi.unstubAllGlobals();
  document.documentElement.lang = "ru";
  document.title = "";
});

describe("RU / EN", () => {
  it("передаёт cookie и отмечает сохранённый язык", async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ lang: "en" }) });
    vi.stubGlobal("fetch", fetch);
    render(<LanguageProvider initialLanguage="ru"><LanguageSwitch /></LanguageProvider>);
    const en = screen.getByRole("button", { name: "EN" });
    fireEvent.click(en);
    await waitFor(() => expect(en).toHaveAttribute("aria-pressed", "true"));
    expect(fetch.mock.calls[0][0].pathname).toBe("/api/language");
    expect(fetch.mock.calls[0][1]).toMatchObject({
      method: "PUT", credentials: "include", body: JSON.stringify({ lang: "en" }),
    });
    expect(document.documentElement.lang).toBe("en");
  });

  it("сохраняет прежний язык при ошибке API", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    render(<LanguageProvider initialLanguage="ru"><LanguageSwitch /></LanguageProvider>);
    fireEvent.click(screen.getByRole("button", { name: "EN" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Не удалось сохранить язык");
    expect(screen.getByRole("button", { name: "RU" })).toHaveAttribute("aria-pressed", "true");
  });

  it("подставляет число и оставляет неизвестный текст без изменений", () => {
    expect(translate("en", "Фильтры ({0})", 3)).toBe("Filters (3)");
    expect(translate("en", "Новая категория 42")).toBe("Новая категория 42");
  });
});
