# Portfolio Contact Form to Gmail Integration (Vercel + Resend)

This project deploys the existing Stitch-generated Cupertino Pro portfolio on **Vercel** with serverless API functions that receive contact form enquiries on `POST /api/contact` and deliver them directly to your Gmail inbox via **Resend**.

No WhatsApp integration is included, no credentials are hardcoded, and the existing UI, styling, animations, and project detail pages are preserved.

---

## Architecture

### Production (Vercel)
- **Static Frontend:** Served directly by Vercel via `vercel.json` routes (homepage, images, `public/js/contact.js`, and all three project detail pages).
- **Serverless API (`@vercel/node`):**
  - `POST /api/contact` → [api/contact.js](api/contact.js)
  - `GET /api/contact/config` → [api/contact/config.js](api/contact/config.js) (exposes **only** the public Turnstile site key)
  - `GET /api/health` → [api/health.js](api/health.js) (safe configuration status)
- **Shared Core Modules:** `src/utils/validation.js`, `src/utils/emailTemplate.js`, `src/utils/security.js`, `src/services/mailer.js`, `src/services/turnstile.js`, `src/services/rateLimiter.js`.
- **Rate Limiting:** Uses **Upstash Redis REST API** (free tier) when configured so limits persist across serverless instances. Falls back to per-instance memory only when Upstash is not configured.
- **Bot Protection:** Cloudflare Turnstile server-side verification + hidden honeypot field.
- **Email Delivery:** Resend API with visitor email set as `Reply-To`.

### Local Development
- `server.js` continues to work for local development via `npm start` (Express serving the exact same routes and shared modules).

---

## 1. Environment Variables (Vercel Dashboard)

Configure these in:

**Vercel Dashboard → Project → Settings → Environment Variables**

Never put real secret values in `README.md`, `vercel.json`, frontend files, or GitHub.

| Variable | Required | Production | Preview | Development | Notes |
| --- | --- | --- | --- | --- | --- |
| `RESEND_API_KEY` | Yes | Yes | Yes (or test key) | Yes (`.env`) | API key from Resend Dashboard |
| `CONTACT_RECEIVER_EMAIL` | Yes | Yes | Yes | Yes (`.env`) | Your Gmail address receiving enquiries |
| `CONTACT_FROM_EMAIL` | Yes | Yes | Yes | Yes (`.env`) | Verified Resend sender (e.g. `Portfolio <contact@yourdomain.com>`) |
| `TURNSTILE_SITE_KEY` | Yes in Prod | Yes | Recommended | Optional | Public Cloudflare Turnstile site key |
| `TURNSTILE_SECRET_KEY` | Yes in Prod | Yes | Recommended | Optional | Private Cloudflare Turnstile secret key |
| `UPSTASH_REDIS_REST_URL` | Recommended | Yes | Optional | Optional | Upstash Redis REST URL for distributed rate limiting |
| `UPSTASH_REDIS_REST_TOKEN` | Recommended | Yes | Optional | Optional | Upstash Redis REST token |
| `CONTACT_RATE_LIMIT_MAX` | Optional | Optional | Optional | Optional | Max requests per window (default: `5`) |
| `CONTACT_RATE_LIMIT_WINDOW_MS` | Optional | Optional | Optional | Optional | Window duration in ms (default: `900000` / 15 min) |
| `ALLOWED_ORIGINS` | Optional | Optional | Optional | Optional | Extra comma-separated origins (same-origin is always allowed) |

> **Important (Production Turnstile):** When `NODE_ENV=production` (Vercel sets this automatically for Production deployments), `POST /api/contact` **fails closed (`503`)** if `TURNSTILE_SECRET_KEY` is missing.

---

## 2. Resend Sender-Domain Setup (Required for Production)

1. Sign up for a free account at [https://resend.com](https://resend.com).
2. Add and verify your own domain under **Resend → Domains** (add the SPF/DKIM DNS records shown by Resend).
3. Create an API key under **Resend → API Keys** and store it in `RESEND_API_KEY`.
4. Set:
   - `CONTACT_RECEIVER_EMAIL`: your Gmail address.
   - `CONTACT_FROM_EMAIL`: an address on your verified domain, e.g. `Portfolio Contact <contact@yourdomain.com>`.
5. Every valid enquiry sets `reply_to` to the visitor's email so you can reply directly from Gmail.

*Note:* Resend's sandbox sender `onboarding@resend.dev` is only for quick testing to your own Resend account email. Do not rely on it for general production delivery.

---

## 3. Cloudflare Turnstile Setup (Free Tier)

1. Open **Cloudflare Dashboard → Turnstile → Add Site**.
2. Add your production domain (e.g. `your-project.vercel.app` and/or custom domain).
3. Choose **Managed** mode and create the widget.
4. Copy the **Site Key** → `TURNSTILE_SITE_KEY` and **Secret Key** → `TURNSTILE_SECRET_KEY` in Vercel.

*(For local testing without registering a domain, Cloudflare's official always-pass test keys are `1x00000000000000000000AA` and `1x0000000000000000000000000000000AA`.)*

---

## 4. Upstash Redis Setup for Distributed Rate Limiting (Free Tier)

Because Vercel runs serverless functions across ephemeral instances, in-memory rate limiting does not share state globally.

1. Create a free Redis database at [https://upstash.com](https://upstash.com).
2. Copy **REST URL** → `UPSTASH_REDIS_REST_URL` and **REST Token** → `UPSTASH_REDIS_REST_TOKEN` into Vercel Environment Variables.
3. Verify `GET /api/health` returns `"rateLimitMode": "upstash"`.

---

## 5. Local Development & Testing

```bash
npm install
cp .env.example .env   # PowerShell: Copy-Item .env.example .env
npm test               # Runs all automated unit + Express + Vercel serverless tests
npm start              # Runs local Express server on http://localhost:3000
```

---

## 6. GitHub & Vercel Deployment Steps

1. Initialize Git (if not already done) and verify `.env`, `node_modules/`, and `.vercel/` are ignored:
   ```bash
   git init
   git status
   ```
2. Commit and push your project to a private or public GitHub repository (never commit `.env`).
3. Go to [https://vercel.com/new](https://vercel.com/new) and import your GitHub repository.
4. Keep **Framework Preset** as **Other** (the repo's `vercel.json` defines all builds, static assets, routes, and security headers).
5. Add the environment variables from Section 1 in **Settings → Environment Variables**.
6. Click **Deploy**.
7. Verify after deployment:
   - `https://<your-domain>/` loads the portfolio and all images.
   - `https://<your-domain>/api/health` returns `{ "status": "ok", "mailConfigured": true, "turnstileConfigured": true, "rateLimitMode": "upstash" }`.
   - Submit a real enquiry from the deployed contact form and confirm the email arrives in your Gmail inbox with `Reply-To` set to the visitor's email.
