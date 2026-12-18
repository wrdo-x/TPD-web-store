import LanguageSwitch from "../i18n/LanguageSwitch";
import { useLanguage } from "../i18n/language";
import MiniCart from "../cart/MiniCart";
import api from "../api";
import { Link, useNavigate } from "react-router-dom";

export default function Header() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const token = localStorage.getItem("token");

  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}") || {};
    } catch {
      return {};
    }
  })();

  const isAdmin = Boolean(token && user.role === "admin");

  const handleLogout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // Завершаем локальную сессию,
      // даже если сервер недоступен.
    }

    localStorage.removeItem("token");
    localStorage.removeItem("user");

    navigate("/", { replace: true });
    window.location.reload();
  };

  return (
    <header className="sticky top-0 z-50 border-b border-[#e7e4de] bg-[#f7f6f2]/95 backdrop-blur">
      <div className="mx-auto grid min-h-[72px] max-w-7xl grid-cols-[1fr_auto] items-center gap-3 px-5 py-3 sm:flex sm:flex-wrap sm:gap-5 sm:px-8">

        {/* Навигация */}
        <nav
          aria-label={t("Основная навигация")}
          className="mr-auto flex items-center gap-4 sm:gap-7"
        >
          <Link
            to="/"
            className="text-sm font-medium tracking-wide text-[#242321] transition-colors hover:text-[#918777]"
          >{t("Главная")}</Link>

          <Link
            to="/catalog"
            className="text-sm font-medium tracking-wide text-[#242321] transition-colors hover:text-[#918777]"
          >{t("Каталог")}</Link>
        </nav>

        <LanguageSwitch />

        {/* Авторизация */}
        <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 sm:gap-5">
          <MiniCart />
          {token ? (
            <>
              {isAdmin && (
                <Link
                  to="/admin"
                  className="text-xs text-[#242321] transition-colors hover:text-[#918777] sm:text-sm"
                >{t("Админ-панель")}</Link>
              )}

              <Link
                to="/profile"
                className="hidden text-sm text-[#242321] transition-colors hover:text-[#918777] sm:block"
              >
                {user.name || t("Профиль")}
              </Link>

              <button
                onClick={handleLogout}
                className="text-sm text-[#242321] transition-colors hover:text-[#918777]"
              >{t("Выйти")}</button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="text-sm text-[#242321] transition-colors hover:text-[#918777]"
              >{t("Войти")}</Link>

              <Link
                to="/register"
                className="border border-[#242321] bg-[#242321] px-3 py-2.5 text-sm text-white sm:px-5 transition-colors hover:bg-transparent hover:text-[#242321]"
              >{t("Регистрация")}</Link>
            </>
          )}
        </div>

      </div>
    </header>
  );
}
