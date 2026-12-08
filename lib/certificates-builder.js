'use strict';

const { escapeHtml, isSafePreviewUrl, isRenderablePreviewUrl } = require('./portfolio-builder');

const ALLOWED_CERT_GROUPS = ['academic', 'courses'];
const ALLOWED_ICON_STYLES = ['course', 'course-rounded', 'rounded', 'academic', 'mosadaqa', 'default'];
const MAX_CERT_GALLERY_IMAGES = 20;
const MAX_CERT_META_ITEMS = 3;

const CERT_ID_RE = /^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$/;
const CERT_ASSET_RE = /^images\/certs\/[A-Za-z0-9][A-Za-z0-9._-]*\.(webp|pdf)$/;
const CERT_IMAGE_RE = /^images\/certs\/[A-Za-z0-9][A-Za-z0-9._-]*\.webp$/;
const SHARED_LOGO_RE = /^images\/[A-Za-z0-9][A-Za-z0-9._-]*\.(svg|webp)$/;

const CERTIFICATIONS_SECTION_RE =
  /(<section class="certifications section-padding" id="certifications">\s*<div class="container">\s*<div class="row">[\s\S]*?<\/div>\s*<\/div>)([\s\S]*?)(<\/div>\s*<\/section>\s*<!--===== Certifications Section End =====-->)/;

/**
 * Validate a local certificate document/image asset inside images/certs/ (.webp or .pdf).
 * @param {*} src
 * @returns {boolean}
 */
function isSafeCertAssetPath(src) {
  return typeof src === 'string' && !src.includes('..') && CERT_ASSET_RE.test(src.trim());
}

/**
 * Validate a local WebP image inside images/certs/ (for Lightbox galleries).
 * @param {*} src
 * @returns {boolean}
 */
function isSafeCertGalleryImagePath(src) {
  return typeof src === 'string' && !src.includes('..') && CERT_IMAGE_RE.test(src.trim());
}

/**
 * Validate an issuer icon path (either built-in svg/webp in images/, uploaded webp in images/certs/, or 'default-svg').
 * @param {*} src
 * @returns {boolean}
 */
function isSafeCertIconPath(src) {
  if (typeof src !== 'string') return false;
  const s = src.trim();
  if (s === 'default-svg') return true;
  if (s.includes('..')) return false;
  return SHARED_LOGO_RE.test(s) || CERT_IMAGE_RE.test(s);
}

/**
 * Validate a credential link: either a local images/certs/*.(webp|pdf) path or an external http/https URL.
 * @param {*} url
 * @returns {boolean}
 */
function isSafeCredentialUrl(url) {
  if (url === null || url === undefined) return true;
  const s = String(url).trim();
  if (!s) return true;
  if (isSafeCertAssetPath(s)) return true;
  return s.length <= 500 && isRenderablePreviewUrl(s) && isSafePreviewUrl(s);
}

function validateRequiredLocalized(obj, fieldName, maxLen, errors) {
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
 * Validate and normalize a certificate item for create or edit operations.
 * @param {Object} cert
 * @param {Object} [options]
 * @param {string[]} [options.existingIds]
 * @param {'create'|'edit'} [options.mode]
 * @param {string|null} [options.currentId]
 * @returns {{ valid: true, certificate: Object } | { valid: false, errors: string[] }}
 */
function validateCertificate(cert, options = {}) {
  const { existingIds = [], mode = 'create', currentId = null } = options;
  const errors = [];

  if (!cert || typeof cert !== 'object' || Array.isArray(cert)) {
    return { valid: false, errors: ['certificate must be an object'] };
  }

  const id = typeof cert.id === 'string' ? cert.id.trim() : '';
  if (!CERT_ID_RE.test(id)) {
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

  const group = typeof cert.group === 'string' ? cert.group.trim() : '';
  if (!ALLOWED_CERT_GROUPS.includes(group)) {
    errors.push(`group must be one of: ${ALLOWED_CERT_GROUPS.join(', ')}`);
  }

  const featured = Boolean(cert.featured);

  const title = validateRequiredLocalized(cert.title, 'title', 140, errors);
  const issuer = validateRequiredLocalized(cert.issuer, 'issuer', 120, errors);

  const icon = typeof cert.icon === 'string' ? cert.icon.trim() : 'default-svg';
  if (!isSafeCertIconPath(icon)) {
    errors.push('icon must be default-svg, images/*.svg, or images/certs/*.webp');
  }

  const iconStyle = typeof cert.iconStyle === 'string' ? cert.iconStyle.trim() : 'course';
  if (!ALLOWED_ICON_STYLES.includes(iconStyle)) {
    errors.push(`iconStyle must be one of: ${ALLOWED_ICON_STYLES.join(', ')}`);
  }

  let iconAlt = { ar: issuer ? issuer.ar : '', en: issuer ? issuer.en : '' };
  if (icon !== 'default-svg') {
    if (cert.iconAlt && typeof cert.iconAlt === 'object' && !Array.isArray(cert.iconAlt)) {
      const aAr = typeof cert.iconAlt.ar === 'string' ? cert.iconAlt.ar.trim() : '';
      const aEn = typeof cert.iconAlt.en === 'string' ? cert.iconAlt.en.trim() : '';
      if (aAr || aEn) {
        const checkedAlt = validateRequiredLocalized(cert.iconAlt, 'iconAlt', 160, errors);
        if (checkedAlt) iconAlt = checkedAlt;
      }
    }
  }

  const normalizedMeta = [];
  if (cert.meta !== undefined && cert.meta !== null) {
    if (!Array.isArray(cert.meta)) {
      errors.push('meta must be an array when provided');
    } else if (cert.meta.length > MAX_CERT_META_ITEMS) {
      errors.push(`meta cannot exceed ${MAX_CERT_META_ITEMS} items`);
    } else {
      cert.meta.forEach((m, idx) => {
        if (!m || typeof m !== 'object' || Array.isArray(m)) {
          errors.push(`meta[${idx}] must be an object`);
          return;
        }
        const mAr = typeof m.ar === 'string' ? m.ar.trim() : '';
        const mEn = typeof m.en === 'string' ? m.en.trim() : '';
        if (!mAr && !mEn) return;
        const checked = validateRequiredLocalized(m, `meta[${idx}]`, 80, errors);
        if (checked) normalizedMeta.push(checked);
      });
    }
  }

  let credentialUrl = '';
  if (cert.credentialUrl !== undefined && cert.credentialUrl !== null) {
    if (typeof cert.credentialUrl !== 'string') {
      errors.push('credentialUrl must be a string');
    } else {
      credentialUrl = cert.credentialUrl.trim();
      if (credentialUrl && !isSafeCredentialUrl(credentialUrl)) {
        errors.push('credentialUrl must be a valid images/certs/*.(webp|pdf) path or safe http/https URL');
      }
    }
  }

  const normalizedGallery = [];
  if (cert.gallery !== undefined && cert.gallery !== null) {
    if (!Array.isArray(cert.gallery)) {
      errors.push('gallery must be an array');
    } else if (cert.gallery.length > MAX_CERT_GALLERY_IMAGES) {
      errors.push(`gallery cannot exceed ${MAX_CERT_GALLERY_IMAGES} images`);
    } else {
      cert.gallery.forEach((img, idx) => {
        if (!img || typeof img !== 'object' || Array.isArray(img)) {
          errors.push(`gallery[${idx}] must be an object`);
          return;
        }
        const src = typeof img.src === 'string' ? img.src.trim() : '';
        if (!isSafeCertGalleryImagePath(src)) {
          errors.push(`gallery[${idx}].src must be a valid images/certs/*.webp path`);
        }
        const alt = validateRequiredLocalized(img.alt, `gallery[${idx}].alt`, 200, errors);
        if (alt) {
          normalizedGallery.push({ src, alt });
        }
      });
    }
  }

  if (!credentialUrl && normalizedGallery.length === 0) {
    errors.push('certificate must provide either a credentialUrl (WebP/PDF/URL) or at least one gallery WebP image');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const normalized = {
    id,
    group,
    ...(featured ? { featured: true } : {}),
    title,
    issuer,
    icon,
    ...(icon !== 'default-svg' ? { iconAlt } : {}),
    iconStyle,
    ...(normalizedMeta.length > 0 ? { meta: normalizedMeta } : {}),
    ...(credentialUrl ? { credentialUrl } : {}),
    ...(normalizedGallery.length > 0 ? { gallery: normalizedGallery } : {}),
  };

  return { valid: true, certificate: normalized };
}

function resolveIconClasses(iconStyle) {
  switch (iconStyle) {
    case 'academic':
      return 'cert-icon cert-icon--academic';
    case 'mosadaqa':
      return 'cert-icon cert-icon--mosadaqa';
    case 'rounded':
      return 'cert-icon cert-icon--rounded';
    case 'course-rounded':
      return 'cert-icon cert-icon--course cert-icon--rounded';
    case 'default':
      return 'cert-icon';
    case 'course':
    default:
      return 'cert-icon cert-icon--course';
  }
}

/**
 * Render HTML markup for a single certificate card.
 * @param {Object} cert
 * @param {'ar'|'en'} lang
 * @returns {string}
 */
function createCertificateHTML(cert, lang) {
  const isEn = lang === 'en';
  const title = (cert.title && (cert.title[lang] || cert.title.ar)) || '';
  const issuer = (cert.issuer && (cert.issuer[lang] || cert.issuer.ar)) || '';
  const itemClass = cert.featured ? 'cert-item cert-item--featured' : 'cert-item';
  const iconClass = resolveIconClasses(cert.iconStyle);

  let iconInnerHtml = '';
  if (!cert.icon || cert.icon === 'default-svg') {
    iconInnerHtml = `<svg class="ico" aria-hidden="true"><use href="images/icons.svg#file-text" /></svg>`;
  } else {
    const iconAlt =
      (cert.iconAlt && (cert.iconAlt[lang] || cert.iconAlt.ar)) || issuer || title;
    iconInnerHtml = `<img src="${escapeHtml(cert.icon)}" alt="${escapeHtml(iconAlt)}" loading="lazy" decoding="async">`;
  }

  let metaHtml = '';
  if (Array.isArray(cert.meta) && cert.meta.length > 0) {
    const parts = cert.meta
      .map((m) => (m && (m[lang] || m.ar || '')).trim())
      .filter(Boolean)
      .map((txt) => `<span>${escapeHtml(txt)}</span>`);
    if (parts.length > 0) {
      const joined = parts.join('\n                  <span class="dot">•</span>\n                  ');
      metaHtml = `\n                <div class="cert-meta">\n                  ${joined}\n                </div>`;
    }
  }

  let actionAndGalleryHtml = '';
  if (Array.isArray(cert.gallery) && cert.gallery.length > 0) {
    const count = cert.gallery.length;
    const btnText = isEn
      ? `🎓 View Certificates (${count})`
      : `🎓 عرض الشهادات (${count})`;
    const imgsHtml = cert.gallery
      .map((img) => {
        const alt = (img.alt && (img.alt[lang] || img.alt.ar)) || title;
        return `<img data-src="${escapeHtml(img.src)}" alt="${escapeHtml(alt)}">`;
      })
      .join('\n                ');
    actionAndGalleryHtml = `
              <button type="button" class="cert-btn cert-btn-gallery">
                ${escapeHtml(btnText)}
              </button>
              <div class="project-gallery" hidden>
                ${imgsHtml}
              </div>`;
  } else if (cert.credentialUrl && isSafeCredentialUrl(cert.credentialUrl)) {
    const btnText = isEn ? 'View Certificate' : 'عرض الشهادة';
    const ariaLabel = isEn
      ? `View Certificate - ${title}`
      : `عرض الشهادة - ${title}`;
    actionAndGalleryHtml = `
              <a href="${escapeHtml(cert.credentialUrl)}" target="_blank" rel="noopener noreferrer" class="cert-btn" aria-label="${escapeHtml(ariaLabel)}">${escapeHtml(btnText)}</a>`;
  }

  const idAttr = cert.id ? ` data-cert-id="${escapeHtml(cert.id)}"` : '';

  return `
          <div class="${itemClass}"${idAttr}>
            <div class="cert-card">
              <div class="${iconClass}">
                ${iconInnerHtml}
              </div>
              <div class="cert-info">
                <h3>${escapeHtml(title)}</h3>
                <span class="cert-org">${escapeHtml(issuer)}</span>${metaHtml}
              </div>${actionAndGalleryHtml}
            </div>
          </div>`;
}

/**
 * Render both Academic and Courses certificate grids inside #certifications.
 * @param {Object[]} certificates
 * @param {'ar'|'en'} lang
 * @returns {string}
 */
function createCertificatesSectionBody(certificates, lang) {
  const list = Array.isArray(certificates) ? certificates : [];
  const academic = list.filter((c) => c && c.group === 'academic');
  const courses = list.filter((c) => c && c.group !== 'academic');
  const coursesHeading = lang === 'en'
    ? 'Programming &amp; Development Courses'
    : 'شهادات البرمجة والتطوير';

  let out = '';
  if (academic.length > 0) {
    const cards = academic.map((c) => createCertificateHTML(c, lang)).join('\n');
    out += `\n\n        <div class="row cert-grid" id="cert-grid-academic">${cards}\n        </div>`;
  }

  if (courses.length > 0) {
    const cards = courses.map((c) => createCertificateHTML(c, lang)).join('\n');
    out += `

        <!-- Courses Sub-section -->
        <div class="cert-subsection">
          <div class="section-title text-align">
            <h3>${coursesHeading}</h3>
          </div>
        </div>

        <div class="row cert-grid" id="cert-grid-courses">${cards}
        </div>\n      `;
  } else {
    out += '\n      ';
  }

  return out;
}

/**
 * Inject generated certificates grids into an HTML page using callback replacement.
 * @param {string} html
 * @param {Object[]} certificates
 * @param {'ar'|'en'} lang
 * @returns {string}
 */
function injectCertificatesSection(html, certificates, lang) {
  if (!CERTIFICATIONS_SECTION_RE.test(html)) {
    throw new Error(`Could not find certifications section for lang "${lang}"`);
  }
  const eol = html.includes('\r\n') ? '\r\n' : '\n';
  const body = createCertificatesSectionBody(certificates, lang).replace(/\n/g, eol);
  return html.replace(CERTIFICATIONS_SECTION_RE, (_, open, _old, close) => open + body + close);
}

/**
 * Serialize certificates JSON matching 4-space CRLF format without trailing newline.
 * @param {Object} data
 * @returns {string}
 */
function serializeCertificatesJson(data) {
  return JSON.stringify(data, null, 4).replace(/\n/g, '\r\n');
}

/**
 * Collect local images/certs/*.(webp|pdf) paths referenced by a single certificate.
 * Explicitly excludes shared SVG logos in images/*.svg.
 * @param {Object} cert
 * @returns {Set<string>}
 */
function collectReferencedCertAssets(cert) {
  const set = new Set();
  if (!cert) return set;
  if (cert.icon && isSafeCertAssetPath(cert.icon)) {
    set.add(cert.icon.trim());
  }
  if (cert.credentialUrl && isSafeCertAssetPath(cert.credentialUrl)) {
    set.add(cert.credentialUrl.trim());
  }
  if (Array.isArray(cert.gallery)) {
    for (const img of cert.gallery) {
      if (img && img.src && isSafeCertAssetPath(img.src)) {
        set.add(img.src.trim());
      }
    }
  }
  return set;
}

/**
 * Find images/certs/*.(webp|pdf) files that were referenced in beforeCerts and are no longer
 * referenced in afterCerts. Never touches shared logos in images/ or unlinked historical files.
 * @param {Object[]} beforeCerts
 * @param {Object[]} afterCerts
 * @returns {string[]}
 */
function findOrphanCertAssets(beforeCerts, afterCerts) {
  const afterSet = new Set();
  for (const cert of afterCerts || []) {
    for (const ref of collectReferencedCertAssets(cert)) {
      afterSet.add(ref);
    }
  }

  const orphans = new Set();
  for (const cert of beforeCerts || []) {
    for (const ref of collectReferencedCertAssets(cert)) {
      if (!afterSet.has(ref) && isSafeCertAssetPath(ref)) {
        orphans.add(ref);
      }
    }
  }

  return Array.from(orphans).sort();
}

module.exports = {
  ALLOWED_CERT_GROUPS,
  ALLOWED_ICON_STYLES,
  MAX_CERT_GALLERY_IMAGES,
  MAX_CERT_META_ITEMS,
  CERTIFICATIONS_SECTION_RE,
  isSafeCertAssetPath,
  isSafeCertGalleryImagePath,
  isSafeCertIconPath,
  isSafeCredentialUrl,
  validateCertificate,
  createCertificateHTML,
  createCertificatesSectionBody,
  injectCertificatesSection,
  serializeCertificatesJson,
  collectReferencedCertAssets,
  findOrphanCertAssets,
};
