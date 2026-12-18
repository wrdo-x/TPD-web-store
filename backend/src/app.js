require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");

const swaggerUi = require("swagger-ui-express");
const YAML = require("yamljs");
const swaggerDocument = YAML.load("../docs/openapi/openapi.yaml");

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const productRoutes = require("./routes/productRoutes");

const app = express();
const PORT = process.env.PORT || 3000;

const LanguageController = require("./controllers/languageController");
const languageCors = cors({
  credentials: true,
  origin: [
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
    process.env.CLIENT_ORIGIN,
  ].filter(Boolean),
});
app.options("/api/language", languageCors);
app.get("/api/language", languageCors, LanguageController.get);
app.put("/api/language", languageCors, express.json(), LanguageController.save);

app.use(cors());
app.use(express.json());

app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

app.use("/api/auth", authRoutes);
app.use("/api/payments", require("./routes/paymentRoutes"));
app.use("/api/users", userRoutes);
app.use("/api/products", productRoutes);
app.use("/api/cart", require("./routes/cartRoutes"));
app.use("/api/orders", require("./routes/orderRoutes"));
app.use("/api/admin/products", require("./routes/adminProductRoutes"));
app.use("/api", require("./routes/categoryRoutes"));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "Backend работает" });
});
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

module.exports = app;
