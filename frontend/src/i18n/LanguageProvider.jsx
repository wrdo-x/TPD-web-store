import { useState } from "react";
import { LanguageContext, moneyFormatter, requestLanguage, translate } from "./language";

export default function LanguageProvider({ initialLanguage, children }) {
  const [lang, setLang] = useState(initialLanguage);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function changeLanguage(next) {
    if (saving || lang === next) return;
    setSaving(true);
    setFailed(false);
    try {
      const saved = await requestLanguage(next);
      document.documentElement.lang = saved;
      document.title = translate(saved, "Интернет-магазин одежды");
      setLang(saved);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  const t = (key, ...values) => translate(lang, key, ...values);
  const locale = lang === "en" ? "en-US" : "ru-RU";
  const value = { lang, locale, t, formatMoney: moneyFormatter(locale), changeLanguage, saving, failed };
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
