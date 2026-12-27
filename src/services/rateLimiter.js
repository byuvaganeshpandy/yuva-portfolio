'use strict';

const crypto = require('node:crypto');

// In-memory fallback store (used only for local development/tests when Upstash is not configured)
const memoryStore = new Map();
let warnedProductionMemoryFallback = false;

/**
 * Hash an IP address so raw IPs are not stored as Redis keys.
 */
function hashClientKey(rawIp) {
  const normalized = String(rawIp || 'unknown').trim().toLowerCase();
  return crypto.createHash('sha256').update(normalized).digest('hex').slice(0, 24);
}

function getUpstashConfig() {
  const url = (process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  return {
    configured: Boolean(url && token),
    url,
    token,
  };
}

function getRateLimitMode() {
  return getUpstashConfig().configured ? 'upstash' : 'memory';
}

function getRateLimitSettings(options = {}) {
  const max = Number(options.max ?? process.env.CONTACT_RATE_LIMIT_MAX) || 5;
  const windowMs =
    Number(options.windowMs ?? process.env.CONTACT_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000;
  return { max, windowMs };
}

function checkMemoryRateLimit(key, max, windowMs) {
  const now = Date.now();
  const entry = memoryStore.get(key);

  if (!entry || now >= entry.resetAt) {
    const resetAt = now + windowMs;
    memoryStore.set(key, { count: 1, resetAt });
    return {
      allowed: true,
      remaining: Math.max(0, max - 1),
      resetSeconds: Math.ceil(windowMs / 1000),
      mode: 'memory',
    };
  }

  entry.count += 1;
  const remaining = Math.max(0, max - entry.count);
  const resetSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

  return {
    allowed: entry.count <= max,
    remaining,
    resetSeconds,
    mode: 'memory',
  };
}

function clearMemoryRateLimits() {
  memoryStore.clear();
}

/**
 * Check rate limit for a client IP using Upstash Redis REST API (distributed,
 * safe across Vercel serverless instances) with an in-memory fallback for local dev/tests.
 */
async function checkRateLimit(clientIp, options = {}) {
  const { max, windowMs } = getRateLimitSettings(options);
  const key = `portfolio:contact:rl:${hashClientKey(clientIp)}`;
  const upstash = getUpstashConfig();
  const fetchImpl = options.fetchImpl || global.fetch;

  if (!upstash.configured) {
    if (process.env.NODE_ENV === 'production' && !warnedProductionMemoryFallback) {
      warnedProductionMemoryFallback = true;
      console.warn(
        '[rateLimiter] UPSTASH_REDIS_REST_URL/TOKEN not configured in production; falling back to per-instance memory rate limiting.'
      );
    }
    return checkMemoryRateLimit(key, max, windowMs);
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const response = await fetchImpl(`${upstash.url}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${upstash.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', key],
        ['PEXPIRE', key, String(windowMs), 'NX'],
        ['PTTL', key],
      ]),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Upstash HTTP ${response.status}`);
    }

    const results = await response.json();
    const count = Number(results?.[0]?.result);
    const pttl = Number(results?.[2]?.result);

    if (!Number.isFinite(count)) {
      throw new Error('Unexpected Upstash response shape');
    }

    const resetSeconds =
      Number.isFinite(pttl) && pttl > 0
        ? Math.max(1, Math.ceil(pttl / 1000))
        : Math.ceil(windowMs / 1000);

    return {
      allowed: count <= max,
      remaining: Math.max(0, max - count),
      resetSeconds,
      mode: 'upstash',
    };
  } catch (err) {
    // Log error type without leaking credentials or URLs
    if (process.env.NODE_ENV !== 'test') {
      console.error('[rateLimiter] Distributed rate limit check failed:', err.message);
    }
    // Fail open only to local instance memory so brief Redis hiccups don't break valid enquiries
    return checkMemoryRateLimit(key, max, windowMs);
  }
}

module.exports = {
  checkRateLimit,
  getRateLimitMode,
  getUpstashConfig,
  clearMemoryRateLimits,
};
