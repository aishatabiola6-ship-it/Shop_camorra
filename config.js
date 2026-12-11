/*
 * Store settings.
 *
 * Customer emails (sign-in codes, welcome / new sign-in, order confirmation) are sent by
 * the Netlify automation through the Google Sheet script – see automation/SETUP.md.
 * Until that's set up, sign-in codes are shown on screen (demo mode).
 */
window.STORE_CONFIG = {
  name: "Preshy Emporium",
  location: "Abraka, Delta State, Nigeria",
  email: "egwuenuprecious18@gmail.com",
  // Only this email can log in to the admin page (/admin) – a code is emailed to it.
  adminEmail: "egwuenuprecious18@gmail.com",

  // Database (customer accounts, orders, products). These two are public by design –
  // the database rules protect the data. Never put the service_role key here.
  supabaseUrl: "https://tjwqiamhgqngfihkapho.supabase.co",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRqd3FpYW1oZ3FuZ2ZpaGthcGhvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2NTAyMDIsImV4cCI6MjExMjIyNjIwMn0.BWxeX9HrTwxqlg51h7c9Y8fbm6EHJ-7z1HIeBLII84A",
  currency: "₦",

  // WhatsApp number for customer questions and order messages (international format, digits only)
  whatsapp: "2348133284978",
  tiktok: "https://www.tiktok.com/@delta_intimacyhubng",

  /*
   * Products & prices from a Google Sheet (so the owner can edit them on her phone).
   * In Google Sheets: File -> Share -> Publish to web -> choose the Products sheet -> CSV -> Publish,
   * then paste the link here. Leave empty to use products.js instead.
   */
  productsSheetCsv: "",

  // "Hot right now" carousel on the home page (swipe; loops back to the first).
  // Use product ids from products.js – add or remove slides freely.
  featured: [
    { id: "rose-izumi", tag: "Best seller", title: "The Rose is here", line: "Touch-free pulses, made for slow nights." },
    { id: "lipstick-vibrator", tag: "Hidden in plain sight", title: "Secret Lipstick", line: "Looks like makeup. Feels like a secret." },
    { id: "app-wearable-vibrator", tag: "Play together", title: "Control it from anywhere", line: "Hand your partner the app." }
  ],

  /*
   * Flutterwave payments.
   * Get your PUBLIC key from https://app.flutterwave.com -> Settings -> API Keys.
   * Use the TEST key (FLWPUBK_TEST-...) while testing, then switch to the LIVE key.
   * While empty, checkout runs in DEMO MODE (payment is simulated, no money moves).
   * Never put the SECRET key here.
   */
  // Which payment company the checkout uses: "bachs" or "flutterwave".
  paymentProvider: "bachs",
  // true while using the Bachs sandbox (shows a "Test mode" note). Set to false when going live.
  bachsSandbox: false,

  flutterwave: {
    publicKey: "FLWPUBK_TEST-898a4a29e06abf6a3167fb6c45eafdb4-X"   // TEST key – replace with the LIVE key when going live
  }
};
