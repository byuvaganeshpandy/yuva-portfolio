'use strict';

const { getMailConfig } = require('../src/services/mailer');
const { getRateLimitMode } = require('../src/services/rateLimiter');
const { sendJson } = require('../src/utils/security');

/**
 * GET /api/health
 * Lightweight operational health check (never exposes credentials or personal emails).
 */
module.exports = function healthHandler(req, res) {
  if (req.method !== 'GET') {
    return sendJson(
      res,
      405,
      { success: false, error: 'Method not allowed. Use GET.' },
      { Allow: 'GET' }
    );
  }

  const mailConfig = getMailConfig();

  return sendJson(res, 200, {
    status: 'ok',
    mailConfigured: mailConfig.configured,
    turnstileConfigured: Boolean((process.env.TURNSTILE_SECRET_KEY || '').trim()),
    rateLimitMode: getRateLimitMode(),
  });
};
