'use strict';

const { sendJson } = require('../../src/utils/security');

/**
 * GET /api/contact/config
 * Returns only the public Cloudflare Turnstile site key when fully configured.
 * Never exposes secret keys or email credentials.
 */
module.exports = function contactConfigHandler(req, res) {
  if (req.method !== 'GET') {
    return sendJson(
      res,
      405,
      { success: false, error: 'Method not allowed. Use GET.' },
      { Allow: 'GET' }
    );
  }

  const siteKey = (process.env.TURNSTILE_SITE_KEY || '').trim();
  const secretConfigured = Boolean((process.env.TURNSTILE_SECRET_KEY || '').trim());

  return sendJson(res, 200, {
    turnstileEnabled: Boolean(siteKey && secretConfigured),
    turnstileSiteKey: siteKey && secretConfigured ? siteKey : null,
  });
};
