import { createContext, useContext } from "react";
import english from "./en.json";
import api from "../api";


export function translate(lang, key, ...values) {
  if (typeof key !== "string") return key;
  const text = lang === "en" && Object.hasOwn(english, key) ? english[key] : key;
  return text.replace(/\{(\d+)\}/g, (match, index) => values[index] ?? match);
}

export function moneyFormatter(locale) {
  const currency = new Intl.NumberFormat(locale, { style: "currency", currency: "RUB" });
  return currency.format;
}

export const LanguageContext = createContext({
  lang: "ru",
  locale: "ru-RU",
  formatMoney: moneyFormatter("ru-RU"),
  t: (key, ...args) => translate("ru", key, ...args),
});

export function useLanguage() {
  return useContext(LanguageContext);
}

// Для cookie у клиента и API должно совпадать имя локального хоста.
function languageEndpoint() {
  const endpoint = new URL(api.defaults.baseURL + "/language", window.location.origin);
  if (endpoint.hostname === "localhost" && window.location.hostname === "127.0.0.1") endpoint.hostname = "127.0.0.1";
  return endpoint;
}

export async function requestLanguage(lang) {
  const response = await fetch(languageEndpoint(), {
    method: lang ? "PUT" : "GET",
    credentials: "include",
    headers: lang ? { "Content-Type": "application/json" } : {},
    body: lang ? JSON.stringify({ lang }) : undefined,
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) throw new Error("Language request failed");
  const data = await response.json();
  if (!["ru", "en"].includes(data.lang)) throw new Error("Invalid language");
  return data.lang;
}
