import mongoose from "mongoose";

/**
 * Car Schema
 * Defines the structure and validation rules for each vehicle stored in MongoDB.
 */
const carSchema = new mongoose.Schema(
  {
    brand: {
      type: String,
      required: [true, "Car brand is required"],
      trim: true,
    },
    model: {
      type: String,
      required: [true, "Car model name is required"],
      trim: true,
    },
    year: {
      type: Number,
      required: [true, "Model year is required"],
      min: [1950, "Year must be 1950 or later"],
      max: [2030, "Year cannot be later than 2030"],
    },
    price: {
      type: Number,
      required: [true, "Price is required"],
      min: [0, "Price must be a positive number"],
    },
    mileage: {
      type: String,
      trim: true,
      default: "Delivery mi",
    },
    transmission: {
      type: String,
      trim: true,
      default: "Automatic",
    },
    shortTransmission: {
      type: String,
      trim: true,
      default: "Automatic",
    },
    engine: {
      type: String,
      trim: true,
      default: "Standard Powertrain",
    },
    power: {
      type: String,
      trim: true,
      default: "Upon Request",
    },
    color: {
      type: String,
      trim: true,
      default: "Factory Specification",
    },
    interior: {
      type: String,
      trim: true,
      default: "Hand-Finished Leather",
    },
    location: {
      type: String,
      trim: true,
      default: "Karachi Motors",
    },
    badge: {
      type: String,
      trim: true,
      default: "Available",
    },
    featured: {
      type: Boolean,
      default: false,
    },
    available: {
      type: Boolean,
      default: true,
    },
    image: {
      type: String,
      trim: true,
      default: "images/hero-car.jpg",
    },
    gallery: {
      type: [String],
      default: ["images/hero-car.jpg"],
    },
    description: {
      type: String,
      trim: true,
      default:
        "A quality luxury car presented by Luxury Car Motors Booking System with verified service history.",
    },
    highlights: {
      type: [String],
      default: [
        "200-Point Vehicle Inspection",
        "Complete Factory Documentation",
        "Nationwide Delivery Available",
      ],
    },
  },
  {
    timestamps: true, // Automatically adds createdAt and updatedAt fields
  }
);

const Car = mongoose.model("Car", carSchema);

export default Car;
