import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import Car from "./models/Car.js";
import Contact from "./models/Contact.js";
import Booking from "./models/Booking.js";
import Customer from "./models/Customer.js";
import Review from "./models/Review.js";

dotenv.config();

const SEED_CARS = [
  {
    brand: "Rolls-Royce",
    model: "Cullinan Black Badge",
    year: 2025,
    price: 448000,
    mileage: "420 mi",
    transmission: "8-Speed Satellite Aided Automatic",
    shortTransmission: "Automatic",
    engine: "6.75L Twin-Turbocharged V12",
    power: "591 hp",
    color: "Black Diamond Metallic (Darkened Brightwork)",
    interior: "Seashell Ivory Leather & Technical Carbon",
    location: "Karachi Motors",
    badge: "Featured",
    featured: true,
    image: "images/car-phantom.jpg",
    gallery: [
      "images/car-phantom.jpg",
      "images/showroom.jpg",
      "images/hero-car.jpg",
      "images/car-maybach.jpg",
    ],
    description:
      "Finished in Obsidian Black with darkened trim and forged multi-spoke wheels, this 2025 Cullinan Black Badge offers commanding road presence and smooth V12 performance. Equipped with the Starlight Headliner, rear lounge seating, and dark veneer trim, it is ideal for both city drives and long highway trips.",
    highlights: [
      "Shooting Star Headliner",
      "Darkened Pantheon Grille & Spirit of Ecstasy",
      "Rear Theatre & Lounge Seating",
      "Premium Audio Reference System",
      "22-Inch Forged Part-Polished Wheels",
      "Full Factory Warranty & Service Records",
    ],
  },
  {
    brand: "Bentley",
    model: "Continental GT Speed",
    year: 2024,
    price: 318000,
    mileage: "1,850 mi",
    transmission: "8-Speed Dual-Clutch",
    shortTransmission: "Dual-Clutch",
    engine: "6.0L Twin-Turbocharged W12",
    power: "650 hp",
    color: "Glacier Pearl White / Bronze Trim",
    interior: "Saddle Tan Quilted Leather & Open-Pore Walnut",
    location: "Lahore Motors",
    badge: "New Arrival",
    featured: true,
    image: "images/car-continental.jpg",
    gallery: [
      "images/car-continental.jpg",
      "images/hero-car.jpg",
      "images/car-gt-coupe.jpg",
      "images/showroom.jpg",
    ],
    description:
      "Presented in Glacier Pearl White paired with satin bronze forged wheels and a warm tan leather cabin, this Continental GT Speed combines timeless grand touring comfort with Bentley's iconic W12 powertrain.",
    highlights: [
      "Mulliner Driving Specification",
      "Naim for Bentley Audio System",
      "Rotating Three-Sided Dashboard Display",
      "Carbon Ceramic Braking System",
      "Active All-Wheel Drive & Rear Steering",
      "Single Owner Vehicle History",
    ],
  },
  {
    brand: "Porsche",
    model: "911 Turbo S Exclusive",
    year: 2025,
    price: 274500,
    mileage: "680 mi",
    transmission: "8-Speed PDK Dual-Clutch",
    shortTransmission: "8-Spd PDK",
    engine: "3.7L Twin-Turbocharged Flat-6",
    power: "640 hp",
    color: "Satin Obsidian Black / Satin Aurum Wheels",
    interior: "Black Full Leather with Champagne Contrast Stitching",
    location: "Karachi Motors",
    badge: "Special Spec",
    featured: true,
    image: "images/car-gt-coupe.jpg",
    gallery: [
      "images/car-gt-coupe.jpg",
      "images/hero-car.jpg",
      "images/car-aston.jpg",
      "images/car-supercar.jpg",
    ],
    description:
      "A sleek satin obsidian specification paired with satin Aurum gold forged wheels and champagne-stitched leather. It delivers thrilling acceleration while remaining comfortable for everyday driving.",
    highlights: [
      "Porsche Exclusive Manufaktur Package",
      "Satin Aurum Forged Center-Lock Wheels",
      "PCCB Carbon Ceramic Brakes",
      "Front Axle Lift System",
      "Burmester High-End Surround Sound",
      "Full Body Satin PPF Protection",
    ],
  },
  {
    brand: "Mercedes-Maybach",
    model: "S 680 Two-Tone Edition",
    year: 2024,
    price: 248000,
    mileage: "2,310 mi",
    transmission: "9G-TRONIC Automatic",
    shortTransmission: "Automatic",
    engine: "6.0L Twin-Turbocharged V12",
    power: "621 hp",
    color: "Obsidian Black / Kalahari Gold Champagne",
    interior: "Macchiato Beige Exclusive Nappa Leather",
    location: "Islamabad Motors",
    badge: "Executive",
    featured: false,
    image: "images/car-maybach.jpg",
    gallery: [
      "images/car-maybach.jpg",
      "images/car-phantom.jpg",
      "images/showroom.jpg",
      "images/hero-car.jpg",
    ],
    description:
      "Two-tone paint in Obsidian Black and champagne Kalahari Gold sets this V12 S 680 apart. Rear executive lounge seating, premium rear console, and active noise cancellation deliver quiet luxury travel.",
    highlights: [
      "Two-Tone Manufaktur Exterior Paint",
      "20-Inch Forged Monoblock Wheels",
      "Executive Rear First-Class Package",
      "Refrigerated Rear Console",
      "Burmester High-End 4D Surround Sound",
      "E-Active Body Control Suspension",
    ],
  },
  {
    brand: "Mercedes-AMG",
    model: "GT R Gold Edition",
    year: 2024,
    price: 212000,
    mileage: "1,140 mi",
    transmission: "7-Speed AMG SPEEDSHIFT DCT",
    shortTransmission: "7-Spd DCT",
    engine: "4.0L Handcrafted V8 Bi-Turbo",
    power: "577 hp",
    color: "Designo Selenite Grey Magno / Amber Gold",
    interior: "Black Nappa & Dinamica Microfiber",
    location: "Rawalpindi Motors",
    badge: "Track Spec",
    featured: false,
    image: "images/car-aston.jpg",
    gallery: [
      "images/car-aston.jpg",
      "images/car-gt-coupe.jpg",
      "images/hero-car.jpg",
      "images/car-supercar.jpg",
    ],
    description:
      "Finished in matte Selenite Grey Magno with custom amber-gold grille and aero accents, this handcrafted V8 GT R channels motorsport engineering into a sculpted front-mid-engine coupe.",
    highlights: [
      "Handcrafted One-Man-One-Engine V8",
      "Carbon Fiber Roof & Adjustable Rear Wing",
      "9-Stage AMG Traction Control",
      "Gold-Painted Ceramic Brake Calipers",
      "Matte Forged Performance Wheels",
      "Complete Main Dealer Service History",
    ],
  },
  {
    brand: "McLaren",
    model: "750S Carbon Coupe",
    year: 2025,
    price: 342000,
    mileage: "290 mi",
    transmission: "7-Speed Seamless Shift Gearbox",
    shortTransmission: "7-Spd SSG",
    engine: "4.0L Twin-Turbocharged V8",
    power: "740 hp",
    color: "Silica Pearl White / Exposed Gloss Carbon",
    interior: "Carbon Black Alcantara & Ivory Accents",
    location: "Faisalabad Motors",
    badge: "Allocation",
    featured: false,
    image: "images/car-supercar.jpg",
    gallery: [
      "images/car-supercar.jpg",
      "images/car-continental.jpg",
      "images/hero-car.jpg",
      "images/car-gt-coupe.jpg",
    ],
    description:
      "Lightweight carbon-fiber construction meets sharp twin-turbo V8 performance. Finished in Silica Pearl White over exposed gloss carbon aero elements, this low-mileage 750S is ready for inspection and test drive.",
    highlights: [
      "Carbon Fiber Monocage II Chassis",
      "Track Telemetry & Triple Camera System",
      "Active Rear Wing Airbrake",
      "Proactive Chassis Control III",
      "Bowers & Wilkins 12-Speaker Audio",
      "Vehicle Lift & Front/Rear Sensors",
    ],
  },
  {
    brand: "Aston Martin",
    model: "DB12 Coupe",
    year: 2025,
    price: 268000,
    mileage: "310 mi",
    transmission: "8-Speed ZF Automatic",
    shortTransmission: "8-Spd Auto",
    engine: "4.0L Twin-Turbocharged V8",
    power: "671 hp",
    color: "Jet Black Metallic / Satin Dark Trim",
    interior: "Obsidian Black Semi-Aniline Leather & Brushed Brass",
    location: "Lahore Motors",
    badge: "New Arrival",
    featured: false,
    image: "images/hero-car.jpg",
    gallery: [
      "images/hero-car.jpg",
      "images/car-gt-coupe.jpg",
      "images/car-aston.jpg",
      "images/showroom.jpg",
    ],
    description:
      "Built as a powerful super tourer, this DB12 pairs Jet Black bodywork with satin dark chrome trim and a handcrafted cockpit finished with subtle brushed champagne accents.",
    highlights: [
      "Bowers & Wilkins 1,170W Audio System",
      "Carbon Ceramic Braking Package",
      "Inspire Sport Monotone Leather Cabin",
      "21-Inch Satin Black Forged Wheels",
      "Electronic Rear Differential",
      "Full Factory Warranty Through 2028",
    ],
  },
  {
    brand: "Rolls-Royce",
    model: "Ghost Extended",
    year: 2024,
    price: 389000,
    mileage: "1,420 mi",
    transmission: "8-Speed Satellite Aided Automatic",
    shortTransmission: "Automatic",
    engine: "6.75L Twin-Turbocharged V12",
    power: "563 hp",
    color: "Burnished Bronze / Espresso",
    interior: "Creme Light Leather & Open-Pore Circassian Walnut",
    location: "Rawalpindi Motors",
    badge: "Special Spec",
    featured: false,
    image: "images/showroom.jpg",
    gallery: [
      "images/showroom.jpg",
      "images/car-phantom.jpg",
      "images/car-maybach.jpg",
      "images/hero-car.jpg",
    ],
    description:
      "Finished in a rare Burnished Bronze exterior, this Ghost Extended offers effortless comfort with Planar Suspension, illuminated fascia, and generous rear legroom.",
    highlights: [
      "Illuminated Fascia & Grille",
      "Rear Lounge Seating",
      "Planar Suspension System",
      "Lambswool Floor Mats",
      "Rear Fold-Out Picnic Tables",
      "Complete Rolls-Royce Service History",
    ],
  },
  {
    brand: "Bentley",
    model: "Flying Spur Mulliner",
    year: 2025,
    price: 296500,
    mileage: "540 mi",
    transmission: "8-Speed Dual-Clutch Hybrid",
    shortTransmission: "Dual-Clutch",
    engine: "4.0L Ultra Performance Hybrid V8",
    power: "771 hp",
    color: "Glacier Pearl White / Dark Bronze",
    interior: "Linen & Saddle Diamond-Quilted Hide",
    location: "Faisalabad Motors",
    badge: "Executive",
    featured: false,
    image: "images/car-continental.jpg",
    gallery: [
      "images/car-continental.jpg",
      "images/car-maybach.jpg",
      "images/hero-car.jpg",
      "images/showroom.jpg",
    ],
    description:
      "Combining effortless electric town cruising with 771 horsepower of grand touring authority, this Mulliner flagship sedan showcases hand-stitched diamond hides and self-leveling wheel badges.",
    highlights: [
      "Mulliner Wellness Seating Specification",
      "Self-Leveling 22-Inch Forged Wheels",
      "Illuminated Flying B Bonnet Mascot",
      "Naim Reference Audio System",
      "Rear Entertainment Tablets",
      "Touring & City Assistance Suites",
    ],
  },
  {
    brand: "Porsche",
    model: "911 GT3 Touring",
    year: 2024,
    price: 242000,
    mileage: "1,680 mi",
    transmission: "7-Speed PDK Dual-Clutch",
    shortTransmission: "7-Spd PDK",
    engine: "4.0L Naturally Aspirated Flat-6",
    power: "502 hp",
    color: "Satin Black / Satin Aurum Forged Wheels",
    interior: "Black Leather & Classic Pepita Inserts",
    location: "Islamabad Motors",
    badge: "Enthusiast",
    featured: false,
    image: "images/car-gt-coupe.jpg",
    gallery: [
      "images/car-gt-coupe.jpg",
      "images/hero-car.jpg",
      "images/car-supercar.jpg",
      "images/car-aston.jpg",
    ],
    description:
      "A refined wingless icon driven by Porsche's 9,000 rpm naturally aspirated flat-six. Finished in satin black over Aurum gold wheels with classic heritage interior accents.",
    highlights: [
      "9,000 rpm Naturally Aspirated Flat-6",
      "Touring Exterior Package in Black",
      "Front Axle Lift System",
      "Chrono Package & Carbon Bucket Seats",
      "BOSE Surround Sound System",
      "Full Paint Protection Film Applied",
    ],
  },
  {
    brand: "Mercedes-Maybach",
    model: "GLS 600 Night Series",
    year: 2025,
    price: 198500,
    mileage: "890 mi",
    transmission: "9G-TRONIC Automatic",
    shortTransmission: "Automatic",
    engine: "4.0L Biturbo V8 Mild-Hybrid",
    power: "550 hp",
    color: "Obsidian Black Metallic / Dark Chrome",
    interior: "Crystal White & Silver Grey Exclusive Nappa",
    location: "Karachi Motors",
    badge: "Limited",
    featured: false,
    image: "images/car-phantom.jpg",
    gallery: [
      "images/car-phantom.jpg",
      "images/car-maybach.jpg",
      "images/hero-car.jpg",
      "images/showroom.jpg",
    ],
    description:
      "The Night Series reimagines the flagship Maybach SUV with rose-gold headlight accents, darkened vertical grille louvers, and whisper-quiet four-seat executive luxury.",
    highlights: [
      "Maybach Night Series Design Package",
      "Four-Seat Executive Lounge Configuration",
      "Air Balance Cabin Fragrance System",
      "Burmester High-End 3D Audio",
      "Power Retractable Running Boards",
      "E-Active Body Control Suspension",
    ],
  },
  {
    brand: "Rolls-Royce",
    model: "Phantom Series II",
    year: 2025,
    price: 565000,
    mileage: "180 mi",
    transmission: "8-Speed Satellite Aided Automatic",
    shortTransmission: "Automatic",
    engine: "6.75L Twin-Turbocharged V12",
    power: "563 hp",
    color: "Two-Tone Obsidian Black / Champagne Silver",
    interior: "Warm Ivory Hide & Smoked Eucalyptus",
    location: "Lahore Motors",
    badge: "Flagship",
    featured: false,
    image: "images/car-maybach.jpg",
    gallery: [
      "images/car-maybach.jpg",
      "images/showroom.jpg",
      "images/car-phantom.jpg",
      "images/hero-car.jpg",
    ],
    description:
      "The pinnacle of luxury motoring, finished in a refined two-tone pairing of Obsidian Black and Champagne Silver with The Gallery glass dashboard and superior cabin quietness.",
    highlights: [
      "Custom Gallery Glass Fascia",
      "Two-Tone Exterior Paint & Coachline",
      "Starlight Headliner with Shooting Stars",
      "Rear Privacy Curtains & Coolbox",
      "22-Inch Forged Disc Wheels",
      "Low-Mileage Flagship Example",
    ],
  },
];

const SEED_CONTACTS = [
  {
    name: "Bilal Ahmed",
    email: "bilal.ahmed@example.com",
    phone: "+92 321 554 1024",
    subject: "private-viewing",
    message:
      "Good afternoon, I would like to arrange a dealership viewing and test drive of the 2025 Rolls-Royce Cullinan Black Badge at Karachi Motors this Friday.",
  },
  {
    name: "Ayesha Khan",
    email: "ayesha.khan@example.com",
    phone: "+92 301 778 2310",
    subject: "vehicle-inquiry",
    message:
      "Could you please share the full inspection report and service records for the 2024 Bentley Continental GT Speed at Lahore Motors?",
  },
  {
    name: "Usman Tariq",
    email: "usman.tariq@example.com",
    phone: "+92 333 901 4456",
    subject: "bespoke-sourcing",
    message:
      "I am looking for a low-mileage Porsche 911 GT3 Touring or Turbo S in satin black with gold or bronze wheels at Islamabad Motors. Please keep me informed.",
  },
  {
    name: "Hina Malik",
    email: "hina.malik@example.com",
    phone: "+92 345 667 8921",
    subject: "private-viewing",
    message:
      "I will be visiting Bahria Town next week and would appreciate an appointment at Rawalpindi Motors to inspect the Mercedes-AMG GT R Gold Edition.",
  },
  {
    name: "Hamza Siddiqui",
    email: "hamza.siddiqui@example.com",
    phone: "+92 312 443 7809",
    subject: "general",
    message:
      "Do you offer home delivery across Faisalabad from your D-Ground dealership for the McLaren 750S Carbon Coupe? Thank you.",
  },
];

const SEED_CUSTOMER = {
  profileKey: "default-customer",
  fullName: "Ahmed Raza",
  email: "ahmed.raza@example.com",
  phone: "+92 300 412 8890",
  address: "House 18, Street 9, DHA Phase 5, Karachi, Pakistan",
  preferredDealership: "Karachi Motors",
  membershipTier: "Valued Customer",
  memberSince: "2024",
  notes: "Prefers morning test-drive appointments and dealership visits.",
};

function buildSeedBookings(cars, customer) {
  const findCar = (keyword) =>
    cars.find((car) => `${car.brand} ${car.model}`.toLowerCase().includes(keyword.toLowerCase())) ||
    cars[0];

  const templates = [
    {
      keyword: "Cullinan",
      date: "2027-01-08",
      time: "10:30 AM",
      status: "Approved",
      notes: "Requested a brief walkthrough before the Karachi Motors test drive.",
    },
    {
      keyword: "Continental GT",
      date: "2027-01-14",
      time: "02:00 PM",
      status: "Pending",
      notes: "Interested in comparing cabin trim and comfort features at Lahore Motors.",
    },
    {
      keyword: "911 Turbo S",
      date: "2027-01-19",
      time: "11:00 AM",
      status: "Pending",
      notes: "Would like to inspect the ceramic brake spec and gold wheels.",
    },
    {
      keyword: "S 680",
      date: "2026-12-10",
      time: "03:30 PM",
      status: "Completed",
      notes: "Executive sedan test drive completed at Islamabad Motors.",
    },
    {
      keyword: "750S",
      date: "2026-11-28",
      time: "01:00 PM",
      status: "Completed",
      notes: "Morning test drive completed with dealership staff at Faisalabad Motors.",
    },
    {
      keyword: "DB12",
      date: "2026-12-03",
      time: "04:00 PM",
      status: "Cancelled",
      notes: "Rescheduled due to travel plans.",
    },
  ];

  return templates
    .map((item) => {
      const car = findCar(item.keyword);
      if (!car) return null;
      return {
        car: car._id,
        dealership: car.location || customer.preferredDealership,
        customerName: customer.fullName,
        customerEmail: customer.email,
        customerPhone: customer.phone,
        date: item.date,
        time: item.time,
        status: item.status,
        notes: item.notes,
      };
    })
    .filter(Boolean);
}

function buildSeedReviews(cars) {
  const findCar = (keyword) =>
    cars.find((car) => `${car.brand} ${car.model}`.toLowerCase().includes(keyword.toLowerCase())) ||
    cars[0];

  const templates = [
    {
      keyword: "Cullinan",
      customerName: "Zainab Qureshi",
      customerEmail: "zainab.qureshi@example.com",
      rating: 5,
      title: "Unmatched presence and effortless V12 refinement",
      comment:
        "From the private viewing at Karachi Motors to the morning delivery, every detail exceeded expectations. The Starlight Headliner and whisper-quiet cabin make city drives remarkably serene.",
      verifiedPurchase: true,
      helpfulCount: 14,
      status: "Approved",
    },
    {
      keyword: "Continental GT",
      customerName: "Faisal Mahmood",
      customerEmail: "faisal.mahmood@example.com",
      rating: 5,
      title: "A true grand tourer with impeccable specification",
      comment:
        "The Glacier Pearl finish paired with satin bronze wheels looks even more striking in person. Lahore Motors had full inspection records ready and arranged a relaxed test drive.",
      verifiedPurchase: true,
      helpfulCount: 9,
      status: "Approved",
    },
    {
      keyword: "911 Turbo S",
      customerName: "Saad Akram",
      customerEmail: "saad.akram@example.com",
      rating: 5,
      title: "Razor-sharp performance wrapped in understated elegance",
      comment:
        "The satin black bodywork with Aurum gold wheels is an extraordinary spec. Acceleration is astonishing yet the front axle lift and cabin comfort make it effortless every day.",
      verifiedPurchase: true,
      helpfulCount: 11,
      status: "Approved",
    },
    {
      keyword: "S 680",
      customerName: "Ahmed Raza",
      customerEmail: "ahmed.raza@example.com",
      rating: 5,
      title: "First-class executive comfort for every journey",
      comment:
        "Completed my test drive at Islamabad Motors and was genuinely impressed by the two-tone finish and rear lounge seats. Smooth, composed, and immaculately prepared.",
      verifiedPurchase: true,
      helpfulCount: 7,
      status: "Approved",
    },
    {
      keyword: "750S",
      customerName: "Kamran Hayat",
      customerEmail: "kamran.hayat@example.com",
      rating: 4,
      title: "Exhilarating drive and crisp showroom handover",
      comment:
        "Carbon-fiber construction gives the 750S incredible balance and steering feel. Delivery paperwork at Faisalabad Motors was transparent and swift. Road clearance requires care on steep ramps.",
      verifiedPurchase: true,
      helpfulCount: 6,
      status: "Approved",
    },
    {
      keyword: "GT R Gold",
      customerName: "Nadia Farooq",
      customerEmail: "nadia.farooq@example.com",
      rating: 5,
      title: "Handcrafted V8 character and rare matte finish",
      comment:
        "Seeing the Selenite Grey Magno paint with subtle amber-gold accents inside Rawalpindi Motors sealed the decision immediately. Documentation and warranty details were spotless.",
      verifiedPurchase: false,
      helpfulCount: 5,
      status: "Approved",
    },
    {
      keyword: "DB12",
      customerName: "Omar Sheikh",
      customerEmail: "omar.sheikh@example.com",
      rating: 4,
      title: "Refined British super tourer with timeless proportions",
      comment:
        "The interior leatherwork and Bowers & Wilkins audio are sublime. Booking a viewing slot online took less than a minute and the staff were knowledgeable without being pushy.",
      verifiedPurchase: false,
      helpfulCount: 4,
      status: "Approved",
    },
    {
      keyword: "Phantom",
      customerName: "Mariam Javed",
      customerEmail: "mariam.javed@example.com",
      rating: 5,
      title: "The pinnacle of quiet luxury motoring",
      comment:
        "Two-tone Obsidian Black and Champagne Silver suits the Phantom effortlessly. Every appointment detail was handled with warmth and professionalism at Lahore Motors.",
      verifiedPurchase: true,
      helpfulCount: 8,
      status: "Approved",
    },
    {
      keyword: "Ghost",
      customerName: "Tariq Mansoor",
      customerEmail: "tariq.mansoor@example.com",
      rating: 4,
      title: "Thoughtful consultation and spotless condition",
      comment:
        "Inspected the Ghost Extended recently. The burnished bronze paintwork and illuminated fascia stand out nicely. Would love to see even more weekend appointment slots.",
      verifiedPurchase: false,
      helpfulCount: 2,
      status: "Pending",
    },
  ];

  return templates
    .map((item) => {
      const car = findCar(item.keyword);
      if (!car) return null;
      return {
        car: car._id,
        customerName: item.customerName,
        customerEmail: item.customerEmail,
        rating: item.rating,
        title: item.title,
        comment: item.comment,
        dealership: car.location || "Karachi Motors",
        carImage: car.image || "images/hero-car.jpg",
        verifiedPurchase: item.verifiedPurchase,
        helpfulCount: item.helpfulCount,
        status: item.status,
      };
    })
    .filter(Boolean);
}

const SEED_ADDITIONAL_CUSTOMERS = [
  {
    profileKey: "customer-zainab-qureshi",
    fullName: "Zainab Qureshi",
    email: "zainab.qureshi@example.com",
    phone: "+92 321 445 9821",
    address: "42-B, Block 2, Clifton, Karachi, Pakistan",
    preferredDealership: "Karachi Motors",
    membershipTier: "VIP Member",
    memberSince: "2022",
    notes: "Interested in flagship Rolls-Royce SUVs and chauffeur-driven sedans.",
    booking: { keyword: "Cullinan", date: "2027-02-05", time: "10:30 AM", status: "Approved", notes: "Chauffeur seating inspection scheduled." },
  },
  {
    profileKey: "customer-faisal-mahmood",
    fullName: "Faisal Mahmood",
    email: "faisal.mahmood@example.com",
    phone: "+92 300 842 1190",
    address: "19-C, Gulberg III, Lahore, Pakistan",
    preferredDealership: "Lahore Motors",
    membershipTier: "Gold Member",
    memberSince: "2023",
    notes: "Prefers weekend afternoon grand tourer test drives.",
    booking: { keyword: "Continental GT", date: "2027-02-11", time: "02:30 PM", status: "Pending", notes: "Comparing Mulliner interior trims." },
  },
  {
    profileKey: "customer-saad-akram",
    fullName: "Saad Akram",
    email: "saad.akram@example.com",
    phone: "+92 333 512 6640",
    address: "House 7, Street 24, Sector F-7/2, Islamabad, Pakistan",
    preferredDealership: "Islamabad Motors",
    membershipTier: "VIP Member",
    memberSince: "2021",
    notes: "Collector focused on limited-production Porsche and McLaren models.",
    booking: { keyword: "911 GT3", date: "2027-02-16", time: "11:30 AM", status: "Approved", notes: "Reviewing full PPF and service records." },
  },
  {
    profileKey: "customer-ayesha-khan",
    fullName: "Ayesha Khan",
    email: "ayesha.khan@example.com",
    phone: "+92 301 778 2310",
    address: "House 31, Phase 6, DHA, Lahore, Pakistan",
    preferredDealership: "Lahore Motors",
    membershipTier: "Valued Customer",
    memberSince: "2024",
    notes: "Prefers hybrid or refined luxury sedans with full dealer warranty.",
    booking: { keyword: "Phantom", date: "2027-02-20", time: "01:00 PM", status: "Pending", notes: "First showroom viewing appointment." },
  },
  {
    profileKey: "customer-kamran-hayat",
    fullName: "Kamran Hayat",
    email: "kamran.hayat@example.com",
    phone: "+92 312 609 3348",
    address: "28-A, D-Ground, Peoples Colony, Faisalabad, Pakistan",
    preferredDealership: "Faisalabad Motors",
    membershipTier: "Gold Member",
    memberSince: "2023",
    notes: "Enjoys mid-engine supercars and enclosed home delivery.",
    booking: { keyword: "Flying Spur", date: "2027-02-24", time: "04:00 PM", status: "Approved", notes: "Evaluating hybrid range for city commuting." },
  },
  {
    profileKey: "customer-nadia-farooq",
    fullName: "Nadia Farooq",
    email: "nadia.farooq@example.com",
    phone: "+92 345 901 2753",
    address: "House 14, Street 5, Bahria Town Phase 7, Rawalpindi, Pakistan",
    preferredDealership: "Rawalpindi Motors",
    membershipTier: "Valued Customer",
    memberSince: "2025",
    notes: "Interested in AMG performance coupes and extended warranties.",
    booking: { keyword: "GT R Gold", date: "2027-01-27", time: "09:30 AM", status: "Completed", notes: "Completed morning viewing and test drive." },
  },
  {
    profileKey: "customer-omar-sheikh",
    fullName: "Omar Sheikh",
    email: "omar.sheikh@example.com",
    phone: "+92 322 774 5812",
    address: "Apartment 904, Emaar Crescent Bay, DHA Phase 8, Karachi, Pakistan",
    preferredDealership: "Karachi Motors",
    membershipTier: "Gold Member",
    memberSince: "2022",
    notes: "Frequent buyer requesting advance alerts on new Aston Martin arrivals.",
    booking: { keyword: "GLS 600", date: "2027-02-28", time: "05:15 PM", status: "Pending", notes: "Comparing rear executive lounge options." },
  },
  {
    profileKey: "customer-mariam-javed",
    fullName: "Mariam Javed",
    email: "mariam.javed@example.com",
    phone: "+92 304 338 9104",
    address: "House 52, Sector F-10/3, Islamabad, Pakistan",
    preferredDealership: "Islamabad Motors",
    membershipTier: "VIP Member",
    memberSince: "2023",
    notes: "Prefers private weekday consultations and bespoke exterior finishes.",
    booking: { keyword: "Ghost", date: "2027-01-22", time: "11:30 AM", status: "Completed", notes: "Completed private viewing at Rawalpindi/Islamabad." },
  },
];

async function seedDatabase() {
  const dashboardOnly = process.argv.includes("--dashboard-only");
  const reviewsOnly = process.argv.includes("--reviews-only");
  const customersOnly = process.argv.includes("--customers-only");

  try {
    await connectDB();

    let cars = [];
    if (dashboardOnly || reviewsOnly || customersOnly) {
      cars = await Car.find({}).sort({ featured: -1, createdAt: 1 });
      if (cars.length === 0) {
        throw new Error(
          "No vehicles found in database. Run `npm run seed` first to insert missing cars."
        );
      }
    } else {
      let insertedCarsCount = 0;
      for (const carData of SEED_CARS) {
        const existing = await Car.findOne({
          brand: carData.brand,
          model: carData.model,
          year: carData.year,
        });
        if (!existing) {
          await Car.create(carData);
          insertedCarsCount += 1;
        }
      }
      cars = await Car.find({}).sort({ featured: -1, createdAt: 1 });

      let insertedContactsCount = 0;
      for (const contactData of SEED_CONTACTS) {
        const existing = await Contact.findOne({
          email: contactData.email.toLowerCase(),
          subject: contactData.subject,
        });
        if (!existing) {
          await Contact.create(contactData);
          insertedContactsCount += 1;
        }
      }

      console.log(
        `Cars: inserted ${insertedCarsCount} new record(s), preserved ${cars.length - insertedCarsCount} existing.`
      );
      console.log(
        `Contacts: inserted ${insertedContactsCount} new record(s) (existing records untouched).`
      );
    }

    if (!reviewsOnly && !customersOnly) {
      // Insert default customer only if missing (never overwrite existing profile)
      let customer = await Customer.findOne({ profileKey: SEED_CUSTOMER.profileKey });
      if (!customer) {
        customer = await Customer.create(SEED_CUSTOMER);
        console.log(`Customer: created default profile (${customer.fullName}).`);
      } else {
        console.log(
          `Customer: existing profile (${customer.fullName}) already present — left untouched.`
        );
      }

      // Insert only missing demo bookings (never delete or overwrite existing bookings)
      const bookingDocs = buildSeedBookings(cars, customer);
      let insertedBookingsCount = 0;
      let skippedBookingsCount = 0;

      for (const doc of bookingDocs) {
        const existing = await Booking.findOne({
          car: doc.car,
          customerEmail: doc.customerEmail.toLowerCase(),
          date: doc.date,
          time: doc.time,
        });
        if (!existing) {
          await Booking.create(doc);
          insertedBookingsCount += 1;
        } else {
          skippedBookingsCount += 1;
        }
      }

      console.log(
        `Bookings: inserted ${insertedBookingsCount} new record(s), skipped ${skippedBookingsCount} existing.`
      );
    }

    // Insert additional realistic customer profiles + matching bookings (idempotent)
    if (!reviewsOnly) {
      const findCarByKeyword = (keyword) =>
        cars.find((car) => `${car.brand} ${car.model}`.toLowerCase().includes(keyword.toLowerCase())) ||
        cars[0];

      let insertedCustomers = 0;
      let skippedCustomers = 0;
      let insertedCustomerBookings = 0;

      for (const entry of SEED_ADDITIONAL_CUSTOMERS) {
        const { booking: bookingSpec, ...profileData } = entry;
        let existingCustomer = await Customer.findOne({
          $or: [
            { profileKey: profileData.profileKey },
            { email: profileData.email.toLowerCase() },
          ],
        });

        if (!existingCustomer) {
          existingCustomer = await Customer.create(profileData);
          insertedCustomers += 1;
        } else {
          skippedCustomers += 1;
        }

        if (bookingSpec) {
          const car = findCarByKeyword(bookingSpec.keyword);
          if (car) {
            const existingBooking = await Booking.findOne({
              car: car._id,
              customerEmail: profileData.email.toLowerCase(),
              date: bookingSpec.date,
              time: bookingSpec.time,
            });
            if (!existingBooking) {
              await Booking.create({
                car: car._id,
                dealership: car.location || profileData.preferredDealership,
                customerName: profileData.fullName,
                customerEmail: profileData.email,
                customerPhone: profileData.phone,
                date: bookingSpec.date,
                time: bookingSpec.time,
                status: bookingSpec.status,
                notes: bookingSpec.notes,
              });
              insertedCustomerBookings += 1;
            }
          }
        }
      }

      console.log(
        `Additional Customers: inserted ${insertedCustomers} new profile(s), skipped ${skippedCustomers} existing; inserted ${insertedCustomerBookings} booking(s).`
      );
    }

    // Insert only missing demo reviews (never delete or overwrite existing reviews)
    if (!dashboardOnly && !customersOnly) {
      const reviewDocs = buildSeedReviews(cars);
      let insertedReviewsCount = 0;
      let skippedReviewsCount = 0;

      for (const doc of reviewDocs) {
        const existing = await Review.findOne({
          car: doc.car,
          customerEmail: doc.customerEmail.toLowerCase(),
          title: doc.title,
        });
        if (!existing) {
          await Review.create(doc);
          insertedReviewsCount += 1;
        } else {
          skippedReviewsCount += 1;
        }
      }

      console.log(
        `Reviews: inserted ${insertedReviewsCount} new record(s), skipped ${skippedReviewsCount} existing.`
      );
    }
  } catch (error) {
    console.error("Seed failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
}

seedDatabase();
