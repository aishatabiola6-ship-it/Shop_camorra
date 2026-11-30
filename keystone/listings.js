/* ===== Keystone Realty listings: edit these =====
   deal:   "sale" or "rent"
   type:   "apartment", "duplex", "terrace", "bungalow" or "land"
   price:  in naira. For rent, the price is per year.
   beds / baths: leave 0 for land.
   size:   floor area (or plot size for land) in square metres.
   photos: file names in keystone/img/, e.g. ["lekki-duplex-1.jpg", "lekki-duplex-2.jpg"].
           Leave [] and the site draws an illustration until you add real photos.
   status: "" (available), "new", "offer" (under offer) or "sold" / "let".
   featured: true shows the listing on the home page first.
*/
const LISTINGS = [
  {
    id: "lk-401", title: "5-bedroom detached duplex with pool", area: "Lekki Phase 1", city: "Lagos",
    deal: "sale", type: "duplex", price: 450000000, beds: 5, baths: 6, size: 520, parking: 4,
    status: "new", featured: true, photos: [],
    features: ["Swimming pool", "Boys' quarters", "Fitted kitchen", "Smart home", "24h security", "Serviced estate"],
    description: "A bright, modern detached duplex on a quiet close in Lekki Phase 1. Double-height living room, a family lounge upstairs, en-suite rooms throughout and a landscaped garden around the pool. Governor's consent title.",
    title_doc: "Governor's Consent",
  },
  {
    id: "ik-212", title: "3-bedroom penthouse with skyline views", area: "Ikoyi", city: "Lagos",
    deal: "sale", type: "apartment", price: 620000000, beds: 3, baths: 4, size: 310, parking: 2,
    status: "", featured: true, photos: [],
    features: ["Lagoon view", "Private terrace", "Gym", "Elevator", "Backup power", "Concierge"],
    description: "Top-floor penthouse in a boutique Ikoyi tower. Floor-to-ceiling glass, a wraparound terrace facing the lagoon, and a private lift lobby. Building has a gym, pool and 24-hour power.",
    title_doc: "Certificate of Occupancy",
  },
  {
    id: "vi-118", title: "2-bedroom serviced apartment", area: "Victoria Island", city: "Lagos",
    deal: "rent", type: "apartment", price: 18000000, beds: 2, baths: 3, size: 140, parking: 1,
    status: "", featured: true, photos: [],
    features: ["Fully furnished", "24h power", "Pool", "Gym", "Cleaning service", "Fast internet"],
    description: "Fully furnished and serviced, five minutes from the business district. Price includes service charge, power and weekly cleaning. Available for one-year lease.",
    title_doc: "",
  },
  {
    id: "aj-305", title: "4-bedroom semi-detached duplex", area: "Ajah", city: "Lagos",
    deal: "sale", type: "duplex", price: 95000000, beds: 4, baths: 5, size: 290, parking: 2,
    status: "offer", featured: false, photos: [],
    features: ["Boys' quarters", "Gated estate", "POP ceilings", "Water treatment", "Fitted wardrobes"],
    description: "Newly built semi-detached duplex in a gated estate off the Lekki–Epe expressway. Spacious rooms, a family lounge and a boys' quarters. Close to schools and the Novare mall.",
    title_doc: "Registered Survey & Deed",
  },
  {
    id: "yb-090", title: "3-bedroom terrace in a gated close", area: "Yaba", city: "Lagos",
    deal: "rent", type: "terrace", price: 6500000, beds: 3, baths: 3, size: 180, parking: 1,
    status: "new", featured: true, photos: [],
    features: ["Gated close", "Prepaid meter", "Borehole", "Fitted kitchen", "Security"],
    description: "Neat three-storey terrace near the university and the tech hub. Prepaid meter, borehole water and parking inside the close. Two years' rent preferred.",
    title_doc: "",
  },
  {
    id: "ib-777", title: "600 sqm dry land, fenced and gated", area: "Ibeju-Lekki", city: "Lagos",
    deal: "sale", type: "land", price: 22000000, beds: 0, baths: 0, size: 600, parking: 0,
    status: "", featured: true, photos: [],
    features: ["Dry land", "Fenced & gated", "Good road", "Near Lekki Free Trade Zone", "Instant allocation"],
    description: "A full plot of dry land in a growing estate, minutes from the Lekki Free Trade Zone and the Dangote refinery. Fenced and gated with a good access road. Instant allocation after payment.",
    title_doc: "Excision & Gazette",
  },
  {
    id: "ab-501", title: "5-bedroom mansion with cinema", area: "Maitama", city: "Abuja",
    deal: "sale", type: "duplex", price: 850000000, beds: 5, baths: 7, size: 750, parking: 6,
    status: "", featured: true, photos: [],
    features: ["Cinema room", "Pool", "Two boys' quarters", "Elevator", "Solar backup", "Study"],
    description: "A statement home on one of Maitama's most prestigious streets. Grand foyer, home cinema, a lift to every floor, staff quarters and a manicured garden. Solar and inverter backup throughout.",
    title_doc: "Certificate of Occupancy",
  },
  {
    id: "ab-220", title: "3-bedroom apartment near Jabi Lake", area: "Jabi", city: "Abuja",
    deal: "rent", type: "apartment", price: 9000000, beds: 3, baths: 4, size: 200, parking: 2,
    status: "", featured: false, photos: [],
    features: ["Lake view", "Elevator", "24h power", "Gym", "Children's play area"],
    description: "Spacious apartment in a newly built block, a short walk to Jabi Lake Mall. All rooms en-suite, a guest toilet and a large balcony.",
    title_doc: "",
  },
  {
    id: "ab-118", title: "4-bedroom terrace, newly built", area: "Gwarinpa", city: "Abuja",
    deal: "sale", type: "terrace", price: 120000000, beds: 4, baths: 5, size: 260, parking: 2,
    status: "", featured: false, photos: [],
    features: ["Boys' quarters", "Rooftop terrace", "Gated estate", "Fitted kitchen"],
    description: "Brand-new terrace in a secure estate, with a rooftop terrace and a boys' quarters. Flexible payment plan over 12 months.",
    title_doc: "Certificate of Occupancy",
  },
  {
    id: "ph-310", title: "3-bedroom bungalow with large compound", area: "GRA Phase 2", city: "Port Harcourt",
    deal: "sale", type: "bungalow", price: 75000000, beds: 3, baths: 3, size: 220, parking: 4,
    status: "", featured: false, photos: [],
    features: ["Large compound", "Borehole", "Boys' quarters", "Quiet street"],
    description: "A well-kept bungalow on a large compound in the heart of GRA. Room to extend or build a second unit. Quiet, tree-lined street.",
    title_doc: "Certificate of Occupancy",
  },
  {
    id: "lk-150", title: "1-bedroom studio apartment", area: "Lekki Phase 1", city: "Lagos",
    deal: "rent", type: "apartment", price: 4500000, beds: 1, baths: 1, size: 65, parking: 1,
    status: "let", featured: false, photos: [],
    features: ["Serviced", "Pool", "Prepaid meter", "Security"],
    description: "Compact, modern studio in a serviced block. Ideal for young professionals. Service charge billed separately.",
    title_doc: "",
  },
  {
    id: "ep-020", title: "1,000 sqm commercial plot by the expressway", area: "Epe", city: "Lagos",
    deal: "sale", type: "land", price: 15000000, beds: 0, baths: 0, size: 1000, parking: 0,
    status: "", featured: false, photos: [],
    features: ["Road-facing", "Commercial use", "Survey ready", "Payment plan"],
    description: "A road-facing commercial plot on the Lekki–Epe expressway, suited to a filling station, shops or a warehouse. Spread payment over 6 months.",
    title_doc: "Registered Survey",
  },
];
