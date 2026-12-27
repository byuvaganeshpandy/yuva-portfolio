'use strict';

const FIELD_LIMITS = {
  fullName: { min: 2, max: 120 },
  email: { min: 5, max: 254 },
  phone: { max: 30 },
  subject: { min: 2, max: 160 },
  message: { min: 10, max: 5000 },
  website: { max: 200 },
};

// Practical RFC-safe email syntax check (no spaces, valid local/domain, 2+ char TLD)
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;

// Allowed characters in optional phone input (international friendly)
const PHONE_CHARS_REGEX = /^\+?[0-9\s().-]+$/;

/**
 * Strip ASCII control characters (except \n and \t when multiline is allowed)
 * and normalize whitespace.
 */
function sanitizeString(value, { multiline = false } = {}) {
  if (typeof value !== 'string') return '';
  let cleaned = value.replace(/\0/g, '');
  if (multiline) {
    cleaned = cleaned
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      // Remove control chars except \t (0x09) and \n (0x0A)
      .replace(/[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  } else {
    cleaned = cleaned
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/[\x01-\x1F\x7F]/g, '')
      .replace(/\s{2,}/g, ' ');
  }
  return cleaned.trim();
}

/**
 * Strip CR/LF to prevent email header injection in Subject / From / Reply-To.
 */
function sanitizeHeaderValue(value) {
  return sanitizeString(value, { multiline: false }).replace(/[\r\n]/g, ' ');
}

/**
 * Escape untrusted text before interpolating into HTML email templates.
 */
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Validate an optional international phone number.
 * Accepts formats such as: +91 98765 43210, +1 (555) 234-5678, 9876543210
 * Must contain between 7 and 15 digits (ITU-T E.164 bounds).
 */
function isValidPhone(phone) {
  if (!phone) return true; // Optional
  if (phone.length > FIELD_LIMITS.phone.max) return false;
  if (!PHONE_CHARS_REGEX.test(phone)) return false;
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

/**
 * Validate an email address syntax and length.
 */
function isValidEmail(email) {
  if (!email || email.length < FIELD_LIMITS.email.min || email.length > FIELD_LIMITS.email.max) {
    return false;
  }
  if (email.includes('..')) return false;
  return EMAIL_REGEX.test(email);
}

/**
 * Validate and sanitize the incoming contact form payload.
 * Returns { valid, isSpam, errors, data }.
 */
function validateContactPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      valid: false,
      isSpam: false,
      errors: { form: 'Invalid request payload.' },
      data: null,
    };
  }

  // Honeypot check: bots often fill hidden "website" fields
  const honeypot = sanitizeString(body.website);
  if (honeypot.length > 0) {
    return {
      valid: false,
      isSpam: true,
      errors: { form: 'Submission rejected.' },
      data: null,
    };
  }

  const fullName = sanitizeString(body.fullName);
  const email = sanitizeString(body.email).toLowerCase();
  const phone = sanitizeString(body.phone);
  const subject = sanitizeString(body.subject);
  const message = sanitizeString(body.message, { multiline: true });
  const turnstileToken = sanitizeString(
    body.turnstileToken || body['cf-turnstile-response'] || ''
  );

  const errors = {};

  if (!fullName) {
    errors.fullName = 'Full Name is required.';
  } else if (fullName.length < FIELD_LIMITS.fullName.min) {
    errors.fullName = `Full Name must be at least ${FIELD_LIMITS.fullName.min} characters.`;
  } else if (fullName.length > FIELD_LIMITS.fullName.max) {
    errors.fullName = `Full Name must be at most ${FIELD_LIMITS.fullName.max} characters.`;
  }

  if (!email) {
    errors.email = 'Email Address is required.';
  } else if (!isValidEmail(email)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (phone && !isValidPhone(phone)) {
    errors.phone = 'Please enter a valid phone number (7–15 digits, optional + country code).';
  }

  if (!subject) {
    errors.subject = 'Subject is required.';
  } else if (subject.length < FIELD_LIMITS.subject.min) {
    errors.subject = `Subject must be at least ${FIELD_LIMITS.subject.min} characters.`;
  } else if (subject.length > FIELD_LIMITS.subject.max) {
    errors.subject = `Subject must be at most ${FIELD_LIMITS.subject.max} characters.`;
  }

  if (!message) {
    errors.message = 'Message / Project Requirements is required.';
  } else if (message.length < FIELD_LIMITS.message.min) {
    errors.message = `Message must be at least ${FIELD_LIMITS.message.min} characters.`;
  } else if (message.length > FIELD_LIMITS.message.max) {
    errors.message = `Message must be at most ${FIELD_LIMITS.message.max} characters.`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    isSpam: false,
    errors,
    data: {
      fullName,
      email,
      phone,
      subject,
      message,
      turnstileToken,
    },
  };
}

module.exports = {
  FIELD_LIMITS,
  sanitizeString,
  sanitizeHeaderValue,
  escapeHtml,
  isValidEmail,
  isValidPhone,
  validateContactPayload,
};
