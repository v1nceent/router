# v1nceent-router

A **zero-dependency, static GitHub Pages redirect router**.

Accepts any inbound URL (any path, any query string, any hash fragment), merges the
inbound parameters into a configured target URL, and executes a browser redirect — all
in pure client-side JavaScript with no build step and no external dependencies.

---

## How it works

```
Browser visits https://<your-pages-domain>/?code=abc#section
       │
       ▼
GitHub Pages serves index.html (root) or 404.html (all other paths)
       │
       ▼
config.js  →  window.REDIRECT_CONFIG populated
       │
       ▼
redirect.js:
  1. Parse & validate TARGET_URL
  2. Check origin is in ALLOWED_ORIGINS
  3. Loop guard (target ≠ current origin)
  4. Merge inbound query params (incoming overrides on collision)
  5. Resolve hash (incoming wins if present, else target hash)
  6. window.location.replace(finalUrl)
       │
       ▼
https://www.instagram.com/v1nceent?code=abc#section
```

**Fallback tiers** (for JS-disabled environments):

| Tier | Mechanism | Coverage |
|------|-----------|----------|
| 1 | `window.location.replace()` | All modern browsers with JS enabled |
| 2 | `<meta http-equiv="refresh">` in `<noscript>` | JS-disabled browsers |
| 3 | Visible `<a>` link | All other environments |

---

## Repository structure

```
/
├── config.js      ← ONLY FILE TO EDIT for target changes
├── redirect.js    ← Redirect algorithm (do not edit URLs here)
├── index.html     ← Entry point for root path
├── 404.html       ← Catch-all for all non-root paths (GitHub Pages behaviour)
└── README.md
```

---

## Analytics (Google Tag Manager & GA4)

All analytics IDs live in `config.js` — no HTML edits required.

### Quick setup

```js
// config.js
window.REDIRECT_CONFIG = {
  // ...

  GTM_ID:            "GTM-XXXXXXX",   // ← replace with your GTM container ID
  GA_MEASUREMENT_ID: "G-XXXXXXXXXX",  // ← replace with your GA4 ID (only used if GTM is empty)
  ANALYTICS_TIMEOUT_MS: 500,          // ms to wait for tags before redirecting
};
```

### GTM + GA4 (recommended)

1. Set `GTM_ID` to your container ID (e.g. `"GTM-ABC1234"`).
2. Leave `GA_MEASUREMENT_ID` as `""` — configure GA4 **inside GTM** instead (avoids double-counting).
3. In GTM, create a **GA4 Configuration** tag triggered on **All Pages**.
4. Also create a **GA4 Event** tag for the `redirect` event (see [redirect event](#redirect-event) below).

### Direct GA4 (no GTM)

1. Leave `GTM_ID` as `""`.
2. Set `GA_MEASUREMENT_ID` to your Measurement ID (e.g. `"G-ABC123XYZ"`).

### Redirect event

`redirect.js` pushes the following event to `dataLayer` **before** executing the redirect:

| Field | Description |
|-------|-------------|
| `event` | `"redirect"` |
| `redirect_destination` | Final assembled URL the visitor is sent to |
| `redirect_source` | Full inbound URL (including any query params) |
| `redirect_params` | Raw inbound query string (e.g. `?code=abc`) or `"(none)"` |

In GTM, create a **Custom Event** trigger matching `redirect` to capture this data in GA4.

### Timing & ad-blockers

`redirect.js` uses GTM's `eventCallback` to delay the `window.location.replace()` call
until GTM finishes processing the `redirect` event tags. A hard fallback of
`ANALYTICS_TIMEOUT_MS` milliseconds ensures the visitor is always redirected even if
GTM is blocked by an ad-blocker or fails to respond in time.

### Disable analytics

Set both IDs to `""`:

```js
GTM_ID:            "",
GA_MEASUREMENT_ID: "",
```

The redirect fires immediately with zero analytics overhead.

---

## Changing the redirect target

> **This is the only operation most operators will ever need.**

Edit exactly **one** value in `config.js`:

```js
// config.js
window.REDIRECT_CONFIG = {
  TARGET_URL: "https://www.tiktok.com/@v1nceent",   // ← change this

  ALLOWED_ORIGINS: [
    // "https://www.instagram.com",                  // ← remove or keep old origin
    "https://www.tiktok.com",                        // ← add new origin
  ],
};
```

Then — **critical** — also update the noscript fallback URLs in both HTML files:

1. **`index.html`** — update two places:
   - `<meta http-equiv="refresh" content="0;url=NEW_TARGET_URL" />`
   - `<a href="NEW_TARGET_URL">`

2. **`404.html`** — update the same two places.

> ⚠️ **If you skip the noscript update**, JS-disabled visitors and some automated
> crawlers will still be sent to the old target. The algorithm (`redirect.js`) is
> driven entirely by `config.js`; the HTML fallbacks are static strings that must
> be kept in sync manually.

Finally, push:

```bash
git add config.js index.html 404.html
git commit -m "chore: update redirect target to tiktok"
git push
```

GitHub Pages deploys automatically within ~1 minute.

---

## GitHub Pages setup

1. Push this repository to GitHub.
2. Go to **Settings → Pages**.
3. Under **Source**, select your branch (e.g. `main`) and folder `/` (root).
4. Click **Save**. GitHub will provide a URL like `https://<username>.github.io/<repo>/`.
5. Verify by visiting the URL — you should be redirected to the configured target.

### Custom domain (optional)

1. Create a file named `CNAME` in the repository root containing your domain:
   ```
   go.example.com
   ```
2. Configure a `CNAME` DNS record pointing `go.example.com` → `<username>.github.io`.
3. Enable **Enforce HTTPS** in Settings → Pages once DNS propagates.

> **Loop guard note**: If you configure a custom domain, `window.location.origin`
> will reflect the custom domain (e.g. `https://go.example.com`). No code change is
> required — the loop guard compares origins at runtime.

---

## Local testing

No dependencies required beyond Python 3:

```bash
# From the repository root:
python3 -m http.server 8080
```

Then open `http://localhost:8080` in your browser.

To test specific cases, append query strings and hashes directly in the address bar:

```
http://localhost:8080/?code=abc
http://localhost:8080/?x=1#section
http://localhost:8080/any/path?code=x     ← served as 404.html by Python; see note below
```

> **Note on 404.html local testing**: Python's `http.server` does not automatically
> serve `404.html` for unknown paths the way GitHub Pages does. To test the catch-all
> behaviour locally, either open `404.html` directly
> (`http://localhost:8080/404.html?code=x`) or use a local server that supports
> custom 404 pages (e.g. `npx serve -s .` with a `serve.json` config).

### Test matrix

| # | Inbound URL | Expected result |
|---|-------------|-----------------|
| T1 | `/?code=uuid-123` | `…/v1nceent?code=uuid-123` |
| T2 | `/` | `…/v1nceent` (clean) |
| T3 | `/?a=1&b=2&b=3` | `…/v1nceent?a=1&b=3` (last-write-wins) |
| T4 | `/?q=hello%20world` | encoding preserved |
| T5 | `/?a=&b=2` | blank-value param forwarded |
| T6 | `/?debug` | `…/v1nceent?debug=` |
| T7 | `/?x=1#section` | incoming hash wins |
| T8 | `/` + target has `#bio` | target hash preserved |
| T9 | `/?k=inbound` + target has `?k=target` | inbound value wins |
| T10 | `/any/path?code=x` | redirects via `404.html` |
| T11 | target = same origin | **no redirect — error banner** |
| T12 | target not in `ALLOWED_ORIGINS` | **no redirect — error banner** |
| T13 | `TARGET_URL` malformed | **no redirect — error banner** |
| T14 | JS disabled | meta-refresh fires; fallback link visible |

---

## Security notes

- **No open-redirect surface**: `ALLOWED_ORIGINS` in `config.js` restricts which
  destinations are permitted. The router aborts with a visible error if `TARGET_URL`'s
  origin is not listed.
- **Loop protection**: The router aborts if the target origin matches the current page
  origin (prevents infinite redirect loops from misconfigured `TARGET_URL`).
- **No `innerHTML`**: The error banner uses `textContent` only — inbound URL parameters
  cannot inject HTML or scripts.
- **No external dependencies**: No CDN scripts, no npm packages, no network requests
  beyond the final redirect.

---

## Workflow

Changes follow a lightweight review gate:

```
Planner agent → Architect review → Stakeholder approval → Implementer
```

For routine target URL changes, the gate reduces to: edit → review diff → push.

---

*Last updated: 2026-04-13*
