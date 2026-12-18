const express = require("express");
const router = express.Router();
const auth = require("../middleware/authMiddleware"); // проверь путь: middleware или middlewares
const cart = require("../controllers/cartController");

router.use(auth);

router.get("/", cart.getCart);
router.post("/items", cart.addItem);
router.patch("/items/:id", cart.updateItem);
router.delete("/items/:id", cart.removeItem);
router.delete("/", cart.clearCart);
router.post("/merge", cart.mergeCart);

module.exports = router;
