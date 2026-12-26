'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
  escapeHtml,
  injectPortfolioGrid,
  injectPortfolioJsonLd,
} = require('./portfolio-builder');
const { injectCertificatesSection } = require('./certificates-builder');

/**
 * Recursively validate that two i18n dictionaries (`ar` and `en`) share the
 * exact same nested key tree, value types, array lengths, and non-empty strings.
 *
 * @param {*} arVal
 * @param {*} enVal
 * @param {string} [keyPath]
 */
function validateI18nParity(arVal, enVal, keyPath = 'root') {
  const arType = Array.isArray(arVal) ? 'array' : typeof arVal;
  const enType = Array.isArray(enVal) ? 'array' : typeof enVal;

  if (arVal === null || enVal === null || arType !== enType) {
    throw new Error(`i18n type mismatch at "${keyPath}": ar=${arType}, en=${enType}`);
  }

  if (arType === 'string') {
    if (!arVal.trim() || !enVal.trim()) {
      throw new Error(`i18n empty string at "${keyPath}"`);
    }
    return;
  }

  if (arType === 'array') {
    if (arVal.length !== enVal.length) {
      throw new Error(
        `i18n array length mismatch at "${keyPath}": ar=${arVal.length}, en=${enVal.length}`
      );
    }
    for (let i = 0; i < arVal.length; i++) {
      validateI18nParity(arVal[i], enVal[i], `${keyPath}[${i}]`);
    }
    return;
  }

  if (arType === 'object') {
    const arKeys = Object.keys(arVal).sort();
    const enKeys = Object.keys(enVal).sort();

    for (const k of arKeys) {
      if (!Object.prototype.hasOwnProperty.call(enVal, k)) {
        throw new Error(`Missing key in en.json: "${keyPath === 'root' ? k : `${keyPath}.${k}`}"`);
      }
    }
    for (const k of enKeys) {
      if (!Object.prototype.hasOwnProperty.call(arVal, k)) {
        throw new Error(`Missing key in ar.json: "${keyPath === 'root' ? k : `${keyPath}.${k}`}"`);
      }
    }
    for (const k of arKeys) {
      validateI18nParity(arVal[k], enVal[k], keyPath === 'root' ? k : `${keyPath}.${k}`);
    }
  }
}

/**
 * Build language-specific stylesheet and font resource tags for <head>.
 * @param {'ar'|'en'} lang
 * @returns {string}
 */
function buildHeadAssets(lang) {
  if (lang === 'ar') {
    return [
      '  <!-- Styles -->',
      '  <link rel="stylesheet" href="css/style.min.css">',
      '  <!-- Preload critical fonts for performance -->',
      '  <link rel="preload" as="font" href="assets/fonts/cairo/Cairo-Regular.woff2" type="font/woff2" crossorigin>',
      '  <link rel="preload" as="font" href="assets/fonts/cairo/Cairo-ExtraBold.woff2" type="font/woff2" crossorigin>',
    ].join('\n');
  }

  return [
    '  <link rel="preconnect" href="https://fonts.googleapis.com">',
    '  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
    '  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700;800&display=swap">',
    '',
    '  <!-- Styles -->',
    '  <link rel="stylesheet" href="css/style.min.css">',
  ].join('\n');
}

/**
 * Serialize the Schema.org Person JSON-LD block safely for <script type="application/ld+json">.
 * @param {Object} personSchema
 * @returns {string}
 */
function buildPersonJsonLd(personSchema) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: personSchema.name,
    alternateName: personSchema.alternateName,
    description: personSchema.description,
    jobTitle: personSchema.jobTitle,
    url: personSchema.url,
    email: personSchema.email,
    telephone: personSchema.telephone,
    nationality: {
      '@type': 'Country',
      name: personSchema.country,
    },
    alumniOf: {
      '@type': 'CollegeOrUniversity',
      name: personSchema.university,
    },
    knowsAbout: personSchema.knowsAbout,
    sameAs: personSchema.sameAs,
  };

  const safeJson = JSON.stringify(schema, null, 2)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

  return safeJson
    .split('\n')
    .map((line) => `  ${line}`)
    .join('\n');
}

/**
 * Recursively expand `{{> partialName}}` directives while preserving line indentation.
 *
 * @param {string} templateStr
 * @param {string} partialsDir
 * @param {Set<string>} [stack]
 * @returns {string}
 */
function expandPartials(templateStr, partialsDir, stack = new Set()) {
  const normalized = templateStr
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  return normalized.replace(/^([ \t]*)\{\{>\s*([a-z0-9_-]+)\s*\}\}[ \t]*$/gm, (_, indent, name) => {
    if (stack.has(name)) {
      throw new Error(`Circular HTML partial include detected: "${name}"`);
    }
    const partialPath = path.join(partialsDir, `${name}.html`);
    if (!fs.existsSync(partialPath)) {
      throw new Error(`Missing HTML partial: ${partialPath}`);
    }

    const nextStack = new Set(stack);
    nextStack.add(name);
    const rawPartial = fs.readFileSync(partialPath, 'utf8').replace(/\n+$/, '');
    const expanded = expandPartials(rawPartial, partialsDir, nextStack);

    return expanded
      .split('\n')
      .map((line) => (line.length > 0 ? `${indent}${line}` : ''))
      .join('\n');
  });
}

/**
 * Resolve a dot-separated path on an object.
 * @param {Object} obj
 * @param {string} dotPath
 * @returns {*}
 */
function resolvePath(obj, dotPath) {
  return dotPath.split('.').reduce((acc, part) => {
    if (acc && typeof acc === 'object' && Object.prototype.hasOwnProperty.call(acc, part)) {
      return acc[part];
    }
    return undefined;
  }, obj);
}

/**
 * Interpolate trusted `{{{rawKey}}}` blocks and HTML-escaped `{{i18n.path}}` tokens.
 * Rejects missing keys or any leftover unclosed `{{` / `}}` markers.
 *
 * @param {string} templateStr
 * @param {Object} context
 * @param {Object} rawBlocks
 * @returns {string}
 */
function interpolateTokens(templateStr, context, rawBlocks = {}) {
  const withRaw = templateStr.replace(/\{\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}\}/g, (_, key) => {
    if (!Object.prototype.hasOwnProperty.call(rawBlocks, key)) {
      throw new Error(`Unknown raw template block "{{{${key}}}}"`);
    }
    return String(rawBlocks[key]);
  });

  const withEscaped = withRaw.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_, key) => {
    const val = resolvePath(context, key);
    if (typeof val !== 'string' && typeof val !== 'number') {
      throw new Error(`Missing or non-scalar i18n token "{{${key}}}"`);
    }
    return escapeHtml(val);
  });

  if (/\{\{|\}\}/.test(withEscaped)) {
    throw new Error('Unresolved or malformed template braces remain in rendered HTML');
  }

  return withEscaped;
}

/**
 * Render a single localized page (`ar` or `en`) from `templates/` + `data/i18n/` + JSON catalogs.
 *
 * @param {Object} opts
 * @param {'ar'|'en'} opts.lang
 * @param {Object} opts.dict
 * @param {string} opts.templatesDir
 * @param {Object[]} opts.projects
 * @param {Object[]|null} [opts.certificates]
 * @returns {string}
 */
function renderLocalizedHtml({ lang, dict, templatesDir, projects, certificates }) {
  const layoutPath = path.join(templatesDir, 'layout.html');
  const partialsDir = path.join(templatesDir, 'partials');
  const layoutRaw = fs.readFileSync(layoutPath, 'utf8');

  const expanded = expandPartials(layoutRaw, partialsDir);
  const rawBlocks = {
    headAssets: buildHeadAssets(lang),
    personJsonLd: buildPersonJsonLd(dict.personSchema),
  };

  let html = interpolateTokens(expanded, dict, rawBlocks);
  html = injectPortfolioJsonLd(injectPortfolioGrid(html, projects, lang), projects, lang);
  if (Array.isArray(certificates)) {
    html = injectCertificatesSection(html, certificates, lang);
  }

  return `${html.replace(/\n+$/, '')}\n`;
}

/**
 * Load and parity-check `ar.json` + `en.json`, then render both `index.html` and `index-en.html`.
 *
 * @param {Object} opts
 * @param {string} opts.rootDir
 * @param {Object[]} opts.projects
 * @param {Object[]|null} [opts.certificates]
 * @returns {{ arHtml: string, enHtml: string }}
 */
function buildLocalizedPages({ rootDir, projects, certificates = null }) {
  const i18nDir = path.join(rootDir, 'data', 'i18n');
  const templatesDir = path.join(rootDir, 'templates');

  const arDict = JSON.parse(fs.readFileSync(path.join(i18nDir, 'ar.json'), 'utf8'));
  const enDict = JSON.parse(fs.readFileSync(path.join(i18nDir, 'en.json'), 'utf8'));

  validateI18nParity(arDict, enDict);

  const arHtml = renderLocalizedHtml({
    lang: 'ar',
    dict: arDict,
    templatesDir,
    projects,
    certificates,
  });
  const enHtml = renderLocalizedHtml({
    lang: 'en',
    dict: enDict,
    templatesDir,
    projects,
    certificates,
  });

  return { arHtml, enHtml };
}

module.exports = {
  validateI18nParity,
  buildHeadAssets,
  buildPersonJsonLd,
  expandPartials,
  interpolateTokens,
  renderLocalizedHtml,
  buildLocalizedPages,
};
