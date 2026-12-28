import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import { fileURLToPath } from "node:url";
import { connectDB } from "./config/db.js";
import carRoutes from "./routes/carRoutes.js";
import contactRoutes from "./routes/contactRoutes.js";
import bookingRoutes from "./routes/bookingRoutes.js";
import customerRoutes from "./routes/customerRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";
import { getAllCustomers } from "./controllers/customerController.js";
import { notFound, errorHandler } from "./middleware/errorMiddleware.js";

// Load environment variables from backend/.env
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// -------------------- Middleware --------------------
const allowedOrigin = process.env.CLIENT_ORIGIN;
app.use(
  cors({
    origin: !allowedOrigin || allowedOrigin === "*" ? true : allowedOrigin.split(",").map((s) => s.trim()),
  })
);

// Parse incoming JSON and URL-encoded request bodies
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Simple beginner-friendly request logger
app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
  next();
});

// -------------------- Routes --------------------
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Luxury Car Motors Booking System API is running",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/cars", carRoutes);
app.use("/api/contacts", contactRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/customer", customerRoutes);
app.use("/api/reviews", reviewRoutes);
app.get("/api/customers", getAllCustomers);

// -------------------- Frontend --------------------
// Serve the website from the same server, so pages call the API at /api
app.use(express.static(fileURLToPath(new URL("../frontend", import.meta.url))));

// -------------------- Error Handling --------------------
app.use(notFound);
app.use(errorHandler);

// -------------------- Start Server --------------------
async function startServer() {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
      console.log(`Health check: http://localhost:${PORT}/api/health`);
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
}

startServer();
