import { useLanguage } from "../i18n/language";
import { useState } from "react";
import { Link } from "react-router-dom";
import styles from "./ProductCard.module.css";

export default function ProductCard({ product }) {
  const { t, locale } = useLanguage();
  const [imageError, setImageError] = useState(false);

  const hasImage = product.image && !imageError;

  const price = Number(product.price);

  const formattedPrice = Number.isFinite(price)
    ? `${new Intl.NumberFormat(locale).format(price)} ₽`
    : t("Цена не указана");

  // Автоматический номер товара: 01, 02, 03...
  const productNumber = String(product.id).padStart(2, "0");

  return (
    <Link
      to={`/product/${product.id}`}
      className={styles.link}
      aria-label={t("Открыть товар {0}", product.name)}
    >
      <article className={styles.card}>
        {/* Фотография или заглушка */}
        <div className={styles.imageWrapper}>
          {hasImage ? (
            <img
              src={product.image}
              alt={product.name}
              className={styles.image}
              onError={() => setImageError(true)}
            />
          ) : (
            <div className={styles.placeholder}>
              <span className={styles.placeholderNumber}>{productNumber}</span>

              <span className={styles.placeholderLabel}>{t("Фото товара")}</span>
            </div>
          )}
        </div>

        {/* Информация о товаре */}
        <div className={styles.body}>
          <span className={styles.category}>
            {t(product.category_name) || t("Одежда")}
          </span>

          <h2 className={styles.title}>{product.name || t("Название товара")}</h2>

          <div className={styles.bottom}>
            <p className={styles.price}>{formattedPrice}</p>

            <span className={styles.arrow}>→</span>
          </div>
        </div>
      </article>
    </Link>
  );
}
