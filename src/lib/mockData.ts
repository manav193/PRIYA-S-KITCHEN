/**
 * Official Fallback Data Layer — Priya's Kitchen (By SBT - Sri Balaji Tiffins 1989),
 * Dilsukhnagar, Hyderabad - 500036.
 *
 * Mirrors `supabase/seed.sql` 1:1 (including deterministic UUIDs) so the
 * storefront and `/admin` dashboard work identically before and after
 * `.env.local` Supabase keys are added.
 */
import type {
  Coupon,
  GalleryImage,
  MenuCategory,
  MenuItem,
  MenuVariant,
  Order,
  Reservation,
  RestaurantTable,
  Review,
  Settings,
  SpiceLevel,
} from "@/types/database";

const u = (photoId: string, w = 1200) =>
  `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=${w}&q=80`;

/* Verified Unsplash food & hospitality photography */
export const PHOTO = {
  // Biryanis & Pulaos
  dumBiryaniBrass: u("photo-1563379091339-03b21ab4a4f8"),
  fryPieceBiryani: u("photo-1589302168068-964664d93dc0"),
  lollipopBiryani: u("photo-1631515243349-e0cb75fb8d3a"),
  vegHandiBiryani: u("photo-1642821373181-696a54913e93"),
  familyBiryani: u("photo-1633945274405-b6c8069047b0"),
  spicePulao: u("photo-1599043513900-ed6fe01d3833"),
  gheeRoastPulao: u("photo-1645177628172-a94c1f96e6db"),
  darkMuttonPulao: u("photo-1630851840633-f96999247032"),

  // Starters & Special Starters
  paneer65: u("photo-1567188040759-fb8a883dc6d8"),
  chilliTossed: u("photo-1628294895950-9805252327bc"),
  chicken65: u("photo-1617692855027-33b14f061079"),
  kebabGrill: u("photo-1599487488170-d11ec9c172f0"),
  crispyLollipop: u("photo-1610057099443-fde8c4d50f91"),
  pepperChicken: u("photo-1602253057119-44d745d9b860"),
  fishStarter: u("photo-1601314002592-b8734bca6604"),
  prawnsStarter: u("photo-1559847844-5315695dadae"),
  muttonGheeRoast: u("photo-1606843046080-45bf7a23c39f"),

  // Curries
  dalTadka: u("photo-1626500155537-93690c24099e"),
  butterPaneer: u("photo-1631452180519-c014fe946bc7"),
  paneerCurry: u("photo-1588166524941-3bf61a9c41db"),
  mixVegCurry: u("photo-1596797038530-2c107229654b"),
  butterChicken: u("photo-1565557623262-b51c2513a641"),
  kadaiChicken: u("photo-1606471191009-63994c53433b"),
  telanganaChicken: u("photo-1631292784640-2b24be784d5d"),
  gonguraCurry: u("photo-1589647363585-f4a7d3877b10"),
  eggCurry: u("photo-1574653853027-5382a3d23a15"),
  dryFryMasala: u("photo-1505253758473-96b7015fcd40"),
  muttonCurry: u("photo-1534939561126-855b8675edd7"),

  // Fried Rice, Noodles, Rice Items, Rotis
  vegFriedRice: u("photo-1603133872878-684f208fb84b"),
  wokFriedRice: u("photo-1630409346824-4f0e7b080087"),
  prawnsFriedRice: u("photo-1512058564366-18510be2db19"),
  wokNoodles: u("photo-1645696329525-8ec3bee460a9"),
  garlicNoodles: u("photo-1645112411341-6c4fd023714a"),
  schezwanNoodles: u("photo-1617093727343-374698b1b08d"),
  chapathi: u("photo-1613292443284-8d10ef9383fe"),
  rumaliRoti: u("photo-1567337710282-00832b415979"),
  steamedRice: u("photo-1516684732162-798a0062be99"),
  sambarRice: u("photo-1593560704563-f176a2eb61db"),
  southThali: u("photo-1626777552726-4a6b54c97e46"),
} as const;

export const brandImages = {
  heroDish: u("photo-1563379091339-03b21ab4a4f8", 1600),
  heroInterior: u("photo-1517248135467-4c7edcad34c4", 1000),
  chefFire: u("photo-1600565193348-f74bd3c7ccdf", 1000),
  kitchenPass: u("photo-1428515613728-6b4607e44363", 1000),
  thali: u("photo-1626777552726-4a6b54c97e46", 1000),
  privateDining: u("photo-1550966871-3ed3cdb5ed0c", 1200),
  rooftop: u("photo-1559339352-11d035aa65de", 1200),
  menuHeader: u("photo-1585937421612-70a008356fbe", 1600),
  reviewsHeader: u("photo-1528605248644-14dd04022da1", 1600),
} as const;

export const mockSettings: Settings = {
  id: 1,
  restaurant_name: "Priya's Kitchen",
  tagline: "By SBT - Sri Balaji Tiffins 1989 • Tasty • Fresh • Hygienic",
  address: "Dilsukhnagar, Hyderabad - 500036",
  phone: "+91 97051 55996",
  email: "orders@priyaskitchen.in",
  lat: 17.3688,
  lng: 78.5247,
  opening_time: "12:00",
  closing_time: "23:59",
  lunch_open: "12:00",
  lunch_close: "16:00",
  dinner_open: "19:00",
  dinner_close: "23:59",
  order_cutoff_mins: 30,
  is_online_open: true,
  free_delivery_above: 499,
  max_delivery_radius_km: 8,
  delivery_slabs: [
    { min_km: 0, max_km: 3, fee: 0, min_order: 299 },
    { min_km: 3, max_km: 6, fee: 40, min_order: 199 },
    { min_km: 6, max_km: 8, fee: 60, min_order: 199 },
  ],
  gst_percent: 5,
  packaging_fee: 20,
  gstin: "36AAHFP4821K1Z1",
  fssai_no: "13624011000891",
  instagram_url: "https://instagram.com/priyaskitchen_one",
  google_review_url:
    "https://www.google.com/maps/search/?api=1&query=Priya%27s+Kitchen+Dilsukhnagar+Hyderabad",
  google_maps_embed_url:
    "https://maps.google.com/maps?q=17.3688,78.5247&z=15&output=embed",
};

export const mockCoupons: Coupon[] = [
  {
    id: "d4000000-0000-4000-8000-000000000001",
    code: "PRIYA15",
    description: "15% off up to ₹120 on orders above ₹399",
    discount_type: "percentage",
    discount_value: 15,
    max_discount: 120,
    min_order_amount: 399,
    valid_until: null,
    usage_limit: null,
    used_count: 18,
    show_in_cart: true,
    is_active: true,
    created_at: "2026-01-15T10:00:00+05:30",
  },
  {
    id: "d4000000-0000-4000-8000-000000000002",
    code: "FAMILY100",
    description: "Flat ₹100 off on Family Packs & orders above ₹699",
    discount_type: "flat",
    discount_value: 100,
    max_discount: null,
    min_order_amount: 699,
    valid_until: null,
    usage_limit: null,
    used_count: 11,
    show_in_cart: true,
    is_active: true,
    created_at: "2026-01-15T10:00:00+05:30",
  },
];

/* ------------------------------------------------------------------ */
/* Helpers to construct the official Priya's Kitchen menu catalog     */
/* ------------------------------------------------------------------ */

const id = (n: number) => `a1000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const created = "2026-01-15T10:00:00+05:30";

const vSingle = (price: number): MenuVariant[] => [{ label: "Single", price }];
const vStd = (price: number): MenuVariant[] => [{ label: "Standard", price }];
const vSF = (single: number, full: number): MenuVariant[] => [
  { label: "Single", price: single },
  { label: "Full", price: full },
];
const vSFF = (single: number, full: number, family: number): MenuVariant[] => [
  { label: "Single", price: single },
  { label: "Full", price: full },
  { label: "Family", price: family },
];

function dish(
  num: number,
  name: string,
  category: MenuCategory,
  is_veg: boolean,
  variants: MenuVariant[],
  spice_level: SpiceLevel,
  image_url: string,
  description: string,
  is_bestseller = false,
): MenuItem {
  return {
    id: id(num),
    name,
    description,
    price: variants[0]?.price ?? 0,
    variants,
    category,
    is_veg,
    is_bestseller,
    spice_level,
    image_url,
    is_available: true,
    created_at: created,
  };
}

export const mockMenuItems: MenuItem[] = [
  /* ================================================================ */
  /* 1. Starters — Veg & Non-Veg (Single / Full)                      */
  /* ================================================================ */
  dish(1, "Veg Manchurian", "Starters", true, vSF(120, 230), "medium", PHOTO.chilliTossed,
    "Crisp garden-vegetable dumplings wok-tossed in house soy, garlic, ginger and spring onion glaze."),
  dish(2, "Paneer 65", "Starters", true, vSF(180, 340), "spicy", PHOTO.paneer65,
    "Hyderabadi-style spiced malai paneer cubes tempered with curry leaves, green chillies and yoghurt."),
  dish(3, "Chilli Mushroom", "Starters", true, vSF(180, 340), "spicy", PHOTO.chilliTossed,
    "Button mushrooms flash-fried crisp and tossed with capsicum, shallots and crushed black pepper."),
  dish(4, "Egg Manchuria", "Starters", false, vSF(160, 300), "medium", PHOTO.chilliTossed,
    "Golden-battered boiled egg wedges tossed in tangy Indo-Chinese garlic Manchurian sauce."),
  dish(5, "Chicken 65", "Starters", false, vSF(180, 340), "spicy", PHOTO.chicken65,
    "Classic Dilsukhnagar favourite — succulent chicken morsels fried crisp and tempered with curry leaves & chillies.", true),
  dish(6, "Chicken Manchuria", "Starters", false, vSF(180, 340), "medium", PHOTO.chilliTossed,
    "Juicy chicken bites glazed in dark garlic-soy reduction with scallions and bell peppers."),
  dish(7, "Chilli Chicken", "Starters", false, vSF(180, 340), "spicy", PHOTO.pepperChicken,
    "Wok-seared chicken tossed over high flame with slit green chillies, diced onions and capsicum."),
  dish(8, "Chicken Lollipop (4 / 8 Pcs)", "Starters", false, vSF(200, 380), "medium", PHOTO.crispyLollipop,
    "Frenched chicken wingettes marinated in ginger-garlic chilli paste — 4 pcs (Single) or 8 pcs (Full)."),
  dish(9, "Apollo Fish", "Starters", false, vSF(220, 420), "spicy", PHOTO.fishStarter,
    "Hyderabadi banquet classic — boneless fish fillets tossed in spiced yoghurt, garlic and crisp curry leaves.", true),
  dish(10, "Chilli Prawns", "Starters", false, vSF(260, 480), "spicy", PHOTO.prawnsStarter,
    "Fresh prawns wok-tossed in fiery chilli-garlic sauce with crunchy bell peppers and spring greens."),

  /* ================================================================ */
  /* 2. Special Starters ("Our Signatures. A Class Apart.")           */
  /* ================================================================ */
  dish(11, "Crispy Veg", "Special Starters", true, vStd(200), "medium", PHOTO.paneer65,
    "Assorted seasonal vegetables fried light and crisp, finished with roasted garlic and cracked pepper."),
  dish(12, "Pepper Mushroom", "Special Starters", true, vStd(220), "spicy", PHOTO.chilliTossed,
    "Whole mushrooms sautéed with freshly pounded Tellicherry black pepper, curry leaves and shallots."),
  dish(13, "Pepper Chicken", "Special Starters", false, vStd(240), "spicy", PHOTO.pepperChicken,
    "Boneless chicken dry-roasted with crushed black peppercorns, fennel, garlic and curry leaves."),
  dish(14, "Crispy Chicken", "Special Starters", false, vStd(300), "medium", PHOTO.crispyLollipop,
    "Thin chicken strips fried golden and tossed in a sweet-spicy garlic sesame glaze."),
  dish(15, "Fish Fry", "Special Starters", false, vStd(350), "spicy", PHOTO.fishStarter,
    "Marinated fish fillets shallow-seared on the tawa with red chilli, turmeric, coriander and lime."),
  dish(16, "Vepudu Prawns", "Special Starters", false, vStd(400), "spicy", PHOTO.prawnsStarter,
    "Coastal Andhra royyala vepudu — prawns slow-roasted in caramelized onion, curry leaf and chilli masala."),
  dish(17, "Mutton Ghee Roast", "Special Starters", false, vStd(450), "spicy", PHOTO.muttonGheeRoast,
    "Tender goat morsels slow-roasted in pure cow ghee with stone-ground Kundapur red chilli & spice paste.", true),

  /* ================================================================ */
  /* 3. Biryanis — Veg & Non-Veg (Single / Full / Family)             */
  /* ================================================================ */
  dish(18, "Veg Biryani", "Biryanis", true, vSFF(140, 260, 500), "medium", PHOTO.vegHandiBiryani,
    "Aged basmati rice and seasonal vegetables layered with saffron, mint and fried onions on dum. Served with raita & mirchi ka salan."),
  dish(19, "Mushroom Biryani", "Biryanis", true, vSFF(180, 340, 680), "medium", PHOTO.vegHandiBiryani,
    "Spiced button mushrooms and fragrant long-grain basmati slow-cooked on dum with fresh herbs."),
  dish(20, "Paneer Biryani", "Biryanis", true, vSFF(180, 340, 680), "medium", PHOTO.vegHandiBiryani,
    "Golden-seared malai paneer cubes layered with saffron basmati, caramelized onions and pudina."),
  dish(21, "Kaju Paneer Biryani", "Biryanis", true, vSFF(200, 380, 740), "mild", PHOTO.familyBiryani,
    "Rich celebratory dum biryani studded with ghee-roasted whole cashews and soft malai paneer.", true),
  dish(22, "Egg Biryani", "Biryanis", false, vSFF(150, 280, 550), "medium", PHOTO.dumBiryaniBrass,
    "Masala-seared boiled eggs nestled in aromatic Hyderabadi dum basmati with salan and raita."),
  dish(23, "Chicken Dum Biryani", "Biryanis", false, vSFF(160, 300, 600), "spicy", PHOTO.dumBiryaniBrass,
    "Our signature Hyderabadi kacchi dum biryani — marinated chicken and saffron basmati slow-cooked in a sealed handi.", true),
  dish(24, "Chicken Fry Piece Biryani", "Biryanis", false, vSFF(180, 340, 680), "spicy", PHOTO.fryPieceBiryani,
    "Fragrant dum biryani rice crowned with spicy Andhra-style ghee-fried chicken pieces.", true),
  dish(25, "Chicken 65 Biryani", "Biryanis", false, vSFF(220, 420, 840), "spicy", PHOTO.fryPieceBiryani,
    "Aromatic basmati biryani topped generously with crisp, curry-leaf tempered Chicken 65."),
  dish(26, "Chicken Lollipop Biryani", "Biryanis", false, vSFF(220, 420, 840), "spicy", PHOTO.lollipopBiryani,
    "Hyderabadi dum biryani rice served with juicy masala-glazed chicken lollipops."),
  dish(27, "Boneless Chicken Fry Piece Biryani", "Biryanis", false, vSFF(220, 420, 840), "spicy", PHOTO.fryPieceBiryani,
    "All-meat boneless chicken fry pieces tossed in pepper-chilli roast masala over saffron dum rice."),
  dish(28, "Fish Biryani", "Biryanis", false, vSFF(220, 420, 840), "medium", PHOTO.dumBiryaniBrass,
    "Spice-seared boneless fish fillets layered with herb-scented basmati rice, mint and lemon."),
  dish(29, "Prawns Biryani", "Biryanis", false, vSFF(250, 480, 940), "spicy", PHOTO.fryPieceBiryani,
    "Coastal masala prawns layered with aged saffron basmati and slow-steamed on dum."),
  dish(30, "Mutton Fry Piece Biryani", "Biryanis", false, vSFF(300, 580, 1160), "spicy", PHOTO.lollipopBiryani,
    "Succulent slow-cooked mutton roasted in Telangana spices, served atop rich ghee-kissed dum biryani.", true),

  /* ================================================================ */
  /* 4. Pulaos — Veg & Non-Veg (Single / Full / Family)               */
  /* ================================================================ */
  dish(31, "Veg Pulao", "Pulaos", true, vSFF(160, 300, 580), "mild", PHOTO.spicePulao,
    "Fragrant basmati rice cooked in vegetable stock with whole green cardamom, cloves, bay leaf and garden vegetables."),
  dish(32, "Veg Gongura Pulav", "Pulaos", true, vSFF(180, 340, 680), "spicy", PHOTO.darkMuttonPulao,
    "Tangy Andhra sorrel-leaf (gongura) masala folded through ghee-scented vegetable pulav."),
  dish(33, "Mushroom Pulao", "Pulaos", true, vSFF(180, 340, 680), "medium", PHOTO.spicePulao,
    "Fresh button mushrooms and aromatic whole spices simmered together with aged basmati."),
  dish(34, "Paneer Pulao", "Pulaos", true, vSFF(200, 380, 740), "mild", PHOTO.spicePulao,
    "Soft paneer cubes and green peas cooked gently with ghee-tempered basmati rice."),
  dish(35, "Kaju Paneer Pulao", "Pulaos", true, vSFF(220, 420, 820), "mild", PHOTO.gheeRoastPulao,
    "Golden roasted cashews and malai paneer folded into delicately spiced ghee pulao."),
  dish(36, "Kaju Paneer Ghee Roast Pulao", "Pulaos", true, vSFF(240, 460, 900), "spicy", PHOTO.gheeRoastPulao,
    "Fiery ghee-roast masala coated paneer and crunchy cashews over aromatic pulav rice."),
  dish(37, "Mix Veg Pulav", "Pulaos", true, vSFF(240, 460, 900), "medium", PHOTO.familyBiryani,
    "Hearty medley of paneer, mushrooms, cashews and garden vegetables in house spice pulav."),
  dish(38, "Chicken Pulao", "Pulaos", false, vSFF(200, 380, 740), "medium", PHOTO.gheeRoastPulao,
    "Country-style chicken pulao simmered directly in bone broth so every grain absorbs deep flavour."),
  dish(39, "Gongura Chicken Pulao", "Pulaos", false, vSFF(220, 420, 840), "spicy", PHOTO.darkMuttonPulao,
    "Signature Andhra gongura-braised chicken folded through fragrant green-chilli and ghee pulav."),
  dish(40, "Prawns Pulao", "Pulaos", false, vSFF(280, 540, 1080), "spicy", PHOTO.gheeRoastPulao,
    "Juicy coastal prawns simmered with coconut-milk aromatics, curry leaves and long-grain rice."),
  dish(41, "Mutton Pulao", "Pulaos", false, vSFF(320, 620, 1220), "medium", PHOTO.darkMuttonPulao,
    "Bone-in tender mutton slow-simmered in aromatic yakhni stock with aged basmati."),
  dish(42, "Mutton Ghee Roast Pulao", "Pulaos", false, vSFF(350, 680, 1350), "spicy", PHOTO.muttonGheeRoast,
    "House showstopper — pure ghee-roasted spicy mutton layered over rich aromatic pulav.", true),
  dish(43, "Mix Non Veg Pulao", "Pulaos", false, vSFF(380, 740, 1450), "spicy", PHOTO.familyBiryani,
    "Grand feast pulav loaded with roasted chicken, mutton and coastal prawns."),

  /* ================================================================ */
  /* 5. Veg Curries (Single / Full)                                   */
  /* ================================================================ */
  dish(44, "Dal Tadka", "Veg Curries", true, vSF(140, 260), "mild", PHOTO.dalTadka,
    "Yellow toor and moong lentils tempered with ghee, cumin, roasted garlic and dried red chillies."),
  dish(45, "Mix Veg Curry", "Veg Curries", true, vSF(160, 300), "medium", PHOTO.mixVegCurry,
    "Seasonal vegetables simmered in a homestyle onion, tomato and cashew masala."),
  dish(46, "Mushroom Curry", "Veg Curries", true, vSF(200, 360), "medium", PHOTO.mixVegCurry,
    "Fresh mushrooms cooked in a spiced roasted-onion and coriander gravy."),
  dish(47, "Paneer Curry", "Veg Curries", true, vSF(200, 360), "medium", PHOTO.paneerCurry,
    "Soft cottage cheese cubes in a comforting homestyle tomato-onion masala."),
  dish(48, "Butter Paneer Masala", "Veg Curries", true, vSF(240, 440), "mild", PHOTO.butterPaneer,
    "Malai paneer simmered in velvety tomato, white butter, cream and kasuri methi gravy.", true),

  /* ================================================================ */
  /* 6. Non-Veg Curries (Single / Full)                               */
  /* ================================================================ */
  dish(49, "Egg Burji", "Non-Veg Curries", false, vSF(90, 160), "medium", PHOTO.dryFryMasala,
    "Farm eggs scrambled to order on the tawa with finely chopped onions, tomatoes, green chillies and coriander."),
  dish(50, "Egg Masala", "Non-Veg Curries", false, vSF(140, 260), "medium", PHOTO.eggCurry,
    "Boiled eggs simmered in a thick, spiced onion-tomato masala."),
  dish(51, "Egg Curry", "Non-Veg Curries", false, vSF(160, 300), "medium", PHOTO.eggCurry,
    "Homestyle Hyderabadi egg curry finished with roasted spices and fresh coriander."),
  dish(52, "Chicken Curry", "Non-Veg Curries", false, vSF(200, 360), "medium", PHOTO.telanganaChicken,
    "Classic homestyle chicken curry slow-cooked with freshly ground masala."),
  dish(53, "Telangana Chicken Curry", "Non-Veg Curries", false, vSF(240, 340), "spicy", PHOTO.telanganaChicken,
    "Fiery regional Telangana kodi kura — roasted dry coconut, poppy seed, red chillies and curry leaves."),
  dish(54, "Gongura Chicken Curry", "Non-Veg Curries", false, vSF(240, 440), "spicy", PHOTO.gonguraCurry,
    "Tender chicken braised with tangy red-stem gongura leaves, garlic and Guntur chillies."),
  dish(55, "Chicken Fry", "Non-Veg Curries", false, vSF(240, 440), "spicy", PHOTO.dryFryMasala,
    "Slow pan-roasted chicken coated in caramelized onion, black pepper and curry-leaf masala."),
  dish(56, "Butter Chicken Boneless", "Non-Veg Curries", false, vSF(260, 480), "mild", PHOTO.butterChicken,
    "Boneless roasted chicken morsels in a silky tomato, cream and butter makhani gravy.", true),
  dish(57, "Kadai Chicken", "Non-Veg Curries", false, vSF(260, 480), "spicy", PHOTO.kadaiChicken,
    "Chicken tossed with bell peppers, tomatoes and coarsely pounded coriander & red chillies."),
  dish(58, "Prawns Curry", "Non-Veg Curries", false, vSF(300, 560), "spicy", PHOTO.prawnsStarter,
    "Coastal prawns simmered in a tangy tamarind, onion and curry-leaf masala."),
  dish(59, "Mutton Curry", "Non-Veg Curries", false, vSF(350, 660), "spicy", PHOTO.muttonCurry,
    "Bone-in goat meat slow-braised until fork-tender in a rich marrow and whole-spice gravy."),
  dish(60, "Gongura Mutton Curry", "Non-Veg Curries", false, vSF(380, 720), "spicy", PHOTO.gonguraCurry,
    "Prized Andhra delicacy — tender mutton slow-cooked with tart sorrel leaves and roasted garlic."),

  /* ================================================================ */
  /* 7. Fried Rice — Veg & Non-Veg (Single)                           */
  /* ================================================================ */
  dish(61, "Veg Fried Rice", "Fried Rice", true, vSingle(100), "mild", PHOTO.vegFriedRice,
    "Long-grain rice wok-tossed over high heat with finely diced carrots, beans, cabbage and spring onions."),
  dish(62, "Veg Manchurian Fried Rice", "Fried Rice", true, vSingle(140), "medium", PHOTO.wokFriedRice,
    "Wok-tossed vegetable fried rice folded with crisp Manchurian dumplings."),
  dish(63, "Mushroom Fried Rice", "Fried Rice", true, vSingle(140), "mild", PHOTO.vegFriedRice,
    "Fragrant wok fried rice tossed with golden-seared button mushrooms and scallions."),
  dish(64, "Paneer Fried Rice", "Fried Rice", true, vSingle(140), "medium", PHOTO.wokFriedRice,
    "Spiced paneer cubes, crunchy vegetables and rice tossed in light soy-garlic seasoning."),
  dish(65, "Chilli Garlic Veg Fried Rice", "Fried Rice", true, vSingle(160), "spicy", PHOTO.wokFriedRice,
    "Aromatic rice wok-fried with golden burnt garlic, crushed red chillies and crisp greens."),
  dish(66, "Mix Veg Fried Rice", "Fried Rice", true, vSingle(200), "medium", PHOTO.wokFriedRice,
    "Loaded fried rice with paneer, mushrooms, Manchurian bites and garden vegetables."),
  dish(67, "Egg Fried Rice", "Fried Rice", false, vSingle(120), "mild", PHOTO.vegFriedRice,
    "Classic street-wok fried rice with fluffy scrambled egg, white pepper and spring onion."),
  dish(68, "Chicken Fried Rice", "Fried Rice", false, vSingle(140), "medium", PHOTO.prawnsFriedRice,
    "Diced tender chicken, egg and crisp vegetables wok-tossed with aromatic rice."),
  dish(69, "Schezwan Chicken Fried Rice", "Fried Rice", false, vSingle(160), "spicy", PHOTO.prawnsFriedRice,
    "Fiery house Schezwan chilli paste tossed through chicken and egg fried rice."),
  dish(70, "Prawns Fried Rice", "Fried Rice", false, vSingle(200), "medium", PHOTO.prawnsFriedRice,
    "Juicy prawns seared with garlic and scallions, tossed through smoky wok fried rice."),
  dish(71, "Chilli Garlic Chicken Fried Rice", "Fried Rice", false, vSingle(180), "spicy", PHOTO.prawnsFriedRice,
    "High-flame chicken fried rice punched up with crisp browned garlic and red chillies."),
  dish(72, "Mix Non Veg Fried Rice", "Fried Rice", false, vSingle(250), "spicy", PHOTO.prawnsFriedRice,
    "Generous combination of chicken, prawns and egg wok-tossed with spiced rice."),

  /* ================================================================ */
  /* 8. Noodles — Veg & Non-Veg (Single)                              */
  /* ================================================================ */
  dish(73, "Veg Noodles", "Noodles", true, vSingle(100), "mild", PHOTO.wokNoodles,
    "Hakka-style noodles wok-tossed with julienned cabbage, carrots, capsicum and spring onions."),
  dish(74, "Veg Manchurian Noodles", "Noodles", true, vSingle(140), "medium", PHOTO.wokNoodles,
    "Smoky vegetable noodles topped with saucy crisp Veg Manchurian balls."),
  dish(75, "Mushroom Noodles", "Noodles", true, vSingle(140), "mild", PHOTO.garlicNoodles,
    "Wok-seared noodles with sliced button mushrooms, soy and cracked white pepper."),
  dish(76, "Paneer Noodles", "Noodles", true, vSingle(140), "medium", PHOTO.wokNoodles,
    "Soft paneer strips and crunchy vegetables tossed through smoky wok noodles."),
  dish(77, "Chilli Garlic Veg Noodles", "Noodles", true, vSingle(160), "spicy", PHOTO.schezwanNoodles,
    "Noodles tossed in fiery roasted-garlic and red-chilli oil with crisp vegetables."),
  dish(78, "Mix Veg Noodles", "Noodles", true, vSingle(200), "medium", PHOTO.wokNoodles,
    "Loaded noodles tossed with paneer, mushrooms, Manchurian bites and garden greens."),
  dish(79, "Egg Noodles", "Noodles", false, vSingle(120), "mild", PHOTO.garlicNoodles,
    "Wok-tossed noodles with ribboned egg, shredded vegetables and scallions."),
  dish(80, "Chicken Noodles", "Noodles", false, vSingle(140), "medium", PHOTO.wokNoodles,
    "Juicy chicken strips, egg and crisp julienned veggies tossed over a roaring wok."),
  dish(81, "Schezwan Chicken Noodles", "Noodles", false, vSingle(160), "spicy", PHOTO.schezwanNoodles,
    "Bold Schezwan peppercorn and red-chilli sauce tossed with chicken and egg noodles."),
  dish(82, "Prawns Noodles", "Noodles", false, vSingle(200), "medium", PHOTO.schezwanNoodles,
    "Seared coastal prawns and spring greens tossed through garlic-scented noodles."),
  dish(83, "Chilli Garlic Chicken Noodles", "Noodles", false, vSingle(180), "spicy", PHOTO.wokNoodles,
    "Smoky chicken noodles finished with crisp golden garlic chips and slit chillies."),
  dish(84, "Mix Non Veg Noodles", "Noodles", false, vSingle(250), "spicy", PHOTO.wokNoodles,
    "House special noodles loaded with chicken, prawns, egg and crunchy vegetables."),

  /* ================================================================ */
  /* 9. Rice Items ("Simple Comforts. Always Special.")               */
  /* ================================================================ */
  dish(85, "Jeera Rice", "Rice Items", true, vStd(120), "mild", PHOTO.steamedRice,
    "Fluffy basmati rice tempered in pure ghee with crackling cumin seeds and fresh coriander."),
  dish(86, "Sambar Rice", "Rice Items", true, vStd(140), "mild", PHOTO.sambarRice,
    "Comforting South Indian sambar sadam — rice and lentils slow-simmered with drumstick, shallots and ghee."),
  dish(87, "Chicken Sambar Rice", "Rice Items", false, vStd(180), "medium", PHOTO.southThali,
    "Hearty bowl of hot ghee sambar rice served with spicy pepper-roasted chicken pieces."),
  dish(88, "Curd Rice", "Rice Items", true, vStd(120), "mild", PHOTO.steamedRice,
    "Cool, creamy curd rice tempered with mustard seeds, curry leaves, ginger and pomegranate."),

  /* ================================================================ */
  /* 10. Rotis ("Soft. Fresh. Always a Good Choice.")                 */
  /* ================================================================ */
  dish(89, "Chapathi", "Rotis", true, vStd(12), "mild", PHOTO.chapathi,
    "Soft, homestyle whole-wheat tawa chapathi cooked fresh to order."),
  dish(90, "Rumali Roti", "Rotis", true, vStd(15), "mild", PHOTO.rumaliRoti,
    "Paper-thin, handkerchief-soft roti stretched by hand and baked on an inverted iron tawa."),
];

/* ------------------------------------------------------------------ */
/* Gallery                                                             */
/* ------------------------------------------------------------------ */

const g = (
  n: number,
  photoId: string,
  category: GalleryImage["category"],
  caption: string,
): GalleryImage => ({
  id: `b2000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  image_url: u(photoId, 1600),
  category,
  caption,
  created_at: created,
});

export const mockGallery: GalleryImage[] = [
  g(1, "photo-1517248135467-4c7edcad34c4", "ambiance", "Evening dinner service in our Dilsukhnagar dining room"),
  g(2, "photo-1563379091339-03b21ab4a4f8", "food", "Hyderabadi Chicken Dum Biryani, unsealed fresh from the handi"),
  g(3, "photo-1559339352-11d035aa65de", "ambiance", "Warm evening seating for families and groups"),
  g(4, "photo-1519671482749-fd09be7ccebf", "events", "Family celebration & bulk catering table"),
  g(5, "photo-1626777552726-4a6b54c97e46", "food", "South Indian homestyle comforts — carrying the SBT 1989 legacy"),
  g(6, "photo-1600565193348-f74bd3c7ccdf", "food", "High-flame wok & handi pass during dinner rush"),
  g(7, "photo-1550966871-3ed3cdb5ed0c", "ambiance", "Private Lounge reserved for family & office gatherings"),
  g(8, "photo-1589302168068-964664d93dc0", "food", "Chicken Fry Piece Biryani with mirchi ka salan & raita"),
  g(9, "photo-1511795409834-ef04bbd61622", "events", "Catering setup for functions & corporate lunches"),
  g(10, "photo-1590846406792-0adc7f938f1d", "ambiance", "Brass-lit interiors designed for unhurried meals"),
  g(11, "photo-1617692855027-33b14f061079", "food", "Crisp curry-leaf tempered Chicken 65"),
  g(12, "photo-1528605248644-14dd04022da1", "events", "Sunday family lunch over Family Pack Biryanis"),
];

/* ------------------------------------------------------------------ */
/* Sample Reservations (for `/admin/operations` preview)               */
/* ------------------------------------------------------------------ */

export const mockReservations: Reservation[] = [
  {
    id: "e5000000-0000-4000-8000-000000000001",
    customer_name: "Srinivas Reddy",
    phone: "+91 98480 44210",
    email: "srinivas.r@example.com",
    reservation_date: "2026-12-14",
    time_slot: "20:00",
    guests: 6,
    seating_zone: "Main Dining",
    special_requests: "Family dinner — 2 Mutton Fry Piece Biryani Family Packs pre-requested.",
    status: "pending",
    created_at: "2026-12-13T11:20:00+05:30",
  },
  {
    id: "e5000000-0000-4000-8000-000000000002",
    customer_name: "Harika Sharma",
    phone: "+91 99890 11223",
    email: null,
    reservation_date: "2026-12-14",
    time_slot: "13:00",
    guests: 4,
    seating_zone: "Main Dining",
    special_requests: "Less spicy Veg Pulao for kids.",
    status: "confirmed",
    created_at: "2026-12-12T18:45:00+05:30",
  },
  {
    id: "e5000000-0000-4000-8000-000000000003",
    customer_name: "Prashanth Tech Labs",
    phone: "+91 97012 88900",
    email: "admin@prashanthtech.in",
    reservation_date: "2026-12-16",
    time_slot: "19:30",
    guests: 12,
    seating_zone: "Private Lounge",
    special_requests: "Team dinner + enquiry for 45-person office catering next Friday.",
    status: "pending",
    created_at: "2026-12-13T14:10:00+05:30",
  },
];

/* ------------------------------------------------------------------ */
/* Guest Reviews                                                       */
/* ------------------------------------------------------------------ */

const r = (
  n: number,
  customer_name: string,
  rating: number,
  comment: string,
  created_at: string,
  is_approved = true,
): Review => ({
  id: `c3000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  customer_name,
  rating,
  comment,
  is_approved,
  created_at,
});

export const mockReviews: Review[] = [
  r(1, "Karthik Goud", 5, "Best Chicken Fry Piece Biryani in Dilsukhnagar! You can taste the SBT 1989 quality — zero excess oil, super fresh masala, and the Family Pack easily fed four of us.", "2026-11-28T21:10:00+05:30"),
  r(2, "Swathi Reddy", 5, "Ordered Mutton Ghee Roast Pulao and Apollo Fish for Sunday lunch. Arrived piping hot with generous raita and salan. Hygienic packaging and honest pricing.", "2026-11-22T14:32:00+05:30"),
  r(3, "Naveen Kumar", 5, "Gongura Mutton Curry with hot Rumali Rotis here is unbeatable. Proper Andhra tang and spice without feeling heavy.", "2026-11-15T22:05:00+05:30"),
  r(4, "Lakshmi Prasanna", 5, "Booked catering for our daughter's birthday function (60 guests) — Kaju Paneer Biryani, Butter Paneer Masala and Crispy Veg were praised by every guest.", "2026-11-09T23:18:00+05:30"),
  r(5, "Syed Imran", 4, "Chicken 65 and Schezwan Chicken Noodles are spot-on. Evening rush around 8:30 PM gets busy, so ordering directly online saves time.", "2026-10-30T20:41:00+05:30"),
  r(6, "Rohith Varma", 5, "Single-portion biryanis at ₹160–₹180 have great quantity and real flavour. Sambar Rice and Curd Rice are pure homestyle comfort.", "2026-10-21T21:55:00+05:30"),
  r(7, "Anusha Rao", 5, "Tried Kaju Paneer Ghee Roast Pulao — fragrant, rich and super hygienic kitchen standards. Our go-to family restaurant in Dilsukhnagar.", "2026-10-12T13:20:00+05:30"),
  r(8, "Mahesh Babu K.", 4, "Awaiting moderation — loved the Telangana Chicken Curry and Chapathi combo last night!", "2026-12-12T22:00:00+05:30", false),
];

/* ------------------------------------------------------------------ */
/* Official 8 Floor Tables & Sample POS Orders (Phase 3)               */
/* ------------------------------------------------------------------ */

const RUNNING_ORDER_ID = "07000000-0000-4000-8000-000000000001";
const SETTLED_ORDER_1_ID = "07000000-0000-4000-8000-000000000002";
const SETTLED_ORDER_2_ID = "07000000-0000-4000-8000-000000000003";
const ONLINE_TRACK_ORDER_ID = "07000000-0000-4000-8000-000000000004";

export const mockTables: RestaurantTable[] = [
  {
    id: "f6000000-0000-4000-8000-000000000001",
    table_name: "Table 1",
    capacity: 2,
    zone: "Main Dining",
    status: "available",
    current_order_id: null,
    occupied_since: null,
    created_at: created,
  },
  {
    id: "f6000000-0000-4000-8000-000000000002",
    table_name: "Table 2",
    capacity: 2,
    zone: "Main Dining",
    status: "available",
    current_order_id: null,
    occupied_since: null,
    created_at: created,
  },
  {
    id: "f6000000-0000-4000-8000-000000000003",
    table_name: "Table 3",
    capacity: 4,
    zone: "Main Dining",
    status: "occupied",
    current_order_id: RUNNING_ORDER_ID,
    occupied_since: new Date(Date.now() - 24 * 60_000).toISOString(),
    created_at: created,
  },
  {
    id: "f6000000-0000-4000-8000-000000000004",
    table_name: "Table 4",
    capacity: 4,
    zone: "Main Dining",
    status: "available",
    current_order_id: null,
    occupied_since: null,
    created_at: created,
  },
  {
    id: "f6000000-0000-4000-8000-000000000005",
    table_name: "Table 5",
    capacity: 4,
    zone: "Main Dining",
    status: "available",
    current_order_id: null,
    occupied_since: null,
    created_at: created,
  },
  {
    id: "f6000000-0000-4000-8000-000000000006",
    table_name: "Table 6",
    capacity: 6,
    zone: "Main Dining",
    status: "available",
    current_order_id: null,
    occupied_since: null,
    created_at: created,
  },
  {
    id: "f6000000-0000-4000-8000-000000000007",
    table_name: "Family AC 1",
    capacity: 6,
    zone: "AC Family Lounge",
    status: "available",
    current_order_id: null,
    occupied_since: null,
    created_at: created,
  },
  {
    id: "f6000000-0000-4000-8000-000000000008",
    table_name: "Family AC 2",
    capacity: 8,
    zone: "AC Family Lounge",
    status: "available",
    current_order_id: null,
    occupied_since: null,
    created_at: created,
  },
];

export const mockOrders: Order[] = [
  {
    id: RUNNING_ORDER_ID,
    order_number: "PK261213-1003",
    order_type: "dine_in",
    table_id: "f6000000-0000-4000-8000-000000000003",
    customer_name: "Ramesh & Family",
    customer_phone: "",
    delivery_address: null,
    delivery_lat: null,
    delivery_lng: null,
    distance_km: null,
    items: [
      {
        line_id: "kot-line-1",
        item_id: id(24),
        name: "Chicken Fry Piece Biryani",
        variant_label: "Full",
        is_veg: false,
        price: 340,
        qty: 1,
        notes: "Medium spicy, extra salan",
        kot_batch: 1,
        added_at: new Date(Date.now() - 23 * 60_000).toISOString(),
      },
      {
        line_id: "kot-line-2",
        item_id: id(9),
        name: "Apollo Fish",
        variant_label: "Single",
        is_veg: false,
        price: 220,
        qty: 1,
        notes: "",
        kot_batch: 1,
        added_at: new Date(Date.now() - 23 * 60_000).toISOString(),
      },
      {
        line_id: "kot-line-3",
        item_id: id(90),
        name: "Rumali Roti",
        variant_label: "Standard",
        is_veg: true,
        price: 15,
        qty: 4,
        notes: "Serve hot after starter",
        kot_batch: 2,
        added_at: new Date(Date.now() - 9 * 60_000).toISOString(),
      },
    ],
    subtotal: 620,
    cgst: 15.5,
    sgst: 15.5,
    delivery_fee: 0,
    packaging_fee: 0,
    discount: 0,
    grand_total: 651,
    payment_status: "pending",
    payment_method: "cash",
    payment_breakdown: null,
    kot_count: 2,
    razorpay_order_id: null,
    razorpay_payment_id: null,
    order_status: "running",
    rapido_tracking_url: null,
    rider_phone: null,
    created_at: new Date(Date.now() - 24 * 60_000).toISOString(),
    updated_at: new Date(Date.now() - 9 * 60_000).toISOString(),
  },
  {
    id: SETTLED_ORDER_1_ID,
    order_number: "PK261213-1002",
    order_type: "dine_in",
    table_id: "f6000000-0000-4000-8000-000000000007",
    customer_name: "Venkatesh Party",
    customer_phone: "+91 98481 22334",
    delivery_address: null,
    delivery_lat: null,
    delivery_lng: null,
    distance_km: null,
    items: [
      {
        line_id: "kot-s1-1",
        item_id: id(30),
        name: "Mutton Fry Piece Biryani",
        variant_label: "Family",
        is_veg: false,
        price: 1160,
        qty: 1,
        notes: "",
        kot_batch: 1,
        added_at: new Date(Date.now() - 95 * 60_000).toISOString(),
      },
      {
        line_id: "kot-s1-2",
        item_id: id(2),
        name: "Paneer 65",
        variant_label: "Single",
        is_veg: true,
        price: 180,
        qty: 1,
        notes: "Less spicy",
        kot_batch: 1,
        added_at: new Date(Date.now() - 95 * 60_000).toISOString(),
      },
    ],
    subtotal: 1340,
    cgst: 33.5,
    sgst: 33.5,
    delivery_fee: 0,
    packaging_fee: 0,
    discount: 0,
    grand_total: 1407,
    payment_status: "paid",
    payment_method: "split",
    payment_breakdown: { cash: 500, upi: 907 },
    kot_count: 1,
    razorpay_order_id: null,
    razorpay_payment_id: null,
    order_status: "completed",
    rapido_tracking_url: null,
    rider_phone: null,
    created_at: new Date(Date.now() - 95 * 60_000).toISOString(),
    updated_at: new Date(Date.now() - 48 * 60_000).toISOString(),
  },
  {
    id: SETTLED_ORDER_2_ID,
    order_number: "PK261213-1001",
    order_type: "takeaway",
    table_id: null,
    customer_name: "Walk-in Counter",
    customer_phone: "",
    delivery_address: null,
    delivery_lat: null,
    delivery_lng: null,
    distance_km: null,
    items: [
      {
        line_id: "kot-s2-1",
        item_id: id(23),
        name: "Chicken Dum Biryani",
        variant_label: "Full",
        is_veg: false,
        price: 300,
        qty: 1,
        notes: "",
        kot_batch: 1,
        added_at: new Date(Date.now() - 140 * 60_000).toISOString(),
      },
    ],
    subtotal: 300,
    cgst: 7.5,
    sgst: 7.5,
    delivery_fee: 0,
    packaging_fee: 20,
    discount: 0,
    grand_total: 335,
    payment_status: "paid",
    payment_method: "upi",
    payment_breakdown: { upi: 335 },
    kot_count: 1,
    razorpay_order_id: null,
    razorpay_payment_id: null,
    order_status: "completed",
    rapido_tracking_url: null,
    rider_phone: null,
    created_at: new Date(Date.now() - 140 * 60_000).toISOString(),
    updated_at: new Date(Date.now() - 125 * 60_000).toISOString(),
  },
  {
    id: ONLINE_TRACK_ORDER_ID,
    order_number: "PK261213-1004",
    order_type: "online_delivery",
    table_id: null,
    customer_name: "Aravind Goud",
    customer_phone: "+91 98490 55443",
    delivery_address: "Flat 302, Sai Nivas, Near Metro Pillar A1542, Malakpet, Hyderabad",
    delivery_lat: 17.3788,
    delivery_lng: 78.4995,
    distance_km: 2.9,
    items: [
      {
        line_id: "online-demo-1",
        item_id: id(24),
        name: "Chicken Fry Piece Biryani",
        variant_label: "Full",
        is_veg: false,
        price: 340,
        qty: 1,
        notes: "Extra salan",
        kot_batch: 1,
        added_at: new Date(Date.now() - 28 * 60_000).toISOString(),
      },
      {
        line_id: "online-demo-2",
        item_id: id(5),
        name: "Chicken 65",
        variant_label: "Single",
        is_veg: false,
        price: 180,
        qty: 1,
        notes: "",
        kot_batch: 1,
        added_at: new Date(Date.now() - 28 * 60_000).toISOString(),
      },
    ],
    subtotal: 520,
    cgst: 13,
    sgst: 13,
    delivery_fee: 0,
    packaging_fee: 20,
    discount: 0,
    grand_total: 566,
    payment_status: "paid",
    payment_method: "razorpay",
    payment_breakdown: null,
    kot_count: 1,
    razorpay_order_id: "order_demo_sample1004",
    razorpay_payment_id: "pay_demo_sample1004",
    order_status: "out_for_delivery",
    rapido_tracking_url: "https://www.rapido.bike/",
    rider_phone: "+91 98480 99112",
    created_at: new Date(Date.now() - 28 * 60_000).toISOString(),
    updated_at: new Date(Date.now() - 6 * 60_000).toISOString(),
  },
];
