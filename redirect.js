// redirect.js — Canonical redirect algorithm. Do NOT edit URLs here; edit config.js only.
// Reads window.REDIRECT_CONFIG (populated by config.js, which must load first).

(function () {
  "use strict";

  // ─── Helpers ────────────────────────────────────────────────────────────────

  /**
   * Display a visible error banner and log to console.
   * Uses textContent exclusively — no innerHTML, no XSS surface.
   * @param {string} message  Human-readable reason for the failure.
   */
  function showError(message) {
    console.error("[redirect.js]", message);

    var banner = document.getElementById("error");
    if (banner) {
      banner.style.display = "";
      var msg = document.getElementById("error-message");
      if (msg) {
        msg.textContent = message;
      }
    }
  }

  // ─── Step 1: Load config ────────────────────────────────────────────────────

  var config = window.REDIRECT_CONFIG;
  if (!config || typeof config.TARGET_URL !== "string" || !Array.isArray(config.ALLOWED_ORIGINS)) {
    showError(
      "Redirect configuration is missing or malformed. " +
      "Ensure config.js is loaded before redirect.js and defines TARGET_URL and ALLOWED_ORIGINS."
    );
    return;
  }

  var TARGET_URL        = config.TARGET_URL;
  var ALLOWED_ORIGINS   = config.ALLOWED_ORIGINS;
  var GTM_ID            = typeof config.GTM_ID === "string"            ? config.GTM_ID.trim()            : "";
  var GA_MEASUREMENT_ID = typeof config.GA_MEASUREMENT_ID === "string" ? config.GA_MEASUREMENT_ID.trim() : "";
  var TIMEOUT_MS        = typeof config.ANALYTICS_TIMEOUT_MS === "number" ? config.ANALYTICS_TIMEOUT_MS : 500;

  // ─── Step 2: Validate TARGET_URL ────────────────────────────────────────────

  var targetObj;
  try {
    targetObj = new URL(TARGET_URL);
  } catch (e) {
    showError(
      "TARGET_URL is malformed and cannot be parsed: \"" + TARGET_URL + "\". " +
      "Fix the value in config.js."
    );
    return;
  }

  if (ALLOWED_ORIGINS.indexOf(targetObj.origin) === -1) {
    showError(
      "TARGET_URL origin \"" + targetObj.origin + "\" is not in ALLOWED_ORIGINS. " +
      "Add it to the ALLOWED_ORIGINS array in config.js to authorise this redirect."
    );
    return;
  }

  // ─── Step 3: Loop guard ─────────────────────────────────────────────────────

  if (targetObj.origin === window.location.origin) {
    showError(
      "TARGET_URL resolves to the same origin as this page (" + window.location.origin + "). " +
      "This would cause an infinite redirect loop. Fix TARGET_URL in config.js."
    );
    return;
  }

  // ─── Step 4: Parse incoming URL ─────────────────────────────────────────────

  var incomingParams = new URLSearchParams(window.location.search);
  var incomingHash   = window.location.hash; // "" or "#value"

  // ─── Step 5: Build merged params (incoming overrides target on collision) ───

  var mergedParams = new URLSearchParams(targetObj.search);
  incomingParams.forEach(function (value, key) {
    mergedParams.set(key, value); // last-write-wins semantics (URLSearchParams.set)
  });

  // ─── Step 6: Resolve final hash ─────────────────────────────────────────────

  var finalHash = incomingHash !== "" ? incomingHash : targetObj.hash;

  // ─── Step 7: Assemble final URL ─────────────────────────────────────────────

  var queryString = mergedParams.toString();
  var finalUrl    = targetObj.origin
                  + targetObj.pathname
                  + (queryString.length > 0 ? "?" + queryString : "")
                  + finalHash;

  // ─── Analytics ──────────────────────────────────────────────────────────────

  var analyticsEnabled = false;

  // Inject Google Tag Manager if GTM_ID is configured.
  if (GTM_ID) {
    analyticsEnabled = true;
    window.dataLayer = window.dataLayer || [];
    (function (w, d, s, l, i) {
      w[l] = w[l] || [];
      w[l].push({ "gtm.start": new Date().getTime(), event: "gtm.js" });
      var f = d.getElementsByTagName(s)[0];
      var j = d.createElement(s);
      var dl = l !== "dataLayer" ? "&l=" + l : "";
      j.async = true;
      j.src = "https://www.googletagmanager.com/gtm.js?id=" + i + dl;
      f.parentNode.insertBefore(j, f);
    }(window, document, "script", "dataLayer", GTM_ID));
  }

  // Inject Google Analytics 4 (direct gtag.js) only when GTM is NOT active.
  // If GTM_ID is set, configure GA4 inside GTM to avoid double-counting.
  if (GA_MEASUREMENT_ID && !GTM_ID) {
    analyticsEnabled = true;
    window.dataLayer  = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", GA_MEASUREMENT_ID);
    var gaScript = document.createElement("script");
    gaScript.async = true;
    gaScript.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_MEASUREMENT_ID;
    document.head.appendChild(gaScript);
  }

  // ─── Step 8: Redirect (with analytics flush guard) ──────────────────────────
  //
  // Strategy:
  //   a) Push a 'redirect' event to dataLayer.
  //      GTM's eventCallback fires once all tags triggered by this event complete.
  //   b) A hard setTimeout fires after ANALYTICS_TIMEOUT_MS as a guaranteed fallback
  //      (covers ad-blockers, slow networks, or GTM not calling back in time).
  //   c) A boolean flag prevents double-redirect if both fire.

  var redirected = false;
  function doRedirect() {
    if (!redirected) {
      redirected = true;
      window.location.replace(finalUrl);
    }
  }

  if (analyticsEnabled) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event:                "redirect",
      redirect_destination: finalUrl,
      redirect_source:      window.location.href,
      redirect_params:      window.location.search || "(none)",
      // GTM calls eventCallback after all tags triggered by 'redirect' have fired.
      eventCallback:        doRedirect,
      // Mirrors the hard timeout below so GTM's internal timeout aligns.
      eventTimeout:         TIMEOUT_MS,
    });

    // Hard fallback — always redirect after TIMEOUT_MS even if GTM never responds.
    setTimeout(doRedirect, TIMEOUT_MS);
  } else {
    // No analytics configured — redirect immediately with no delay.
    doRedirect();
  }
}());
