import { BrowserRouter as Router, Routes, Route, Link } from "react-router-dom";

import { CartProvider } from "./context/CartContext";
import Header from "./components/Header";
import Footer from "./components/Footer";

import Home from "./pages/Home";
import Catalog from "./pages/Catalog";
import Product from "./pages/Product";
import CartPage from "./pages/CartPage";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Profile from "./pages/Profile";
import AdminPanel from "./pages/AdminPanel";

function CheckoutStub() {
  return (
    <main className="flex min-h-[70vh] items-center justify-center bg-[#f8f7f4] px-5">
      <div className="max-w-md text-center">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-[#a18b72]">
          Скоро
        </p>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[#292929]">
          Оформление заказа
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#858078]">
          Раздел в разработке. Пока можно вернуться в корзину и продолжить
          выбирать товары.
        </p>
        <Link
          to="/cart"
          className="mt-6 inline-block bg-[#292929] px-6 py-3 text-sm font-medium text-white transition hover:bg-[#45413c]"
        >
          ← Вернуться в корзину
        </Link>
      </div>
    </main>
  );
}

function App() {
  return (
    <Router basename={import.meta.env.BASE_URL}>
      <CartProvider>
        <div className="flex flex-col min-h-screen bg-[#f8f7f4]">
          <Header />

          <main className="flex-grow">
            <Routes>
              {/* Главная страница */}
              <Route path="/" element={<Home />} />

              {/* Каталог товаров */}
              <Route path="/catalog" element={<Catalog />} />

              {/* Страница отдельного товара */}
              <Route path="/product/:id" element={<Product />} />

              {/* Корзина */}
              <Route path="/cart" element={<CartPage />} />

              {/* Заглушка оформления заказа */}
              <Route path="/checkout" element={<CheckoutStub />} />

              {/* Авторизация */}
              <Route path="/login" element={<Login />} />

              {/* Регистрация */}
              <Route path="/register" element={<Register />} />

              {/* Личный кабинет */}
              <Route path="/profile" element={<Profile />} />

              {/* Панель администратора */}
              <Route path="/admin/*" element={<AdminPanel />} />
            </Routes>
          </main>

          <Footer />
        </div>
      </CartProvider>
    </Router>
  );
}

export default App;
