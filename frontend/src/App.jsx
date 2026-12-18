import { BrowserRouter as Router, Routes, Route } from "react-router-dom";

import CartProvider from "./cart/CartProvider";
import Cart from "./pages/Cart";
import CheckoutPage from "./pages/CheckoutPage";

import Header from "./components/Header";
import Footer from "./components/Footer";

import Home from "./pages/Home";
import Catalog from "./pages/Catalog";
import Product from "./pages/Product";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Profile from "./pages/Profile";
import AdminPanel from "./pages/AdminPanel";

function App() {
  return (
    <Router basename={import.meta.env.BASE_URL}>
      <CartProvider>
        <div className="flex flex-col min-h-screen bg-gray-50">
          <Header />

          <main className="flex-grow">
            <Routes>
              {/* Главная страница */}
              <Route path="/" element={<Home />} />

              {/* Каталог товаров */}
              <Route path="/catalog" element={<Catalog />} />
              <Route path="/cart" element={<Cart />} />
              <Route path="/checkout" element={<CheckoutPage />} />

              {/* Страница отдельного товара */}
              <Route path="/product/:id" element={<Product />} />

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
