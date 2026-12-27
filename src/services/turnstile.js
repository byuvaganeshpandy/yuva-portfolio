'use strict';

const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/**
 * Verify a Cloudflare Turnstile token server-side.
 *
 * Behavior:
 * - If TURNSTILE_SECRET_KEY is configured: requires token and verifies it against Cloudflare.
 * - If TURNSTILE_SECRET_KEY is not configured:
 *   - In production (NODE_ENV === 'production'), fails closed unless TURNSTILE_ENABLED=false.
 *   - In development/test, skips verification so local testing works out of the box.
 */
async function verifyTurnstileToken(token, remoteIp, options = {}) {
  const secretKey = process.env.TURNSTILE_SECRET_KEY || '';
  const explicitlyDisabled = process.env.TURNSTILE_ENABLED === 'false';
  const fetchImpl = options.fetchImpl || global.fetch;

  if (!secretKey) {
    if (explicitlyDisabled || process.env.NODE_ENV !== 'production') {
      return { success: true, skipped: true };
    }
    return {
      success: false,
      misconfigured: true,
      error: 'Bot protection is not configured on the server.',
    };
  }

  if (!token) {
    return {
      success: false,
      error: 'Please complete the security verification check.',
    };
  }

  const formData = new URLSearchParams();
  formData.append('secret', secretKey);
  formData.append('response', token);
  if (remoteIp) {
    formData.append('remoteip', remoteIp);
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    const response = await fetchImpl(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: formData.toString(),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      return {
        success: false,
        error: 'Security verification service is temporarily unavailable.',
      };
    }

    const result = await response.json();
    if (!result || result.success !== true) {
      return {
        success: false,
        error: 'Security verification failed. Please try again.',
        codes: Array.isArray(result && result['error-codes']) ? result['error-codes'] : [],
      };
    }

    return { success: true, skipped: false };
  } catch (err) {
    return {
      success: false,
      error: 'Unable to verify security check. Please try again shortly.',
    };
  }
}

module.exports = { verifyTurnstileToken, TURNSTILE_VERIFY_URL };
