// ===== Unified Engineering Case Study & Gallery Modal =====
(() => {
  'use strict';
  const { qs, qsa } = Utils;

  const caseModal = document.getElementById('case-study-modal');
  const menu = qs('.menu');

  let caseImages = [];
  let caseSlideIndex = 0;
  let caseTriggerEl = null;
  let currentCaseData = null;
  let managedA11yEls = [];
  let isExpanded = false;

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
        zoomLabel: document.getElementById('case-modal-zoom-label'),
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

  function getProjectImages(item) {
    const images = [];

    const coverImg = qs('.portfolio-img img', item);
    if (coverImg) {
      images.push({
        src: coverImg.currentSrc || coverImg.getAttribute('src'),
        alt: coverImg.getAttribute('alt') || ''
      });
    }

    const hiddenGallery = qs('.project-gallery', item);
    if (hiddenGallery) {
      qsa('img', hiddenGallery).forEach((img) => {
        images.push({
          src: img.getAttribute('data-src'),
          alt: img.getAttribute('alt') || ''
        });
      });
    }

    return images;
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

  function preloadAround(idx) {
    if (!caseImages.length) return;
    const next = caseImages[(idx + 1) % caseImages.length];
    const prev = caseImages[(idx - 1 + caseImages.length) % caseImages.length];
    [next, prev].forEach((imgObj) => {
      if (imgObj && imgObj.src) {
        const pre = new Image();
        pre.src = imgObj.src;
      }
    });
  }

  function syncModalBackdropA11y() {
    const isCaseOpen = Boolean(caseModal && !caseModal.hidden && caseModal.classList.contains('open'));

    managedA11yEls.forEach((el) => el.removeAttribute('aria-hidden'));
    managedA11yEls = [];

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

  function setExpanded(expanded) {
    isExpanded = Boolean(expanded);
    if (caseModal) {
      caseModal.classList.toggle('is-expanded', isExpanded);
    }
    if (caseDom && caseDom.zoomBtn) {
      caseDom.zoomBtn.setAttribute('aria-pressed', String(isExpanded));
      caseDom.zoomBtn.setAttribute(
        'aria-label',
        isArabicPage
          ? (isExpanded ? 'تصغير اللقطة' : 'توسيع اللقطة')
          : (isExpanded ? 'Exit fullscreen' : 'Expand screenshot')
      );
    }
    if (caseDom && caseDom.zoomLabel) {
      caseDom.zoomLabel.textContent = isArabicPage
        ? (isExpanded ? 'تصغير اللقطة' : 'تكبير اللقطة')
        : (isExpanded ? 'Exit Fullscreen' : 'Fullscreen');
    }
  }

  function updateCaseModalSlide() {
    if (!caseDom || !caseImages.length) return;
    const imgObj = caseImages[caseSlideIndex];
    if (!imgObj) return;

    const i18n = document.getElementById('i18n-data');
    const galleryText = i18n ? i18n.dataset.gallery : 'Gallery Image';

    caseDom.stageImg.src = imgObj.src;
    caseDom.stageImg.alt = imgObj.alt || (currentCaseData ? currentCaseData.title : '') || galleryText;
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

    preloadAround(caseSlideIndex);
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

  function openGalleryModal({ category, title, images, triggerEl }) {
    if (!caseModal || !caseDom || !Array.isArray(images) || images.length === 0) return;

    setExpanded(false);
    caseModal.classList.add('is-gallery-only');

    currentCaseData = { title: title || '' };
    caseTriggerEl = triggerEl || document.activeElement;
    caseImages = images;
    caseSlideIndex = 0;

    caseDom.category.textContent = category || (isArabicPage ? 'معرض الصور' : 'Image Gallery');
    caseDom.title.textContent = title || (isArabicPage ? 'معرض الصور' : 'Image Gallery');

    caseDom.mediaWrap.hidden = false;
    renderCaseThumbnails();
    updateCaseModalSlide();

    caseDom.summary.textContent = '';
    caseDom.summary.hidden = true;
    caseDom.techList.textContent = '';
    caseDom.techWrap.hidden = true;
    caseDom.problemText.textContent = '';
    caseDom.solutionText.textContent = '';
    caseDom.problemCard.hidden = true;
    caseDom.solutionCard.hidden = true;
    caseDom.storyGrid.hidden = true;
    caseDom.highlightsList.textContent = '';
    caseDom.highlightsWrap.hidden = true;
    caseDom.previewBtn.hidden = true;
    caseDom.repoBtn.hidden = true;

    caseModal.hidden = false;
    caseModal.classList.add('open');
    if (caseDom.body) caseDom.body.scrollTop = 0;
    syncModalBackdropA11y();
    if (caseDom.closeBtn) caseDom.closeBtn.focus();
  }

  function openCaseStudyModal(item, triggerEl) {
    if (!caseModal || !caseDom || !item) return;
    const data = parseCaseStudyData(item);
    if (!data) return;

    setExpanded(false);
    caseModal.classList.remove('is-gallery-only');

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
    setExpanded(false);
    caseModal.classList.remove('open', 'is-gallery-only');
    caseModal.hidden = true;
    currentCaseData = null;
    syncModalBackdropA11y();
    if (restoreFocus && caseTriggerEl && typeof caseTriggerEl.focus === 'function') {
      caseTriggerEl.focus();
    }
    caseTriggerEl = null;
  }

  function openProjectCard(item, triggerEl) {
    if (parseCaseStudyData(item)) {
      openCaseStudyModal(item, triggerEl);
      return;
    }
    const images = getUniqueProjectImages(item);
    if (images.length > 0) {
      const heading = qs('h3', item);
      openGalleryModal({
        category: isArabicPage ? 'معرض المشروع' : 'Project Gallery',
        title: heading && heading.textContent ? heading.textContent.trim() : '',
        images,
        triggerEl
      });
    }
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

    const toggleExpand = () => {
      if (!caseImages.length) return;
      setExpanded(!isExpanded);
    };
    caseDom.zoomBtn.addEventListener('click', toggleExpand);
    caseDom.stageImg.addEventListener('click', toggleExpand);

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
        const headerOffset = Utils.getHeaderOffset();
        const top = Math.max(0, window.pageYOffset + contactSection.getBoundingClientRect().top - headerOffset);
        window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
      }

      const focusTarget = (nameInput && !nameInput.value.trim()) ? nameInput : (messageInput || subjectInput);
      if (focusTarget) {
        setTimeout(() => focusTarget.focus(), 300);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (caseModal.hidden || !caseModal.classList.contains('open')) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        if (isExpanded) {
          setExpanded(false);
          return;
        }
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

  // Event Delegation for Portfolio Items
  const portfolioContainer = document.getElementById('portfolio-grid') || qs('.portfolio .container');
  if (portfolioContainer) {
    portfolioContainer.addEventListener('click', (e) => {
      const item = e.target.closest('.portfolio-item');
      if (!item) return;

      const caseBtn = e.target.closest && e.target.closest('button.project-case-btn');
      if (caseBtn) {
        e.preventDefault();
        e.stopPropagation();
        openCaseStudyModal(item, caseBtn);
        return;
      }

      if (e.target.closest && e.target.closest('a.project-preview, a.project-repo')) return;

      openProjectCard(item, qs('.portfolio-item-inner', item) || item);
    });

    portfolioContainer.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const item = e.target.closest('.portfolio-item');
      if (!item) return;
      if (e.target.closest && e.target.closest('a.project-preview, a.project-repo, button.project-case-btn')) return;

      e.preventDefault();
      openProjectCard(item, qs('.portfolio-item-inner', item) || item);
    });
  }

  // Event Delegation for Certificate Galleries (.cert-btn-gallery)
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.cert-btn-gallery');
    if (!btn) return;
    e.preventDefault();
    const certItem = btn.closest('.cert-item');
    if (!certItem) return;
    const hiddenGallery = qs('.project-gallery', certItem);
    if (!hiddenGallery) return;
    const certImages = qsa('img', hiddenGallery)
      .map((img) => ({
        src: img.getAttribute('data-src'),
        alt: img.getAttribute('alt') || ''
      }))
      .filter((o) => o.src);
    if (!certImages.length) return;

    const titleEl = qs('.cert-info h3', certItem);
    const orgEl = qs('.cert-org', certItem);
    openGalleryModal({
      category: (orgEl && orgEl.textContent.trim()) || (isArabicPage ? 'معرض الشهادات' : 'Certificates Gallery'),
      title: (titleEl && titleEl.textContent.trim()) || (isArabicPage ? 'الشهادات' : 'Certificates'),
      images: certImages,
      triggerEl: btn
    });
  });

  // Add tabindex to items for keyboard accessibility (done once)
  qsa('.portfolio-item').forEach((item) => {
    const clickable = qs('.portfolio-item-inner', item) || item;
    clickable.setAttribute('tabindex', '0');
  });
})();
