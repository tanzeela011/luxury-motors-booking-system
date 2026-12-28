import mongoose from "mongoose";
import Review from "../models/Review.js";
import Car from "../models/Car.js";
import Booking from "../models/Booking.js";

const VALID_STATUSES = ["Approved", "Pending", "Hidden"];

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function escapeRegex(text) {
  return String(text || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Validates that an image URL/path uses a safe protocol or local relative path.
 */
function sanitizeCarImage(rawPath, fallback = "") {
  const value = String(rawPath || "").trim();
  if (!value) return fallback;
  if (/^(https?:\/\/|images\/)/i.test(value)) {
    return value;
  }
  return fallback;
}

/**
 * Builds rating summary metrics for a matching filter (or overall).
 */
async function buildReviewSummary(baseFilter = {}) {
  const matchFilter = { ...baseFilter };
  delete matchFilter.rating; // Keep breakdown across all star ratings

  const docs = await Review.find(matchFilter, "rating status verifiedPurchase");

  const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  const statusCounts = { approved: 0, pending: 0, hidden: 0 };
  let ratingSum = 0;
  let verifiedCount = 0;

  docs.forEach((item) => {
    const r = Number(item.rating);
    if (r >= 1 && r <= 5) {
      breakdown[r] += 1;
      ratingSum += r;
    }
    if (item.verifiedPurchase) verifiedCount += 1;
    if (item.status === "Approved") statusCounts.approved += 1;
    else if (item.status === "Pending") statusCounts.pending += 1;
    else if (item.status === "Hidden") statusCounts.hidden += 1;
  });

  const totalReviews = docs.length;
  const averageRating =
    totalReviews > 0 ? Number((ratingSum / totalReviews).toFixed(1)) : 0;

  return {
    totalReviews,
    averageRating,
    verifiedCount,
    breakdown,
    statusCounts,
  };
}

/**
 * Builds overall + per-car rating stats (Approved reviews only) for listing cards.
 * @route GET /api/reviews/stats
 */
export async function getReviewStats(_req, res, next) {
  try {
    const [overallRows, perCarRows] = await Promise.all([
      Review.aggregate([
        { $match: { status: "Approved" } },
        {
          $group: {
            _id: null,
            totalReviews: { $sum: 1 },
            averageRating: { $avg: "$rating" },
            verifiedCount: {
              $sum: { $cond: ["$verifiedPurchase", 1, 0] },
            },
          },
        },
      ]),
      Review.aggregate([
        { $match: { status: "Approved" } },
        {
          $group: {
            _id: "$car",
            reviewCount: { $sum: 1 },
            averageRating: { $avg: "$rating" },
          },
        },
      ]),
    ]);

    const byCar = {};
    perCarRows.forEach((row) => {
      if (row._id) {
        byCar[String(row._id)] = {
          reviewCount: row.reviewCount,
          averageRating: Number(row.averageRating.toFixed(1)),
        };
      }
    });

    const overall = overallRows[0]
      ? {
          totalReviews: overallRows[0].totalReviews,
          averageRating: Number(overallRows[0].averageRating.toFixed(1)),
          verifiedCount: overallRows[0].verifiedCount,
        }
      : { totalReviews: 0, averageRating: 0, verifiedCount: 0 };

    res.status(200).json({
      success: true,
      data: {
        overall,
        byCar,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Get customer reviews with filtering, searching, sorting & summary stats
 * @route   GET /api/reviews
 * @query   ?carId=&rating=&status=Approved|Pending|Hidden|all&search=&sort=newest|oldest|highest|lowest|helpful
 */
export async function getAllReviews(req, res, next) {
  try {
    const { carId, rating, status, search, sort } = req.query;
    const filter = {};
    const summaryScope = {};

    if (carId && carId !== "all") {
      if (!isValidId(carId)) {
        res.status(400);
        throw new Error(`Invalid vehicle ID format: ${carId}`);
      }
      filter.car = new mongoose.Types.ObjectId(carId);
      summaryScope.car = filter.car;
    }

    if (status === "all") {
      // Admin view: include all statuses
    } else if (status) {
      const normalized =
        status.charAt(0).toUpperCase() + status.slice(1).toLowerCase();
      if (!VALID_STATUSES.includes(normalized)) {
        res.status(400);
        throw new Error(
          `Invalid review status filter. Use one of: ${VALID_STATUSES.join(", ")}, all`
        );
      }
      filter.status = normalized;
      summaryScope.status = normalized;
    } else {
      // Public default: only approved reviews
      filter.status = "Approved";
      summaryScope.status = "Approved";
    }

    if (rating && rating !== "all") {
      const parsedRating = Number(rating);
      if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
        res.status(400);
        throw new Error("Rating filter must be an integer between 1 and 5");
      }
      filter.rating = parsedRating;
    }

    if (search && search.trim()) {
      const pattern = new RegExp(escapeRegex(search.trim()), "i");
      const matchingCars = await Car.find(
        { $or: [{ brand: pattern }, { model: pattern }] },
        "_id"
      );
      const matchingCarIds = matchingCars.map((c) => c._id);

      const orConditions = [
        { customerName: pattern },
        { title: pattern },
        { comment: pattern },
        { dealership: pattern },
      ];
      if (matchingCarIds.length > 0) {
        orConditions.push({ car: { $in: matchingCarIds } });
      }
      filter.$or = orConditions;
    }

    let sortOption = { createdAt: -1 };
    if (sort === "oldest") {
      sortOption = { createdAt: 1 };
    } else if (sort === "highest") {
      sortOption = { rating: -1, createdAt: -1 };
    } else if (sort === "lowest") {
      sortOption = { rating: 1, createdAt: -1 };
    } else if (sort === "helpful") {
      sortOption = { helpfulCount: -1, rating: -1, createdAt: -1 };
    }

    const [reviews, summary, globalStatusCounts] = await Promise.all([
      Review.find(filter)
        .populate("car", "brand model year price image location badge")
        .sort(sortOption),
      buildReviewSummary(summaryScope),
      status === "all" ? buildReviewSummary({}) : Promise.resolve(null),
    ]);

    res.status(200).json({
      success: true,
      count: reviews.length,
      summary: {
        ...summary,
        ...(globalStatusCounts ? { statusCounts: globalStatusCounts.statusCounts } : {}),
      },
      data: reviews,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Get single review by ID
 * @route   GET /api/reviews/:id
 */
export async function getReviewById(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      res.status(400);
      throw new Error(`Invalid review ID format: ${id}`);
    }

    const review = await Review.findById(id).populate(
      "car",
      "brand model year price image location badge"
    );
    if (!review) {
      res.status(404);
      throw new Error("Review not found");
    }

    res.status(200).json({
      success: true,
      data: review,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Create a new customer review
 * @route   POST /api/reviews
 */
export async function createReview(req, res, next) {
  try {
    const {
      carId,
      car,
      customerName,
      customerEmail,
      rating,
      title,
      comment,
      dealership,
      carImage,
    } = req.body;

    const targetCarId = carId || car;
    if (!targetCarId || !isValidId(targetCarId)) {
      res.status(400);
      throw new Error("Please select a valid vehicle to review");
    }

    const existingCar = await Car.findById(targetCarId);
    if (!existingCar) {
      res.status(404);
      throw new Error("Selected vehicle was not found in the inventory");
    }

    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      res.status(400);
      throw new Error("Please select a rating between 1 and 5 stars");
    }

    const cleanEmail = String(customerEmail || "").trim().toLowerCase();

    // Auto-verify if this customer has a Completed booking for this vehicle
    let verifiedPurchase = false;
    if (cleanEmail) {
      const completedBooking = await Booking.findOne({
        car: existingCar._id,
        customerEmail: cleanEmail,
        status: "Completed",
      }).select("_id");
      verifiedPurchase = Boolean(completedBooking);
    }

    const safeImage = sanitizeCarImage(
      carImage,
      existingCar.image || "images/hero-car.jpg"
    );

    const newReview = await Review.create({
      car: existingCar._id,
      customerName,
      customerEmail: cleanEmail,
      rating: numericRating,
      title,
      comment,
      dealership: String(dealership || "").trim() || existingCar.location || "",
      carImage: safeImage,
      verifiedPurchase,
      status: "Approved",
    });

    await newReview.populate(
      "car",
      "brand model year price image location badge"
    );

    res.status(201).json({
      success: true,
      message: "Thank you! Your review has been published.",
      data: newReview,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Update an existing review
 * @route   PUT /api/reviews/:id
 */
export async function updateReview(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      res.status(400);
      throw new Error(`Invalid review ID format: ${id}`);
    }

    const review = await Review.findById(id);
    if (!review) {
      res.status(404);
      throw new Error("Review not found");
    }

    const allowed = [
      "customerName",
      "customerEmail",
      "rating",
      "title",
      "comment",
      "dealership",
      "carImage",
      "verifiedPurchase",
      "status",
    ];

    allowed.forEach((field) => {
      if (req.body[field] !== undefined) {
        if (field === "rating") {
          review.rating = Number(req.body.rating);
        } else if (field === "carImage") {
          review.carImage = sanitizeCarImage(req.body.carImage, review.carImage);
        } else if (field === "verifiedPurchase") {
          review.verifiedPurchase = Boolean(req.body.verifiedPurchase);
        } else {
          review[field] = req.body[field];
        }
      }
    });

    await review.save();
    await review.populate("car", "brand model year price image location badge");

    res.status(200).json({
      success: true,
      message: "Review updated successfully",
      data: review,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Update review moderation status (Admin: Approved / Pending / Hidden)
 * @route   PATCH /api/reviews/:id/status
 */
export async function updateReviewStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!isValidId(id)) {
      res.status(400);
      throw new Error(`Invalid review ID format: ${id}`);
    }

    if (!status || !VALID_STATUSES.includes(status)) {
      res.status(400);
      throw new Error(`Invalid status. Use one of: ${VALID_STATUSES.join(", ")}`);
    }

    const review = await Review.findById(id);
    if (!review) {
      res.status(404);
      throw new Error("Review not found");
    }

    review.status = status;
    await review.save();
    await review.populate("car", "brand model year price image location badge");

    const summary = await buildReviewSummary({});

    res.status(200).json({
      success: true,
      message: `Review marked as ${status}`,
      summary,
      data: review,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Increment helpful vote count on a review
 * @route   PATCH /api/reviews/:id/helpful
 */
export async function markReviewHelpful(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      res.status(400);
      throw new Error(`Invalid review ID format: ${id}`);
    }

    const review = await Review.findByIdAndUpdate(
      id,
      { $inc: { helpfulCount: 1 } },
      { new: true }
    ).populate("car", "brand model year price image location badge");

    if (!review) {
      res.status(404);
      throw new Error("Review not found");
    }

    res.status(200).json({
      success: true,
      message: "Marked as helpful",
      data: review,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Delete a customer review
 * @route   DELETE /api/reviews/:id
 */
export async function deleteReview(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      res.status(400);
      throw new Error(`Invalid review ID format: ${id}`);
    }

    const deleted = await Review.findByIdAndDelete(id);
    if (!deleted) {
      res.status(404);
      throw new Error("Review not found");
    }

    res.status(200).json({
      success: true,
      message: "Review deleted successfully",
      data: { id: deleted._id },
    });
  } catch (error) {
    next(error);
  }
}
