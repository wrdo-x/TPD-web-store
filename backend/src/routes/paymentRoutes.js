const express = require("express");
const router = express.Router();
const auth = require("../middleware/authMiddleware");
const paymentController = require("../controllers/paymentController");

router.post("/create", auth, paymentController.createPayment);
router.get(
  "/status/:orderNumber",
  auth,
  paymentController.getOrderPaymentStatus,
);
router.post("/webhook", paymentController.webhook);

module.exports = router;
