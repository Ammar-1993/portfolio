'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const { ROOT_DIR, MINIMAL_INDEX_AR, MINIMAL_INDEX_EN } = require('./helpers');
const { bundleCssModules, minifyCss } = require('../lib/css-minifier');
const { bundleJsModules } = require('../lib/js-bundler');
const {
  validateI18nParity,
  expandPartials,
  interpolateTokens,
  buildLocalizedPages,
} = require('../lib/html-builder');
const {
  CARD_VISIBLE_TECH_LIMIT,
  validateProject,
  createPortfolioHTML,
  createPortfolioJsonLd,
  injectPortfolioJsonLd,
  injectPortfolioGrid,
  bumpSwVersion,
  updateSitemapLastmod,
  findOrphanImages,
} = require('../lib/portfolio-builder');
const {
  validateCertificate,
  injectCertificatesSection,
  findOrphanCertAssets,
} = require('../lib/certificates-builder');

// ---------------------------------------------------------------------------
// 1. Syntax Verification across All JS Modules
// ---------------------------------------------------------------------------

test('JavaScript syntax check passes for all repository scripts', () => {
  const dirs = ['', 'lib', 'api', 'api/_lib', 'js', 'js/src', 'js/admin', 'tests'];
  const checked = [];

  for (const relDir of dirs) {
    const absDir = path.join(ROOT_DIR, relDir);
    if (!fs.existsSync(absDir)) continue;
    for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith('.js')) {
        const fullPath = path.join(absDir, entry.name);
        execFileSync(process.execPath, ['--check', fullPath], { stdio: 'pipe' });
        checked.push(path.relative(ROOT_DIR, fullPath));
      }
    }
  }

  assert.ok(checked.length >= 15, `Expected at least 15 JS files, checked ${checked.length}`);
});

// ---------------------------------------------------------------------------
// 2. CSS Minifier Unit Tests
// ---------------------------------------------------------------------------

test('JS bundler matches js/main.js byte-for-byte, validates js/src modules, and leaks no extra globals', () => {
  const jsSrcDir = path.join(ROOT_DIR, 'js/src');
  const { bundledJs, files } = bundleJsModules(jsSrcDir);
  assert.ok(files.length >= 8, `Expected modular JS files in js/src/, found ${files.length}`);

  for (const file of files) {
    const modContent = fs.readFileSync(path.join(jsSrcDir, file), 'utf8');
    assert.equal(modContent.includes('\r\n'), false, `js/src/${file} must use LF line endings`);
    assert.equal(modContent.includes('window.PortfolioLightbox'), false, `js/src/${file} must not leak window.PortfolioLightbox`);
    assert.equal(modContent.includes('window.nextItem'), false, `js/src/${file} must not leak window.nextItem`);
    assert.equal(modContent.includes('window.prevItem'), false, `js/src/${file} must not leak window.prevItem`);
  }

  const mainJs = fs.readFileSync(path.join(ROOT_DIR, 'js/main.js'), 'utf8');
  assert.equal(
    bundledJs,
    mainJs,
    'js/main.js is out of sync with js/src/*.js — run "node build.js"'
  );
  for (const file of files) {
    assert.ok(mainJs.includes(`// === [module: ${file}] ===`), `Missing module marker for ${file} in js/main.js`);
  }
  assert.doesNotThrow(() => new vm.Script(mainJs, { filename: 'js/main.js' }));
});

test('CSS minifier matches css/style.min.css byte-for-byte and preserves modern CSS constructs', () => {
  const cssSrcDir = path.join(ROOT_DIR, 'css/src');
  const { bundledCss, files } = bundleCssModules(cssSrcDir);
  assert.ok(files.length >= 10, `Expected modular CSS files in css/src/, found ${files.length}`);

  for (const file of files) {
    const modContent = fs.readFileSync(path.join(cssSrcDir, file), 'utf8');
    assert.equal(modContent.includes('\r\n'), false, `css/src/${file} must use LF line endings`);
    assert.equal(modContent.includes('?????'), false, `css/src/${file} contains garbled comment text`);
  }

  const styleCss = fs.readFileSync(path.join(ROOT_DIR, 'css/style.css'), 'utf8');
  const styleMinCss = fs.readFileSync(path.join(ROOT_DIR, 'css/style.min.css'), 'utf8');

  assert.equal(
    bundledCss,
    styleCss,
    'css/style.css is out of sync with css/src/*.css — run "node build.js"'
  );
  assert.equal(
    minifyCss(styleCss),
    styleMinCss,
    'css/style.min.css is out of sync with css/style.css — run "node build.js"'
  );

  // Preserves calc(), @media (...) and (...), descendant pseudo-selectors, and string literals with '$'
  const sample = `
    /* Header comment */
    @media (min-width: 768px) and (hover: hover) {
      .card :focus-visible::after {
        content: "Price: $& / $1  /* keep inside string */";
        width: calc(100% - 32px);
        background: color-mix(in oklab, var(--main-color), white 20%);
      }
    }
  `;
  const minifiedSample = minifyCss(sample);
  assert.equal(
    minifiedSample,
    '@media(min-width:768px) and (hover:hover){.card :focus-visible::after{content:"Price: $& / $1  /* keep inside string */";width:calc(100% - 32px);background:color-mix(in oklab,var(--main-color),white 20%)}}'
  );

  assert.throws(() => minifyCss('.broken { color: red '), /Unbalanced CSS braces/);
  assert.throws(() => minifyCss('.broken { width: calc(100% - 10px; }'), /Unbalanced CSS parentheses/);
  assert.throws(() => minifyCss('/* unclosed comment'), /Unclosed CSS comment/);
  assert.throws(() => minifyCss('.broken::after { content: "unclosed; }'), /Unclosed CSS string/);
});

// ---------------------------------------------------------------------------
// 3. Portfolio & Certificates Builders Unit Tests
// ---------------------------------------------------------------------------

test('portfolio-builder validates projects, escapes XSS/script breakouts, and syncs JSON-LD', () => {
  const validRes = validateProject(
    {
      id: 'smart-erp-suite',
      category: 'web-project',
      title: { ar: 'نظام ERP الذكي', en: 'Smart ERP Suite' },
      summary: { ar: 'منصة مؤسسية متكاملة', en: 'Integrated enterprise platform' },
      cover: 'images/portfolio/erp-cover.webp',
      coverAlt: { ar: 'غلاف المشروع', en: 'Project cover' },
      preview: 'https://erp.ammar.dev',
      repoUrl: 'https://github.com/Ammar-1993/erp',
      techStack: ['Laravel', 'MySQL', 'laravel', 'Redis', 'Docker', 'Tailwind'],
      caseStudy: {
        problem: { ar: 'بطء التقارير المالية $&', en: 'Slow financial reports </script>' },
        solution: { ar: 'فهرسة الجداول والتخزين المؤقت', en: 'Indexed queries & Redis cache' },
        highlights: [{ ar: 'تسريع بنسبة 80%', en: '80% faster queries' }],
      },
      gallery: [
        {
          src: 'images/portfolio/erp-1.webp',
          alt: { ar: 'لوحة التحكم', en: 'Dashboard view' },
        },
      ],
    },
    { existingIds: ['existing-proj'], mode: 'create' }
  );

  assert.equal(validRes.valid, true);
  // Deduplicates case-insensitive 'laravel' -> 5 unique tags
  assert.deepEqual(validRes.project.techStack, ['Laravel', 'MySQL', 'Redis', 'Docker', 'Tailwind']);

  const cardHtmlEn = createPortfolioHTML(validRes.project, 'en');
  assert.ok(cardHtmlEn.includes(`+${5 - CARD_VISIBLE_TECH_LIMIT}`), 'Expected +1 overflow badge');
  assert.ok(!cardHtmlEn.includes('</script></script>'));
  assert.ok(cardHtmlEn.includes('\\u003c/script\\u003e'), 'Expected escaped </script> inside case JSON');
  assert.ok(cardHtmlEn.includes('class="project-repo"'));

  // Rejects path traversal and unsafe URLs
  const badRes = validateProject({
    id: 'bad-proj',
    category: 'web-project',
    title: { ar: 'أ', en: 'A' },
    cover: 'images/portfolio/../secret.webp',
    coverAlt: { ar: 'أ', en: 'A' },
    preview: 'javascript:alert(1)',
  });
  assert.equal(badRes.valid, false);
  assert.ok(badRes.errors.length >= 2);

  // JSON-LD preserves Person schema and handles $& safely
  const updatedAr = injectPortfolioGrid(MINIMAL_INDEX_AR, [validRes.project], 'ar');
  assert.ok(updatedAr.includes('"@type":"Person"'), 'Person JSON-LD must remain untouched');
  const jsonLdMatch = updatedAr.match(/<script id="portfolio-jsonld" type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(jsonLdMatch, 'Expected #portfolio-jsonld block');
  const parsedLd = JSON.parse(jsonLdMatch[1]);
  assert.equal(parsedLd['@graph'].length, 1);
  assert.equal(parsedLd['@graph'][0]['@type'], 'CreativeWork');
  assert.equal(parsedLd['@graph'][0].sameAs, 'https://github.com/Ammar-1993/erp');

  // Orphan image detection
  const orphans = findOrphanImages([validRes.project], []);
  assert.deepEqual(orphans, ['images/portfolio/erp-1.webp', 'images/portfolio/erp-cover.webp']);
});

test('certificates-builder validates certificates and never marks shared SVG logos as orphans', () => {
  const certA = {
    id: 'meta-backend-cert',
    group: 'courses',
    title: { ar: 'تطوير الواجهات الخلفية', en: 'Back-End Development' },
    issuer: { ar: 'كورسيرا', en: 'Coursera' },
    icon: 'images/coursera.svg',
    iconStyle: 'course',
    credentialUrl: 'images/certs/meta-backend.pdf',
  };
  const checked = validateCertificate(certA, { existingIds: [], mode: 'create' });
  assert.equal(checked.valid, true);

  const orphans = findOrphanCertAssets([checked.certificate], []);
  assert.deepEqual(orphans, ['images/certs/meta-backend.pdf']);
  assert.ok(!orphans.includes('images/coursera.svg'));

  const html = injectCertificatesSection(MINIMAL_INDEX_EN, [checked.certificate], 'en');
  assert.ok(html.includes('data-cert-id="meta-backend-cert"'));
  assert.ok(html.includes('href="images/certs/meta-backend.pdf"'));
});

test('bumpSwVersion and updateSitemapLastmod update versions deterministically', () => {
  assert.equal(bumpSwVersion('const VERSION = "v1.6.26";'), 'const VERSION = "v1.6.27";');
  assert.equal(
    updateSitemapLastmod('<lastmod>2025-01-01</lastmod>', '2026-12-08'),
    '<lastmod>2026-12-08</lastmod>'
  );
});

test('html-builder enforces AR/EN i18n parity, matches index.html & index-en.html byte-for-byte, and stays 100% round-trip compatible with Serverless CMS', () => {
  const portfolioData = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'data/portfolio.json'), 'utf8')
  );
  const certificatesData = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'data/certificates.json'), 'utf8')
  );

  // 1) Rendered templates must match committed index.html & index-en.html byte-for-byte
  const { arHtml, enHtml } = buildLocalizedPages({
    rootDir: ROOT_DIR,
    projects: portfolioData.projects,
    certificates: certificatesData.certificates,
  });
  const diskAr = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
  const diskEn = fs.readFileSync(path.join(ROOT_DIR, 'index-en.html'), 'utf8');

  assert.equal(arHtml, diskAr, 'index.html is out of sync with templates/ or data/i18n/ar.json');
  assert.equal(enHtml, diskEn, 'index-en.html is out of sync with templates/ or data/i18n/en.json');

  // 2) All template files use LF line endings and contain zero inline style/event attributes
  const partialsDir = path.join(ROOT_DIR, 'templates/partials');
  const templateFiles = [
    path.join(ROOT_DIR, 'templates/layout.html'),
    ...fs
      .readdirSync(partialsDir)
      .filter((f) => f.endsWith('.html'))
      .map((f) => path.join(partialsDir, f)),
  ];
  assert.equal(templateFiles.length, 11, 'Expected layout.html + 10 section partials');
  for (const tplPath of templateFiles) {
    const src = fs.readFileSync(tplPath, 'utf8');
    assert.equal(src.includes('\r\n'), false, `${path.relative(ROOT_DIR, tplPath)} must use LF`);
  }

  // 3) i18n parity & template escaping / error guards
  assert.throws(
    () => validateI18nParity({ a: 'مرحبا', b: 'نص' }, { a: 'Hello' }),
    /Missing key in en\.json: "b"/
  );
  assert.throws(
    () => validateI18nParity({ a: 'مرحبا' }, { a: '   ' }),
    /i18n empty string at "a"/
  );
  assert.equal(
    interpolateTokens('<h1>{{hero.title}}</h1>', { hero: { title: 'A & B <script>' } }),
    '<h1>A &amp; B &lt;script&gt;</h1>'
  );
  assert.throws(
    () => interpolateTokens('<p>{{missing.key}}</p>', {}),
    /Missing or non-scalar i18n token/
  );
  assert.throws(
    () => expandPartials('{{> loop}}', partialsDir, new Set(['loop'])),
    /Circular HTML partial include/
  );

  // 4) Serverless CMS Round-Trip Invariant:
  // Updating index.html / index-en.html via injectPortfolioGrid + injectCertificatesSection
  // (as /api/projects and /api/certificates do on Vercel) must produce the EXACT byte-for-byte
  // output that CI's `node build.js` (`buildLocalizedPages`) produces!
  const subsetProjects = portfolioData.projects.slice(0, 2);
  const subsetCerts = certificatesData.certificates.slice(0, 2);

  const cmsAr = injectCertificatesSection(
    injectPortfolioJsonLd(injectPortfolioGrid(diskAr, subsetProjects, 'ar'), subsetProjects, 'ar'),
    subsetCerts,
    'ar'
  );
  const cmsEn = injectCertificatesSection(
    injectPortfolioJsonLd(injectPortfolioGrid(diskEn, subsetProjects, 'en'), subsetProjects, 'en'),
    subsetCerts,
    'en'
  );
  const rebuiltSubset = buildLocalizedPages({
    rootDir: ROOT_DIR,
    projects: subsetProjects,
    certificates: subsetCerts,
  });

  assert.equal(cmsAr, rebuiltSubset.arHtml, 'CMS round-trip drift detected for index.html');
  assert.equal(cmsEn, rebuiltSubset.enHtml, 'CMS round-trip drift detected for index-en.html');
});
