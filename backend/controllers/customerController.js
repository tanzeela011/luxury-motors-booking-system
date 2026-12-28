import Customer from "../models/Customer.js";
import Booking from "../models/Booking.js";

const DEFAULT_PROFILE_KEY = "default-customer";

const DEFAULT_CUSTOMER_DATA = {
  profileKey: DEFAULT_PROFILE_KEY,
  fullName: "Ahmed Raza",
  email: "ahmed.raza@example.com",
  phone: "+92 300 412 8890",
  address: "House 18, Street 9, DHA Phase 5, Karachi, Pakistan",
  preferredDealership: "Karachi Motors",
  membershipTier: "Valued Customer",
  memberSince: "2024",
  notes: "Prefers morning test-drive appointments and dealership visits.",
};

/**
 * Ensures the active customer profile exists (no authentication per project scope).
 */
async function findOrCreateActiveCustomer() {
  let customer = await Customer.findOne({ profileKey: DEFAULT_PROFILE_KEY });
  if (!customer) {
    customer = await Customer.create(DEFAULT_CUSTOMER_DATA);
  }
  return customer;
}

/**
 * @desc    Get the active customer profile
 * @route   GET /api/customer
 * @access  Public (no authentication per project scope)
 */
export async function getCustomerProfile(_req, res, next) {
  try {
    const customer = await findOrCreateActiveCustomer();

    res.status(200).json({
      success: true,
      data: customer,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Update the active customer profile
 * @route   PUT /api/customer
 * @access  Public (no authentication per project scope)
 */
export async function updateCustomerProfile(req, res, next) {
  try {
    const customer = await findOrCreateActiveCustomer();

    const {
      fullName,
      email,
      phone,
      address,
      preferredDealership,
      notes,
    } = req.body;

    if (fullName !== undefined) customer.fullName = fullName;
    if (email !== undefined) customer.email = email;
    if (phone !== undefined) customer.phone = phone;
    if (address !== undefined) customer.address = address;
    if (preferredDealership !== undefined) {
      customer.preferredDealership = preferredDealership;
    }
    if (notes !== undefined) customer.notes = notes;

    await customer.save();

    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: customer,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Read-only list of deduplicated customers merged from Customer & Booking records
 * @route   GET /api/customers
 * @access  Public (no authentication per project scope)
 */
export async function getAllCustomers(_req, res, next) {
  try {
    const [profiles, bookings] = await Promise.all([
      Customer.find({}).sort({ createdAt: -1 }),
      Booking.find({})
        .populate("car", "brand model year price image location")
        .sort({ createdAt: -1 }),
    ]);

    const customerMap = new Map();

    // Seed map from existing Customer profile documents
    profiles.forEach((profile) => {
      const emailKey = (profile.email || "").trim().toLowerCase();
      if (!emailKey) return;
      customerMap.set(emailKey, {
        id: profile._id,
        source: "profile",
        fullName: profile.fullName,
        email: profile.email,
        phone: profile.phone || "",
        address: profile.address || "",
        preferredDealership: profile.preferredDealership || "",
        membershipTier: profile.membershipTier || "Valued Customer",
        memberSince: profile.memberSince || "2024",
        notes: profile.notes || "",
        bookingCount: 0,
        pendingCount: 0,
        approvedCount: 0,
        completedCount: 0,
        cancelledCount: 0,
        bookings: [],
      });
    });

    // Attach bookings and synthesize read-only entries for booking-only customers
    bookings.forEach((booking) => {
      const emailKey = (booking.customerEmail || "").trim().toLowerCase();
      if (!emailKey) return;

      if (!customerMap.has(emailKey)) {
        customerMap.set(emailKey, {
          id: `booking-${emailKey}`,
          source: "booking",
          fullName: booking.customerName || "Customer",
          email: booking.customerEmail,
          phone: booking.customerPhone || "",
          address: "",
          preferredDealership: booking.dealership || "",
          membershipTier: "Guest Customer",
          memberSince: booking.createdAt
            ? String(new Date(booking.createdAt).getFullYear())
            : "—",
          notes: "",
          bookingCount: 0,
          pendingCount: 0,
          approvedCount: 0,
          completedCount: 0,
          cancelledCount: 0,
          bookings: [],
        });
      }

      const entry = customerMap.get(emailKey);
      if (!entry.phone && booking.customerPhone) {
        entry.phone = booking.customerPhone;
      }

      entry.bookingCount += 1;
      if (booking.status === "Pending") entry.pendingCount += 1;
      else if (booking.status === "Approved") entry.approvedCount += 1;
      else if (booking.status === "Completed") entry.completedCount += 1;
      else if (booking.status === "Cancelled") entry.cancelledCount += 1;

      entry.bookings.push({
        id: booking._id,
        dealership: booking.dealership,
        date: booking.date,
        time: booking.time,
        status: booking.status,
        notes: booking.notes || "",
        car: booking.car || null,
      });
    });

    const customers = Array.from(customerMap.values()).sort(
      (a, b) => b.bookingCount - a.bookingCount || a.fullName.localeCompare(b.fullName)
    );

    res.status(200).json({
      success: true,
      count: customers.length,
      data: customers,
    });
  } catch (error) {
    next(error);
  }
}
