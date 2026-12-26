// ===== Sticky Navbar, Active Section Scrollspy & Mobile Menu =====
(() => {
  'use strict';
  const { qs, qsa } = Utils;

  // ===== Navbar sticky + active link on scroll =====
  const navbar = qs('.navbar');
  const linksContainer = qs('.links');
  const sections = qsa('section[id]');
  let HEADER_OFFSET = Utils.getHeaderOffset();
  function recalcHeaderOffset() {
    HEADER_OFFSET = Utils.getHeaderOffset();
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
    document.body.addEventListener('click', function (e) {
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
    // Close on Escape (only when menu is open)
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menu.classList.contains('active')) closeMenu();
    });
  }
})();
