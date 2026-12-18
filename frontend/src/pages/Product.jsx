import { useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../api";
import { useCart } from "../context/CartContext";

export default function Product() {
  const { id } = useParams();
  const { add } = useCart();

  const [product, setProduct] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const [activeImage, setActiveImage] = useState("");
  const [imageError, setImageError] = useState(false);

  const [selectedSize, setSelectedSize] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        setIsLoading(true);
        const response = await api.get(`/products/${id}`);
        setProduct(response.data);

        if (response.data.images && response.data.images.length > 0) {
          setActiveImage(response.data.images[0]);
        } else if (response.data.image) {
          setActiveImage(response.data.image);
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

  useEffect(() => {
    setImageError(false);
  }, [activeImage]);

  if (isLoading) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-[#f8f7f4]">
        <p className="text-sm text-[#858078]">Загрузка товара...</p>
      </main>
    );
  }

  if (error || !product) {
    return (
      <main className="flex min-h-[70vh] flex-col items-center justify-center bg-[#f8f7f4] px-5">
        <h1 className="text-3xl font-semibold text-[#292929]">
          {error || "Товар не найден"}
        </h1>
        <Link to="/catalog" className="mt-6 bg-[#292929] px-6 py-3 text-white">
          Вернуться в каталог
        </Link>
      </main>
    );
  }

  const formattedPrice = new Intl.NumberFormat("ru-RU").format(
    Number(product.price),
  );

  const handleAddToCart = async () => {
    if (!selectedSize) {
      setMessage("Сначала выберите размер.");
      return;
    }
    await add({
      productId: product.id,
      size: selectedSize,
      quantity: 1,
      product: {
        name: product.name,
        price: product.price,
        image: activeImage || product.image,
        stockBySize: product.stockBySize,
      },
    });
    setMessage("Товар добавлен в корзину!");
  };

  const stockForSize = (size) => {
    const stock = product.stockBySize?.[size];
    return typeof stock === "number" ? stock : null;
  };

  const inStock =
    Array.isArray(product.sizes) &&
    product.sizes.some((size) => {
      const stock = stockForSize(size);
      return stock === null || stock > 0;
    });

  const galleryImages =
    product.images && product.images.length > 0
      ? product.images
      : product.image
        ? [product.image]
        : [];

  const showImage = activeImage && !imageError;

  const selectedStock = selectedSize ? stockForSize(selectedSize) : null;

  return (
    <main className="min-h-screen bg-[#f8f7f4]">
      <div className="mx-auto max-w-7xl px-5 py-10 md:px-8">
        <div className="mb-8 flex flex-wrap items-center gap-2 text-sm text-gray-400">
          <Link to="/" className="hover:text-black">
            Главная
          </Link>
          <span>/</span>
          <Link to="/catalog" className="hover:text-black">
            Каталог
          </Link>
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
                  onError={() => setImageError(true)}
                  className="h-full w-full object-cover transition-opacity duration-300"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center">
                  <span className="text-7xl font-light text-[#a99a87]">
                    {String(product.id).padStart(2, "0")}
                  </span>
                  <span className="mt-4 text-xs uppercase tracking-widest text-[#898174]">
                    Фото товара
                  </span>
                </div>
              )}
            </div>

            {galleryImages.length > 1 && (
              <div className="flex flex-wrap gap-3">
                {galleryImages.map((img, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => setActiveImage(img)}
                    className={`h-20 w-16 overflow-hidden rounded-lg border-2 transition-all ${
                      activeImage === img
                        ? "border-[#292929]"
                        : "border-transparent opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={img}
                      alt={`${product.name} - фото ${index + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col justify-center py-4">
            <span className="text-xs uppercase tracking-widest text-[#a18b72]">
              {product.category_name}
            </span>
            <h1 className="mt-4 text-3xl font-semibold text-[#292929] md:text-4xl">
              {product.name}
            </h1>
            <p className="mt-5 text-2xl font-semibold text-[#292929]">
              {formattedPrice} ₽
            </p>

            <div className="my-8 border-t border-[#e3dfd8]" />

            <h2 className="text-sm font-semibold text-[#292929]">Описание</h2>
            <p className="mt-3 text-sm leading-7 text-gray-500">
              {product.description || "Описание товара пока отсутствует."}
            </p>

            {Array.isArray(product.sizes) && product.sizes.length > 0 && (
              <div className="mt-8">
                <h2 className="text-sm font-semibold text-[#292929]">
                  Выберите размер
                </h2>
                <div className="mt-4 flex flex-wrap gap-3">
                  {product.sizes.map((size) => {
                    const stock = stockForSize(size);
                    const out = stock !== null && stock <= 0;
                    return (
                      <button
                        key={size}
                        type="button"
                        disabled={out}
                        onClick={() => {
                          setSelectedSize(size);
                          setMessage("");
                        }}
                        title={out ? "Нет в наличии" : undefined}
                        className={`h-12 min-w-12 border px-4 text-sm transition ${
                          out
                            ? "cursor-not-allowed border-[#e3dfd8] bg-[#f8f7f4] text-[#c4bfb5]"
                            : selectedSize === size
                              ? "border-[#292929] bg-[#292929] text-white"
                              : "border-[#d8d3cb] bg-white text-[#292929] hover:border-[#292929]"
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>

                {selectedSize && selectedStock !== null && (
                  <p className="mt-3 text-xs text-[#858078]">
                    {selectedStock > 0
                      ? `В наличии: ${selectedStock} шт.`
                      : "Нет в наличии"}
                  </p>
                )}
              </div>
            )}

            <p
              className={`mt-7 text-sm ${inStock ? "text-green-700" : "text-red-600"}`}
            >
              {inStock ? "✓ В наличии" : "Нет в наличии"}
            </p>

            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!inStock}
              className="mt-7 w-full bg-[#292929] px-6 py-4 text-sm font-medium text-white transition hover:bg-[#444] disabled:opacity-50"
            >
              Добавить в корзину
            </button>

            {message && (
              <p className="mt-4 text-sm text-[#8a755c]">{message}</p>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
