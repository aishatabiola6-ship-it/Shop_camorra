/* ===== Settings you'll usually change ===== */

export const STUDIO = {
  name: "Mma Skin Studio",
  whatsapp: "2349125837823", // country code + number, no + or spaces
  whatsappDisplay: "0912 583 7823",
  instagram: "", // add your Instagram link here when it's ready; until then the icon shows without a link
  hours: "Monday to Saturday · 9am to 5pm",
  esthetician: {
    name: "Your esthetician",
    bio: "Licensed esthetician. Add your name, photo and experience here.",
    photo: "", // a file in img/, e.g. "esthetician.jpg"
  },
};

// The two studios. Change the street addresses here when they're final.
export const PLACES = [
  { id: "island", name: "Lagos Island", area: "Lekki Phase 1", address: "Lekki Phase 1, Lagos Island", map: "https://www.google.com/maps/search/?api=1&query=Lekki+Phase+1+Lagos" },
  { id: "ikeja", name: "Ikeja", area: "Ikeja GRA", address: "Ikeja GRA, Ikeja, Lagos", map: "https://www.google.com/maps/search/?api=1&query=Ikeja+GRA+Lagos" },
] as const;
export type PlaceId = (typeof PLACES)[number]["id"];

// Public project key: safe in the page; the database rules protect the data.
export const SUPA = {
  url: "https://ebrnaipnjdbrrjaggfrj.supabase.co",
  key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVicm5haXBuamRicnJqYWdnZnJqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwNTMzMzMsImV4cCI6MjExMTYyOTMzM30.xVWU04_UpYohtTFvI2zQVRiVBhBMPiB2qI_TS7yhOK8",
};

// Delivery fees are also in mma_place_order (supabase/schema.sql), which is what actually charges them.
export const DELIVERY = {
  zones: {
    lagos: { label: "Lagos", fee: 3500, days: "1–2 days" },
    sw: { label: "South-West", fee: 5000, days: "2–3 days" },
    se: { label: "South & East", fee: 6500, days: "3–4 days" },
    nc: { label: "North-Central & FCT", fee: 7000, days: "3–5 days" },
    n: { label: "North", fee: 8500, days: "4–6 days" },
  } as Record<string, { label: string; fee: number; days: string }>,
  express: 6000,
  states: {
    lagos: ["Lagos"],
    sw: ["Ogun", "Oyo", "Osun", "Ondo", "Ekiti"],
    se: ["Edo", "Delta", "Rivers", "Anambra", "Enugu", "Imo", "Abia", "Cross River", "Akwa Ibom", "Bayelsa", "Ebonyi"],
    nc: ["FCT (Abuja)", "Kwara", "Kogi", "Niger", "Benue", "Plateau", "Nasarawa"],
    n: ["Kano", "Kaduna", "Katsina", "Sokoto", "Kebbi", "Zamfara", "Jigawa", "Bauchi", "Gombe", "Adamawa", "Taraba", "Borno", "Yobe"],
  } as Record<string, string[]>,
};
export const STATE_ZONE: Record<string, string> = {};
Object.entries(DELIVERY.states).forEach(([z, ss]) => ss.forEach((s) => (STATE_ZONE[s] = z)));

export const CATS = ["Cleansers", "Toners", "Serums", "Moisturisers", "Sunscreen", "Treatments", "Body care", "Lips", "Sets"];

export const CONCERNS: { name: string; desc: string; color: string }[] = [
  { name: "Acne", desc: "Breakouts, blackheads, clogged pores", color: "#d97a6c" },
  { name: "Dark spots", desc: "Marks, uneven tone, hyperpigmentation", color: "#e39a4f" },
  { name: "Dryness", desc: "Tight, flaky or dull skin", color: "#8fb4cf" },
  { name: "Oily skin", desc: "Shine, large pores", color: "#7fa7a0" },
  { name: "Sensitive", desc: "Redness, stinging, reactions", color: "#a9c39b" },
  { name: "Anti-ageing", desc: "Fine lines, texture, firmness", color: "#8a6fa8" },
];
