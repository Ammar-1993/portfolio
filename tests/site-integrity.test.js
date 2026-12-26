'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { ROOT_DIR } = require('./helpers');

// ---------------------------------------------------------------------------
// Static Site, CSP, SEO, Asset Existence & UI Wiring Tests
// ---------------------------------------------------------------------------

test('HTML pages maintain zero inline style attributes (CSP-strict) and valid embedded JSON-LD / case-study JSON', () => {
  const portfolioData = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'data/portfolio.json'), 'utf8')
  );
  const certificatesData = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'data/certificates.json'), 'utf8')
  );

  for (const htmlFile of ['index.html', 'index-en.html', 'admin.html', 'offline.html']) {
    const content = fs.readFileSync(path.join(ROOT_DIR, htmlFile), 'utf8');

    // Verify zero executable inline <script> blocks (allow only external src or JSON/JSON-LD data blocks)
    const scriptMatches = [...content.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    for (const m of scriptMatches) {
      const attrs = m[1] || '';
      const body = (m[2] || '').trim();
      const isDataBlock = /\btype\s*=\s*["']application\/(?:ld\+)?json["']/i.test(attrs);
      const hasExternalSrc = /\bsrc\s*=\s*["'][^"']+["']/i.test(attrs);
      assert.ok(
        isDataBlock || (hasExternalSrc && body.length === 0),
        `Found forbidden executable inline <script> in ${htmlFile}`
      );
    }

    // Strip <script> blocks before scanning HTML attributes
    const markupOnly = content.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
    const inlineStyleMatch = markupOnly.match(/\sstyle\s*=\s*["']/i);
    assert.equal(
      inlineStyleMatch,
      null,
      `Found forbidden inline style="..." attribute in ${htmlFile}`
    );

    const inlineEventMatch = markupOnly.match(/\son[a-z]+\s*=\s*["']/i);
    assert.equal(
      inlineEventMatch,
      null,
      `Found forbidden inline event handler attribute in ${htmlFile}`
    );
  }

  for (const page of ['index.html', 'index-en.html']) {
    const html = fs.readFileSync(path.join(ROOT_DIR, page), 'utf8');

    const ldBlocks = [...html.matchAll(/<script(?:\s+id="[^"]+")?\s+type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    assert.equal(ldBlocks.length, 2, `Expected Person + CreativeWork JSON-LD blocks in ${page}`);
    const personLd = JSON.parse(ldBlocks[0][1]);
    const portfolioLd = JSON.parse(ldBlocks[1][1]);
    assert.equal(personLd['@type'], 'Person');
    assert.equal(portfolioLd['@graph'].length, portfolioData.projects.length);

    const caseBlocks = [...html.matchAll(/<script type="application\/json" class="project-case-data">([\s\S]*?)<\/script>/g)];
    for (const block of caseBlocks) {
      const parsedCase = JSON.parse(block[1]);
      assert.ok(parsedCase.id && parsedCase.title);
    }

    const certCountInDom = (html.match(/data-cert-id="/g) || []).length;
    assert.equal(certCountInDom, certificatesData.certificates.length);
  }
});

test('All local assets in portfolio.json, certificates.json, CV PDF, sw.js PRECACHE_URLS, and admin DOM IDs exist', () => {
  const portfolioData = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'data/portfolio.json'), 'utf8')
  );
  for (const proj of portfolioData.projects) {
    assert.ok(fs.existsSync(path.join(ROOT_DIR, proj.cover)), `Missing cover: ${proj.cover}`);
    for (const img of proj.gallery || []) {
      assert.ok(fs.existsSync(path.join(ROOT_DIR, img.src)), `Missing gallery image: ${img.src}`);
    }
  }

  const certificatesData = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'data/certificates.json'), 'utf8')
  );
  for (const cert of certificatesData.certificates) {
    if (cert.icon && cert.icon !== 'default-svg') {
      assert.ok(fs.existsSync(path.join(ROOT_DIR, cert.icon)), `Missing cert icon: ${cert.icon}`);
    }
    if (cert.credentialUrl && !/^https?:\/\//i.test(cert.credentialUrl)) {
      assert.ok(
        fs.existsSync(path.join(ROOT_DIR, cert.credentialUrl)),
        `Missing cert credential file: ${cert.credentialUrl}`
      );
    }
    for (const img of cert.gallery || []) {
      assert.ok(fs.existsSync(path.join(ROOT_DIR, img.src)), `Missing cert gallery image: ${img.src}`);
    }
  }

  assert.ok(
    fs.existsSync(path.join(ROOT_DIR, 'docs/Ammar_Ali_Software_Engineer_CV.pdf')),
    'Missing docs/Ammar_Ali_Software_Engineer_CV.pdf'
  );

  // Verify Service Worker PRECACHE_URLS exist on disk
  const swSource = fs.readFileSync(path.join(ROOT_DIR, 'sw.js'), 'utf8');
  const precacheSection = (swSource.match(/const PRECACHE_URLS = \[([\s\S]*?)\];/) || [])[1] || '';
  const precachePaths = [...precacheSection.matchAll(/\$\{BASE\}([^`"]+)/g)].map((m) => m[1]);
  assert.ok(precachePaths.length >= 15, 'Expected PRECACHE_URLS entries in sw.js');
  for (const rel of precachePaths) {
    assert.ok(fs.existsSync(path.join(ROOT_DIR, rel)), `Missing sw.js precached asset: ${rel}`);
  }

  // Verify every static getElementById('...') across js/admin.js and js/admin/*.js exists in admin.html
  const adminHtml = fs.readFileSync(path.join(ROOT_DIR, 'admin.html'), 'utf8');
  const htmlIds = new Set([...adminHtml.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  const adminModuleFiles = [
    'js/admin.js',
    ...fs
      .readdirSync(path.join(ROOT_DIR, 'js/admin'))
      .filter((f) => f.endsWith('.js'))
      .map((f) => `js/admin/${f}`),
  ];
  const referencedIds = [];
  for (const relFile of adminModuleFiles) {
    const src = fs.readFileSync(path.join(ROOT_DIR, relFile), 'utf8');
    for (const m of src.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)) {
      referencedIds.push({ file: relFile, id: m[1] });
    }
  }
  assert.ok(referencedIds.length >= 30);
  for (const { file, id } of referencedIds) {
    assert.ok(htmlIds.has(id), `${file} references missing #${id} in admin.html`);
  }

  // Verify every local <script src="..."> in HTML pages exists on disk
  for (const htmlFile of ['index.html', 'index-en.html', 'admin.html', 'offline.html']) {
    const html = fs.readFileSync(path.join(ROOT_DIR, htmlFile), 'utf8');
    for (const m of html.matchAll(/<script\b[^>]*\bsrc=["'](?!https?:|\/)([^"']+)["']/gi)) {
      const scriptRel = m[1].split('?')[0];
      assert.ok(
        fs.existsSync(path.join(ROOT_DIR, scriptRel)),
        `${htmlFile} references missing local script: ${scriptRel}`
      );
    }
  }
});

test('Phase 2 hygiene, SEO social metadata, manifest.json, README screenshots, and sw.js Network-First checks', () => {
  // 1) Dev leftovers removed and screenshots consolidated under docs/screenshots/
  assert.equal(fs.existsSync(path.join(ROOT_DIR, 'gemini-frontend-design')), false);
  assert.equal(fs.existsSync(path.join(ROOT_DIR, 'docx')), false);
  assert.equal(fs.existsSync(path.join(ROOT_DIR, 'images/taiz-university-logo.svg')), false);
  assert.equal(fs.existsSync(path.join(ROOT_DIR, 'images/taiz-university-logo.webp')), true);
  const logoBytes = fs.statSync(path.join(ROOT_DIR, 'images/taiz-university-logo.webp')).size;
  assert.ok(logoBytes < 25 * 1024, `Expected optimized taiz-university-logo.webp < 25 KB, got ${logoBytes}`);

  // 2) SEO absolute og:image, twitter:image, and clean Person.sameAs URLs
  for (const page of ['index.html', 'index-en.html']) {
    const html = fs.readFileSync(path.join(ROOT_DIR, page), 'utf8');
    assert.ok(
      html.includes('<meta property="og:image" content="https://ammar1993.vercel.app/images/og-cover.jpg">'),
      `Missing absolute og:image in ${page}`
    );
    assert.ok(
      html.includes('<meta name="twitter:image" content="https://ammar1993.vercel.app/images/og-cover.jpg">'),
      `Missing absolute twitter:image in ${page}`
    );
    const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    const personLd = JSON.parse(ldMatch[1]);
    for (const url of personLd.sameAs || []) {
      assert.ok(/^https:\/\//.test(url), `Person.sameAs entry "${url}" in ${page} must be an absolute https:// URL`);
    }
  }

  // 3) manifest.json cleaned
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'manifest.json'), 'utf8'));
  assert.equal(manifest.id, '/');
  assert.ok(!manifest.description.includes('وسطح المكتب'));
  assert.ok(manifest.screenshots.every((s) => s.label !== 'نبذة عن الفريق'));

  // 4) sw.js removes redundant data/*.json precaching and bypasses /js/admin/
  const swSource = fs.readFileSync(path.join(ROOT_DIR, 'sw.js'), 'utf8');
  assert.ok(!swSource.includes('data/portfolio.json'), 'sw.js PRECACHE_URLS should not precache data/portfolio.json');
  assert.ok(!swSource.includes('data/certificates.json'), 'sw.js PRECACHE_URLS should not precache data/certificates.json');
  assert.ok(swSource.includes('url.origin !== self.location.origin'), 'sw.js must bypass cross-origin requests (e.g. Google Fonts) to avoid CSP connect-src conflicts');
  assert.ok(swSource.includes('url.pathname.includes("/js/admin/")'), 'sw.js must bypass /js/admin/');
  assert.ok(swSource.includes('req.mode === "navigate"'), 'sw.js must handle navigate requests with Network-First');

  // 5) All local links & image src attributes in README.md exist on disk
  const readme = fs.readFileSync(path.join(ROOT_DIR, 'README.md'), 'utf8');
  for (const m of readme.matchAll(/\]\((?!https?:|mailto:|#)([^)]+)\)/g)) {
    const target = m[1].split('#')[0];
    assert.ok(fs.existsSync(path.join(ROOT_DIR, target)), `Broken README markdown link: ${target}`);
  }
  for (const m of readme.matchAll(/<img\s+[^>]*src=["'](?!https?:)([^"']+)["']/gi)) {
    assert.ok(fs.existsSync(path.join(ROOT_DIR, m[1])), `Broken README <img> src: ${m[1]}`);
  }
});

test('Section order: certifications sits after technologies and before contact, nav matches DOM order', () => {
  for (const page of ['index.html', 'index-en.html']) {
    const html = fs.readFileSync(path.join(ROOT_DIR, page), 'utf8');
    const sections = [...html.matchAll(/<section\b[^>]*\bid="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(sections, [
      'home', 'about', 'services', 'portfolio', 'technologies', 'certifications', 'contact',
    ], `Unexpected section order in ${page}`);

    const navTargets = [...html.matchAll(/<a href="#([a-z]+)" class="nav-link/g)].map((m) => m[1]);
    assert.deepEqual(navTargets, sections, `Nav link order must match section order in ${page}`);
  }
});

test('Phase 3 modular admin architecture and js/main.js global/LF cleanup checks', () => {
  const expectedModules = [
    'js/admin/core.js',
    'js/admin/projects.js',
    'js/admin/certificates.js',
    'js/admin/cv.js',
    'js/admin.js',
  ];

  const adminHtml = fs.readFileSync(path.join(ROOT_DIR, 'admin.html'), 'utf8');
  let prevPos = -1;
  for (const modPath of expectedModules) {
    assert.ok(fs.existsSync(path.join(ROOT_DIR, modPath)), `Missing admin module: ${modPath}`);
    const pos = adminHtml.indexOf(`src="${modPath}"`);
    assert.ok(pos > prevPos, `Expected ${modPath} to be loaded in deterministic order in admin.html`);
    prevPos = pos;

    const modSrc = fs.readFileSync(path.join(ROOT_DIR, modPath), 'utf8');
    assert.ok(!modSrc.includes('window.PortfolioAdmin'), `${modPath} must not leak obsolete window.PortfolioAdmin`);
  }

  const mainJs = fs.readFileSync(path.join(ROOT_DIR, 'js/main.js'), 'utf8');
  assert.equal(mainJs.includes('\r\n'), false, 'js/main.js must use normalized LF line endings');
  assert.equal(mainJs.includes('window.nextItem'), false, 'js/main.js must not leak window.nextItem');
  assert.equal(mainJs.includes('window.prevItem'), false, 'js/main.js must not leak window.prevItem');
});

test('Floating WhatsApp CTA (.wa-fab) and hero portfolio button (.hero-cta-btn) are wired in AR/EN pages', () => {
  for (const page of ['index.html', 'index-en.html']) {
    const html = fs.readFileSync(path.join(ROOT_DIR, page), 'utf8');
    assert.equal(html.includes('hero-wa-btn'), false, `Leftover hero-wa-btn found in ${page}`);
    assert.ok(
      /<a\b[^>]*href="#portfolio"[^>]*class="btn btn-1 hero-cta-btn"[^>]*>/.test(html),
      `Expected hero-cta-btn linking to #portfolio in ${page}`
    );
    assert.ok(
      /<a\b[^>]*href="https:\/\/wa\.me\/967714294340\?text=[^"]+"[^>]*rel="noopener noreferrer"[^>]*class="wa-fab"[^>]*>/.test(html),
      `Expected localized .wa-fab link with pre-filled text and rel="noopener noreferrer" in ${page}`
    );
    assert.ok(
      html.includes('images/icons.svg#brand-whatsapp'),
      `Expected #brand-whatsapp SVG symbol reference inside .wa-fab in ${page}`
    );
  }

  const mainJs = fs.readFileSync(path.join(ROOT_DIR, 'js/main.js'), 'utf8');
  assert.equal(mainJs.includes('hero-wa-btn'), false, 'Leftover hero-wa-btn selector found in js/main.js');
  assert.ok(mainJs.includes('a.wa-fab'), 'Expected analytics click tracker to target a.wa-fab in js/main.js');

  const styleCss = fs.readFileSync(path.join(ROOT_DIR, 'css/style.css'), 'utf8');
  assert.equal(styleCss.includes('hero-wa-btn'), false, 'Leftover .hero-wa-btn rule found in css/style.css');
  assert.ok(styleCss.includes('--z-fab: 980;'), 'Expected --z-fab layer below navbar/modals in css/style.css');
  assert.ok(styleCss.includes('.wa-fab{'), 'Expected .wa-fab styles in css/style.css');
  assert.ok(styleCss.includes('prefers-reduced-motion:reduce'), 'Expected reduced-motion guard for .wa-fab pulse');

  // Verify Hero CTA copy ("استكشف أعمالي" / "Explore My Work") and dual-layer luminous glow keyframes
  const indexAr = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
  const indexEn = fs.readFileSync(path.join(ROOT_DIR, 'index-en.html'), 'utf8');
  assert.ok(indexAr.includes('استكشف أعمالي') && indexAr.includes('hero-cta-btn__sheen'), 'Expected AR hero CTA copy and sheen layer in index.html');
  assert.ok(indexEn.includes('Explore My Work') && indexEn.includes('hero-cta-btn__sheen'), 'Expected EN hero CTA copy and sheen layer in index-en.html');
  for (const kf of ['heroCtaAuraLight', 'heroCtaAuraDark', 'heroCtaShimmerLtr', 'heroCtaShimmerRtl']) {
    assert.ok(styleCss.includes(kf), `Expected @keyframes ${kf} in css/style.css`);
  }
});

test('Unified Modal UX (Option 2): legacy Lightbox removed and Case Study Modal handles projects, certs & expand zoom', () => {
  assert.equal(fs.existsSync(path.join(ROOT_DIR, 'css/src/07-lightbox.css')), false);
  assert.equal(fs.existsSync(path.join(ROOT_DIR, 'js/src/05-lightbox-gallery.js')), false);

  for (const page of ['index.html', 'index-en.html']) {
    const html = fs.readFileSync(path.join(ROOT_DIR, page), 'utf8');
    assert.equal(html.includes('class="lightbox"'), false, `Legacy Lightbox markup found in ${page}`);
    assert.equal(html.includes('lightbox-case-btn'), false, `Leftover lightbox-case-btn found in ${page}`);
    assert.ok(html.includes('id="case-modal-zoom-label"'), `Expected #case-modal-zoom-label in ${page}`);
  }

  const styleCss = fs.readFileSync(path.join(ROOT_DIR, 'css/style.css'), 'utf8');
  assert.equal(styleCss.includes('.lightbox{'), false, 'Legacy .lightbox CSS must be removed');
  assert.equal(styleCss.includes('--z-lightbox'), false, 'Legacy --z-lightbox tokens must be removed');

  const caseModalCss = fs.readFileSync(path.join(ROOT_DIR, 'css/src/13-case-study-modal.css'), 'utf8');
  assert.ok(
    caseModalCss.includes('.case-modal [hidden]{display:none !important}'),
    'Expected .case-modal [hidden] rule so flex/grid sections respect the hidden attribute'
  );
  assert.ok(caseModalCss.includes('.case-modal.is-expanded'), 'Expected inline expand styles in 13-case-study-modal.css');
  for (const hiddenInGallery of [
    '.case-modal.is-gallery-only .case-modal__tech-wrap',
    '.case-modal.is-gallery-only .case-modal__story-grid',
    '.case-modal.is-gallery-only .case-modal__highlights',
    '.case-modal.is-gallery-only .case-modal__footer',
  ]) {
    assert.ok(
      caseModalCss.includes(hiddenInGallery),
      `Expected "${hiddenInGallery}" in 13-case-study-modal.css`
    );
  }

  const mainJs = fs.readFileSync(path.join(ROOT_DIR, 'js/main.js'), 'utf8');
  assert.equal(mainJs.includes('PortfolioLightbox'), false, 'Legacy PortfolioLightbox must be removed from js/main.js');
  assert.equal(mainJs.includes("qs('.lightbox')"), false, 'Legacy .lightbox query must be removed from js/main.js');

  const caseModalSrc = fs.readFileSync(path.join(ROOT_DIR, 'js/src/06-case-study-modal.js'), 'utf8');
  for (const marker of ['openProjectCard', 'openGalleryModal', 'setExpanded', '.cert-btn-gallery', 'is-expanded']) {
    assert.ok(caseModalSrc.includes(marker), `Expected "${marker}" in js/src/06-case-study-modal.js`);
  }

  // Verify build-source folders (/templates/, /lib/, /css/src/, /js/src/, /data/i18n/) are blocked from search indexing
  const robotsTxt = fs.readFileSync(path.join(ROOT_DIR, 'robots.txt'), 'utf8');
  for (const disallowed of ['/templates/', '/lib/', '/css/src/', '/js/src/', '/data/i18n/']) {
    assert.ok(robotsTxt.includes(`Disallow: ${disallowed}`), `Expected Disallow: ${disallowed} in robots.txt`);
  }
  const vercelJson = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'vercel.json'), 'utf8'));
  const headerSources = new Set((vercelJson.headers || []).map((h) => h.source));
  assert.ok(headerSources.has('/(templates|lib)/(.*)'), 'Expected noindex header block for /(templates|lib)/(.*) in vercel.json');
  assert.ok(headerSources.has('/(css|js)/src/(.*)'), 'Expected noindex header block for /(css|js)/src/(.*) in vercel.json');
  assert.ok(headerSources.has('/data/i18n/(.*)'), 'Expected noindex header block for /data/i18n/(.*) in vercel.json');
});
