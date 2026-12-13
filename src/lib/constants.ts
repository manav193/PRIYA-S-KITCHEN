import type { MenuCategory, SeatingZone } from "@/types/database";

export const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/menu", label: "Menu" },
  { href: "/book-table", label: "Book a Table" },
  { href: "/gallery", label: "Gallery" },
  { href: "/reviews", label: "Reviews" },
  { href: "/track-order", label: "Track Order" },
] as const;

/** Official menu card taglines for each category. */
export const CATEGORY_NOTES: Record<MenuCategory, string> = {
  Starters: "Small bites, big happiness — Veg & Non-Veg starters in Single and Full portions.",
  "Special Starters": "Our signatures, a class apart — tawa fish, Andhra vepudu prawns & Mutton Ghee Roast.",
  Biryanis: "Bold flavours, timeless favourites — served in Single, Full and Family packs.",
  Pulaos: "Subtle spices, extraordinary taste — Gongura, Ghee Roast & bone-broth pulavs.",
  "Veg Curries": "Homely taste, always comforting — Dal Tadka to rich Butter Paneer Masala.",
  "Non-Veg Curries": "Rich gravies, unforgettable taste — Telangana, Gongura, Kadai & boneless makhani.",
  "Fried Rice": "Simple ingredients, bold flavours — high-flame Indo-Chinese wok fried rice.",
  Noodles: "Slurp, savour, repeat — smoky street-wok Veg, Egg, Chicken & Prawns noodles.",
  "Rice Items": "Simple comforts, always special — Jeera Rice, Sambar Rice & cool Curd Rice.",
  Rotis: "Soft, fresh, always a good choice — tawa Chapathi and paper-thin Rumali Roti.",
};

export const CATERING_BANNER_TEXT =
  "Catering Available for Parties, Functions, Office & Bulk Orders";

/** Reservation slots matching official Lunch (12:00–16:00) & Dinner (19:00–23:59) shifts. */
export const RESERVATION_SLOTS = {
  Lunch: ["12:00", "12:30", "13:00", "13:30", "14:00", "14:30", "15:00", "15:30"],
  Dinner: ["19:00", "19:30", "20:00", "20:30", "21:00", "21:30", "22:00", "22:30", "23:00"],
} as const;

export const ALL_RESERVATION_SLOTS: string[] = [
  ...RESERVATION_SLOTS.Lunch,
  ...RESERVATION_SLOTS.Dinner,
];

export const MAX_ONLINE_GUESTS = 12;
export const RESERVATION_WINDOW_DAYS = 60;

export const SEATING_ZONE_DETAILS: Record<SeatingZone, { note: string }> = {
  "Main Dining": { note: "Air-conditioned family dining hall, Dilsukhnagar" },
  Rooftop: { note: "Open-air evening tables for groups" },
  "Private Lounge": { note: "Reserved enclosure for 6–14 guests & office lunches" },
};

export const KITCHEN_NOTE_PRESETS = [
  "Less spicy",
  "Extra spicy",
  "Less oil",
  "Extra raita & salan",
  "No onion garnish",
] as const;

export const CART_STORAGE_KEY = "pk_cart_v2";
export const COUPON_STORAGE_KEY = "pk_coupon_v2";
export const ADMIN_STORE_STORAGE_KEY = "pk_admin_store_v2";
export const DEMO_AUTH_COOKIE = "pk_admin_demo";
