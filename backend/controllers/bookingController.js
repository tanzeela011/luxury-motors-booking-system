import mongoose from "mongoose";
import Booking from "../models/Booking.js";
import Car from "../models/Car.js";

const VALID_STATUSES = ["Pending", "Approved", "Completed", "Cancelled"];
const CANCELLABLE_STATUSES = ["Pending", "Approved"];
const ACTIVE_STATUSES = ["Pending", "Approved"];

const ALLOWED_TRANSITIONS = {
  Pending: ["Approved", "Cancelled"],
  Approved: ["Completed", "Cancelled"],
  Completed: [],
  Cancelled: [],
};

/**
 * Helper to validate MongoDB ObjectId parameters with clear messaging.
 */
function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

/**
 * Escapes special regex characters for safe case-insensitive queries.
 */
function escapeRegex(text) {
  return String(text || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Computes status KPI counts across all bookings.
 */
async function buildBookingSummary() {
  const all = await Booking.find({}, "status");
  const summary = {
    total: all.length,
    pending: 0,
    approved: 0,
    completed: 0,
    cancelled: 0,
  };

  all.forEach((item) => {
    if (item.status === "Pending") summary.pending += 1;
    else if (item.status === "Approved") summary.approved += 1;
    else if (item.status === "Completed") summary.completed += 1;
    else if (item.status === "Cancelled") summary.cancelled += 1;
  });

  return summary;
}

/**
 * Prevents conflicting active (Pending/Approved) bookings for either:
 * - the same vehicle at the same date & time, OR
 * - the same dealership at the same date & time.
 */
async function findBookingConflict({ carId, dealership, date, time, excludeId = null }) {
  const trimmedDealership = (dealership || "").trim();
  const trimmedDate = (date || "").trim();
  const trimmedTime = (time || "").trim();

  const conditions = [{ car: carId }];
  if (trimmedDealership) {
    conditions.push({
      dealership: new RegExp(`^${escapeRegex(trimmedDealership)}$`, "i"),
    });
  }

  const query = {
    status: { $in: ACTIVE_STATUSES },
    date: trimmedDate,
    time: new RegExp(`^${escapeRegex(trimmedTime)}$`, "i"),
    $or: conditions,
  };

  if (excludeId) {
    query._id = { $ne: excludeId };
  }

  const conflict = await Booking.findOne(query).populate("car", "brand model");
  if (!conflict) return null;

  const sameCar = String(conflict.car?._id || conflict.car) === String(carId);
  if (sameCar) {
    const carLabel = conflict.car?.brand
      ? `${conflict.car.brand} ${conflict.car.model}`
      : "this vehicle";
    return `Schedule conflict: ${carLabel} is already booked on ${trimmedDate} at ${trimmedTime} (${conflict.status}).`;
  }

  return `Schedule conflict: ${conflict.dealership} already has a ${conflict.status.toLowerCase()} appointment on ${trimmedDate} at ${trimmedTime}.`;
}

/**
 * @desc    Get all test-drive bookings (supports ?status=Pending|Approved|Completed|Cancelled)
 * @route   GET /api/bookings
 * @access  Public (no authentication per project scope)
 */
export async function getAllBookings(req, res, next) {
  try {
    const { status } = req.query;
    const filter = {};

    if (status && status !== "all") {
      const normalized =
        status.charAt(0).toUpperCase() + status.slice(1).toLowerCase();
      if (!VALID_STATUSES.includes(normalized)) {
        res.status(400);
        throw new Error(
          `Invalid booking status filter. Use one of: ${VALID_STATUSES.join(", ")}`
        );
      }
      filter.status = normalized;
    }

    const bookings = await Booking.find(filter)
      .populate("car", "brand model year price image location badge")
      .sort({ createdAt: -1 });

    // Calculate summary counts across all bookings for dashboard KPIs
    const allBookings = status && status !== "all"
      ? await Booking.find({}, "status")
      : bookings;

    const summary = {
      total: allBookings.length,
      pending: 0,
      approved: 0,
      completed: 0,
      cancelled: 0,
    };

    allBookings.forEach((item) => {
      if (item.status === "Pending") summary.pending += 1;
      else if (item.status === "Approved") summary.approved += 1;
      else if (item.status === "Completed") summary.completed += 1;
      else if (item.status === "Cancelled") summary.cancelled += 1;
    });

    res.status(200).json({
      success: true,
      count: bookings.length,
      summary,
      data: bookings,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Create a new test-drive booking
 * @route   POST /api/bookings
 * @access  Public (no authentication per project scope)
 */
export async function createBooking(req, res, next) {
  try {
    const {
      carId,
      car,
      dealership,
      customerName,
      customerEmail,
      customerPhone,
      date,
      time,
      notes,
    } = req.body;

    const targetCarId = carId || car;

    if (!targetCarId || !isValidId(targetCarId)) {
      res.status(400);
      throw new Error("Please select a valid vehicle for your test drive");
    }

    const existingCar = await Car.findById(targetCarId);
    if (!existingCar) {
      res.status(404);
      throw new Error("Selected vehicle was not found in the inventory");
    }

    const targetDealership =
      (dealership || "").trim() || existingCar.location || "Karachi Motors";

    // Prevent double booking for the same vehicle or dealership slot
    const conflictMessage = await findBookingConflict({
      carId: existingCar._id,
      dealership: targetDealership,
      date,
      time,
    });
    if (conflictMessage) {
      res.status(409);
      throw new Error(conflictMessage);
    }

    const newBooking = await Booking.create({
      car: existingCar._id,
      dealership: targetDealership,
      customerName,
      customerEmail,
      customerPhone: customerPhone || "",
      date,
      time,
      notes: notes || "",
      status: "Pending",
    });

    await newBooking.populate("car", "brand model year price image location badge available");

    res.status(201).json({
      success: true,
      message: "Test drive booking request submitted successfully",
      data: newBooking,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Cancel an eligible booking (Pending or Approved only)
 * @route   PATCH /api/bookings/:id/cancel
 * @access  Public (no authentication per project scope)
 */
export async function cancelBooking(req, res, next) {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      res.status(400);
      throw new Error(`Invalid booking ID format: ${id}`);
    }

    const booking = await Booking.findById(id);

    if (!booking) {
      res.status(404);
      throw new Error("Booking not found");
    }

    if (!CANCELLABLE_STATUSES.includes(booking.status)) {
      res.status(400);
      throw new Error(
        `Bookings with status "${booking.status}" cannot be cancelled`
      );
    }

    booking.status = "Cancelled";
    await booking.save();
    await booking.populate("car", "brand model year price image location badge available");

    res.status(200).json({
      success: true,
      message: "Booking cancelled successfully",
      data: booking,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Update booking status (Admin workflow: Approve, Reject/Cancel, Mark Completed)
 * @route   PATCH /api/bookings/:id/status
 * @access  Public (no authentication per project scope)
 */
export async function updateBookingStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!isValidId(id)) {
      res.status(400);
      throw new Error(`Invalid booking ID format: ${id}`);
    }

    if (!status || !VALID_STATUSES.includes(status)) {
      res.status(400);
      throw new Error(`Invalid status. Use one of: ${VALID_STATUSES.join(", ")}`);
    }

    const booking = await Booking.findById(id);
    if (!booking) {
      res.status(404);
      throw new Error("Booking not found");
    }

    if (booking.status === status) {
      await booking.populate("car", "brand model year price image location badge available");
      const summary = await buildBookingSummary();
      return res.status(200).json({
        success: true,
        message: `Booking is already ${status}`,
        summary,
        data: booking,
      });
    }

    const allowedNext = ALLOWED_TRANSITIONS[booking.status] || [];
    if (!allowedNext.includes(status)) {
      res.status(400);
      throw new Error(
        `Cannot change booking status from "${booking.status}" to "${status}".`
      );
    }

    // Re-check for slot conflicts before approving a booking
    if (status === "Approved") {
      const conflictMessage = await findBookingConflict({
        carId: booking.car,
        dealership: booking.dealership,
        date: booking.date,
        time: booking.time,
        excludeId: booking._id,
      });
      if (conflictMessage) {
        res.status(409);
        throw new Error(conflictMessage);
      }
    }

    booking.status = status;
    await booking.save();
    await booking.populate("car", "brand model year price image location badge available");
    const summary = await buildBookingSummary();

    res.status(200).json({
      success: true,
      message: `Booking status updated to ${status}`,
      summary,
      data: booking,
    });
  } catch (error) {
    next(error);
  }
}
