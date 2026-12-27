'use strict';

const { buildEnquiryEmail } = require('../utils/emailTemplate');
const { sanitizeHeaderValue } = require('../utils/validation');

const RESEND_API_URL = 'https://api.resend.com/emails';

/**
 * Read and validate required email provider configuration from environment variables.
 * Never hardcodes credentials or personal email addresses.
 */
function getMailConfig() {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const receiverEmail = (
    process.env.CONTACT_TO_EMAIL ||
    process.env.CONTACT_RECEIVER_EMAIL ||
    ''
  ).trim();
  const fromEmail = (process.env.CONTACT_FROM_EMAIL || '').trim();

  const missing = [];
  if (!apiKey) missing.push('RESEND_API_KEY');
  if (!receiverEmail) missing.push('CONTACT_TO_EMAIL');
  if (!fromEmail) missing.push('CONTACT_FROM_EMAIL');

  return {
    configured: missing.length === 0,
    missing,
    apiKey,
    receiverEmail,
    fromEmail,
  };
}

/**
 * Send a validated enquiry email via Resend REST API.
 * Throws a safe error object with { status, code, publicMessage } on failure.
 */
async function sendEnquiryEmail(enquiryData, options = {}) {
  const config = getMailConfig();
  if (!config.configured) {
    const err = new Error(`Missing mail configuration: ${config.missing.join(', ')}`);
    err.status = 503;
    err.code = 'MAIL_NOT_CONFIGURED';
    err.publicMessage =
      'The contact email service is currently unavailable. Please try again later.';
    throw err;
  }

  const fetchImpl = options.fetchImpl || global.fetch;
  const submittedAt = options.submittedAt || new Date();
  const { subject, text, html } = buildEnquiryEmail(enquiryData, submittedAt);

  const payload = {
    from: config.fromEmail,
    to: [config.receiverEmail],
    reply_to: sanitizeHeaderValue(enquiryData.email),
    subject,
    text,
    html,
  };

  let response;
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    response = await fetchImpl(RESEND_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
  } catch (networkErr) {
    const err = new Error('Network error communicating with Resend API.');
    err.status = 502;
    err.code = 'MAIL_NETWORK_ERROR';
    err.publicMessage =
      'Unable to deliver your message right now. Please try again in a moment.';
    throw err;
  }

  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok || (body && body.error) || !body || !body.id) {
    let stage = 'provider_error';
    if (response.status === 401 || response.status === 403) {
      stage = 'auth_error';
    } else if (response.status === 422 || response.status === 400) {
      stage = 'sender_or_validation_error';
    }

    if (process.env.NODE_ENV !== 'test') {
      console.error(
        `[mailer] stage=${stage} status=${response.status} hasBodyError=${Boolean(body && body.error)}`
      );
    }

    const err = new Error(`Resend API error (stage=${stage}, HTTP ${response.status}).`);
    err.status = 502;
    err.code =
      stage === 'auth_error'
        ? 'MAIL_AUTH_ERROR'
        : stage === 'sender_or_validation_error'
          ? 'MAIL_SENDER_ERROR'
          : 'MAIL_PROVIDER_ERROR';
    err.publicMessage =
      'The email service could not accept your message right now. Please try again later.';
    err.providerStatus = response.status;
    throw err;
  }

  return { id: body.id, submittedAt: submittedAt.toISOString() };
}

module.exports = {
  getMailConfig,
  sendEnquiryEmail,
  RESEND_API_URL,
};
