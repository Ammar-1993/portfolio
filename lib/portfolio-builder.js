'use strict';

const ALLOWED_CATEGORIES = ['web-project', 'mobile-project'];
const MAX_GALLERY_IMAGES = 15;
const MAX_TECH_STACK = 12;
const MAX_TECH_TAG_LEN = 40;
const CARD_VISIBLE_TECH_LIMIT = 4;
const MAX_CASE_TEXT_LEN = 800;
const MAX_CASE_HIGHLIGHTS = 8;
const MAX_CASE_HIGHLIGHT_LEN = 220;
const SITE_BASE_URL = 'https://ammar1993.vercel.app';
const PORTFOLIO_GRID_RE = /(<div class="row" id="portfolio-grid">)([\s\S]*?)(<\/div>\s*<\/div>\s*<\/section>)/;
const PORTFOLIO_JSONLD_RE = /(<!-- Portfolio Projects Structured Data \(JSON-LD\) -->\s*<script(?:\s+id="portfolio-jsonld")?\s+type="application\/ld\+json">)([\s\S]*?)(<\/script>)/;

const PROJECT_ID_RE = /^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$/;
const PORTFOLIO_IMAGE_RE = /^images\/portfolio\/[A-Za-z0-9][A-Za-z0-9._-]*\.webp$/;
const SW_VERSION_RE = /const VERSION = "v(\d+)\.(\d+)\.(\d+)";/;
const SITEMAP_LASTMOD_RE = /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/g;

/**
 * Escape HTML special characters for safe interpolation into text and attributes.
 * @param {*} value
 * @returns {string}
 */
function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Safely serialize JSON for embedding inside a <script type="application/json"> tag.
 * Prevents </script> breakout and line-separator parse issues.
 * @param {*} value
 * @returns {string}
 */
function escapeJsonForScript(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/**
 * Validate that a preview URL is empty or a safe http/https URL without control chars/whitespace.
 * @param {*} url
 * @returns {boolean}
 */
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

/**
 * Check whether a preview URL should render the external preview anchor button.
 * @param {*} url
 * @returns {boolean}
 */
function isRenderablePreviewUrl(url) {
  if (!url) return false;
  const s = String(url).trim();
  return Boolean(s && isSafePreviewUrl(s) && !s.includes('example.com') && s !== '#');
}

/**
 * Validate that a portfolio image path strictly points to a .webp file inside images/portfolio/.
 * @param {*} src
 * @returns {boolean}
 */
function isSafePortfolioImagePath(src) {
  return typeof src === 'string' && !src.includes('..') && PORTFOLIO_IMAGE_RE.test(src);
}

/**
 * Check whether a project has structured engineering case study content.
 * @param {Object} project
 * @returns {boolean}
 */
function hasCaseStudyContent(project) {
  if (!project || !project.caseStudy || typeof project.caseStudy !== 'object') return false;
  const cs = project.caseStudy;
  const hasProblem = Boolean(cs.problem && (cs.problem.ar || cs.problem.en));
  const hasSolution = Boolean(cs.solution && (cs.solution.ar || cs.solution.en));
  const hasHighlights = Array.isArray(cs.highlights) && cs.highlights.length > 0;
  return hasProblem || hasSolution || hasHighlights;
}

/**
 * Validate a localized { ar, en } text object.
 * @param {*} obj
 * @param {string} fieldName
 * @param {number} maxLen
 * @param {string[]} errors
 * @returns {{ ar: string, en: string } | null}
 */
function validateLocalizedField(obj, fieldName, maxLen, errors) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    errors.push(`${fieldName} must be an object with ar and en strings`);
    return null;
  }
  const ar = typeof obj.ar === 'string' ? obj.ar.trim() : '';
  const en = typeof obj.en === 'string' ? obj.en.trim() : '';
  if (!ar || ar.length > maxLen) {
    errors.push(`${fieldName}.ar must be a non-empty string (<= ${maxLen} chars)`);
  }
  if (!en || en.length > maxLen) {
    errors.push(`${fieldName}.en must be a non-empty string (<= ${maxLen} chars)`);
  }
  return { ar, en };
}

/**
 * Validate an optional localized { ar, en } text object (when provided with any text, both ar & en are required).
 * @param {*} obj
 * @param {string} fieldName
 * @param {number} maxLen
 * @param {string[]} errors
 * @returns {{ ar: string, en: string } | undefined}
 */
function validateOptionalLocalizedField(obj, fieldName, maxLen, errors) {
  if (obj === undefined || obj === null) return undefined;
  if (typeof obj !== 'object' || Array.isArray(obj)) {
    errors.push(`${fieldName} must be an object with ar and en strings when provided`);
    return undefined;
  }
  const ar = typeof obj.ar === 'string' ? obj.ar.trim() : '';
  const en = typeof obj.en === 'string' ? obj.en.trim() : '';
  if (!ar && !en) return undefined;
  if (!ar || ar.length > maxLen) {
    errors.push(`${fieldName}.ar must be a non-empty string (<= ${maxLen} chars) when ${fieldName} is provided`);
  }
  if (!en || en.length > maxLen) {
    errors.push(`${fieldName}.en must be a non-empty string (<= ${maxLen} chars) when ${fieldName} is provided`);
  }
  return { ar, en };
}

/**
 * Validate and normalize a portfolio project object for create or edit operations.
 * @param {Object} project
 * @param {Object} [options]
 * @param {string[]} [options.existingIds]
 * @param {'create'|'edit'} [options.mode]
 * @param {string|null} [options.currentId]
 * @returns {{ valid: true, project: Object } | { valid: false, errors: string[] }}
 */
function validateProject(project, options = {}) {
  const { existingIds = [], mode = 'create', currentId = null } = options;
  const errors = [];

  if (!project || typeof project !== 'object' || Array.isArray(project)) {
    return { valid: false, errors: ['project must be an object'] };
  }

  const id = typeof project.id === 'string' ? project.id.trim() : '';
  if (!PROJECT_ID_RE.test(id)) {
    errors.push('id must match ^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$');
  } else if (mode === 'create') {
    if (existingIds.includes(id)) {
      errors.push(`id "${id}" already exists`);
    }
  } else if (mode === 'edit') {
    if (currentId ? id !== currentId : !existingIds.includes(id)) {
      errors.push(currentId ? `id must remain "${currentId}" in edit mode` : `id "${id}" does not exist`);
    }
  } else {
    errors.push(`unsupported validation mode "${mode}"`);
  }

  const category = typeof project.category === 'string' ? project.category.trim() : '';
  if (!ALLOWED_CATEGORIES.includes(category)) {
    errors.push(`category must be one of: ${ALLOWED_CATEGORIES.join(', ')}`);
  }

  const title = validateLocalizedField(project.title, 'title', 120, errors);

  const normalizedSummary = validateOptionalLocalizedField(project.summary, 'summary', 350, errors);

  const cover = typeof project.cover === 'string' ? project.cover.trim() : '';
  if (!isSafePortfolioImagePath(cover)) {
    errors.push('cover must be a valid images/portfolio/*.webp path');
  }

  const coverAlt = validateLocalizedField(project.coverAlt, 'coverAlt', 200, errors);

  let preview = '';
  if (project.preview !== undefined && project.preview !== null) {
    if (typeof project.preview !== 'string') {
      errors.push('preview must be a string');
    } else {
      preview = project.preview.trim();
      if (preview.length > 500 || !isSafePreviewUrl(preview)) {
        errors.push('preview must be a safe http/https URL (<= 500 chars)');
      }
    }
  }

  let repoUrl = '';
  if (project.repoUrl !== undefined && project.repoUrl !== null) {
    if (typeof project.repoUrl !== 'string') {
      errors.push('repoUrl must be a string');
    } else {
      repoUrl = project.repoUrl.trim();
      if (repoUrl.length > 500 || !isSafePreviewUrl(repoUrl)) {
        errors.push('repoUrl must be a safe http/https URL (<= 500 chars)');
      }
    }
  }

  const normalizedTechStack = [];
  if (project.techStack !== undefined && project.techStack !== null) {
    if (!Array.isArray(project.techStack)) {
      errors.push('techStack must be an array of strings');
    } else if (project.techStack.length > MAX_TECH_STACK) {
      errors.push(`techStack cannot exceed ${MAX_TECH_STACK} items`);
    } else {
      const seenTech = new Set();
      project.techStack.forEach((rawTag, idx) => {
        if (typeof rawTag !== 'string') {
          errors.push(`techStack[${idx}] must be a string`);
          return;
        }
        const tag = rawTag.trim();
        if (!tag || tag.length > MAX_TECH_TAG_LEN || /[\r\n]/.test(tag)) {
          errors.push(`techStack[${idx}] must be 1..${MAX_TECH_TAG_LEN} chars without line breaks`);
          return;
        }
        const lower = tag.toLowerCase();
        if (!seenTech.has(lower)) {
          seenTech.add(lower);
          normalizedTechStack.push(tag);
        }
      });
    }
  }

  let normalizedCaseStudy;
  if (project.caseStudy !== undefined && project.caseStudy !== null) {
    if (typeof project.caseStudy !== 'object' || Array.isArray(project.caseStudy)) {
      errors.push('caseStudy must be an object when provided');
    } else {
      const cs = project.caseStudy;
      const problem = validateOptionalLocalizedField(cs.problem, 'caseStudy.problem', MAX_CASE_TEXT_LEN, errors);
      const solution = validateOptionalLocalizedField(cs.solution, 'caseStudy.solution', MAX_CASE_TEXT_LEN, errors);
      const highlights = [];

      if (cs.highlights !== undefined && cs.highlights !== null) {
        if (!Array.isArray(cs.highlights)) {
          errors.push('caseStudy.highlights must be an array when provided');
        } else if (cs.highlights.length > MAX_CASE_HIGHLIGHTS) {
          errors.push(`caseStudy.highlights cannot exceed ${MAX_CASE_HIGHLIGHTS} items`);
        } else {
          cs.highlights.forEach((item, idx) => {
            const hl = validateLocalizedField(item, `caseStudy.highlights[${idx}]`, MAX_CASE_HIGHLIGHT_LEN, errors);
            if (hl && hl.ar && hl.en) {
              highlights.push(hl);
            }
          });
        }
      }

      if (problem || solution || highlights.length > 0) {
        normalizedCaseStudy = {};
        if (problem) normalizedCaseStudy.problem = problem;
        if (solution) normalizedCaseStudy.solution = solution;
        if (highlights.length > 0) normalizedCaseStudy.highlights = highlights;
      }
    }
  }

  const normalizedGallery = [];
  if (project.gallery !== undefined && project.gallery !== null) {
    if (!Array.isArray(project.gallery)) {
      errors.push('gallery must be an array');
    } else if (project.gallery.length > MAX_GALLERY_IMAGES) {
      errors.push(`gallery cannot exceed ${MAX_GALLERY_IMAGES} images`);
    } else {
      project.gallery.forEach((img, idx) => {
        if (!img || typeof img !== 'object' || Array.isArray(img)) {
          errors.push(`gallery[${idx}] must be an object`);
          return;
        }
        const src = typeof img.src === 'string' ? img.src.trim() : '';
        if (!isSafePortfolioImagePath(src)) {
          errors.push(`gallery[${idx}].src must be a valid images/portfolio/*.webp path`);
        }
        const alt = validateLocalizedField(img.alt, `gallery[${idx}].alt`, 200, errors);
        if (alt) {
          normalizedGallery.push({ src, alt });
        }
      });
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const normalized = {
    id,
    category,
    title,
  };
  if (normalizedSummary) {
    normalized.summary = normalizedSummary;
  }
  normalized.cover = cover;
  normalized.coverAlt = coverAlt;
  normalized.preview = preview;
  if (repoUrl) {
    normalized.repoUrl = repoUrl;
  }
  if (normalizedTechStack.length > 0) {
    normalized.techStack = normalizedTechStack;
  }
  if (normalizedCaseStudy) {
    normalized.caseStudy = normalizedCaseStudy;
  }
  normalized.gallery = normalizedGallery;

  return { valid: true, project: normalized };
}

/**
 * Render the HTML markup for a single portfolio project card.
 * Matches build.js formatting while HTML-escaping all interpolated values.
 * @param {Object} project
 * @param {'ar'|'en'} lang
 * @returns {string}
 */
function createPortfolioHTML(project, lang) {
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

  const hasCaseStudy = hasCaseStudyContent(project);
  let caseBtnHtml = '';
  let caseScriptHtml = '';

  if (hasCaseStudy) {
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
      preview: isRenderablePreviewUrl(project.preview) ? String(project.preview).trim() : '',
      repoUrl: isRenderablePreviewUrl(project.repoUrl) ? String(project.repoUrl).trim() : '',
      techStack,
      problem: (cs.problem && (cs.problem[lang] || cs.problem.ar)) || '',
      solution: (cs.solution && (cs.solution[lang] || cs.solution.ar)) || '',
      highlights: Array.isArray(cs.highlights)
        ? cs.highlights.map((h) => (h && (h[lang] || h.ar)) || '').filter(Boolean)
        : [],
    };
    caseScriptHtml = `\n                  <script type="application/json" class="project-case-data">${escapeJsonForScript(casePayload)}</script>`;
  }

  const trimmedPreview = project.preview ? String(project.preview).trim() : '';
  const trimmedRepo = project.repoUrl ? String(project.repoUrl).trim() : '';

  let repoHtml = '';
  if (isRenderablePreviewUrl(trimmedRepo) && trimmedRepo !== trimmedPreview) {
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
  if (isRenderablePreviewUrl(trimmedPreview)) {
    const previewTitle = lang === 'en'
      ? `Open preview: ${title} (opens in new window)`
      : `معاينة ${title} (يفتح في نافذة جديدة)`;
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
    ? `<div class="portfolio-actions">${caseBtnHtml}${repoHtml}${previewHtml}
                      </div>`
    : '';

  let galleryHtml = '';
  if (project.gallery && project.gallery.length > 0) {
    const galleryImages = project.gallery.map(img => {
      const alt = (img.alt && (img.alt[lang] || img.alt.ar)) || '';
      return `<img data-src="${escapeHtml(img.src)}" alt="${escapeHtml(alt)}" width="640" height="360" loading="lazy" decoding="async">`;
    }).join('\n                    ');
    galleryHtml = `
        <div class="project-gallery" hidden>
                    ${galleryImages}
        </div>`;
  }

  const idAttr = project.id ? ` data-project-id="${escapeHtml(project.id)}"` : '';
  const previewAttr = (project.preview && isSafePreviewUrl(project.preview))
    ? ` data-preview="${escapeHtml(project.preview)}"`
    : '';

  return `
              <div class="portfolio-item"${idAttr} data-category="${escapeHtml(project.category)}"${previewAttr}>
                <div class="portfolio-item-inner">
                  <div class="portfolio-img">
                    <img src="${escapeHtml(project.cover)}" alt="${escapeHtml(coverAlt)}" width="640" height="360" loading="lazy" decoding="async">
                  </div>${galleryHtml ? '\n          ' + galleryHtml : ''}${caseScriptHtml}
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
              </div>`;
}

/**
 * Build the Schema.org CreativeWork @graph JSON-LD object for portfolio projects.
 * @param {Object[]} projects
 * @param {'ar'|'en'} lang
 * @returns {Object}
 */
function createPortfolioJsonLd(projects, lang) {
  const isEn = lang === 'en';
  const pageUrl = isEn ? `${SITE_BASE_URL}/index-en.html` : `${SITE_BASE_URL}/`;
  const fallbackPortfolioUrl = isEn
    ? `${SITE_BASE_URL}/index-en.html#portfolio`
    : `${SITE_BASE_URL}/#portfolio`;
  const authorName = isEn ? 'Eng. Ammar Al-Najjar' : 'م. عمار النجار';

  const graph = (projects || []).map((project) => {
    const title = (project.title && (project.title[lang] || project.title.ar)) || project.id || '';
    const descFromSummary = project.description
      ? (project.description[lang] || project.description.ar || '')
      : (project.summary ? (project.summary[lang] || project.summary.ar || '') : '');
    const descFromSolution =
      project.caseStudy && project.caseStudy.solution
        ? (project.caseStudy.solution[lang] || project.caseStudy.solution.ar || '')
        : '';
    const descFromAlt = project.coverAlt ? (project.coverAlt[lang] || project.coverAlt.ar || '') : '';
    const description = (descFromSummary || descFromSolution || descFromAlt || title).trim();

    const coverPath = typeof project.cover === 'string' ? project.cover.trim().replace(/^\/+/, '') : '';
    const image = isSafePortfolioImagePath(coverPath) ? `${SITE_BASE_URL}/${coverPath}` : '';

    const url = isRenderablePreviewUrl(project.preview)
      ? String(project.preview).trim()
      : fallbackPortfolioUrl;
    const repoUrl = isRenderablePreviewUrl(project.repoUrl) ? String(project.repoUrl).trim() : '';

    const genre = project.category === 'mobile-project'
      ? (isEn ? 'Mobile Application' : 'تطبيق موبايل')
      : (isEn ? 'Web Application' : 'تطبيق ويب');

    const techStack = Array.isArray(project.techStack)
      ? project.techStack.map((t) => (typeof t === 'string' ? t.trim() : '')).filter(Boolean)
      : [];

    const entry = {
      '@type': 'CreativeWork',
    };
    if (project.id) {
      entry['@id'] = `${pageUrl}#project-${project.id}`;
    }
    entry.name = title;
    entry.description = description;
    entry.inLanguage = isEn ? 'en' : 'ar';
    entry.genre = genre;
    if (image) {
      entry.image = image;
    }
    if (techStack.length > 0) {
      entry.keywords = techStack.join(', ');
    }
    entry.author = {
      '@type': 'Person',
      name: authorName,
    };
    entry.url = url;
    if (repoUrl && repoUrl !== url) {
      entry.sameAs = repoUrl;
    }
    return entry;
  });

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

/**
 * Inject generated CreativeWork JSON-LD structured data into an HTML page <head>.
 * Strictly preserves the Person JSON-LD block and escapes script-breaking characters.
 * @param {string} html
 * @param {Object[]} projects
 * @param {'ar'|'en'} lang
 * @returns {string}
 */
function injectPortfolioJsonLd(html, projects, lang) {
  if (!PORTFOLIO_JSONLD_RE.test(html)) {
    throw new Error(`Could not find portfolio JSON-LD section for lang "${lang}"`);
  }
  const eol = html.includes('\r\n') ? '\r\n' : '\n';
  const jsonLdObj = createPortfolioJsonLd(projects, lang);
  const safeJson = JSON.stringify(jsonLdObj, null, 2)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  const indentedJson = safeJson
    .split('\n')
    .map((line) => `  ${line}`)
    .join(eol);

  const replacement =
    `<!-- Portfolio Projects Structured Data (JSON-LD) -->${eol}` +
    `  <script id="portfolio-jsonld" type="application/ld+json">${eol}` +
    `${indentedJson}${eol}` +
    `  </script>`;

  return html.replace(PORTFOLIO_JSONLD_RE, () => replacement);
}

/**
 * Inject generated portfolio grid cards (and JSON-LD when present) into an HTML page
 * using callback replacement to avoid special '$' replacement patterns.
 * @param {string} html
 * @param {Object[]} projects
 * @param {'ar'|'en'} lang
 * @returns {string}
 */
function injectPortfolioGrid(html, projects, lang) {
  if (!PORTFOLIO_GRID_RE.test(html)) {
    throw new Error(`Could not find portfolio-grid section for lang "${lang}"`);
  }
  const gridHtml = '\n' + projects.map(p => createPortfolioHTML(p, lang)).join('') + '\n            ';
  const withGrid = html.replace(PORTFOLIO_GRID_RE, (_, open, _old, close) => open + gridHtml + close);
  if (PORTFOLIO_JSONLD_RE.test(withGrid)) {
    return injectPortfolioJsonLd(withGrid, projects, lang);
  }
  return withGrid;
}

/**
 * Serialize portfolio JSON matching the repository's 4-space CRLF format without trailing newline.
 * @param {Object} data
 * @returns {string}
 */
function serializePortfolioJson(data) {
  return JSON.stringify(data, null, 4).replace(/\n/g, '\r\n');
}

/**
 * Increment the patch segment of VERSION inside sw.js.
 * @param {string} swContent
 * @returns {string}
 */
function bumpSwVersion(swContent) {
  if (!SW_VERSION_RE.test(swContent)) {
    throw new Error('Could not find VERSION constant in sw.js');
  }
  return swContent.replace(SW_VERSION_RE, (_, major, minor, patch) => {
    const nextPatch = Number(patch) + 1;
    return `const VERSION = "v${major}.${minor}.${nextPatch}";`;
  });
}

/**
 * Update <lastmod> dates in sitemap.xml.
 * @param {string} sitemapXml
 * @param {string} [isoDate]
 * @returns {string}
 */
function updateSitemapLastmod(sitemapXml, isoDate) {
  const dateStr = isoDate || new Date().toISOString().slice(0, 10);
  return sitemapXml.replace(SITEMAP_LASTMOD_RE, `<lastmod>${dateStr}</lastmod>`);
}

/**
 * Find portfolio image paths referenced before an update that are no longer referenced after.
 * Strictly returns unique sorted paths passing isSafePortfolioImagePath.
 * @param {Object[]} beforeProjects
 * @param {Object[]} afterProjects
 * @returns {string[]}
 */
function findOrphanImages(beforeProjects, afterProjects) {
  const afterSet = new Set();
  for (const proj of afterProjects || []) {
    if (proj && proj.cover) afterSet.add(proj.cover);
    if (proj && Array.isArray(proj.gallery)) {
      for (const img of proj.gallery) {
        if (img && img.src) afterSet.add(img.src);
      }
    }
  }

  const orphans = new Set();
  for (const proj of beforeProjects || []) {
    const refs = [];
    if (proj && proj.cover) refs.push(proj.cover);
    if (proj && Array.isArray(proj.gallery)) {
      for (const img of proj.gallery) {
        if (img && img.src) refs.push(img.src);
      }
    }
    for (const ref of refs) {
      if (!afterSet.has(ref) && isSafePortfolioImagePath(ref)) {
        orphans.add(ref);
      }
    }
  }

  return Array.from(orphans).sort();
}

module.exports = {
  ALLOWED_CATEGORIES,
  MAX_GALLERY_IMAGES,
  MAX_TECH_STACK,
  MAX_TECH_TAG_LEN,
  CARD_VISIBLE_TECH_LIMIT,
  MAX_CASE_TEXT_LEN,
  MAX_CASE_HIGHLIGHTS,
  MAX_CASE_HIGHLIGHT_LEN,
  SITE_BASE_URL,
  PORTFOLIO_GRID_RE,
  PORTFOLIO_JSONLD_RE,
  escapeHtml,
  escapeJsonForScript,
  isSafePreviewUrl,
  isRenderablePreviewUrl,
  isSafePortfolioImagePath,
  hasCaseStudyContent,
  validateProject,
  createPortfolioHTML,
  createPortfolioJsonLd,
  injectPortfolioJsonLd,
  injectPortfolioGrid,
  serializePortfolioJson,
  bumpSwVersion,
  updateSitemapLastmod,
  findOrphanImages,
};
