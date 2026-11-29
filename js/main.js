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
  const prevBtn = lightbox ? qs('.prev-item', lightbox) : null;
  const nextBtn = lightbox ? qs('.next-item', lightbox) : null;

  let galleryImages = []; // Stores {src, alt} for the current project
  let currentIndex = 0;
  let lastFocused = null;
  let hiddenForA11y = [];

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

  function hideBackgroundForA11y(hide) {
    if (!lightbox) return;
    if (hide) {
      hiddenForA11y = Array.from(document.body.children).filter((el) => el !== lightbox);
      hiddenForA11y.forEach((el) => el.setAttribute('aria-hidden', 'true'));
    } else {
      hiddenForA11y.forEach((el) => el.removeAttribute('aria-hidden'));
      hiddenForA11y = [];
    }
  }

  function openLightbox(item) {
    if (!lightbox) return;
    
    galleryImages = getProjectImages(item);
    if (galleryImages.length === 0) return;

    currentIndex = 0; // Always start from the first image (cover)
    updateLightbox();
    
    lightbox.classList.add('open');
    document.body.style.overflow = 'hidden';
    lastFocused = document.activeElement;
    hideBackgroundForA11y(true);
    if (lightboxClose) lightboxClose.focus();
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove('open');
    document.body.style.overflow = '';
    hideBackgroundForA11y(false);
    if (lastFocused) lastFocused.focus();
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

  // open only when clicking image cards (not videos)
  // Event Delegation for Portfolio Items
  const portfolioContainer = document.getElementById('portfolio-grid') || qs('.portfolio .container');
  if (portfolioContainer) {
    portfolioContainer.addEventListener('click', (e) => {
      const item = e.target.closest('.portfolio-item');
      if (!item) return;

      // If user clicked the preview link, let the anchor behave normally
      if (e.target.closest && e.target.closest('a.project-preview')) return;

      // Check if there's an image in the card
      if (!qs('.portfolio-img img', item)) return;

      openLightbox(item);
    });

    // Keyboard support for items (Enter/Space)
    portfolioContainer.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const item = e.target.closest('.portfolio-item');
      if (!item) return;
      // Don't open lightbox when Enter/Space is used on the preview link
      if (e.target.closest && e.target.closest('a.project-preview')) return;
      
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
    // Build images from hidden gallery only
    const hiddenGallery = qs('.project-gallery', certItem);
    if (!hiddenGallery) return;
    const imgs = qsa('img', hiddenGallery);
    galleryImages = Array.from(imgs).map(img => ({
      src: img.getAttribute('data-src'),
      alt: img.getAttribute('alt') || ''
    })).filter(o => o.src);
    if (!galleryImages.length) return;
    currentIndex = 0;
    updateLightbox();
    lightbox.classList.add('open');
    document.body.style.overflow = 'hidden';
    lastFocused = document.activeElement;
    hideBackgroundForA11y(true);
    if (lightboxClose) lightboxClose.focus();
  });

  if (lightbox) {
    // close by clicking backdrop or close button
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox || e.target === lightboxClose) closeLightbox();
    });

    // keyboard controls + focus trap
    document.addEventListener('keydown', (e) => {
      if (!lightbox.classList.contains('open')) return;
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowRight') { document.documentElement.dir === 'rtl' ? prevItem() : nextItem(); }
      else if (e.key === 'ArrowLeft') { document.documentElement.dir === 'rtl' ? nextItem() : prevItem(); }

      if (e.key === 'Tab') {
        const focusables = qsa(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
          lightbox
        ).filter((el) => !el.hasAttribute('disabled'));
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

