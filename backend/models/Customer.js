import mongoose from "mongoose";

/**
 * Customer Schema
 * Stores the active customer profile for the Customer Dashboard.
 * Note: Authentication is intentionally excluded per project scope.
 */
const customerSchema = new mongoose.Schema(
  {
    profileKey: {
      type: String,
      default: "default-customer",
      unique: true,
      trim: true,
    },
    fullName: {
      type: String,
      required: [true, "Full name is required"],
      trim: true,
      minlength: [2, "Full name must be at least 2 characters long"],
    },
    email: {
      type: String,
      required: [true, "Email address is required"],
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, "Please provide a valid email address"],
    },
    phone: {
      type: String,
      trim: true,
      default: "",
    },
    address: {
      type: String,
      trim: true,
      default: "",
    },
    preferredDealership: {
      type: String,
      trim: true,
      default: "Karachi Motors",
    },
    membershipTier: {
      type: String,
      trim: true,
      default: "Valued Customer",
    },
    memberSince: {
      type: String,
      trim: true,
      default: "2024",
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

const Customer = mongoose.model("Customer", customerSchema);

export default Customer;
