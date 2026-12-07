// =====================================================
// portfolio-render.js — Dynamic Portfolio Rendering
// =====================================================

(function() {
  'use strict';

  const PORTFOLIO_DATA_URL = 'data/portfolio.json';
  const PORTFOLIO_CONTAINER_SELECTOR = '#portfolio-grid';
  const CARD_VISIBLE_TECH_LIMIT = 4;

  // Detect language from HTML lang attribute
  const lang = document.documentElement.lang === 'en' ? 'en' : 'ar';

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeJsonForScript(value) {
    return JSON.stringify(value)
      .replace(/</g, '\\u003c')
      .replace(/>/g, '\\u003e')
      .replace(/&/g, '\\u0026')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');
  }

  function isSafePreviewUrl(url) {
    if (url === null || url === undefined) return true;
    const s = String(url).trim();
    if (!s) return true;
    if (/[\s\u0000-\u001F\u007F]/.test(s)) return false;
    try {
      const parsed = new URL(s);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch (_) {
      return false;
    }
  }

  function isRenderableUrl(url) {
    if (!url) return false;
    const s = String(url).trim();
    return Boolean(s && isSafePreviewUrl(s) && !s.includes('example.com') && s !== '#');
  }

  function hasCaseStudyContent(project) {
    if (!project || !project.caseStudy || typeof project.caseStudy !== 'object') return false;
    const cs = project.caseStudy;
    const hasProblem = Boolean(cs.problem && (cs.problem.ar || cs.problem.en));
    const hasSolution = Boolean(cs.solution && (cs.solution.ar || cs.solution.en));
    const hasHighlights = Array.isArray(cs.highlights) && cs.highlights.length > 0;
    return hasProblem || hasSolution || hasHighlights;
  }

  /**
   * Create a portfolio item DOM element
   * @param {Object} project - Project data object
   * @returns {HTMLElement} - Portfolio item element
   */
  function createPortfolioItem(project) {
    const item = document.createElement('div');
    item.className = 'portfolio-item';
    if (project.id) item.setAttribute('data-project-id', project.id);
    item.setAttribute('data-category', project.category);
    const hasSafePreview = Boolean(project.preview && isSafePreviewUrl(project.preview));
    if (hasSafePreview) item.setAttribute('data-preview', project.preview);

    const title = (project.title && (project.title[lang] || project.title.ar)) || '';
    const coverAlt = (project.coverAlt && (project.coverAlt[lang] || project.coverAlt.ar)) || '';
    const shortDesc = project.description
      ? (project.description[lang] || project.description.ar || '')
      : (project.summary ? (project.summary[lang] || project.summary.ar || '') : '');

    const techStack = Array.isArray(project.techStack)
      ? project.techStack.map((t) => (typeof t === 'string' ? t.trim() : '')).filter(Boolean)
      : [];

    let techHtml = '';
    if (techStack.length > 0) {
      const visibleTags = techStack.slice(0, CARD_VISIBLE_TECH_LIMIT);
      const extraCount = techStack.length - visibleTags.length;
      const listLabel = lang === 'en' ? 'Technologies used' : 'التقنيات المستخدمة';
      const itemsHtml = visibleTags
        .map((tag) => `<li class="portfolio-tech-badge">${escapeHtml(tag)}</li>`)
        .concat(
          extraCount > 0
            ? [`<li class="portfolio-tech-badge portfolio-tech-badge--more">+${extraCount}</li>`]
            : []
        )
        .join('');
      techHtml = `<ul class="portfolio-tech-list" aria-label="${escapeHtml(listLabel)}">${itemsHtml}</ul>`;
    }

    let caseBtnHtml = '';
    let caseScriptHtml = '';
    if (hasCaseStudyContent(project)) {
      const cs = project.caseStudy;
      const caseBtnText = lang === 'en' ? 'Case Study' : 'دراسة الحالة';
      const caseBtnAria = lang === 'en'
        ? `View engineering case study for ${title}`
        : `عرض دراسة الحالة الهندسية لمشروع ${title}`;
      caseBtnHtml = `
              <button type="button" class="project-case-btn" aria-haspopup="dialog" aria-label="${escapeHtml(caseBtnAria)}">
                <svg class="project-case-btn__svg" aria-hidden="true" viewBox="0 0 24 24" focusable="false">
                  <use href="images/icons.svg#file-text" />
                </svg>
                <span>${escapeHtml(caseBtnText)}</span>
              </button>`;

      const casePayload = {
        id: project.id || '',
        category: project.category || 'web-project',
        title,
        summary: shortDesc || '',
        preview: isRenderableUrl(project.preview) ? String(project.preview).trim() : '',
        repoUrl: isRenderableUrl(project.repoUrl) ? String(project.repoUrl).trim() : '',
        techStack,
        problem: (cs.problem && (cs.problem[lang] || cs.problem.ar)) || '',
        solution: (cs.solution && (cs.solution[lang] || cs.solution.ar)) || '',
        highlights: Array.isArray(cs.highlights)
          ? cs.highlights.map((h) => (h && (h[lang] || h.ar)) || '').filter(Boolean)
          : [],
      };
      caseScriptHtml = `<script type="application/json" class="project-case-data">${escapeJsonForScript(casePayload)}</script>`;
    }

    const trimmedPreview = project.preview ? String(project.preview).trim() : '';
    const trimmedRepo = project.repoUrl ? String(project.repoUrl).trim() : '';

    let repoHtml = '';
    if (isRenderableUrl(trimmedRepo) && trimmedRepo !== trimmedPreview) {
      const repoTitle = lang === 'en'
        ? `GitHub repository: ${title} (opens in new window)`
        : `مستودع الكود على GitHub لمشروع ${title} (يفتح في نافذة جديدة)`;
      const repoHover = lang === 'en' ? 'GitHub Repository' : 'مستودع GitHub';
      repoHtml = `
              <a class="project-repo" href="${escapeHtml(trimmedRepo)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(repoHover)}" aria-label="${escapeHtml(repoTitle)}">
                <svg class="project-repo__svg" aria-hidden="true" viewBox="0 0 24 24" focusable="false">
                  <use href="images/icons.svg#brand-github-authentic" />
                </svg>
              </a>`;
    }

    let previewHtml = '';
    if (isRenderableUrl(trimmedPreview)) {
      const previewTitle = lang === 'en' ? `Open preview: ${title} (opens in new window)` : `معاينة ${title} (يفتح في نافذة جديدة)`;
      const previewHoverTitle = lang === 'en' ? 'Opens in a new window' : 'يفتح في نافذة جديدة';
      previewHtml = `
              <a class="project-preview" href="${escapeHtml(trimmedPreview)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(previewHoverTitle)}" aria-label="${escapeHtml(previewTitle)}">
                <svg class="project-preview__svg" aria-hidden="true" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" focusable="false">
                  <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M14 3h7v7" />
                    <path d="M10 14L21 3" />
                    <path d="M21 21H3V3" />
                  </g>
                </svg>
              </a>`;
    }

    const actionsHtml = (caseBtnHtml || repoHtml || previewHtml)
      ? `<div class="portfolio-actions">${caseBtnHtml}${repoHtml}${previewHtml}</div>`
      : '';

    item.innerHTML = `
      <div class="portfolio-item-inner">
        <div class="portfolio-img">
          <img src="${escapeHtml(project.cover)}" alt="${escapeHtml(coverAlt)}" width="640" height="360" loading="lazy" decoding="async">
        </div>
        ${project.gallery && project.gallery.length > 0 ? createGalleryHTML(project.gallery) : ''}
        ${caseScriptHtml}
        <div class="portfolio-info">
          <div class="portfolio-info-body">
            <div class="portfolio-info-text">
              <h3>${escapeHtml(title)}</h3>
              ${shortDesc ? `<p class="portfolio-short">${escapeHtml(shortDesc)}</p>` : ''}
              ${techHtml}
            </div>
            ${actionsHtml}
          </div>
        </div>
      </div>
    `;

    return item;
  }

  /**
   * Create hidden gallery HTML
   * @param {Array} gallery - Array of gallery image objects
   * @returns {string} - Gallery HTML string
   */
  function createGalleryHTML(gallery) {
    if (!gallery || gallery.length === 0) return '';

    const galleryImages = gallery.map(img => {
      const alt = img.alt[lang] || img.alt.ar;
      return `<img data-src="${escapeHtml(img.src)}" alt="${escapeHtml(alt)}" width="640" height="360" loading="lazy" decoding="async">`;
    }).join('\n                    ');

    return `
        <div class="project-gallery" hidden>
                    ${galleryImages}
        </div>`;
  }

  /**
   * Render all portfolio items
   * @param {Array} projects - Array of project objects
   */
  function renderPortfolio(projects) {
    const container = document.querySelector(PORTFOLIO_CONTAINER_SELECTOR);
    if (!container) {
      console.warn('Portfolio container not found');
      return;
    }

    const existingItems = container.querySelectorAll('.portfolio-item');
    existingItems.forEach(item => {
      if (item.querySelector('.portfolio-img')) {
        item.remove();
      }
    });

    const fragment = document.createDocumentFragment();
    projects.forEach(project => {
      fragment.appendChild(createPortfolioItem(project));
    });

    container.appendChild(fragment);
  }

  /**
   * Load and render portfolio data (skips redundant DOM rebuild if pre-rendered by build.js)
   */
  async function initPortfolio() {
    const container = document.querySelector(PORTFOLIO_CONTAINER_SELECTOR);
    if (container && container.querySelector('.portfolio-item')) {
      return;
    }
    try {
      const response = await fetch(PORTFOLIO_DATA_URL);
      if (!response.ok) {
        throw new Error(`Failed to load portfolio data: ${response.status}`);
      }

      const data = await response.json();
      renderPortfolio(data.projects);

      const event = new CustomEvent('portfolioRendered');
      document.dispatchEvent(event);
    } catch (error) {
      console.error('Error loading portfolio:', error);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPortfolio);
  } else {
    initPortfolio();
  }
})();
