import express from "express";
import {
  getCustomerProfile,
  updateCustomerProfile,
} from "../controllers/customerController.js";

const router = express.Router();

// /api/customer
router.route("/").get(getCustomerProfile).put(updateCustomerProfile);

export default router;
