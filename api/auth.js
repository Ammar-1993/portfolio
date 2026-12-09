'use strict';

const {
  FAIL_DELAY_MS,
  sleep,
  sendJson,
  getClientIp,
  isSecureRequest,
  isAllowedOrigin,
  verifyPassword,
  createSessionToken,
  buildSessionCookie,
  buildClearSessionCookie,
  readJsonBody,
  getSessionFromRequest,
} = require('./_lib/auth');

const AUTH_RATE_WINDOW_MS = 15 * 60 * 1000;
const AUTH_MAX_FAILED_ATTEMPTS = 5;
const MAX_AUTH_BUCKETS = 500;

const authFailureBuckets = new Map();

function pruneExpiredAuthBuckets(now) {
  for (const [key, entry] of authFailureBuckets.entries()) {
    if (entry.resetAt <= now) {
      authFailureBuckets.delete(key);
    }
  }
}

function getAuthRateStatus(ip, now = Date.now()) {
  pruneExpiredAuthBuckets(now);
  const existing = authFailureBuckets.get(ip);
  if (existing && existing.resetAt > now && existing.count >= AUTH_MAX_FAILED_ATTEMPTS) {
    const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

function recordFailedLogin(ip, now = Date.now()) {
  pruneExpiredAuthBuckets(now);
  if (!authFailureBuckets.has(ip) && authFailureBuckets.size >= MAX_AUTH_BUCKETS) {
    const oldestKey = authFailureBuckets.keys().next().value;
    if (oldestKey !== undefined) {
      authFailureBuckets.delete(oldestKey);
    }
  }
  const existing = authFailureBuckets.get(ip);
  if (!existing || existing.resetAt <= now) {
    authFailureBuckets.set(ip, { count: 1, resetAt: now + AUTH_RATE_WINDOW_MS });
  } else {
    existing.count += 1;
  }
}

function clearFailedLogins(ip) {
  authFailureBuckets.delete(ip);
}

function getConfiguredBranch() {
  return process.env.GITHUB_BRANCH || 'main';
}

async function authHandler(req, res) {
  const method = (req.method || 'GET').toUpperCase();

  if (method === 'GET') {
    const session = getSessionFromRequest(req);
    if (!session.configured) {
      return sendJson(res, 500, { error: 'إعدادات الخادم غير مكتملة (SESSION_SECRET مفقود)' });
    }
    if (!session.valid) {
      return sendJson(res, 200, { authenticated: false });
    }
    return sendJson(res, 200, {
      authenticated: true,
      exp: session.exp,
      branch: getConfiguredBranch(),
    });
  }

  if (method === 'POST') {
    if (!isAllowedOrigin(req)) {
      return sendJson(res, 403, { error: 'طلب مرفوض: مصدر غير مصرح به' });
    }

    const storedHash = process.env.ADMIN_PASSWORD_HASH;
    const sessionSecret = process.env.SESSION_SECRET;
    if (!storedHash || !sessionSecret) {
      return sendJson(res, 500, { error: 'إعدادات الخادم غير مكتملة (متغيرات المصادقة مفقودة)' });
    }

    const ip = getClientIp(req);
    const rateStatus = getAuthRateStatus(ip);
    if (!rateStatus.allowed) {
      res.setHeader('Retry-After', String(rateStatus.retryAfterSeconds));
      return sendJson(res, 429, {
        error: 'تم تجاوز عدد محاولات تسجيل الدخول المسموحة. يرجى الانتظار بضع دقائق ثم المحاولة مجدداً.',
      });
    }

    let body;
    try {
      body = await readJsonBody(req, 4096);
    } catch (err) {
      return sendJson(res, err.status || 400, { error: err.message });
    }

    const password = typeof body.password === 'string' ? body.password : '';
    if (!verifyPassword(password, storedHash)) {
      recordFailedLogin(ip);
      await sleep(FAIL_DELAY_MS);
      return sendJson(res, 401, { error: 'كلمة المرور غير صحيحة' });
    }

    clearFailedLogins(ip);
    const { token, exp } = createSessionToken(sessionSecret);
    res.setHeader('Set-Cookie', buildSessionCookie(token, isSecureRequest(req)));
    return sendJson(res, 200, {
      authenticated: true,
      exp,
      branch: getConfiguredBranch(),
    });
  }

  if (method === 'DELETE') {
    if (!isAllowedOrigin(req)) {
      return sendJson(res, 403, { error: 'طلب مرفوض: مصدر غير مصرح به' });
    }
    res.setHeader('Set-Cookie', buildClearSessionCookie(isSecureRequest(req)));
    return sendJson(res, 200, { authenticated: false });
  }

  res.setHeader('Allow', 'GET, POST, DELETE');
  return sendJson(res, 405, { error: 'Method Not Allowed' });
}

authHandler._resetRateLimit = () => {
  authFailureBuckets.clear();
};

module.exports = authHandler;
