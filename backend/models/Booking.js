import mongoose from "mongoose";

/**
 * Booking Schema
 * Stores customer test-drive bookings linked to an existing Car document.
 */
const bookingSchema = new mongoose.Schema(
  {
    car: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Car",
      required: [true, "A vehicle must be selected for the booking"],
    },
    dealership: {
      type: String,
      required: [true, "Dealership location is required"],
      trim: true,
    },
    customerName: {
      type: String,
      required: [true, "Customer name is required"],
      trim: true,
      minlength: [2, "Customer name must be at least 2 characters long"],
    },
    customerEmail: {
      type: String,
      required: [true, "Customer email is required"],
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, "Please provide a valid email address"],
    },
    customerPhone: {
      type: String,
      trim: true,
      default: "",
    },
    date: {
      type: String,
      required: [true, "Preferred date is required"],
      trim: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format"],
    },
    time: {
      type: String,
      required: [true, "Preferred time is required"],
      trim: true,
    },
    status: {
      type: String,
      enum: {
        values: ["Pending", "Approved", "Completed", "Cancelled"],
        message: "Status must be Pending, Approved, Completed, or Cancelled",
      },
      default: "Pending",
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, "Notes cannot exceed 500 characters"],
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

bookingSchema.index({ status: 1, date: 1 });

const Booking = mongoose.model("Booking", bookingSchema);

export default Booking;
