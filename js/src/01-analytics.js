// ===== Cookie-Free Vercel Web Analytics (Zero Render-Blocking) =====
const PortfolioAnalytics = (() => {
  'use strict';

  const SCRIPT_SRC = '/_vercel/insights/script.js';
  const MAX_PROP_KEYS = 2;
  const MAX_STR_LEN = 120;

  function getPageLang() {
    const raw = (document.documentElement && document.documentElement.lang) || '';
    return raw.toLowerCase().startsWith('ar') ? 'ar' : 'en';
  }

  function isTrackableHost(hostname, protocol) {
    if (protocol !== 'https:' && protocol !== 'http:') return false;
    const host = String(hostname || '').trim().toLowerCase();
    if (!host) return false;
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '[::1]' ||
      host.endsWith('.local') ||
      host.endsWith('.github.io')
    ) {
      return false;
    }
    return true;
  }

  function normalizeAnalyticsUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return rawUrl;
    try {
      const parsed = new URL(rawUrl, window.location.origin);
      if (parsed.pathname.includes('/admin')) {
        return null;
      }
      if (parsed.pathname === '/index.html') {
        parsed.pathname = '/';
      }
      ['token', 'key', 'secret', 'password'].forEach((param) => {
        parsed.searchParams.delete(param);
      });
      parsed.hash = '';
      return parsed.toString();
    } catch (_) {
      return rawUrl;
    }
  }

  function sanitizeEventData(props) {
    if (!props || typeof props !== 'object' || Array.isArray(props)) return null;
    const clean = {};
    let count = 0;
    for (const [rawKey, rawVal] of Object.entries(props)) {
      if (count >= MAX_PROP_KEYS) break;
      const key = String(rawKey || '').trim().slice(0, 64);
      if (!key || rawVal === undefined) continue;
      if (typeof rawVal === 'string') {
        const val = rawVal.trim().slice(0, MAX_STR_LEN);
        if (!val) continue;
        clean[key] = val;
        count++;
      } else if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
        clean[key] = rawVal;
        count++;
      } else if (typeof rawVal === 'boolean' || rawVal === null) {
        clean[key] = rawVal;
        count++;
      }
    }
    return count > 0 ? clean : null;
  }

  function injectScript() {
    try {
      if (!document.head) return;
      if (document.head.querySelector(`script[src="${SCRIPT_SRC}"]`)) return;
      const script = document.createElement('script');
      script.src = SCRIPT_SRC;
      script.defer = true;
      script.async = true;
      script.dataset.sdkn = '@vercel/analytics';
      script.onerror = () => {};
      document.head.appendChild(script);
    } catch (_) {}
  }

  function init() {
    if (!isTrackableHost(window.location.hostname, window.location.protocol)) {
      return false;
    }

    window.va =
      window.va ||
      function () {
        (window.vaq = window.vaq || []).push(arguments);
      };

    window.va('beforeSend', (event) => {
      try {
        if (localStorage.getItem('va-disable') === '1') return null;
      } catch (_) {}
      if (!event || typeof event !== 'object') return event;
      const normalizedUrl = normalizeAnalyticsUrl(event.url);
      if (normalizedUrl === null) return null;
      return { ...event, url: normalizedUrl };
    });

    const scheduleInject = () => {
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(injectScript, { timeout: 2500 });
      } else {
        setTimeout(injectScript, 0);
      }
    };

    if (document.readyState === 'complete') {
      scheduleInject();
    } else {
      window.addEventListener('load', scheduleInject, { once: true });
    }
    return true;
  }

  function track(eventName, props) {
    try {
      if (typeof window.va !== 'function') return;
      const name = typeof eventName === 'string' ? eventName.trim().slice(0, 80) : '';
      if (!name) return;
      const data = sanitizeEventData(props);
      window.va('event', data ? { name, data } : { name });
    } catch (_) {}
  }

  init();

  return {
    getPageLang,
    isTrackableHost,
    normalizeAnalyticsUrl,
    sanitizeEventData,
    track,
  };
})();
window.PortfolioAnalytics = PortfolioAnalytics;
