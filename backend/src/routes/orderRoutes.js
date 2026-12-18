const express = require("express");
const router = express.Router();
const auth = require("../middleware/authMiddleware");
const orders = require("../controllers/orderController");

router.use(auth);
router.get("/", orders.getOrders);

module.exports = router;
