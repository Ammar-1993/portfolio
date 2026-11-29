'use strict';

const { sendJson, readJsonBody } = require('./_lib/auth');
const { escapeHtml } = require('../lib/portfolio-builder');

const MAX_BODY_BYTES = 16 * 1024;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 5;
const MAX_RATE_BUCKETS = 500;
const MIN_HUMAN_ELAPSED_MS = 1200;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const STATIC_ALLOWED_ORIGINS = new Set([
  'https://ammar1993.vercel.app',
  'https://ammar-1993.github.io',
]);

const rateBuckets = new Map();

const MESSAGES = {
  ar: {
    forbiddenOrigin: 'طلب مرفوض: مصدر غير مصرح به',
    rateLimited: 'تم تجاوز الحد المسموح من الرسائل. يرجى الانتظار بضع دقائق ثم المحاولة مجدداً.',
    missingConfig: 'إعدادات خدمة البريد غير مكتملة على الخادم',
    sendFailed: 'تعذّر إرسال رسالتك حالياً. يرجى المحاولة لاحقاً أو التواصل عبر البريد الإلكتروني مباشرة.',
    success: 'تم إرسال رسالتك بنجاح! سأتواصل معك في أقرب وقت.',
    invalidName: 'يرجى إدخال الاسم بشكل صحيح (من 2 إلى 100 حرف).',
    invalidEmail: 'يرجى إدخال بريد إلكتروني صحيح.',
    invalidSubject: 'يرجى إدخال الموضوع بشكل صحيح (من 2 إلى 150 حرفاً).',
    invalidMessage: 'يرجى كتابة رسالة واضحة لا تقل عن 10 أحرف ولا تتجاوز 3000 حرف.',
  },
  en: {
    forbiddenOrigin: 'Forbidden: origin is not allowed',
    rateLimited: 'Too many messages sent. Please wait a few minutes before trying again.',
    missingConfig: 'Mail service configuration is incomplete on the server.',
    sendFailed: 'Unable to send your message right now. Please try again later or email directly.',
    success: 'Your message has been sent successfully! I will get back to you soon.',
    invalidName: 'Please enter a valid name (2 to 100 characters).',
    invalidEmail: 'Please enter a valid email address.',
    invalidSubject: 'Please enter a valid subject (2 to 150 characters).',
    invalidMessage: 'Please enter a message between 10 and 3000 characters.',
  },
};

function getMsg(lang, key) {
  return (MESSAGES[lang] || MESSAGES.ar)[key];
}

function getRequestHost(req) {
  const raw = req.headers['x-forwarded-host'] || req.headers.host || '';
  return String(raw).split(',')[0].trim();
}

function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return (req.socket && req.socket.remoteAddress) || 'unknown';
}

function getAllowedOrigin(req) {
  const originHeader = req.headers.origin;
  if (!originHeader) return null;

  let originUrl;
  try {
    originUrl = new URL(String(originHeader));
  } catch (_) {
    return null;
  }

  const origin = originUrl.origin;
  if (STATIC_ALLOWED_ORIGINS.has(origin)) {
    return origin;
  }

  const envHosts = [
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
  ]
    .filter(Boolean)
    .map((h) => String(h).trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '').toLowerCase());

  if (
    originUrl.protocol === 'https:' &&
    envHosts.includes(originUrl.host.toLowerCase())
  ) {
    return origin;
  }

  if (process.env.VERCEL_ENV !== 'production') {
    if (
      originUrl.protocol === 'http:' &&
      (originUrl.hostname === 'localhost' || originUrl.hostname === '127.0.0.1')
    ) {
      return origin;
    }

    const reqHost = getRequestHost(req).toLowerCase();
    if (
      originUrl.protocol === 'https:' &&
      originUrl.hostname.endsWith('.vercel.app') &&
      reqHost &&
      originUrl.host.toLowerCase() === reqHost
    ) {
      return origin;
    }
  }

  return null;
}

function applyCorsHeaders(res, allowedOrigin) {
  res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
  res.setHeader('Access-Control-Max-Age', '86400');
}

function checkRateLimit(ip, now = Date.now()) {
  for (const [key, entry] of rateBuckets.entries()) {
    if (entry.resetAt <= now) {
      rateBuckets.delete(key);
    }
  }

  if (!rateBuckets.has(ip) && rateBuckets.size >= MAX_RATE_BUCKETS) {
    const oldestKey = rateBuckets.keys().next().value;
    if (oldestKey !== undefined) {
      rateBuckets.delete(oldestKey);
    }
  }

  const existing = rateBuckets.get(ip);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

function validateContactPayload(body, lang) {
  const data = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const name = typeof data.name === 'string' ? data.name.trim() : '';
  const email = typeof data.email === 'string' ? data.email.trim() : '';
  const subject = typeof data.subject === 'string' ? data.subject.trim() : '';
  const message = typeof data.message === 'string' ? data.message.trim() : '';

  if (name.length < 2 || name.length > 100 || /[\r\n]/.test(name)) {
    return { ok: false, field: 'name', error: getMsg(lang, 'invalidName') };
  }

  if (
    !email ||
    email.length > 254 ||
    /[\s\r\n]/.test(email) ||
    !EMAIL_RE.test(email)
  ) {
    return { ok: false, field: 'email', error: getMsg(lang, 'invalidEmail') };
  }

  if (subject.length < 2 || subject.length > 150 || /[\r\n]/.test(subject)) {
    return { ok: false, field: 'subject', error: getMsg(lang, 'invalidSubject') };
  }

  if (message.length < 10 || message.length > 3000) {
    return { ok: false, field: 'message', error: getMsg(lang, 'invalidMessage') };
  }

  return { ok: true, values: { name, email, subject, message } };
}

function buildEmailBodies({ name, email, subject, message, lang }) {
  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeSubject = escapeHtml(subject);
  const safeMessageHtml = escapeHtml(message).replace(/\r?\n/g, '<br>');
  const safeLang = lang === 'en' ? 'English (EN)' : 'Arabic (AR)';

  const html = `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:24px;background:#f8fafc;font-family:Segoe UI,Tahoma,Arial,sans-serif;color:#0f172a;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
    <div style="background:#00856f;color:#ffffff;padding:20px 24px;">
      <h2 style="margin:0;font-size:18px;font-weight:700;">New Portfolio Contact Message</h2>
      <p style="margin:6px 0 0;font-size:13px;opacity:0.9;">Language: ${safeLang}</p>
    </div>
    <div style="padding:24px;line-height:1.6;font-size:15px;">
      <p style="margin:0 0 10px;"><strong>Name:</strong> ${safeName}</p>
      <p style="margin:0 0 10px;"><strong>Email:</strong> <a href="mailto:${safeEmail}" style="color:#00856f;">${safeEmail}</a></p>
      <p style="margin:0 0 16px;"><strong>Subject:</strong> ${safeSubject}</p>
      <div style="padding:16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;white-space:normal;word-break:break-word;">
        ${safeMessageHtml}
      </div>
    </div>
  </div>
</body>
</html>`.trim();

  const text = [
    `New Portfolio Contact Message (${safeLang})`,
    '----------------------------------------',
    `Name: ${name}`,
    `Email: ${email}`,
    `Subject: ${subject}`,
    '',
    'Message:',
    message,
  ].join('\n');

  return { html, text };
}

async function contactHandler(req, res) {
  const method = (req.method || 'GET').toUpperCase();
  const allowedOrigin = getAllowedOrigin(req);

  if (method === 'OPTIONS') {
    if (!allowedOrigin) {
      return sendJson(res, 403, { error: MESSAGES.en.forbiddenOrigin });
    }
    applyCorsHeaders(res, allowedOrigin);
    res.statusCode = 204;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.end();
  }

  if (allowedOrigin) {
    applyCorsHeaders(res, allowedOrigin);
  }

  if (method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }

  if (!allowedOrigin) {
    return sendJson(res, 403, { error: MESSAGES.ar.forbiddenOrigin });
  }

  let body;
  try {
    body = await readJsonBody(req, MAX_BODY_BYTES);
  } catch (err) {
    return sendJson(res, err.status || 400, { error: err.message });
  }

  const lang = body && body.lang === 'en' ? 'en' : 'ar';

  const ip = getClientIp(req);
  const limit = checkRateLimit(ip);
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSeconds));
    return sendJson(res, 429, { error: getMsg(lang, 'rateLimited') });
  }

  // Honeypot trap: pretend success silently without hitting Resend
  if (body && typeof body.company === 'string' && body.company.trim().length > 0) {
    return sendJson(res, 200, { ok: true, message: getMsg(lang, 'success') });
  }

  // Fast-bot submission timing trap
  if (
    body &&
    typeof body.elapsedMs === 'number' &&
    Number.isFinite(body.elapsedMs) &&
    body.elapsedMs >= 0 &&
    body.elapsedMs < MIN_HUMAN_ELAPSED_MS
  ) {
    return sendJson(res, 200, { ok: true, message: getMsg(lang, 'success') });
  }

  const validation = validateContactPayload(body, lang);
  if (!validation.ok) {
    return sendJson(res, 400, {
      error: validation.error,
      field: validation.field,
    });
  }

  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!apiKey) {
    return sendJson(res, 500, { error: getMsg(lang, 'missingConfig') });
  }

  const toEmail = (process.env.CONTACT_TO_EMAIL || 'ammaralnggar@gmail.com').trim();
  const fromEmail = (
    process.env.CONTACT_FROM_EMAIL || 'Portfolio Contact <onboarding@resend.dev>'
  ).trim();

  const { name, email, subject, message } = validation.values;
  const { html, text } = buildEmailBodies({ name, email, subject, message, lang });

  const fetchOptions = {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [toEmail],
      reply_to: email,
      subject: `[Portfolio] ${subject}`,
      html,
      text,
    }),
  };

  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    fetchOptions.signal = AbortSignal.timeout(10000);
  }

  try {
    const resendRes = await fetch('https://api.resend.com/emails', fetchOptions);
    const resendData = await resendRes.json().catch(() => ({}));

    if (!resendRes.ok) {
      return sendJson(res, 502, { error: getMsg(lang, 'sendFailed') });
    }

    return sendJson(res, 200, {
      ok: true,
      id: (resendData && resendData.id) || null,
      message: getMsg(lang, 'success'),
    });
  } catch (_) {
    return sendJson(res, 502, { error: getMsg(lang, 'sendFailed') });
  }
}

contactHandler._resetRateLimit = () => {
  rateBuckets.clear();
};

module.exports = contactHandler;
