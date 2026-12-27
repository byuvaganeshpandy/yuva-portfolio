'use strict';

const { validateContactPayload } = require('../src/utils/validation');
const { verifyTurnstileToken } = require('../src/services/turnstile');
const { sendEnquiryEmail } = require('../src/services/mailer');
const { checkRateLimit } = require('../src/services/rateLimiter');
const {
  getClientIp,
  isAllowedOrigin,
  readJsonBody,
  sendJson,
} = require('../src/utils/security');

/**
 * Factory to create the POST /api/contact Vercel serverless handler.
 * Accepts optional dependency overrides for automated testing.
 */
function createContactHandler(options = {}) {
  const fetchImpl = options.fetchImpl;
  const rateLimitMax = options.rateLimitMax;
  const rateLimitWindowMs = options.rateLimitWindowMs;

  return async function contactHandler(req, res) {
    if (req.method !== 'POST') {
      return sendJson(
        res,
        405,
        { success: false, error: 'Method not allowed. Use POST.' },
        { Allow: 'POST' }
      );
    }

    if (!isAllowedOrigin(req)) {
      return sendJson(res, 403, {
        success: false,
        error: 'Cross-origin submissions are not permitted.',
      });
    }

    const clientIp = getClientIp(req);

    // Rate limiting (Upstash Redis distributed store when configured; memory fallback otherwise)
    const rateResult = await checkRateLimit(clientIp, {
      fetchImpl,
      max: rateLimitMax,
      windowMs: rateLimitWindowMs,
    });

    const rateHeaders = {
      'X-RateLimit-Remaining': String(rateResult.remaining),
      'Retry-After': String(rateResult.resetSeconds),
    };

    if (!rateResult.allowed) {
      return sendJson(
        res,
        429,
        {
          success: false,
          error:
            'Too many enquiries submitted from this IP. Please wait a few minutes and try again.',
        },
        rateHeaders
      );
    }

    try {
      const body = await readJsonBody(req);

      // 1. Validate & sanitize payload (includes honeypot check)
      const validation = validateContactPayload(body);
      if (validation.isSpam) {
        return sendJson(
          res,
          400,
          { success: false, error: 'Unable to process this submission.' },
          rateHeaders
        );
      }
      if (!validation.valid) {
        return sendJson(
          res,
          400,
          {
            success: false,
            error: 'Please correct the highlighted fields and try again.',
            errors: validation.errors,
          },
          rateHeaders
        );
      }

      const data = validation.data;

      // 2. Verify Cloudflare Turnstile bot protection server-side
      const turnstileResult = await verifyTurnstileToken(data.turnstileToken, clientIp, {
        fetchImpl,
      });
      if (!turnstileResult.success) {
        const status = turnstileResult.misconfigured ? 503 : 403;
        return sendJson(
          res,
          status,
          {
            success: false,
            error: turnstileResult.error || 'Security verification failed.',
          },
          rateHeaders
        );
      }

      // 3. Deliver email via Resend API
      const receipt = await sendEnquiryEmail(data, { fetchImpl });

      return sendJson(
        res,
        200,
        {
          success: true,
          message: 'Your enquiry has been sent successfully. I will get back to you soon.',
          id: receipt.id,
          submittedAt: receipt.submittedAt,
        },
        rateHeaders
      );
    } catch (err) {
      const status = err && Number.isInteger(err.status) ? err.status : 500;
      const publicMessage =
        err && typeof err.publicMessage === 'string'
          ? err.publicMessage
          : 'An unexpected error occurred while sending your message. Please try again later.';

      if (process.env.NODE_ENV !== 'test') {
        console.error('[POST /api/contact]', err.code || 'INTERNAL_ERROR', err.message);
      }

      return sendJson(
        res,
        status,
        {
          success: false,
          error: publicMessage,
        },
        rateHeaders
      );
    }
  };
}

const handler = createContactHandler();
handler.createContactHandler = createContactHandler;

module.exports = handler;
