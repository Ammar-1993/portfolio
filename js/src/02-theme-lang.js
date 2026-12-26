// ===== Theme (light/dark) =====
(function () {
  'use strict';
  const html = document.documentElement;
  const themeMeta = Utils.qs('meta[name="theme-color"]') || document.getElementById('theme-color');
  const themeBtnId = 'theme-toggle';
  const mqDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const prefersDark = () => (mqDark ? mqDark.matches : false);
  const computeIsDark = () => html.getAttribute('data-theme') === 'dark' || (!html.hasAttribute('data-theme') && prefersDark());
  function setColorSchemeCSS(isDark) {
    html.style.colorScheme = isDark ? 'dark' : 'light';
    if (themeMeta) themeMeta.setAttribute('content', isDark ? '#0b0f19' : '#ffffff');
  }
  function applyTheme(themeOrNull) {
    if (themeOrNull === 'light' || themeOrNull === 'dark') {
      html.setAttribute('data-theme', themeOrNull);
      try { localStorage.setItem('theme', themeOrNull); } catch (_) {}
    } else {
      html.removeAttribute('data-theme');
      try { localStorage.removeItem('theme'); } catch (_) {}
    }
    const isDark = computeIsDark();
    setColorSchemeCSS(isDark);
    const btn = document.getElementById(themeBtnId);
    if (btn) btn.setAttribute('aria-pressed', String(isDark));
  }
  function toggleTheme() {
    const current = html.getAttribute('data-theme');
    const next = current === 'dark' || (current === null && prefersDark()) ? 'light' : 'dark';
    applyTheme(next);
  }
  // Initialize theme from storage or system
  (function initTheme() {
    let stored = null;
    try { stored = localStorage.getItem('theme'); } catch (_) {}
    applyTheme(stored === 'light' || stored === 'dark' ? stored : 'light');
  })();
  // React to system changes if user didn't choose explicitly
  if (mqDark) {
    const onChange = () => {
      try { if (!localStorage.getItem('theme')) applyTheme(null); } catch (_) {}
    };
    if ('addEventListener' in mqDark) mqDark.addEventListener('change', onChange);
    else if ('addListener' in mqDark) mqDark.addListener(onChange);
  }
  // Sync theme across tabs
  window.addEventListener('storage', (e) => {
    if (e.key === 'theme') {
      const v = e.newValue;
      applyTheme(v === 'light' || v === 'dark' ? v : null);
    }
  });
  // Bind theme toggle button
  document.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById(themeBtnId);
    if (btn) {
      btn.setAttribute('role', 'button');
      btn.setAttribute('aria-pressed', String(computeIsDark()));
      btn.addEventListener('click', toggleTheme);
    }
  });
})();

// ===== Language toggle (simple navigation between pages) =====
document.addEventListener('DOMContentLoaded', () => {
  const langLinks = document.querySelectorAll('#lang-toggle');
  if (!langLinks.length) return;
  langLinks.forEach((el) => {
    // ensure keyboard role/visibility for assistive tech when element isn't an actual link (kept for compatibility)
    if (el.tagName.toLowerCase() !== 'a') el.setAttribute('role', 'button');
    el.addEventListener('click', (e) => {
      // href takes precedence; fallback to data-target for older markup
      const href = el.getAttribute('href') || (el.dataset && el.dataset.target);
      if (!href) return;

      // Close mobile menu if open
      const menu = document.querySelector('.menu');
      const menuBtn = document.querySelector('.menu-btn');
      if (menu && menu.classList.contains('active')) {
        menu.classList.remove('active');
        if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = '';
      }

      // Preserve search and hash when switching pages (enhanced behavior)
      const { search, hash } = window.location;
      const targetLang = href.includes('index-en') ? 'en' : 'ar';
      PortfolioAnalytics.track('language_switch', { to: targetLang });
      // If element is a true <a> and user agent has JS disabled, this code won't run — progressive enhancement preserved.
      e.preventDefault();
      window.location.href = href + (search || '') + (hash || '');
    });
  });
});
