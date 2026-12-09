// =====================================================
// main.js — v4 (Theme + Nav + Filters + Lightbox A11y)
// =====================================================

// ===== Shared Utilities =====
const Utils = {
  qs: (sel, scope = document) => scope.querySelector(sel),
  qsa: (sel, scope = document) => Array.from(scope.querySelectorAll(sel)),
  on: (target, type, callback, options) => {
    if (!target) return;
    target.addEventListener(type, callback, options);
  }
};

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

(() => {
  'use strict';
  // ===== Helpers (Using Shared Utils) =====
  const { qs, qsa, on } = Utils;

  // ===== Navbar sticky + active link on scroll =====
  const navbar = qs('.navbar');
  const linksContainer = qs('.links');
  const sections = qsa('section[id]');
  let HEADER_OFFSET = navbar ? navbar.offsetHeight : 60;
  function recalcHeaderOffset() {
    HEADER_OFFSET = navbar ? navbar.getBoundingClientRect().height : 60;
  }

  const setSticky = () => {
    if (!navbar) return;
    if (window.scrollY > 20) navbar.classList.add('sticky');
    else navbar.classList.remove('sticky');
    recalcHeaderOffset();
  };

  let activeObserver = null;
  let isClickScrolling = false;
  let clickScrollTimer = null;

  function activateLinkById(id) {
    if (!id || !linksContainer) return;
    const activeLink = qs(`.links a[href*="#${CSS.escape(id)}"]`);
    if (!activeLink) return;
    qsa('.links a').forEach((a) => {
      a.classList.remove('active');
      a.removeAttribute('aria-current');
    });
    activeLink.classList.add('active');
    activeLink.setAttribute('aria-current', 'page');
  }

  function syncActiveSectionByPosition() {
    if (isClickScrolling || !sections.length || !linksContainer) return;
    const scrollBottom = window.innerHeight + window.scrollY;
    const docHeight = document.documentElement.scrollHeight;
    if (docHeight > window.innerHeight && scrollBottom >= docHeight - 20) {
      activateLinkById(sections[sections.length - 1].id);
      return;
    }
    const triggerLine = HEADER_OFFSET + 80;
    let currentId = sections[0].id;
    for (let i = 0; i < sections.length; i++) {
      const rect = sections[i].getBoundingClientRect();
      if (rect.top <= triggerLine) {
        currentId = sections[i].id;
      }
    }
    activateLinkById(currentId);
  }

  const setActiveLink = () => {
    if (!sections.length || !linksContainer) return;
    if (activeObserver) activeObserver.disconnect();
    activeObserver = new IntersectionObserver((entries) => {
      if (isClickScrolling) return;
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          syncActiveSectionByPosition();
        }
      });
    }, {
      rootMargin: `-${Math.max(0, Math.round(HEADER_OFFSET))}px 0px -${Math.max(0, Math.round(window.innerHeight - Math.max(0, Math.round(HEADER_OFFSET)) - 1))}px 0px`,
      threshold: 0
    });
    sections.forEach((section) => activeObserver.observe(section));
    syncActiveSectionByPosition();
  };

  // smooth internal anchors (respects reduced-motion)
  function bindSmartAnchors() {
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.body.addEventListener('click', function(e) {
      const a = e.target.closest('a[href^="#"]:not([href="#"])');
      if (!a) return;
      const hash = a.getAttribute('href');
      const id = hash && hash.slice(1);
      const target = id ? document.getElementById(id) : null;
      if (!target) return;
      e.preventDefault();

      activateLinkById(id);
      isClickScrolling = true;
      if (clickScrollTimer) clearTimeout(clickScrollTimer);

      const scrollToTarget = (behavior) => {
        recalcHeaderOffset();
        const top = Math.max(0, window.pageYOffset + target.getBoundingClientRect().top - HEADER_OFFSET);
        window.scrollTo({ top, behavior });
      };

      scrollToTarget(reduce ? 'auto' : 'smooth');
      history.replaceState(null, '', hash);

      if (reduce) {
        isClickScrolling = false;
      } else {
        setTimeout(() => {
          recalcHeaderOffset();
          const delta = target.getBoundingClientRect().top - HEADER_OFFSET;
          const atBottom = (window.innerHeight + window.scrollY) >= (document.documentElement.scrollHeight - 10);
          if (Math.abs(delta) > 6 && !atBottom) {
            scrollToTarget('smooth');
          }
        }, 350);
        clickScrollTimer = setTimeout(() => {
          isClickScrolling = false;
          activateLinkById(id);
        }, 800);
      }
    });
  }

  // scroll loop (rAF-throttled)
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(() => {
        setSticky();
        syncActiveSectionByPosition();
        ticking = false;
      });
      ticking = true;
    }
  }, { passive: true });

  let resizeTimeout = null;
  window.addEventListener('resize', () => {
    if (resizeTimeout) clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
      recalcHeaderOffset();
      setActiveLink();
    }, 200);
  }, { passive: true });
  window.addEventListener('hashchange', setActiveLink, { passive: true });
  document.addEventListener('DOMContentLoaded', () => {
    setSticky(); setActiveLink(); bindSmartAnchors();
  });

  // ===== Mobile menu (burger) =====
  const menu = qs('.menu');
  const menuBtn = qs('.menu-btn');
  if (menu && menuBtn) {
    const openMenu = () => {
      menu.classList.add('active');
      menuBtn.setAttribute('aria-expanded', 'true');
      document.body.style.overflow = 'hidden';
    };
    const closeMenu = () => {
      menu.classList.remove('active');
      menuBtn.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
    };
    if (!menu.id) menu.setAttribute('id', 'main-menu');
    menuBtn.setAttribute('aria-controls', menu.id);
    menuBtn.addEventListener('click', () => {
      if (menu.classList.contains('active')) closeMenu();
      else openMenu();
    });
    // Close on nav link click (event delegation)
    menu.addEventListener('click', (e) => {
      if (e.target.classList.contains('nav-link')) closeMenu();
    });
    // Close on outside click
    document.addEventListener('click', (e) => {
      if (!menu.classList.contains('active')) return;
      if (!menu.contains(e.target) && !menuBtn.contains(e.target)) closeMenu();
    });
    // Close on Escape
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  }

  // ===== Portfolio filter =====
  const filterContainer = qs('.portfolio-filter');
  let portfolioItems = qsa('.portfolio-item');

  function updateVisibleItems(filter) {
    const f = filter || 'all';
    portfolioItems.forEach((item) => {
      const cat = item.getAttribute('data-category');
      const shouldShow = f === 'all' || f === cat;
      item.classList.toggle('show', shouldShow);
      item.classList.toggle('hide', !shouldShow);
    });
  }

  // default state
  updateVisibleItems('all');

  // Listen for dynamic portfolio rendering completion
  document.addEventListener('portfolioRendered', () => {
    portfolioItems = qsa('.portfolio-item');
    portfolioItems.forEach((item) => {
      const clickable = qs('.portfolio-item-inner', item) || item;
      clickable.setAttribute('tabindex', '0');
    });
    updateVisibleItems('all');
  });

  if (filterContainer) {
    filterContainer.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-filter]');
      if (!btn) return;
      qsa('button[data-filter]', filterContainer).forEach((b) => {
        b.classList.remove('active');
        b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
      updateVisibleItems(btn.getAttribute('data-filter'));
    });
  }

  // ===== Lightbox (Project Gallery Mode) =====
  const lightbox = qs('.lightbox');
  const lightboxImg = lightbox ? qs('.lightbox-img', lightbox) : null;
  const lightboxClose = lightbox ? qs('.lightbox-close', lightbox) : null;
  const lightboxText = lightbox ? qs('.caption-text', lightbox) : null;
  const lightboxCounter = lightbox ? qs('.caption-counter', lightbox) : null;
  const lightboxCaseBtn = lightbox ? qs('.lightbox-case-btn', lightbox) : null;
  const prevBtn = lightbox ? qs('.prev-item', lightbox) : null;
  const nextBtn = lightbox ? qs('.next-item', lightbox) : null;

  const caseModal = document.getElementById('case-study-modal');

  let galleryImages = []; // Stores {src, alt} for the current project
  let currentIndex = 0;
  let lastFocused = null;
  let lightboxSourceItem = null;
  let managedA11yEls = [];

  // Helper to extract images from a project item
  function getProjectImages(item) {
    const images = [];
    
    // 1. Main Cover Image (portfolio items)
    const coverImg = qs('.portfolio-img img', item);
    if (coverImg) {
      images.push({
        src: coverImg.currentSrc || coverImg.getAttribute('src'),
        alt: coverImg.getAttribute('alt') || ''
      });
    }

    // 2. Hidden Gallery Images
    const hiddenGallery = qs('.project-gallery', item);
    if (hiddenGallery) {
      const hiddenImgs = qsa('img', hiddenGallery);
      hiddenImgs.forEach(img => {
        images.push({
          src: img.getAttribute('data-src'), // Use getAttribute for lazy-loaded/hidden images
          alt: img.getAttribute('alt') || ''
        });
      });
    }

    return images;
  }

  function preloadAround(idx) {
    if (!galleryImages.length) return;
    const next = galleryImages[(idx + 1) % galleryImages.length];
    const prev = galleryImages[(idx - 1 + galleryImages.length) % galleryImages.length];
    [next, prev].forEach((imgObj) => {
      if (imgObj && imgObj.src) { const pre = new Image(); pre.src = imgObj.src; }
    });
  }

  function updateLightbox() {
    const imgObj = galleryImages[currentIndex];
    if (!imgObj || !lightboxImg) return;
    
    const i18n = document.getElementById('i18n-data');
    const galleryText = i18n ? i18n.dataset.gallery : 'Gallery Image';
    lightboxImg.src = imgObj.src;
    lightboxImg.alt = imgObj.alt || galleryText;
    
    if (lightboxText) lightboxText.textContent = imgObj.alt;
    if (lightboxCounter) lightboxCounter.textContent = `${currentIndex + 1} / ${galleryImages.length}`;
    
    // Disable buttons at boundaries
    if (prevBtn) prevBtn.disabled = currentIndex === 0;
    if (nextBtn) nextBtn.disabled = currentIndex === galleryImages.length - 1;
    
    preloadAround(currentIndex);
  }

  function parseCaseStudyData(item) {
    if (!item) return null;
    const scriptEl = qs('script.project-case-data', item);
    if (!scriptEl || !scriptEl.textContent) return null;
    try {
      const parsed = JSON.parse(scriptEl.textContent);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function getUniqueProjectImages(item) {
    const raw = getProjectImages(item);
    const seen = new Set();
    const unique = [];
    raw.forEach((img) => {
      if (!img || !img.src || seen.has(img.src)) return;
      seen.add(img.src);
      unique.push(img);
    });
    return unique;
  }

  function syncModalBackdropA11y() {
    const isLightboxOpen = Boolean(lightbox && lightbox.classList.contains('open'));
    const isCaseOpen = Boolean(caseModal && !caseModal.hidden && caseModal.classList.contains('open'));

    managedA11yEls.forEach((el) => el.removeAttribute('aria-hidden'));
    managedA11yEls = [];

    if (isLightboxOpen) {
      const activeOverlay = lightbox;
      Array.from(document.body.children).forEach((el) => {
        if (el !== activeOverlay && !el.hasAttribute('aria-hidden')) {
          el.setAttribute('aria-hidden', 'true');
          managedA11yEls.push(el);
        }
      });
      document.body.style.overflow = 'hidden';
      return;
    }

    if (isCaseOpen) {
      caseModal.removeAttribute('aria-hidden');
      Array.from(document.body.children).forEach((el) => {
        if (el !== caseModal && !el.hasAttribute('aria-hidden')) {
          el.setAttribute('aria-hidden', 'true');
          managedA11yEls.push(el);
        }
      });
      document.body.style.overflow = 'hidden';
      return;
    }

    const menuOpen = menu && menu.classList.contains('active');
    document.body.style.overflow = menuOpen ? 'hidden' : '';
  }

  function openLightboxWithImages(images, startIndex = 0, sourceItem = null, showCaseShortcut = false) {
    if (!lightbox || !Array.isArray(images) || images.length === 0) return;
    galleryImages = images;
    currentIndex = Math.max(0, Math.min(startIndex, images.length - 1));
    lightboxSourceItem = showCaseShortcut ? sourceItem : null;

    if (lightboxCaseBtn) {
      lightboxCaseBtn.hidden = !(showCaseShortcut && parseCaseStudyData(sourceItem));
    }

    updateLightbox();
    lastFocused = document.activeElement;
    lightbox.classList.add('open');
    syncModalBackdropA11y();
    if (lightboxClose) lightboxClose.focus();
  }

  function openLightbox(item) {
    const images = getUniqueProjectImages(item);
    if (images.length === 0) return;
    openLightboxWithImages(images, 0, item, true);
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove('open');
    lightboxSourceItem = null;
    if (lightboxCaseBtn) lightboxCaseBtn.hidden = true;
    syncModalBackdropA11y();
    if (lastFocused && typeof lastFocused.focus === 'function') {
      lastFocused.focus();
    }
  }

  function nextItem() {
    if (!galleryImages.length || currentIndex >= galleryImages.length - 1) return;
    currentIndex++;
    updateLightbox();
  }

  function prevItem() {
    if (!galleryImages.length || currentIndex <= 0) return;
    currentIndex--;
    updateLightbox();
  }

  // expose for control buttons bound later
  window.nextItem = nextItem;
  window.prevItem = prevItem;

  // ===== Case Study Modal Controller =====
  let caseImages = [];
  let caseSlideIndex = 0;
  let caseTriggerEl = null;
  let currentCaseData = null;

  const caseDom = caseModal
    ? {
        dialog: qs('.case-modal__dialog', caseModal),
        closeBtn: document.getElementById('case-modal-close'),
        body: document.getElementById('case-modal-body'),
        category: document.getElementById('case-modal-category'),
        title: document.getElementById('case-modal-title'),
        mediaWrap: document.getElementById('case-modal-media'),
        stageImg: document.getElementById('case-modal-img'),
        prevBtn: document.getElementById('case-modal-prev'),
        nextBtn: document.getElementById('case-modal-next'),
        counter: document.getElementById('case-modal-counter'),
        zoomBtn: document.getElementById('case-modal-zoom'),
        caption: document.getElementById('case-modal-caption'),
        thumbs: document.getElementById('case-modal-thumbs'),
        summary: document.getElementById('case-modal-summary'),
        techWrap: document.getElementById('case-modal-tech-wrap'),
        techList: document.getElementById('case-modal-tech'),
        storyGrid: document.getElementById('case-modal-story-grid'),
        problemCard: document.getElementById('case-modal-problem-card'),
        problemText: document.getElementById('case-modal-problem'),
        solutionCard: document.getElementById('case-modal-solution-card'),
        solutionText: document.getElementById('case-modal-solution'),
        highlightsWrap: document.getElementById('case-modal-highlights-wrap'),
        highlightsList: document.getElementById('case-modal-highlights'),
        previewBtn: document.getElementById('case-modal-preview-btn'),
        previewLabel: document.getElementById('case-modal-preview-label'),
        repoBtn: document.getElementById('case-modal-repo-btn'),
        repoLabel: document.getElementById('case-modal-repo-label'),
        inquireBtn: document.getElementById('case-modal-inquire-btn'),
      }
    : null;

  const isArabicPage = (document.documentElement.lang || '').toLowerCase().startsWith('ar');

  function updateCaseModalSlide() {
    if (!caseDom || !caseImages.length) return;
    const imgObj = caseImages[caseSlideIndex];
    if (!imgObj) return;

    caseDom.stageImg.src = imgObj.src;
    caseDom.stageImg.alt = imgObj.alt || (currentCaseData ? currentCaseData.title : '');
    caseDom.caption.textContent = imgObj.alt || '';
    caseDom.caption.hidden = !imgObj.alt;
    caseDom.counter.textContent = `${caseSlideIndex + 1} / ${caseImages.length}`;

    const multi = caseImages.length > 1;
    caseDom.prevBtn.hidden = !multi;
    caseDom.nextBtn.hidden = !multi;
    caseDom.prevBtn.disabled = caseSlideIndex === 0;
    caseDom.nextBtn.disabled = caseSlideIndex === caseImages.length - 1;

    if (multi) {
      qsa('.case-thumb-btn', caseDom.thumbs).forEach((btn, idx) => {
        const active = idx === caseSlideIndex;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-current', active ? 'true' : 'false');
        if (active && typeof btn.scrollIntoView === 'function') {
          btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
        }
      });
    }
  }

  function renderCaseThumbnails() {
    if (!caseDom) return;
    caseDom.thumbs.textContent = '';
    if (caseImages.length <= 1) {
      caseDom.thumbs.hidden = true;
      return;
    }

    const frag = document.createDocumentFragment();
    caseImages.forEach((imgObj, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'case-thumb-btn' + (idx === 0 ? ' is-active' : '');
      btn.setAttribute('aria-current', idx === 0 ? 'true' : 'false');
      btn.setAttribute(
        'aria-label',
        isArabicPage ? `عرض اللقطة ${idx + 1}` : `Show screenshot ${idx + 1}`
      );
      const thumbImg = document.createElement('img');
      thumbImg.src = imgObj.src;
      thumbImg.alt = '';
      thumbImg.loading = 'lazy';
      thumbImg.decoding = 'async';
      btn.appendChild(thumbImg);
      btn.addEventListener('click', () => {
        caseSlideIndex = idx;
        updateCaseModalSlide();
      });
      frag.appendChild(btn);
    });

    caseDom.thumbs.appendChild(frag);
    caseDom.thumbs.hidden = false;
  }

  function openCaseStudyModal(item, triggerEl) {
    if (!caseModal || !caseDom || !item) return;
    const data = parseCaseStudyData(item);
    if (!data) return;

    currentCaseData = data;
    caseTriggerEl = triggerEl || document.activeElement;
    caseImages = getUniqueProjectImages(item);
    caseSlideIndex = 0;

    PortfolioAnalytics.track('case_study_open', {
      project: data.id || data.title || 'unknown',
      lang: isArabicPage ? 'ar' : 'en',
    });

    // Header
    const isMobileCat = data.category === 'mobile-project';
    caseDom.category.textContent = isArabicPage
      ? (isMobileCat ? 'تطبيق موبايل' : 'مشروع ويب')
      : (isMobileCat ? 'Mobile Application' : 'Web Application');
    caseDom.title.textContent = data.title || '';

    // Media Stage
    if (caseImages.length > 0) {
      caseDom.mediaWrap.hidden = false;
      renderCaseThumbnails();
      updateCaseModalSlide();
    } else {
      caseDom.mediaWrap.hidden = true;
    }

    // Summary
    if (data.summary) {
      caseDom.summary.textContent = data.summary;
      caseDom.summary.hidden = false;
    } else {
      caseDom.summary.hidden = true;
    }

    // Tech Stack
    caseDom.techList.textContent = '';
    if (Array.isArray(data.techStack) && data.techStack.length > 0) {
      data.techStack.forEach((tag) => {
        const li = document.createElement('li');
        li.className = 'case-study-tech-badge';
        li.textContent = tag;
        caseDom.techList.appendChild(li);
      });
      caseDom.techWrap.hidden = false;
    } else {
      caseDom.techWrap.hidden = true;
    }

    // Problem & Solution
    const hasProblem = Boolean(data.problem);
    const hasSolution = Boolean(data.solution);
    caseDom.problemCard.hidden = !hasProblem;
    caseDom.solutionCard.hidden = !hasSolution;
    if (hasProblem) caseDom.problemText.textContent = data.problem;
    if (hasSolution) caseDom.solutionText.textContent = data.solution;
    caseDom.storyGrid.hidden = !(hasProblem || hasSolution);
    caseDom.storyGrid.classList.toggle('is-single', (hasProblem && !hasSolution) || (!hasProblem && hasSolution));

    // Highlights
    caseDom.highlightsList.textContent = '';
    if (Array.isArray(data.highlights) && data.highlights.length > 0) {
      data.highlights.forEach((point) => {
        const li = document.createElement('li');
        li.className = 'case-highlight-item';
        const svgNS = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('class', 'case-highlight-icon');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('viewBox', '0 0 24 24');
        const use = document.createElementNS(svgNS, 'use');
        use.setAttribute('href', 'images/icons.svg#check');
        svg.appendChild(use);

        const span = document.createElement('span');
        span.textContent = point;
        li.appendChild(svg);
        li.appendChild(span);
        caseDom.highlightsList.appendChild(li);
      });
      caseDom.highlightsWrap.hidden = false;
    } else {
      caseDom.highlightsWrap.hidden = true;
    }

    // Footer Actions (Smart deduplication between preview URL and GitHub repo URL)
    const previewUrl = data.preview || '';
    const repoUrl = data.repoUrl || '';
    const previewIsGithub = /^https?:\/\/(www\.)?github\.com\//i.test(previewUrl);

    if (previewUrl && (!previewIsGithub || (repoUrl && repoUrl !== previewUrl))) {
      caseDom.previewBtn.href = previewUrl;
      caseDom.previewLabel.textContent = isArabicPage ? 'معاينة المشروع الحي' : 'Live Preview';
      caseDom.previewBtn.hidden = false;
    } else {
      caseDom.previewBtn.hidden = true;
    }

    const effectiveRepoUrl = repoUrl || (previewIsGithub ? previewUrl : '');
    if (effectiveRepoUrl) {
      caseDom.repoBtn.href = effectiveRepoUrl;
      caseDom.repoLabel.textContent = isArabicPage ? 'مستودع الكود (GitHub)' : 'Source Code (GitHub)';
      caseDom.repoBtn.hidden = false;
    } else {
      caseDom.repoBtn.hidden = true;
    }

    caseModal.hidden = false;
    caseModal.classList.add('open');
    if (caseDom.body) caseDom.body.scrollTop = 0;
    syncModalBackdropA11y();
    if (caseDom.closeBtn) caseDom.closeBtn.focus();
  }

  function closeCaseStudyModal(restoreFocus = true) {
    if (!caseModal || caseModal.hidden) return;
    caseModal.classList.remove('open');
    caseModal.hidden = true;
    currentCaseData = null;
    syncModalBackdropA11y();
    if (restoreFocus && caseTriggerEl && typeof caseTriggerEl.focus === 'function') {
      caseTriggerEl.focus();
    }
    caseTriggerEl = null;
  }

  if (lightboxCaseBtn) {
    lightboxCaseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetItem = lightboxSourceItem;
      const returnFocusTarget = lastFocused;
      if (!targetItem) return;
      lightbox.classList.remove('open');
      lightboxSourceItem = null;
      lightboxCaseBtn.hidden = true;
      openCaseStudyModal(targetItem, returnFocusTarget);
    });
  }

  if (caseModal && caseDom) {
    caseDom.closeBtn.addEventListener('click', () => closeCaseStudyModal(true));
    caseModal.addEventListener('click', (e) => {
      if (e.target === caseModal) closeCaseStudyModal(true);
    });

    caseDom.prevBtn.addEventListener('click', () => {
      if (caseSlideIndex > 0) {
        caseSlideIndex--;
        updateCaseModalSlide();
      }
    });

    caseDom.nextBtn.addEventListener('click', () => {
      if (caseSlideIndex < caseImages.length - 1) {
        caseSlideIndex++;
        updateCaseModalSlide();
      }
    });

    const zoomCurrentSlide = () => {
      if (!caseImages.length) return;
      openLightboxWithImages(caseImages, caseSlideIndex, null, false);
    };
    caseDom.zoomBtn.addEventListener('click', zoomCurrentSlide);
    caseDom.stageImg.addEventListener('click', zoomCurrentSlide);

    caseDom.inquireBtn.addEventListener('click', () => {
      const projTitle = currentCaseData ? currentCaseData.title : '';
      closeCaseStudyModal(false);
      const contactSection = document.getElementById('contact');
      const subjectInput = document.getElementById('subject');
      const nameInput = document.getElementById('name');
      const messageInput = document.getElementById('message');

      if (subjectInput && projTitle) {
        subjectInput.value = isArabicPage
          ? `استفسار حول مشروع مشابه لـ: ${projTitle}`
          : `Inquiry about a project similar to: ${projTitle}`;
        subjectInput.dispatchEvent(new Event('input', { bubbles: true }));
      }

      if (contactSection) {
        const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        recalcHeaderOffset();
        const top = Math.max(0, window.pageYOffset + contactSection.getBoundingClientRect().top - HEADER_OFFSET);
        window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
      }

      const focusTarget = (nameInput && !nameInput.value.trim()) ? nameInput : (messageInput || subjectInput);
      if (focusTarget) {
        setTimeout(() => focusTarget.focus(), 300);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (caseModal.hidden || !caseModal.classList.contains('open')) return;
      if (lightbox && lightbox.classList.contains('open')) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        closeCaseStudyModal(true);
        return;
      }

      if (caseImages.length > 1 && e.key === 'ArrowRight') {
        document.documentElement.dir === 'rtl'
          ? caseDom.prevBtn.click()
          : caseDom.nextBtn.click();
      } else if (caseImages.length > 1 && e.key === 'ArrowLeft') {
        document.documentElement.dir === 'rtl'
          ? caseDom.nextBtn.click()
          : caseDom.prevBtn.click();
      }

      if (e.key === 'Tab') {
        const focusables = qsa(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
          caseModal
        ).filter((el) => !el.hasAttribute('disabled') && !el.hidden && el.offsetParent !== null);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });
  }

  // open only when clicking image cards (not videos)
  // Event Delegation for Portfolio Items
  const portfolioContainer = document.getElementById('portfolio-grid') || qs('.portfolio .container');
  if (portfolioContainer) {
    portfolioContainer.addEventListener('click', (e) => {
      const item = e.target.closest('.portfolio-item');
      if (!item) return;

      // Case Study button opens the Engineering Case Study Modal
      const caseBtn = e.target.closest && e.target.closest('button.project-case-btn');
      if (caseBtn) {
        e.preventDefault();
        e.stopPropagation();
        openCaseStudyModal(item, caseBtn);
        return;
      }

      // External preview or GitHub repo links behave normally
      if (e.target.closest && e.target.closest('a.project-preview, a.project-repo')) return;

      // Check if there's an image in the card
      if (!qs('.portfolio-img img', item)) return;

      openLightbox(item);
    });

    // Keyboard support for items (Enter/Space)
    portfolioContainer.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const item = e.target.closest('.portfolio-item');
      if (!item) return;
      // Don't hijack Enter/Space on interactive buttons/links inside the card
      if (e.target.closest && e.target.closest('a.project-preview, a.project-repo, button.project-case-btn')) return;

      e.preventDefault();
      // Check if there's an image in the card
      if (!qs('.portfolio-img img', item)) return;

      openLightbox(item);
    });
  }

  // Add tabindex to items for keyboard accessibility (done once)
  qsa('.portfolio-item').forEach((item) => {
    const clickable = qs('.portfolio-item-inner', item) || item;
    clickable.setAttribute('tabindex', '0');
  });

  // Cert Gallery Lightbox: click on .cert-btn-gallery triggers lightbox
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.cert-btn-gallery');
    if (!btn) return;
    e.preventDefault();
    const certItem = btn.closest('.cert-item');
    if (!certItem) return;
    const hiddenGallery = qs('.project-gallery', certItem);
    if (!hiddenGallery) return;
    const imgs = qsa('img', hiddenGallery);
    const certImages = Array.from(imgs).map(img => ({
      src: img.getAttribute('data-src'),
      alt: img.getAttribute('alt') || ''
    })).filter(o => o.src);
    if (!certImages.length) return;
    openLightboxWithImages(certImages, 0, null, false);
  });

  if (lightbox) {
    // close by clicking backdrop or close button
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox || e.target === lightboxClose) closeLightbox();
    });

    // keyboard controls + focus trap
    document.addEventListener('keydown', (e) => {
      if (!lightbox.classList.contains('open')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeLightbox();
        return;
      }
      if (e.key === 'ArrowRight') { document.documentElement.dir === 'rtl' ? prevItem() : nextItem(); }
      else if (e.key === 'ArrowLeft') { document.documentElement.dir === 'rtl' ? nextItem() : prevItem(); }

      if (e.key === 'Tab') {
        const focusables = qsa(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
          lightbox
        ).filter((el) => !el.hasAttribute('disabled') && !el.hidden);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }
})();

// ===== Bind lightbox control buttons (no inline onclick) =====
document.addEventListener('DOMContentLoaded', () => {
  const lb = document.querySelector('.lightbox');
  if (!lb) return;
  const img = lb.querySelector('.lightbox-img');
  const btnPrev = lb.querySelector('.prev-item');
  const btnNext = lb.querySelector('.next-item');

  function bind() {
    if (typeof window.prevItem === 'function' && typeof window.nextItem === 'function') {
      if (btnPrev) btnPrev.addEventListener('click', (e) => { e.stopPropagation(); window.prevItem(); });
      if (btnNext) btnNext.addEventListener('click', (e) => { e.stopPropagation(); window.nextItem(); });
      if (img) img.addEventListener('click', (e) => { e.stopPropagation(); window.nextItem(); });
    } else {
      setTimeout(bind, 50);
    }
  }
  bind();
});



// مثال تسجيل SW (تأكد من المسار)
(() => {
  const BASE = './';
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register(`${BASE}sw.js`).catch(console.error);
    });
  }
})();



// زر تثبيت تطبيق أنيق + تبديل النص بعد التثبيت
(() => {
  const installBtns = document.querySelectorAll('.install-btn-trigger');
  if (installBtns.length === 0) return;

  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
  if (isStandalone) { installBtns.forEach(btn => btn.hidden = true); return; }

  let deferredPrompt = null;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installBtns.forEach(btn => btn.hidden = false);
  });

  installBtns.forEach(installBtn => {
    installBtn.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      installBtn.disabled = true;
      try {
        await deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        
        if (outcome === 'accepted') {
          const i18n = document.getElementById('i18n-data');
          const installedText = i18n ? i18n.dataset.installed : 'Installed ✅';
          installBtns.forEach(btn => {
            const label = btn.querySelector('.btn-install__label');
            if(label) label.textContent = installedText;
            setTimeout(() => btn.hidden = true, 1600);
          });
          deferredPrompt = null;
        } else {
          installBtns.forEach(btn => {
            btn.hidden = true;
            btn.disabled = false;
          });
        }
      } catch (err) {
        console.error('Install prompt failed:', err);
        installBtns.forEach(btn => btn.disabled = false);
      } finally {
        deferredPrompt = null;
      }
    });
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    const i18n = document.getElementById('i18n-data');
    const installedText = i18n ? i18n.dataset.installed : 'Installed ✅';
    installBtns.forEach(btn => {
      const label = btn.querySelector('.btn-install__label');
      if (label) label.textContent = installedText;
      setTimeout(() => btn.hidden = true, 1200);
    });
  });
})();

// ===== Contact Form (AJAX via /api/contact) =====
(() => {
  'use strict';

  const form = document.getElementById('contact-form');
  const statusEl = document.getElementById('contact-status');
  if (!form || !statusEl) return;

  const formLoadedAt = Date.now();
  const isArabic = (document.documentElement.lang || '').toLowerCase().startsWith('ar');
  const lang = isArabic ? 'ar' : 'en';
  const endpoint = window.location.hostname === 'ammar-1993.github.io'
    ? 'https://ammar1993.vercel.app/api/contact'
    : '/api/contact';

  const submitBtn = form.querySelector('button[type="submit"]');
  const defaultBtnText = submitBtn ? submitBtn.textContent.trim() : '';

  const fields = {
    name: form.querySelector('#name'),
    email: form.querySelector('#email'),
    subject: form.querySelector('#subject'),
    message: form.querySelector('#message'),
    company: form.querySelector('#company'),
  };

  const errorEls = {
    name: form.querySelector('#name-error'),
    email: form.querySelector('#email-error'),
    subject: form.querySelector('#subject-error'),
    message: form.querySelector('#message-error'),
  };

  const VALIDATED_KEYS = ['name', 'email', 'subject', 'message'];
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  const UI_TEXT = isArabic
    ? {
        sending: 'جاري الإرسال...',
        emptyName: 'يرجى إدخال الاسم.',
        lengthName: 'يجب أن يكون الاسم بين حرفين و100 حرف.',
        emptyEmail: 'يرجى إدخال البريد الإلكتروني.',
        invalidEmail: 'يرجى إدخال بريد إلكتروني صحيح.',
        emptySubject: 'يرجى إدخال الموضوع.',
        lengthSubject: 'يجب أن يكون الموضوع بين حرفين و150 حرفاً.',
        emptyMessage: 'يرجى كتابة الرسالة.',
        lengthMessage: 'يجب أن تكون الرسالة بين 10 و3000 حرف.',
        success: 'تم إرسال رسالتك بنجاح! سأتواصل معك في أقرب وقت.',
        networkError: 'تعذّر الاتصال بالخادم حالياً. يمكنك مراسلتي مباشرة عبر البريد:',
      }
    : {
        sending: 'Sending...',
        emptyName: 'Please enter your name.',
        lengthName: 'Name must be between 2 and 100 characters.',
        emptyEmail: 'Please enter your email address.',
        invalidEmail: 'Please enter a valid email address.',
        emptySubject: 'Please enter a subject.',
        lengthSubject: 'Subject must be between 2 and 150 characters.',
        emptyMessage: 'Please enter your message.',
        lengthMessage: 'Message must be between 10 and 3000 characters.',
        success: 'Your message has been sent successfully! I will get back to you soon.',
        networkError: 'Unable to reach the server right now. You can email me directly at:',
      };

  function clearFieldError(key) {
    const input = fields[key];
    const errEl = errorEls[key];
    if (input) {
      input.removeAttribute('aria-invalid');
      const group = input.closest('.input-group');
      if (group) group.classList.remove('is-invalid');
    }
    if (errEl) {
      errEl.textContent = '';
      errEl.hidden = true;
    }
  }

  function setFieldError(key, message) {
    const input = fields[key];
    const errEl = errorEls[key];
    if (input) {
      input.setAttribute('aria-invalid', 'true');
      const group = input.closest('.input-group');
      if (group) group.classList.add('is-invalid');
    }
    if (errEl && message) {
      errEl.textContent = message;
      errEl.hidden = false;
    }
  }

  function clearStatus() {
    statusEl.hidden = true;
    statusEl.classList.remove('is-success', 'is-error');
    statusEl.textContent = '';
  }

  function showStatus(type, message, includeMailFallback = false) {
    statusEl.classList.remove('is-success', 'is-error');
    statusEl.classList.add(type === 'success' ? 'is-success' : 'is-error');
    statusEl.textContent = '';

    const span = document.createElement('span');
    span.textContent = message;
    statusEl.appendChild(span);

    if (includeMailFallback) {
      statusEl.appendChild(document.createTextNode(' '));
      const link = document.createElement('a');
      link.href = 'mailto:ammaralnggar@gmail.com';
      link.textContent = 'ammaralnggar@gmail.com';
      statusEl.appendChild(link);
    }

    statusEl.hidden = false;
  }

  function validateSingleField(key) {
    const input = fields[key];
    const val = input ? input.value.trim() : '';

    if (key === 'name') {
      if (!val) return UI_TEXT.emptyName;
      if (val.length < 2 || val.length > 100) return UI_TEXT.lengthName;
      return '';
    }
    if (key === 'email') {
      if (!val) return UI_TEXT.emptyEmail;
      if (val.length > 254 || !EMAIL_RE.test(val)) return UI_TEXT.invalidEmail;
      return '';
    }
    if (key === 'subject') {
      if (!val) return UI_TEXT.emptySubject;
      if (val.length < 2 || val.length > 150) return UI_TEXT.lengthSubject;
      return '';
    }
    if (key === 'message') {
      if (!val) return UI_TEXT.emptyMessage;
      if (val.length < 10 || val.length > 3000) return UI_TEXT.lengthMessage;
      return '';
    }
    return '';
  }

  VALIDATED_KEYS.forEach((key) => {
    const el = fields[key];
    if (!el) return;
    el.addEventListener('input', () => {
      if (el.getAttribute('aria-invalid') === 'true') {
        const err = validateSingleField(key);
        if (err) setFieldError(key, err);
        else clearFieldError(key);
      }
      if (!statusEl.hidden && statusEl.classList.contains('is-error')) {
        clearStatus();
      }
    });
  });

  function validateClient() {
    let firstInvalidInput = null;
    let hasErrors = false;

    VALIDATED_KEYS.forEach((key) => {
      const err = validateSingleField(key);
      if (err) {
        setFieldError(key, err);
        hasErrors = true;
        if (!firstInvalidInput && fields[key]) {
          firstInvalidInput = fields[key];
        }
      } else {
        clearFieldError(key);
      }
    });

    if (hasErrors) {
      return { ok: false, firstInvalidInput };
    }

    return {
      ok: true,
      payload: {
        name: fields.name ? fields.name.value.trim() : '',
        email: fields.email ? fields.email.value.trim() : '',
        subject: fields.subject ? fields.subject.value.trim() : '',
        message: fields.message ? fields.message.value.trim() : '',
        company: fields.company ? fields.company.value : '',
        lang,
        elapsedMs: Date.now() - formLoadedAt,
      },
    };
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (form.getAttribute('aria-busy') === 'true') return;

    clearStatus();
    const check = validateClient();
    if (!check.ok) {
      if (check.firstInvalidInput) check.firstInvalidInput.focus();
      return;
    }

    form.setAttribute('aria-busy', 'true');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = UI_TEXT.sending;
    }

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(check.payload),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (data && data.field && fields[data.field] && errorEls[data.field]) {
          setFieldError(data.field, data.error || validateSingleField(data.field));
          fields[data.field].focus();
        } else {
          showStatus(
            'error',
            (data && data.error) || UI_TEXT.networkError,
            !(data && data.error)
          );
        }
        return;
      }

      VALIDATED_KEYS.forEach((key) => clearFieldError(key));
      form.reset();
      PortfolioAnalytics.track('contact_submit', { lang });
      showStatus('success', (data && data.message) || UI_TEXT.success, false);
    } catch (_) {
      showStatus('error', UI_TEXT.networkError, true);
      } finally {
        form.removeAttribute('aria-busy');
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = defaultBtnText;
        }
      }
    });
  })();

// ===== Delegated Visitor Interaction Tracking (Passive, Zero Latency) =====
(() => {
  'use strict';

  function resolveProjectLabel(anchorEl) {
    const item = anchorEl.closest('.portfolio-item');
    if (item) {
      const id = item.getAttribute('data-project-id');
      if (id) return id;
      const heading = item.querySelector('h3');
      if (heading && heading.textContent) return heading.textContent.trim();
    }
    const modalTitle = document.getElementById('case-modal-title');
    if (modalTitle && modalTitle.textContent) {
      return modalTitle.textContent.trim();
    }
    return 'unknown';
  }

  document.addEventListener(
    'click',
    (e) => {
      const target = e.target && typeof e.target.closest === 'function' ? e.target : null;
      if (!target) return;

      const lang = PortfolioAnalytics.getPageLang();

      // 1. CV / Resume PDF View or Download
      const cvLink = target.closest(
        'a[data-platform="resume"], a[href$="Ammar_Ali_Software_Engineer_CV.pdf"]'
      );
      if (cvLink) {
        PortfolioAnalytics.track('cv_download', { lang });
        return;
      }

      // 2. Project Live Preview (Card or Case Study Modal)
      const previewLink = target.closest('a.project-preview, #case-modal-preview-btn');
      if (previewLink) {
        PortfolioAnalytics.track('project_preview', {
          project: resolveProjectLabel(previewLink),
          lang,
        });
        return;
      }

      // 3. Project GitHub Repository (Card or Case Study Modal)
      const repoLink = target.closest('a.project-repo, #case-modal-repo-btn');
      if (repoLink) {
        PortfolioAnalytics.track('project_repo', {
          project: resolveProjectLabel(repoLink),
          lang,
        });
        return;
      }

      // 4. Direct Contact Channels (WhatsApp, Email, Phone)
      const waLink = target.closest('a.hero-wa-btn, a[href^="https://wa.me/"]');
      if (waLink) {
        PortfolioAnalytics.track('contact_channel_click', { channel: 'whatsapp', lang });
        return;
      }

      const mailLink = target.closest('a[href^="mailto:"]');
      if (mailLink) {
        PortfolioAnalytics.track('contact_channel_click', { channel: 'email', lang });
        return;
      }

      const telLink = target.closest('a[href^="tel:"]');
      if (telLink) {
        PortfolioAnalytics.track('contact_channel_click', { channel: 'phone', lang });
      }
    },
    { passive: true }
  );
})();

// ===== Dynamic Copyright Year & Offline Retry Handler (CSP-strict) =====
(() => {
  'use strict';

  const yearEl = document.getElementById('copyright-year');
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  const offlineRetryBtn = document.getElementById('offline-retry-btn');
  if (offlineRetryBtn) {
    offlineRetryBtn.addEventListener('click', () => {
      window.location.reload();
    });
  }
})();


