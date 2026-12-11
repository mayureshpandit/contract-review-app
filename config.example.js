// Copy this file to config.js and fill in your own values. config.js is not committed.
// Public values only: everything here is visible to anyone who opens the app.
// Use the Supabase anon (or sb_publishable_) key. Never a service-role or sb_secret_ key.
window.APP_CONFIG = {
  // Supabase: feedback and chat history
  SUPABASE_URL: "YOUR_SUPABASE_URL",            // e.g. https://your-project-ref.supabase.co
  SUPABASE_ANON_KEY: "YOUR_SUPABASE_ANON_KEY",

  // n8n: receives the PDF once, right after upload
  INGEST_WEBHOOK_URL: "YOUR_INGEST_WEBHOOK_URL",
  // n8n: receives only the typed question, once per turn
  CHAT_WEBHOOK_URL: "YOUR_CHAT_WEBHOOK_URL"
};
