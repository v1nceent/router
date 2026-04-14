// config.js — THE ONLY FILE TO EDIT when changing the redirect destination or analytics IDs.
// After editing TARGET_URL you MUST also:
//   1. Update ALLOWED_ORIGINS below to include the new target's origin.
//   2. Update the <noscript> meta-refresh URL in index.html AND 404.html.
//   3. Update the visible fallback <a href="…"> in index.html AND 404.html.
//   Then: git add -A && git commit -m "chore: update redirect target" && git push

window.REDIRECT_CONFIG = {
  // ─── Redirect ─────────────────────────────────────────────────────────────

  // Absolute URL of the redirect target.
  // May include a path, query string, and/or hash fragment.
  // Incoming query params are MERGED into this URL (incoming values override on key collision).
  TARGET_URL: "https://www.instagram.com/v1nceent",

  // Exhaustive allowlist of origins that TARGET_URL is permitted to resolve to.
  // The redirect will abort with a visible error if TARGET_URL's origin is not listed here.
  // Purpose: prevents this router from being used as an open-redirector in a forked/misconfigured
  //          deployment. Add the new origin here whenever you migrate to a different service.
  //
  // Example for future migration:
  //   "https://www.tiktok.com",
  ALLOWED_ORIGINS: [
    "https://www.instagram.com",
  ],

  // Query-parameter merge semantics:
  //   URLSearchParams.set() is used — last-write-wins.
  //   e.g. inbound ?tag=a&tag=b → forwarded as tag=b (last value wins).
  //   To forward ALL values for a repeated key, switch to URLSearchParams.append()
  //   in redirect.js (Step 5) and update this comment.

  // ─── Analytics ────────────────────────────────────────────────────────────

  // Google Tag Manager container ID.
  // Replace "GTM-XXXXXXX" with your real container ID (e.g. "GTM-ABC1234").
  // Set to "" to disable GTM entirely.
  GTM_ID: "GTM-N52V8CQS",

  // Google Analytics 4 Measurement ID (direct gtag.js).
  // ONLY used when GTM_ID is empty — if GTM is active, configure GA4 inside GTM
  // to avoid double-counting page views.
  // Replace "G-XXXXXXXXXX" with your real Measurement ID (e.g. "G-ABC123XYZ").
  // Set to "" to disable direct GA4.
  GA_MEASUREMENT_ID: "G-EZZHNF0B4V",

  // Maximum milliseconds to wait for analytics tags to fire before redirecting.
  // Increase (e.g. 1000) if you notice missing hits in GA/GTM debug mode.
  // Decrease (e.g. 200) for faster redirects at the cost of possible hit loss.
  ANALYTICS_TIMEOUT_MS: 500,
};
