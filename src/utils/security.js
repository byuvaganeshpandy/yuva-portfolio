'use strict';

const MAX_BODY_BYTES = 16 * 1024; // 16 KB

/**
 * Extract the client IP address safely in both Vercel serverless and local Express.
 */
function getClientIp(req) {
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return String(forwarded[0]).split(',')[0].trim();
  }
  const realIp = req.headers?.['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

/**
 * Enforce same-origin requests when an Origin header is present.
 * Allows requests without an Origin header (e.g. curl / server-side tests)
 * and any origin explicitly listed in ALLOWED_ORIGINS (comma-separated).
 */
function isAllowedOrigin(req) {
  const originHeader = req.headers?.origin;
  if (!originHeader || typeof originHeader !== 'string') {
    return true;
  }

  let originUrl;
  try {
    originUrl = new URL(originHeader);
  } catch {
    return false;
  }

  const host = req.headers?.['x-forwarded-host'] || req.headers?.host || '';
  if (host && originUrl.host === host) {
    return true;
  }

  const extraAllowed = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return extraAllowed.includes(originHeader) || extraAllowed.includes(originUrl.origin);
}

/**
 * Read and parse a JSON body safely for Vercel Node.js serverless functions
 * with a strict byte size cap (16 KB).
 */
async function readJsonBody(req, maxBytes = MAX_BODY_BYTES) {
  const contentLengthHeader = req.headers?.['content-length'];
  if (contentLengthHeader !== undefined) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      const err = new Error('Request payload too large');
      err.status = 413;
      err.publicMessage = 'Request payload is too large. Maximum allowed size is 16 KB.';
      throw err;
    }
  }

  // If Vercel runtime already parsed req.body, still enforce byte limit
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf8') > maxBytes) {
        const err = new Error('Request payload too large');
        err.status = 413;
        err.publicMessage = 'Request payload is too large. Maximum allowed size is 16 KB.';
        throw err;
      }
      try {
        return JSON.parse(req.body);
      } catch {
        const err = new Error('Invalid JSON');
        err.status = 400;
        err.publicMessage = 'Invalid JSON request body.';
        throw err;
      }
    }
    if (typeof req.body === 'object') {
      const size = Buffer.byteLength(JSON.stringify(req.body), 'utf8');
      if (size > maxBytes) {
        const err = new Error('Request payload too large');
        err.status = 413;
        err.publicMessage = 'Request payload is too large. Maximum allowed size is 16 KB.';
        throw err;
      }
      return req.body;
    }
  }

  // Otherwise stream raw request bytes
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;

    req.on('data', (chunk) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;
      if (totalBytes > maxBytes) {
        settled = true;
        const err = new Error('Request payload too large');
        err.status = 413;
        err.publicMessage = 'Request payload is too large. Maximum allowed size is 16 KB.';
        reject(err);
        req.destroy?.();
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw.trim()) {
        const err = new Error('Empty request body');
        err.status = 400;
        err.publicMessage = 'Invalid JSON request body.';
        reject(err);
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        const err = new Error('Invalid JSON');
        err.status = 400;
        err.publicMessage = 'Invalid JSON request body.';
        reject(err);
      }
    });

    req.on('error', () => {
      if (settled) return;
      settled = true;
      const err = new Error('Stream read error');
      err.status = 400;
      err.publicMessage = 'Unable to read request body.';
      reject(err);
    });
  });
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  for (const [key, value] of Object.entries(extraHeaders)) {
    res.setHeader(key, value);
  }
  res.statusCode = statusCode;
  res.end(JSON.stringify(payload));
}

module.exports = {
  MAX_BODY_BYTES,
  getClientIp,
  isAllowedOrigin,
  readJsonBody,
  sendJson,
};
