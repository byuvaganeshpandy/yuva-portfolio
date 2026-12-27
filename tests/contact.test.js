'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const { createApp } = require('../server');
const { buildEnquiryEmail } = require('../src/utils/emailTemplate');
const {
  validateContactPayload,
  isValidEmail,
  isValidPhone,
  sanitizeString,
  escapeHtml,
} = require('../src/utils/validation');

// Helper: spin up app on an ephemeral port and return { baseUrl, close }
function startServer(options = {}) {
  return new Promise((resolve) => {
    const app = createApp(options);
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

function setEnv(vars) {
  const prev = {};
  for (const [k, v] of Object.entries(vars)) {
    prev[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  return () => {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  };
}

const VALID_PAYLOAD = {
  fullName: 'Ada Lovelace',
  email: 'ada@example.com',
  phone: '+44 20 7946 0958',
  subject: 'Full-Stack Role Inquiry',
  message: 'Hi, I would love to discuss an engineering opportunity on our team.',
  website: '',
};

test('Email template formats subject, fields, timestamp, and escapes HTML', () => {
  const date = new Date('2026-12-27T13:35:00.000Z');
  const email = buildEnquiryEmail(
    {
      fullName: 'Ada <script>alert(1)</script>',
      email: 'ada@example.com',
      phone: '',
      subject: 'Project <b>Inquiry</b>',
      message: 'Line 1\n<img src=x onerror=alert(1)>',
    },
    date
  );

  assert.match(email.subject, /^New Portfolio Enquiry – /);
  assert.ok(!email.subject.includes('\n'));
  assert.ok(email.text.includes('Phone: Not provided'));
  assert.ok(email.text.includes('Source: Personal Portfolio Website'));
  assert.ok(email.text.includes('2026-12-27 13:35:00 UTC'));
  assert.ok(!email.html.includes('<script>'));
  assert.ok(email.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(email.html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(email.html.includes('Line 1<br>'));
});

test('Validation helpers handle email, phone, sanitization, and escaping', () => {
  assert.equal(isValidEmail('valid.user+tag@sub.domain.com'), true);
  assert.equal(isValidEmail('bad-email'), false);
  assert.equal(isValidEmail('user..name@example.com'), false);
  assert.equal(isValidEmail('user@domain'), false);

  assert.equal(isValidPhone(''), true);
  assert.equal(isValidPhone('+91 98765 43210'), true);
  assert.equal(isValidPhone('+1 (555) 234-5678'), true);
  assert.equal(isValidPhone('12345'), false);
  assert.equal(isValidPhone('abc-def-ghij'), false);
  assert.equal(isValidPhone('+1234567890123456'), false);

  assert.equal(sanitizeString('  Hello\r\nWorld\0  '), 'Hello World');
  assert.equal(escapeHtml(`<&>"'`), '&lt;&amp;&gt;&quot;&#39;');

  const spamCheck = validateContactPayload({ ...VALID_PAYLOAD, website: 'http://spam.example' });
  assert.equal(spamCheck.isSpam, true);
  assert.equal(spamCheck.valid, false);
});

test('1. Valid submission sends email via Resend with Reply-To and returns 200', async () => {
  const restore = setEnv({
    NODE_ENV: 'test',
    RESEND_API_KEY: 're_test_key',
    CONTACT_RECEIVER_EMAIL: 'owner@example.com',
    CONTACT_FROM_EMAIL: 'Portfolio <onboarding@resend.dev>',
    TURNSTILE_SECRET_KEY: undefined,
  });

  let capturedCall = null;
  const mockFetch = async (url, init) => {
    capturedCall = { url, init, body: JSON.parse(init.body) };
    return {
      ok: true,
      status: 200,
      json: async () => ({ id: 'email_mock_123' }),
    };
  };

  const srv = await startServer({ fetchImpl: mockFetch, rateLimitMax: 20 });
  try {
    const res = await fetch(`${srv.baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_PAYLOAD),
    });
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.id, 'email_mock_123');
    assert.ok(capturedCall);
    assert.equal(capturedCall.url, 'https://api.resend.com/emails');
    assert.equal(capturedCall.init.headers.Authorization, 'Bearer re_test_key');
    assert.deepEqual(capturedCall.body.to, ['owner@example.com']);
    assert.equal(capturedCall.body.reply_to, 'ada@example.com');
    assert.equal(capturedCall.body.subject, 'New Portfolio Enquiry – Ada Lovelace');
  } finally {
    await srv.close();
    restore();
  }
});

test('2. Missing required fields returns 400 with field errors and never sends email', async () => {
  const restore = setEnv({
    NODE_ENV: 'test',
    RESEND_API_KEY: 're_test_key',
    CONTACT_RECEIVER_EMAIL: 'owner@example.com',
    CONTACT_FROM_EMAIL: 'Portfolio <onboarding@resend.dev>',
    TURNSTILE_SECRET_KEY: undefined,
  });

  let emailCalled = false;
  const mockFetch = async () => {
    emailCalled = true;
    return { ok: true, status: 200, json: async () => ({ id: 'should_not_happen' }) };
  };

  const srv = await startServer({ fetchImpl: mockFetch, rateLimitMax: 20 });
  try {
    const res = await fetch(`${srv.baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: '', email: '', subject: '', message: '' }),
    });
    const body = await res.json();

    assert.equal(res.status, 400);
    assert.equal(body.success, false);
    assert.ok(body.errors.fullName);
    assert.ok(body.errors.email);
    assert.ok(body.errors.subject);
    assert.ok(body.errors.message);
    assert.equal(emailCalled, false);
  } finally {
    await srv.close();
    restore();
  }
});

test('3. Invalid email address returns 400', async () => {
  const restore = setEnv({
    NODE_ENV: 'test',
    RESEND_API_KEY: 're_test_key',
    CONTACT_RECEIVER_EMAIL: 'owner@example.com',
    CONTACT_FROM_EMAIL: 'Portfolio <onboarding@resend.dev>',
    TURNSTILE_SECRET_KEY: undefined,
  });

  const srv = await startServer({ rateLimitMax: 20 });
  try {
    const res = await fetch(`${srv.baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...VALID_PAYLOAD, email: 'not-an-email' }),
    });
    const body = await res.json();

    assert.equal(res.status, 400);
    assert.equal(body.success, false);
    assert.ok(body.errors.email);
  } finally {
    await srv.close();
    restore();
  }
});

test('4. Invalid phone number returns 400', async () => {
  const restore = setEnv({
    NODE_ENV: 'test',
    RESEND_API_KEY: 're_test_key',
    CONTACT_RECEIVER_EMAIL: 'owner@example.com',
    CONTACT_FROM_EMAIL: 'Portfolio <onboarding@resend.dev>',
    TURNSTILE_SECRET_KEY: undefined,
  });

  const srv = await startServer({ rateLimitMax: 20 });
  try {
    const res = await fetch(`${srv.baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...VALID_PAYLOAD, phone: 'invalid-phone!!' }),
    });
    const body = await res.json();

    assert.equal(res.status, 400);
    assert.equal(body.success, false);
    assert.ok(body.errors.phone);
  } finally {
    await srv.close();
    restore();
  }
});

test('5. Honeypot spam submission and Turnstile failure are rejected without sending email', async () => {
  const restore = setEnv({
    NODE_ENV: 'test',
    RESEND_API_KEY: 're_test_key',
    CONTACT_RECEIVER_EMAIL: 'owner@example.com',
    CONTACT_FROM_EMAIL: 'Portfolio <onboarding@resend.dev>',
    TURNSTILE_SECRET_KEY: 'turnstile_test_secret',
  });

  let emailCalled = false;
  const mockFetch = async (url) => {
    if (url.includes('turnstile')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ success: false, 'error-codes': ['invalid-input-response'] }),
      };
    }
    emailCalled = true;
    return { ok: true, status: 200, json: async () => ({ id: 'bad' }) };
  };

  const srv = await startServer({ fetchImpl: mockFetch, rateLimitMax: 20 });
  try {
    // Honeypot triggered
    const honeypotRes = await fetch(`${srv.baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...VALID_PAYLOAD, website: 'https://bot.example' }),
    });
    assert.equal(honeypotRes.status, 400);

    // Missing Turnstile token
    const missingTokenRes = await fetch(`${srv.baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_PAYLOAD),
    });
    assert.equal(missingTokenRes.status, 403);

    // Invalid Turnstile token
    const badTokenRes = await fetch(`${srv.baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...VALID_PAYLOAD, turnstileToken: 'bad-token' }),
    });
    assert.equal(badTokenRes.status, 403);

    assert.equal(emailCalled, false);
  } finally {
    await srv.close();
    restore();
  }
});

test('6. Rate limiting blocks excessive requests with 429', async () => {
  const restore = setEnv({
    NODE_ENV: 'test',
    RESEND_API_KEY: 're_test_key',
    CONTACT_RECEIVER_EMAIL: 'owner@example.com',
    CONTACT_FROM_EMAIL: 'Portfolio <onboarding@resend.dev>',
    TURNSTILE_SECRET_KEY: undefined,
  });

  const mockFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ id: 'ok_id' }),
  });

  const srv = await startServer({ fetchImpl: mockFetch, rateLimitMax: 2, rateLimitWindowMs: 60000 });
  try {
    const r1 = await fetch(`${srv.baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_PAYLOAD),
    });
    const r2 = await fetch(`${srv.baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_PAYLOAD),
    });
    const r3 = await fetch(`${srv.baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_PAYLOAD),
    });

    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.equal(r3.status, 429);
  } finally {
    await srv.close();
    restore();
  }
});

test('7. Email provider failure returns 502 without leaking secrets', async () => {
  const restore = setEnv({
    NODE_ENV: 'test',
    RESEND_API_KEY: 're_super_secret_key',
    CONTACT_RECEIVER_EMAIL: 'owner@example.com',
    CONTACT_FROM_EMAIL: 'Portfolio <onboarding@resend.dev>',
    TURNSTILE_SECRET_KEY: undefined,
  });

  const mockFetch = async () => ({
    ok: false,
    status: 500,
    json: async () => ({ message: 'Internal failure mentioning re_super_secret_key' }),
  });

  const srv = await startServer({ fetchImpl: mockFetch, rateLimitMax: 20 });
  try {
    const res = await fetch(`${srv.baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_PAYLOAD),
    });
    const body = await res.json();

    assert.equal(res.status, 502);
    assert.equal(body.success, false);
    assert.ok(!JSON.stringify(body).includes('re_super_secret_key'));
  } finally {
    await srv.close();
    restore();
  }
});

test('8. Missing API credentials returns 503 with safe error message', async () => {
  const restore = setEnv({
    NODE_ENV: 'test',
    RESEND_API_KEY: undefined,
    CONTACT_RECEIVER_EMAIL: undefined,
    CONTACT_FROM_EMAIL: undefined,
    TURNSTILE_SECRET_KEY: undefined,
  });

  const srv = await startServer({ rateLimitMax: 20 });
  try {
    const res = await fetch(`${srv.baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_PAYLOAD),
    });
    const body = await res.json();

    assert.equal(res.status, 503);
    assert.equal(body.success, false);
    assert.ok(body.error.includes('currently unavailable'));
  } finally {
    await srv.close();
    restore();
  }
});

test('9. Oversized payload is rejected with 413 and home page serves with form', async () => {
  const restore = setEnv({ NODE_ENV: 'test' });
  const srv = await startServer({ rateLimitMax: 20 });
  try {
    const hugeRes = await fetch(`${srv.baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...VALID_PAYLOAD, message: 'a'.repeat(20000) }),
    });
    assert.equal(hugeRes.status, 413);

    const homeRes = await fetch(`${srv.baseUrl}/`);
    assert.equal(homeRes.status, 200);
    const homeHtml = await homeRes.text();
    assert.ok(!homeHtml.includes('id="contact"'));
    assert.ok(!homeHtml.includes('id="contact-form"'));
    assert.ok(!homeHtml.includes('/public/js/contact.js'));
    assert.ok(homeHtml.includes('/images/about-portrait.png'));
    assert.ok(homeHtml.includes('id="get-in-touch-panel"'));
    assert.ok(homeHtml.includes('/public/js/contact-panel.js'));
    assert.ok(!homeHtml.includes('data:image/'));
  } finally {
    await srv.close();
    restore();
  }
});

// ---- Vercel Serverless Function Tests ----

function createMockRes() {
  const headers = {};
  let statusCode = 200;
  let rawBody = '';
  return {
    setHeader(k, v) {
      headers[k.toLowerCase()] = v;
    },
    getHeader(k) {
      return headers[k.toLowerCase()];
    },
    get statusCode() {
      return statusCode;
    },
    set statusCode(v) {
      statusCode = v;
    },
    end(chunk) {
      if (chunk) rawBody += String(chunk);
    },
    json() {
      return rawBody ? JSON.parse(rawBody) : null;
    },
  };
}

test('Vercel api/contact.js handles valid POST, 405, cross-origin 403, and Upstash rate limit', async () => {
  const { createContactHandler } = require('../api/contact');
  const { clearMemoryRateLimits } = require('../src/services/rateLimiter');
  clearMemoryRateLimits();

  const restore = setEnv({
    NODE_ENV: 'production',
    RESEND_API_KEY: 're_prod_mock',
    CONTACT_RECEIVER_EMAIL: 'owner@example.com',
    CONTACT_FROM_EMAIL: 'Portfolio <contact@example.com>',
    TURNSTILE_SECRET_KEY: 'ts_prod_mock',
    UPSTASH_REDIS_REST_URL: 'https://mock-upstash.example',
    UPSTASH_REDIS_REST_TOKEN: 'upstash_mock_token',
  });

  let redisCalls = 0;
  const mockFetch = async (url) => {
    if (url.includes('mock-upstash.example/pipeline')) {
      redisCalls += 1;
      return {
        ok: true,
        status: 200,
        json: async () => [
          { result: redisCalls }, // INCR count
          { result: 1 }, // PEXPIRE
          { result: 900000 }, // PTTL
        ],
      };
    }
    if (url.includes('turnstile')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ success: true }),
      };
    }
    if (url.includes('resend.com')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ id: 'vercel_email_1' }),
      };
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  try {
    const handler = createContactHandler({ fetchImpl: mockFetch, rateLimitMax: 1 });

    // Non-POST returns 405
    const res405 = createMockRes();
    await handler({ method: 'GET', headers: {} }, res405);
    assert.equal(res405.statusCode, 405);
    assert.equal(res405.getHeader('allow'), 'POST');

    // Cross-origin POST returns 403
    const res403 = createMockRes();
    await handler(
      {
        method: 'POST',
        headers: {
          host: 'my-portfolio.vercel.app',
          origin: 'https://evil.example.com',
          'x-forwarded-for': '203.0.113.10',
        },
        body: { ...VALID_PAYLOAD, turnstileToken: 'ok' },
      },
      res403
    );
    assert.equal(res403.statusCode, 403);

    // Valid same-origin POST returns 200 via Upstash + Turnstile + Resend
    const res200 = createMockRes();
    await handler(
      {
        method: 'POST',
        headers: {
          host: 'my-portfolio.vercel.app',
          origin: 'https://my-portfolio.vercel.app',
          'x-forwarded-for': '203.0.113.10',
        },
        body: { ...VALID_PAYLOAD, turnstileToken: 'ok' },
      },
      res200
    );
    assert.equal(res200.statusCode, 200);
    assert.equal(res200.json().success, true);
    assert.equal(res200.json().id, 'vercel_email_1');

    // Second request exceeds Upstash limit of 1 -> 429
    const res429 = createMockRes();
    await handler(
      {
        method: 'POST',
        headers: {
          host: 'my-portfolio.vercel.app',
          origin: 'https://my-portfolio.vercel.app',
          'x-forwarded-for': '203.0.113.10',
        },
        body: { ...VALID_PAYLOAD, turnstileToken: 'ok' },
      },
      res429
    );
    assert.equal(res429.statusCode, 429);
    assert.equal(redisCalls, 2);
  } finally {
    clearMemoryRateLimits();
    restore();
  }
});

test('Vercel api/contact.js fails closed when Turnstile secret is missing in production', async () => {
  const { createContactHandler } = require('../api/contact');
  const { clearMemoryRateLimits } = require('../src/services/rateLimiter');
  clearMemoryRateLimits();

  const restore = setEnv({
    NODE_ENV: 'production',
    RESEND_API_KEY: 're_prod_mock',
    CONTACT_RECEIVER_EMAIL: 'owner@example.com',
    CONTACT_FROM_EMAIL: 'Portfolio <contact@example.com>',
    TURNSTILE_SECRET_KEY: undefined,
    TURNSTILE_ENABLED: undefined,
    UPSTASH_REDIS_REST_URL: undefined,
    UPSTASH_REDIS_REST_TOKEN: undefined,
  });

  try {
    const handler = createContactHandler({ rateLimitMax: 10 });
    const res = createMockRes();
    await handler(
      {
        method: 'POST',
        headers: { host: 'my-portfolio.vercel.app', 'x-forwarded-for': '198.51.100.2' },
        body: VALID_PAYLOAD,
      },
      res
    );
    assert.equal(res.statusCode, 503);
    assert.equal(res.json().success, false);
  } finally {
    clearMemoryRateLimits();
    restore();
  }
});

test('Vercel api/health.js and api/contact/config.js never leak secrets', () => {
  const healthHandler = require('../api/health');
  const configHandler = require('../api/contact/config');

  const restore = setEnv({
    RESEND_API_KEY: 're_top_secret_never_leak',
    CONTACT_RECEIVER_EMAIL: 'private-gmail@example.com',
    CONTACT_FROM_EMAIL: 'Portfolio <contact@example.com>',
    TURNSTILE_SITE_KEY: 'public_site_key_123',
    TURNSTILE_SECRET_KEY: 'private_turnstile_secret_456',
    UPSTASH_REDIS_REST_URL: undefined,
    UPSTASH_REDIS_REST_TOKEN: undefined,
  });

  try {
    const healthRes = createMockRes();
    healthHandler({ method: 'GET', headers: {} }, healthRes);
    assert.equal(healthRes.statusCode, 200);
    const healthBody = healthRes.json();
    assert.equal(healthBody.status, 'ok');
    assert.equal(healthBody.mailConfigured, true);
    assert.equal(healthBody.turnstileConfigured, true);
    assert.equal(healthBody.rateLimitMode, 'memory');
    assert.ok(!JSON.stringify(healthBody).includes('re_top_secret_never_leak'));
    assert.ok(!JSON.stringify(healthBody).includes('private-gmail@example.com'));

    const configRes = createMockRes();
    configHandler({ method: 'GET', headers: {} }, configRes);
    assert.equal(configRes.statusCode, 200);
    const configBody = configRes.json();
    assert.equal(configBody.turnstileEnabled, true);
    assert.equal(configBody.turnstileSiteKey, 'public_site_key_123');
    assert.ok(!JSON.stringify(configBody).includes('private_turnstile_secret_456'));
  } finally {
    restore();
  }
});

test('Mailer supports CONTACT_TO_EMAIL environment variable', () => {
  const { getMailConfig } = require('../src/services/mailer');
  const restore = setEnv({
    RESEND_API_KEY: 're_mock_key_value',
    CONTACT_TO_EMAIL: 'destination@example.com',
    CONTACT_RECEIVER_EMAIL: undefined,
    CONTACT_FROM_EMAIL: 'Portfolio <contact@example.com>',
  });
  try {
    const cfg = getMailConfig();
    assert.equal(cfg.configured, true);
    assert.equal(cfg.receiverEmail, 'destination@example.com');
    assert.deepEqual(cfg.missing, []);
  } finally {
    restore();
  }
});

test('Mailer treats Resend 401 auth failure and 422 sender rejection as safe errors', async () => {
  const { sendEnquiryEmail } = require('../src/services/mailer');
  const restore = setEnv({
    NODE_ENV: 'test',
    RESEND_API_KEY: 're_invalid_mock_key',
    CONTACT_TO_EMAIL: 'destination@example.com',
    CONTACT_FROM_EMAIL: 'Unverified <contact@unverified.example>',
  });
  try {
    await assert.rejects(
      () =>
        sendEnquiryEmail(VALID_PAYLOAD, {
          fetchImpl: async () => ({
            ok: false,
            status: 401,
            json: async () => ({ name: 'validation_error', message: 'API key is invalid' }),
          }),
        }),
      (err) => err.code === 'MAIL_AUTH_ERROR' && err.status === 502 && !err.publicMessage.includes('re_invalid')
    );

    await assert.rejects(
      () =>
        sendEnquiryEmail(VALID_PAYLOAD, {
          fetchImpl: async () => ({
            ok: false,
            status: 422,
            json: async () => ({ name: 'validation_error', message: 'Domain not verified' }),
          }),
        }),
      (err) => err.code === 'MAIL_SENDER_ERROR' && err.status === 502
    );

    await assert.rejects(
      () =>
        sendEnquiryEmail(VALID_PAYLOAD, {
          fetchImpl: async () => ({
            ok: true,
            status: 200,
            json: async () => ({ error: { message: 'Unexpected provider error' } }),
          }),
        }),
      (err) => err.status === 502
    );
  } finally {
    restore();
  }
});

