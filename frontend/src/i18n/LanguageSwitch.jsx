import { useLanguage } from "./language";

export default function LanguageSwitch() {
  const { lang, t, changeLanguage, saving, failed } = useLanguage();
  return (
    <div className="relative">
      <div role="group" aria-label={t("Язык интерфейса")}
        className="inline-flex rounded-lg border border-[#d8d3cb] bg-white p-0.5">
        {["ru", "en"].map(code => (
          <button type="button" key={code} lang={code} aria-pressed={lang === code}
            title={code === "ru" ? "Русский" : "English"}
            disabled={saving} onClick={() => changeLanguage(code)}
            className={`min-h-8 rounded-md px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2
              ${lang === code ? "bg-[#292929] text-white" : "text-[#625e57] hover:bg-[#f3eee7]"}`}>
            {code.toUpperCase()}
          </button>
        ))}
      </div>
      {failed && <p role="alert" className="absolute right-0 top-full mt-2 w-52 rounded-lg bg-white p-3 text-sm text-red-700 shadow">
        {t("Не удалось сохранить язык. Попробуйте ещё раз.")}
      </p>}
    </div>
  );
}
