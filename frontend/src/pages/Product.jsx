import { useLanguage } from "../i18n/language";
import { useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../api";
import { useCart } from "../cart/cartContext";

export default function Product() {
  const { t, locale } = useLanguage();
  const { id } = useParams();
  const { add, busy, loading: cartLoading } = useCart();
  const [product, setProduct] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  // Состояние для галереи
  const [activeImage, setActiveImage] = useState("");
  // Состояние для отслеживания ошибки загрузки картинки
  const [imageError, setImageError] = useState(false);

  const [selectedSize, setSelectedSize] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        setIsLoading(true);
        const response = await api.get(`/products/${id}`);
        setProduct(response.data);
        setImageError(false);
        setSelectedSize("");
        setMessage("");

        if (response.data.images && response.data.images.length > 0) {
          setActiveImage(response.data.images[0]);
        } else {
          setActiveImage(response.data.image || "");
        }

        setError("");
      } catch (err) {
        if (err.response?.status === 404) {
          setError("Товар не найден");
        } else {
          setError("Ошибка при загрузке товара");
        }
      } finally {
        setIsLoading(false);
      }
    };
    fetchProduct();
  }, [id]);

  if (isLoading) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-[#f8f7f4]">
        <p className="text-sm text-[#858078]">{t("Загрузка товара...")}</p>
      </main>
    );
  }

  if (error || !product) {
    return (
      <main className="flex min-h-[70vh] flex-col items-center justify-center bg-[#f8f7f4] px-5">
        <h1 className="text-3xl font-semibold text-[#292929]">
          {t(error || "Товар не найден")}
        </h1>
        <Link to="/catalog" className="mt-6 bg-[#292929] px-6 py-3 text-white">{t("Вернуться в каталог")}</Link>
      </main>
    );
  }

  const formattedPrice = new Intl.NumberFormat(locale).format(
    Number(product.price),
  );

  const handleAddToCart = async () => {
    if (!selectedSize) {
      setMessage("Сначала выберите размер.");
      return;
    }
    try {
      await add(product, selectedSize);
      setMessage("Товар добавлен в корзину!");
    } catch (err) {
      setMessage(err.response?.data?.error || err.message || "Не удалось добавить товар.");
    }
  };

  const availableSizes = (product.sizes ?? []).filter(size => (product.size_stock?.[size] ?? 1) > 0);
  const inStock = availableSizes.length > 0;

  const galleryImages =
    product.images && product.images.length > 0
      ? product.images
      : product.image
        ? [product.image]
        : [];

  // Проверяем, нужно ли показывать картинку или плейсхолдер
  const showImage = activeImage && !imageError;

  return (
    <main className="min-h-screen bg-[#f8f7f4]">
      <div className="mx-auto max-w-7xl px-5 py-10 md:px-8">
        <div className="mb-8 flex flex-wrap items-center gap-2 text-sm text-gray-400">
          <Link to="/" className="hover:text-black">{t("Главная")}</Link>
          <span>/</span>
          <Link to="/catalog" className="hover:text-black">{t("Каталог")}</Link>
          <span>/</span>
          <span className="text-[#292929]">{product.name}</span>
        </div>

        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 md:gap-16">
          {/* БЛОК ГАЛЕРЕИ */}
          <div className="flex flex-col gap-4">
            <div className="aspect-[4/5] overflow-hidden rounded-xl bg-[#e9e4dc]">
              {showImage ? (
                <img
                  src={activeImage}
                  alt={product.name}
                  // Если картинка не загрузится, сработает эта функция
                  onError={() => setImageError(true)}
                  className="h-full w-full object-cover transition-opacity duration-300"
                />
              ) : (
                // Плейсхолдер
                <div className="flex h-full flex-col items-center justify-center">
                  <span className="text-7xl font-light text-[#a99a87]">
                    {String(product.id).padStart(2, "0")}
                  </span>
                  <span className="mt-4 text-xs uppercase tracking-widest text-[#898174]">{t("Фото товара")}</span>
                </div>
              )}
            </div>

            {/* Миниатюры */}
            {galleryImages.length > 1 && (
              <div className="flex flex-wrap gap-3">
                {galleryImages.map((img, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => { setImageError(false); setActiveImage(img); }}
                    className={`h-20 w-16 overflow-hidden rounded-lg border-2 transition-all ${
                      activeImage === img
                        ? "border-[#292929]"
                        : "border-transparent opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={img}
                      alt={t("{0} - фото {1}", product.name, index + 1)}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
          {/* КОНЕЦ БЛОКА ГАЛЕРЕИ */}

          <div className="flex flex-col justify-center py-4">
            <span className="text-xs uppercase tracking-widest text-[#a18b72]">
              {t(product.category_name)}
            </span>
            <h1 className="mt-4 text-3xl font-semibold text-[#292929] md:text-4xl">
              {product.name}
            </h1>
            <p className="mt-5 text-2xl font-semibold text-[#292929]">
              {formattedPrice} ₽
            </p>

            <div className="my-8 border-t border-[#e3dfd8]" />

            <h2 className="text-sm font-semibold text-[#292929]">{t("Описание")}</h2>
            <p className="mt-3 text-sm leading-7 text-gray-500">
              {product.description || t("Описание товара пока отсутствует.")}
            </p>

            {inStock && (
              <div className="mt-8">
                <h2 className="text-sm font-semibold text-[#292929]">{t("Выберите размер")}</h2>
                <div className="mt-4 flex flex-wrap gap-3">
                  {availableSizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => {
                        setSelectedSize(size);
                        setMessage("");
                      }}
                      className={`h-12 min-w-12 border px-4 text-sm transition ${
                        selectedSize === size
                          ? "border-[#292929] bg-[#292929] text-white"
                          : "border-[#d8d3cb] bg-white text-[#292929] hover:border-[#292929]"
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <p
              className={`mt-7 text-sm ${inStock ? "text-green-700" : "text-red-600"}`}
            >
              {inStock ? t("✓ В наличии") : t("Нет в наличии")}
            </p>

            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!inStock || busy || cartLoading}
              className="mt-7 w-full bg-[#292929] px-6 py-4 text-sm font-medium text-white transition hover:bg-[#444] disabled:opacity-50"
            >{t("Добавить в корзину")}</button>

            {message && (
              <p role="status" className="mt-4 text-sm text-[#8a755c]">{t(message)}</p>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
