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
const cartRoutes = require("./routes/cartRoutes"); // ← добавить
const orderRoutes = require("./routes/orderRoutes"); // ← добавить

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/products", productRoutes);
app.use("/api/cart", cartRoutes); // ← добавить
app.use("/api/orders", orderRoutes); // ← добавить
app.use("/api/admin/products", require("./routes/adminProductRoutes"));
app.use("/api", require("./routes/categoryRoutes"));

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "Backend работает" });
});
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

module.exports = app;
