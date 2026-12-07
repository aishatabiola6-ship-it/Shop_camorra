// Bloom configuration.
// Fill these in from your Supabase project: Project Settings → API.
// The anon key is designed to be public; Row Level Security keeps each person's data private.
window.BLOOM_CONFIG = {
  SUPABASE_URL: "https://ebrnaipnjdbrrjaggfrj.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVicm5haXBuamRicnJqYWdnZnJqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwNTMzMzMsImV4cCI6MjExMTYyOTMzM30.xVWU04_UpYohtTFvI2zQVRiVBhBMPiB2qI_TS7yhOK8",
  // Turn on after you enable each provider in Supabase → Authentication → Providers.
  GOOGLE_ENABLED: false,
  APPLE_ENABLED: false,
  // Public key for push notifications (the private half is a Supabase secret)
  VAPID_PUBLIC_KEY: "BPOJfVX3Wm5DzOae-p2n8sjDDJSqd6EWwxFtO9L9JBrrIWT7Ra-6fTC8ivLdStbD-BJiKkTjSw9FOL40mMsS5NA",
};
