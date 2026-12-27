'use strict';

require('dotenv').config();

const path = require('path');
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const { validateContactPayload } = require('./src/utils/validation');
const { verifyTurnstileToken } = require('./src/services/turnstile');
const { sendEnquiryEmail, getMailConfig } = require('./src/services/mailer');
const { getRateLimitMode } = require('./src/services/rateLimiter');
const { isAllowedOrigin } = require('./src/utils/security');

const STITCH_ROOT = path.join(__dirname, 'stitch_yuva_ganesh_pandy_portfolio');
const HOME_DIR = path.join(STITCH_ROOT, 'b._yuva_ganesh_pandy_portfolio_home');
const PUBLIC_DIR = path.join(__dirname, 'public');

/**
 * Create and configure the Express application.
 * Accepts optional dependency overrides for automated testing.
 */
function createApp(options = {}) {
  const app = express();
  const fetchImpl = options.fetchImpl;
  const rateLimitMax =
    Number(options.rateLimitMax ?? process.env.CONTACT_RATE_LIMIT_MAX) || 5;
  const rateLimitWindowMs =
    Number(options.rateLimitWindowMs ?? process.env.CONTACT_RATE_LIMIT_WINDOW_MS) ||
    15 * 60 * 1000;

  // Respect reverse proxy headers (Render, Railway, Vercel, Nginx, Cloudflare)
  app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);

  // Security headers (configured to allow existing Tailwind CDN, Google Fonts, and Turnstile)
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: [
            "'self'",
            "'unsafe-inline'",
            'https://cdn.tailwindcss.com',
            'https://challenges.cloudflare.com',
          ],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'", 'https://challenges.cloudflare.com'],
          frameSrc: ['https://challenges.cloudflare.com'],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    })
  );

  // Strict request body size limit for JSON API requests
  app.use('/api', express.json({ limit: '16kb', strict: true }));

  // Handle malformed JSON or oversized payloads cleanly without leaking internals
  app.use('/api', (err, req, res, next) => {
    if (err && err.type === 'entity.too.large') {
      return res.status(413).json({
        success: false,
        error: 'Request payload is too large. Maximum allowed size is 16 KB.',
      });
    }
    if (err && err instanceof SyntaxError && err.status === 400) {
      return res.status(400).json({
        success: false,
        error: 'Invalid JSON request body.',
      });
    }
    return next(err);
  });

  // Rate limiter for contact form submissions
  const contactLimiter = rateLimit({
    windowMs: rateLimitWindowMs,
    max: rateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: 'Too many enquiries submitted from this IP. Please wait a few minutes and try again.',
    },
  });

  // Health check endpoint (never exposes secrets)
  app.get('/api/health', (req, res) => {
    const mailConfig = getMailConfig();
    res.json({
      status: 'ok',
      mailConfigured: mailConfig.configured,
      turnstileConfigured: Boolean((process.env.TURNSTILE_SECRET_KEY || '').trim()),
      rateLimitMode: getRateLimitMode(),
    });
  });

  // Public frontend config endpoint (exposes ONLY the public Turnstile site key)
  app.get('/api/contact/config', (req, res) => {
    const siteKey = (process.env.TURNSTILE_SITE_KEY || '').trim();
    const secretConfigured = Boolean((process.env.TURNSTILE_SECRET_KEY || '').trim());
    res.json({
      turnstileEnabled: Boolean(siteKey && secretConfigured),
      turnstileSiteKey: siteKey && secretConfigured ? siteKey : null,
    });
  });

  // POST /api/contact — Secure enquiry submission endpoint
  app.post('/api/contact', contactLimiter, async (req, res) => {
    if (!isAllowedOrigin(req)) {
      return res.status(403).json({
        success: false,
        error: 'Cross-origin submissions are not permitted.',
      });
    }
    try {
      // 1. Validate & sanitize payload (includes honeypot check)
      const validation = validateContactPayload(req.body);
      if (validation.isSpam) {
        return res.status(400).json({
          success: false,
          error: 'Unable to process this submission.',
        });
      }
      if (!validation.valid) {
        return res.status(400).json({
          success: false,
          error: 'Please correct the highlighted fields and try again.',
          errors: validation.errors,
        });
      }

      const data = validation.data;

      // 2. Verify Cloudflare Turnstile bot protection server-side
      const clientIp = req.ip || req.socket?.remoteAddress || '';
      const turnstileResult = await verifyTurnstileToken(
        data.turnstileToken,
        clientIp,
        { fetchImpl }
      );
      if (!turnstileResult.success) {
        const status = turnstileResult.misconfigured ? 503 : 403;
        return res.status(status).json({
          success: false,
          error: turnstileResult.error || 'Security verification failed.',
        });
      }

      // 3. Deliver email via Resend API
      const receipt = await sendEnquiryEmail(data, { fetchImpl });

      return res.status(200).json({
        success: true,
        message: 'Your enquiry has been sent successfully. I will get back to you soon.',
        id: receipt.id,
        submittedAt: receipt.submittedAt,
      });
    } catch (err) {
      const status = err && Number.isInteger(err.status) ? err.status : 500;
      const publicMessage =
        err && typeof err.publicMessage === 'string'
          ? err.publicMessage
          : 'An unexpected error occurred while sending your message. Please try again later.';

      if (process.env.NODE_ENV !== 'test') {
        console.error('[POST /api/contact]', err.code || 'INTERNAL_ERROR', err.message);
      }

      return res.status(status).json({
        success: false,
        error: publicMessage,
      });
    }
  });

  // Static assets (contact form JS, etc.)
  app.use('/public', express.static(PUBLIC_DIR));

  // Existing Stitch portfolio images
  app.use('/images', express.static(path.join(HOME_DIR, 'images')));

  // Map existing relative project detail links without altering those sections
  app.get('/jobaresure-detail/JobAreSureDetail.html', (req, res) => {
    res.sendFile(path.join(STITCH_ROOT, 'jobaresure_project_detail', 'code.html'));
  });
  app.get('/propready-detail/PropReadyDetail.html', (req, res) => {
    res.sendFile(path.join(STITCH_ROOT, 'propready_project_detail', 'code.html'));
  });
  app.get('/liver-detection-detail/LiverDetectionDetail.html', (req, res) => {
    res.sendFile(
      path.join(
        STITCH_ROOT,
        'ultrasound_liver_disease_detection_project_detail',
        'code.html'
      )
    );
  });

  // Home page (Stitch-generated HTML)
  app.get('/', (req, res) => {
    res.sendFile(path.join(HOME_DIR, 'code.html'));
  });

  // Fallback 404 for unknown API routes
  app.use('/api', (req, res) => {
    res.status(404).json({ success: false, error: 'API endpoint not found.' });
  });

  return app;
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const app = createApp();
  app.listen(port, () => {
    const mailConfig = getMailConfig();
    console.log(`Portfolio server running at http://localhost:${port}`);
    if (!mailConfig.configured) {
      console.warn(
        `[Warning] Email not fully configured. Missing env vars: ${mailConfig.missing.join(', ')}`
      );
    }
    if (!process.env.TURNSTILE_SECRET_KEY) {
      console.warn(
        '[Info] TURNSTILE_SECRET_KEY not set. Turnstile verification will be skipped in development mode.'
      );
    }
  });
}

module.exports = { createApp };
