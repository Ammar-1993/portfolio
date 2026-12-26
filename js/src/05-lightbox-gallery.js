// ===== Lightbox (Project & Certificate Gallery Mode) =====
const PortfolioLightbox = (() => {
  'use strict';
  const { qs, qsa } = Utils;

  const lightbox = qs('.lightbox');
  const lightboxImg = lightbox ? qs('.lightbox-img', lightbox) : null;
  const lightboxClose = lightbox ? qs('.lightbox-close', lightbox) : null;
  const lightboxText = lightbox ? qs('.caption-text', lightbox) : null;
  const lightboxCounter = lightbox ? qs('.caption-counter', lightbox) : null;
  const lightboxCaseBtn = lightbox ? qs('.lightbox-case-btn', lightbox) : null;
  const prevBtn = lightbox ? qs('.prev-item', lightbox) : null;
  const nextBtn = lightbox ? qs('.next-item', lightbox) : null;
  const caseModal = document.getElementById('case-study-modal');
  const menu = qs('.menu');

  let galleryImages = [];
  let currentIndex = 0;
  let lastFocused = null;
  let lightboxSourceItem = null;
  let managedA11yEls = [];
  let caseShortcutHandler = null;

  function setCaseShortcutHandler(handler) {
    caseShortcutHandler = typeof handler === 'function' ? handler : null;
  }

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
      hiddenImgs.forEach((img) => {
        images.push({
          src: img.getAttribute('data-src'),
          alt: img.getAttribute('alt') || ''
        });
      });
    }

    return images;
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

  function preloadAround(idx) {
    if (!galleryImages.length) return;
    const next = galleryImages[(idx + 1) % galleryImages.length];
    const prev = galleryImages[(idx - 1 + galleryImages.length) % galleryImages.length];
    [next, prev].forEach((imgObj) => {
      if (imgObj && imgObj.src) {
        const pre = new Image();
        pre.src = imgObj.src;
      }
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

    if (prevBtn) prevBtn.disabled = currentIndex === 0;
    if (nextBtn) nextBtn.disabled = currentIndex === galleryImages.length - 1;

    preloadAround(currentIndex);
  }

  function syncModalBackdropA11y() {
    const isLightboxOpen = Boolean(lightbox && lightbox.classList.contains('open'));
    const isCaseOpen = Boolean(caseModal && !caseModal.hidden && caseModal.classList.contains('open'));

    managedA11yEls.forEach((el) => el.removeAttribute('aria-hidden'));
    managedA11yEls = [];

    if (isLightboxOpen) {
      Array.from(document.body.children).forEach((el) => {
        if (el !== lightbox && !el.hasAttribute('aria-hidden')) {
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

  function openWithImages(images, startIndex = 0, sourceItem = null, showCaseShortcut = false) {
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

  function openForItem(item) {
    const images = getUniqueProjectImages(item);
    if (images.length === 0) return;
    openWithImages(images, 0, item, true);
  }

  function close() {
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

  if (lightboxCaseBtn) {
    lightboxCaseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetItem = lightboxSourceItem;
      const returnFocusTarget = lastFocused;
      if (!targetItem) return;
      lightbox.classList.remove('open');
      lightboxSourceItem = null;
      lightboxCaseBtn.hidden = true;
      if (caseShortcutHandler) {
        caseShortcutHandler(targetItem, returnFocusTarget);
      }
    });
  }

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
    const certImages = Array.from(imgs)
      .map((img) => ({
        src: img.getAttribute('data-src'),
        alt: img.getAttribute('alt') || ''
      }))
      .filter((o) => o.src);
    if (!certImages.length) return;
    openWithImages(certImages, 0, null, false);
  });

  if (lightbox) {
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox || e.target === lightboxClose) close();
    });

    if (prevBtn) {
      prevBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        prevItem();
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        nextItem();
      });
    }
    if (lightboxImg) {
      lightboxImg.addEventListener('click', (e) => {
        e.stopPropagation();
        nextItem();
      });
    }

    // keyboard controls + focus trap
    document.addEventListener('keydown', (e) => {
      if (!lightbox.classList.contains('open')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
        return;
      }
      if (e.key === 'ArrowRight') {
        document.documentElement.dir === 'rtl' ? prevItem() : nextItem();
      } else if (e.key === 'ArrowLeft') {
        document.documentElement.dir === 'rtl' ? nextItem() : prevItem();
      }

      if (e.key === 'Tab') {
        const focusables = qsa(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
          lightbox
        ).filter((el) => !el.hasAttribute('disabled') && !el.hidden);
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

  return {
    getUniqueProjectImages,
    parseCaseStudyData,
    syncModalBackdropA11y,
    openWithImages,
    openForItem,
    setCaseShortcutHandler
  };
})();
