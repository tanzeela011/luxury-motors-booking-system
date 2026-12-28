import express from "express";
import {
  getAllReviews,
  getReviewStats,
  getReviewById,
  createReview,
  updateReview,
  updateReviewStatus,
  markReviewHelpful,
  deleteReview,
} from "../controllers/reviewController.js";

const router = express.Router();

// /api/reviews/stats (must be registered before /:id)
router.get("/stats", getReviewStats);

// /api/reviews
router.route("/").get(getAllReviews).post(createReview);

// /api/reviews/:id/status & /api/reviews/:id/helpful
router.patch("/:id/status", updateReviewStatus);
router.patch("/:id/helpful", markReviewHelpful);

// /api/reviews/:id
router.route("/:id").get(getReviewById).put(updateReview).delete(deleteReview);

export default router;
