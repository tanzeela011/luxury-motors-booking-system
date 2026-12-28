import express from "express";
import {
  getAllBookings,
  createBooking,
  cancelBooking,
  updateBookingStatus,
} from "../controllers/bookingController.js";

const router = express.Router();

// /api/bookings
router.route("/").get(getAllBookings).post(createBooking);

// /api/bookings/:id/cancel
router.patch("/:id/cancel", cancelBooking);

// /api/bookings/:id/status
router.patch("/:id/status", updateBookingStatus);

export default router;
