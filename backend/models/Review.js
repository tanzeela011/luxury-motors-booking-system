import mongoose from "mongoose";

/**
 * Review Schema
 * Stores customer ratings and reviews linked to an existing Car document.
 * Car image can optionally override the vehicle's default showroom photo.
 */
const reviewSchema = new mongoose.Schema(
  {
    car: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Car",
      required: [true, "Please select a vehicle for your review"],
    },
    customerName: {
      type: String,
      required: [true, "Customer name is required"],
      trim: true,
      minlength: [2, "Name must be at least 2 characters long"],
      maxlength: [80, "Name cannot exceed 80 characters"],
    },
    customerEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
      validate: {
        validator(value) {
          if (!value) return true; // Optional for frictionless reviews
          return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
        },
        message: "Please provide a valid email address",
      },
    },
    rating: {
      type: Number,
      required: [true, "A star rating between 1 and 5 is required"],
      min: [1, "Rating must be at least 1 star"],
      max: [5, "Rating cannot exceed 5 stars"],
      validate: {
        validator: Number.isInteger,
        message: "Rating must be a whole number between 1 and 5",
      },
    },
    title: {
      type: String,
      required: [true, "Review title is required"],
      trim: true,
      minlength: [3, "Review title must be at least 3 characters long"],
      maxlength: [100, "Review title cannot exceed 100 characters"],
    },
    comment: {
      type: String,
      required: [true, "Review comment is required"],
      trim: true,
      minlength: [10, "Review comment must be at least 10 characters long"],
      maxlength: [1000, "Review comment cannot exceed 1000 characters"],
    },
    dealership: {
      type: String,
      trim: true,
      default: "",
      maxlength: [80, "Dealership name cannot exceed 80 characters"],
    },
    carImage: {
      type: String,
      trim: true,
      default: "",
      maxlength: [500, "Image path or URL cannot exceed 500 characters"],
    },
    verifiedPurchase: {
      type: Boolean,
      default: false,
    },
    helpfulCount: {
      type: Number,
      default: 0,
      min: [0, "Helpful count cannot be negative"],
    },
    status: {
      type: String,
      enum: {
        values: ["Approved", "Pending", "Hidden"],
        message: "Status must be Approved, Pending, or Hidden",
      },
      default: "Approved",
    },
  },
  {
    timestamps: true,
  }
);

reviewSchema.index({ car: 1, status: 1, createdAt: -1 });
reviewSchema.index({ status: 1, rating: -1, createdAt: -1 });

const Review = mongoose.model("Review", reviewSchema);

export default Review;
