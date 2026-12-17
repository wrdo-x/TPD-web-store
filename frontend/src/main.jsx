import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import LanguageProvider from "./i18n/LanguageProvider";
import { requestLanguage, translate } from "./i18n/language";

async function start() {
  const lang = await requestLanguage().catch(() => "ru");
  document.documentElement.lang = lang;
  document.title = translate(lang, "Интернет-магазин одежды");
  createRoot(document.getElementById("root")).render(
    <StrictMode>
      <LanguageProvider initialLanguage={lang}>
        <App />
      </LanguageProvider>
    </StrictMode>,
  );
}

start();
