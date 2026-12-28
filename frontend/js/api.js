/* ==========================================================================
   LUXURY MOTORS — REST API Client (Phase 4)
   --------------------------------------------------------------------------
   Centralizes all Fetch API communication between the Vanilla JS frontend
   and the Node.js / Express / MongoDB backend.
   ========================================================================== */

(function () {
  // Override via `window.LUXURY_MOTORS_API_URL` if deploying to another host.
  // The backend serves these pages, so /api works. Separate local static servers
  // (Live Server, Vite, serve) or opening the file directly use port 5000.
  const isStandalone =
    window.location.protocol === "file:" || ["3000", "5173", "5500"].includes(window.location.port);
  const BASE_URL =
    window.LUXURY_MOTORS_API_URL || (isStandalone ? "http://localhost:5000/api" : "/api");

  /**
   * Ensures every vehicle object exposes a consistent `id` property
   * alongside MongoDB's native `_id`.
   */
  function normalizeCar(car) {
    if (!car || typeof car !== "object") return car;
    return {
      ...car,
      id: car.id || car._id,
    };
  }

  /**
   * Core Fetch wrapper with clean JSON parsing and error handling.
   */
  async function request(endpoint, options = {}) {
    const config = {
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
      ...options,
    };

    let response;
    try {
      response = await fetch(`${BASE_URL}${endpoint}`, config);
    } catch (_networkError) {
      const error = new Error(
        `Unable to reach the Luxury Car Motors Booking System server (${BASE_URL}). Please ensure the backend is running.`
      );
      error.status = 0;
      throw error;
    }

    let payload = null;
    try {
      payload = await response.json();
    } catch (_parseError) {
      payload = null;
    }

    if (!response.ok) {
      const error = new Error(
        payload?.message || `Request failed with status ${response.status}`
      );
      error.status = response.status;
      error.payload = payload;
      throw error;
    }

    return payload;
  }

  /**
   * GET /api/cars with optional query parameters:
   * { search, brand, featured, available, sort }
   */
  async function getCars(params = {}) {
    const query = new URLSearchParams();

    if (params.search && params.search.trim()) {
      query.set("search", params.search.trim());
    }
    if (params.brand && params.brand !== "all") {
      query.set("brand", params.brand);
    }
    if (params.featured === true || params.featured === "true") {
      query.set("featured", "true");
    }
    if (params.available === true || params.available === "true") {
      query.set("available", "true");
    } else if (params.available === false || params.available === "false") {
      query.set("available", "false");
    }
    if (params.sort && params.sort !== "featured") {
      query.set("sort", params.sort);
    }

    const qs = query.toString();
    const res = await request(`/cars${qs ? `?${qs}` : ""}`);
    const list = Array.isArray(res?.data) ? res.data : [];
    return list.map(normalizeCar);
  }

  /**
   * GET /api/cars/:id
   */
  async function getCarById(id) {
    const res = await request(`/cars/${encodeURIComponent(id)}`);
    return normalizeCar(res?.data);
  }

  /**
   * POST /api/cars
   */
  async function createCar(carData) {
    const res = await request("/cars", {
      method: "POST",
      body: JSON.stringify(carData),
    });
    return normalizeCar(res?.data);
  }

  /**
   * PUT /api/cars/:id
   */
  async function updateCar(id, carData) {
    const res = await request(`/cars/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(carData),
    });
    return normalizeCar(res?.data);
  }

  /**
   * DELETE /api/cars/:id
   */
  async function deleteCar(id) {
    return request(`/cars/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }

  /**
   * Ensures every booking object exposes a consistent `id` property
   * and normalizes its populated `car` document.
   */
  function normalizeBooking(booking) {
    if (!booking || typeof booking !== "object") return booking;
    return {
      ...booking,
      id: booking.id || booking._id,
      car: booking.car && typeof booking.car === "object" ? normalizeCar(booking.car) : booking.car,
    };
  }

  /**
   * POST /api/contacts
   */
  async function submitContact(contactData) {
    return request("/contacts", {
      method: "POST",
      body: JSON.stringify(contactData),
    });
  }

  /**
   * GET /api/bookings with optional status filter
   */
  async function getBookings(status = "all") {
    const query = status && status !== "all" ? `?status=${encodeURIComponent(status)}` : "";
    const res = await request(`/bookings${query}`);
    const list = Array.isArray(res?.data) ? res.data : [];
    return {
      bookings: list.map(normalizeBooking),
      summary: res?.summary || {
        total: list.length,
        pending: 0,
        approved: 0,
        completed: 0,
        cancelled: 0,
      },
    };
  }

  /**
   * POST /api/bookings
   */
  async function createBooking(bookingData) {
    const res = await request("/bookings", {
      method: "POST",
      body: JSON.stringify(bookingData),
    });
    return normalizeBooking(res?.data);
  }

  /**
   * PATCH /api/bookings/:id/cancel
   */
  async function cancelBooking(id) {
    const res = await request(`/bookings/${encodeURIComponent(id)}/cancel`, {
      method: "PATCH",
    });
    return normalizeBooking(res?.data);
  }

  /**
   * PATCH /api/bookings/:id/status
   */
  async function updateBookingStatus(id, status) {
    const res = await request(`/bookings/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    return {
      booking: normalizeBooking(res?.data),
      summary: res?.summary || null,
    };
  }

  /**
   * GET /api/customers (read-only deduplicated list)
   */
  async function getCustomers() {
    const res = await request("/customers");
    return Array.isArray(res?.data) ? res.data : [];
  }

  /**
   * GET /api/customer
   */
  async function getCustomerProfile() {
    const res = await request("/customer");
    return res?.data || null;
  }

  /**
   * PUT /api/customer
   */
  async function updateCustomerProfile(profileData) {
    const res = await request("/customer", {
      method: "PUT",
      body: JSON.stringify(profileData),
    });
    return res?.data || null;
  }

  /**
   * Ensures every review object exposes a consistent `id` property,
   * normalized `car` object, and resolved `displayImage`.
   */
  function normalizeReview(review) {
    if (!review || typeof review !== "object") return review;
    const normalizedCar =
      review.car && typeof review.car === "object" ? normalizeCar(review.car) : review.car;
    return {
      ...review,
      id: review.id || review._id,
      car: normalizedCar,
      displayImage:
        review.carImage ||
        (normalizedCar && typeof normalizedCar === "object" ? normalizedCar.image : "") ||
        "images/hero-car.jpg",
    };
  }

  /**
   * GET /api/reviews with optional filters:
   * { carId, rating, status, search, sort }
   */
  async function getReviews(params = {}) {
    const query = new URLSearchParams();
    if (params.carId && params.carId !== "all") query.set("carId", params.carId);
    if (params.rating && params.rating !== "all") query.set("rating", String(params.rating));
    if (params.status) query.set("status", params.status);
    if (params.search && params.search.trim()) query.set("search", params.search.trim());
    if (params.sort && params.sort !== "newest") query.set("sort", params.sort);

    const qs = query.toString();
    const res = await request(`/reviews${qs ? `?${qs}` : ""}`);
    const list = Array.isArray(res?.data) ? res.data : [];
    return {
      reviews: list.map(normalizeReview),
      summary: res?.summary || {
        totalReviews: list.length,
        averageRating: 0,
        verifiedCount: 0,
        breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
        statusCounts: { approved: 0, pending: 0, hidden: 0 },
      },
    };
  }

  /**
   * GET /api/reviews/stats (overall + per-car rating aggregates)
   */
  async function getReviewStats() {
    const res = await request("/reviews/stats");
    return res?.data || {
      overall: { totalReviews: 0, averageRating: 0, verifiedCount: 0 },
      byCar: {},
    };
  }

  /**
   * POST /api/reviews
   */
  async function createReview(reviewData) {
    const res = await request("/reviews", {
      method: "POST",
      body: JSON.stringify(reviewData),
    });
    return normalizeReview(res?.data);
  }

  /**
   * PUT /api/reviews/:id
   */
  async function updateReview(id, reviewData) {
    const res = await request(`/reviews/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(reviewData),
    });
    return normalizeReview(res?.data);
  }

  /**
   * PATCH /api/reviews/:id/status
   */
  async function updateReviewStatus(id, status) {
    const res = await request(`/reviews/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    return {
      review: normalizeReview(res?.data),
      summary: res?.summary || null,
    };
  }

  /**
   * PATCH /api/reviews/:id/helpful
   */
  async function markReviewHelpful(id) {
    const res = await request(`/reviews/${encodeURIComponent(id)}/helpful`, {
      method: "PATCH",
    });
    return normalizeReview(res?.data);
  }

  /**
   * DELETE /api/reviews/:id
   */
  async function deleteReview(id) {
    return request(`/reviews/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }

  // Shared formatting & security helpers
  function formatPrice(value) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(Number(value) || 0);
  }

  function formatCompactValue(total) {
    if (total >= 1_000_000) {
      return `$${(total / 1_000_000).toFixed(2)}M`;
    }
    return formatPrice(total);
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  window.LuxuryMotorsAPI = {
    BASE_URL,
    getCars,
    getCarById,
    createCar,
    updateCar,
    deleteCar,
    submitContact,
    getBookings,
    createBooking,
    cancelBooking,
    updateBookingStatus,
    getCustomers,
    getCustomerProfile,
    updateCustomerProfile,
    getReviews,
    getReviewStats,
    createReview,
    updateReview,
    updateReviewStatus,
    markReviewHelpful,
    deleteReview,
    formatPrice,
    formatCompactValue,
    escapeHtml,
  };
})();
