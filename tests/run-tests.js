'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const ROOT_DIR = path.resolve(__dirname, '..');

const { bundleCssModules, minifyCss } = require('../lib/css-minifier');
const { bundleJsModules } = require('../lib/js-bundler');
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
const {
  COOKIE_NAME,
  getClientIp,
  createSessionToken,
  verifySessionToken,
  verifyPassword,
} = require('../api/_lib/auth');
const { GitHubError, githubRequest } = require('../api/_lib/github');

const authHandler = require('../api/auth');
const contactHandler = require('../api/contact');
const uploadImageHandler = require('../api/upload-image');
const projectsHandler = require('../api/projects');
const certificatesHandler = require('../api/certificates');
const cvHandler = require('../api/cv');

// ---------------------------------------------------------------------------
// Test Helpers & Mock Infrastructure
// ---------------------------------------------------------------------------

const TEST_SESSION_SECRET = 'unit-test-session-secret-0123456789abcdef';
const TEST_ORIGIN = 'https://ammar1993.vercel.app';
const TEST_HOST = 'ammar1993.vercel.app';
const TEST_PASSWORD = 'CorrectHorse-BatteryStaple!93';
const TEST_SALT_HEX = '0123456789abcdef0123456789abcdef';
const TEST_HASH_HEX = crypto
  .scryptSync(TEST_PASSWORD, TEST_SALT_HEX, 32, { N: 16, r: 8, p: 1 })
  .toString('hex');
const TEST_STORED_HASH = `scrypt$16$8$1$${TEST_SALT_HEX}$${TEST_HASH_HEX}`;

function makeAuthCookie(secret = TEST_SESSION_SECRET) {
  const { token } = createSessionToken(secret);
  return `${COOKIE_NAME}=${encodeURIComponent(token)}`;
}

function createMockReq({
  method = 'GET',
  url = '/api/test',
  headers = {},
  body = undefined,
  query = undefined,
  remoteAddress = '203.0.113.10',
} = {}) {
  const normalizedHeaders = {};
  for (const [k, v] of Object.entries(headers)) {
    normalizedHeaders[k.toLowerCase()] = v;
  }
  return {
    method,
    url,
    headers: normalizedHeaders,
    body,
    query,
    socket: { remoteAddress },
    on(event, cb) {
      if (event === 'end' && body === undefined) {
        setImmediate(cb);
      }
      return this;
    },
  };
}

function createMockRes() {
  const headers = new Map();
  let rawBody = '';
  return {
    statusCode: 200,
    ended: false,
    setHeader(name, value) {
      headers.set(String(name).toLowerCase(), value);
    },
    getHeader(name) {
      return headers.get(String(name).toLowerCase());
    },
    end(chunk = '') {
      this.ended = true;
      rawBody += chunk ? String(chunk) : '';
    },
    get text() {
      return rawBody;
    },
    json() {
      return rawBody ? JSON.parse(rawBody) : null;
    },
  };
}

async function withEnv(overrides, fn) {
  const previous = {};
  for (const key of Object.keys(overrides)) {
    previous[key] = process.env[key];
    if (overrides[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = overrides[key];
    }
  }
  try {
    return await fn();
  } finally {
    for (const key of Object.keys(overrides)) {
      if (previous[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = previous[key];
      }
    }
  }
}

async function withMockFetch(handler, fn) {
  const originalFetch = global.fetch;
  global.fetch = handler;
  try {
    return await fn();
  } finally {
    global.fetch = originalFetch;
  }
}

function makeValidWebpBuffer(extraBytes = 32) {
  const payloadLen = 4 + extraBytes;
  const buf = Buffer.alloc(8 + payloadLen, 0);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(payloadLen, 4);
  buf.write('WEBP', 8, 'ascii');
  buf.write('VP8 ', 12, 'ascii');
  return buf;
}

function makeValidPdfBuffer(minSize = 320) {
  const header = '%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n';
  const footer = '\n%%EOF\n';
  const fillerLen = Math.max(16, minSize - header.length - footer.length);
  return Buffer.from(header + '0'.repeat(fillerLen) + footer, 'ascii');
}

/**
 * Create an in-memory GitHub REST API mock router for /api/projects, /api/certificates, /api/cv, /api/upload-image.
 */
function createGitHubApiMock(initialFiles = {}) {
  const shaOf = (str, idx) =>
    crypto.createHash('sha1').update(`${idx}:${str}`).digest('hex');

  let seq = 1;
  let headCommitSha = '1111111111111111111111111111111111111111';
  const baseTreeSha = '2222222222222222222222222222222222222222';

  const files = new Map();
  for (const [filePath, entry] of Object.entries(initialFiles)) {
    const content = typeof entry === 'string' ? entry : entry.content;
    const sha =
      typeof entry === 'object' && entry.sha ? entry.sha : shaOf(content, seq++);
    const size =
      typeof entry === 'object' && typeof entry.size === 'number'
        ? entry.size
        : Buffer.byteLength(content, 'utf8');
    files.set(filePath, { content, sha, size });
  }

  const state = {
    blobsCreated: [],
    treesCreated: [],
    commitsCreated: [],
    refsUpdated: [],
    getFileSha(filePath) {
      const f = files.get(filePath);
      return f ? f.sha : null;
    },
  };

  const mockFetch = async (urlStr, options = {}) => {
    const url = new URL(urlStr);
    const method = (options.method || 'GET').toUpperCase();
    const pathname = url.pathname;
    const reqBody = options.body ? JSON.parse(options.body) : null;

    const respond = (status, data) => ({
      ok: status >= 200 && status < 300,
      status,
      text: async () => JSON.stringify(data),
      json: async () => data,
    });

    if (method === 'GET' && pathname.endsWith('/git/ref/heads/main')) {
      return respond(200, { object: { sha: headCommitSha } });
    }

    if (method === 'GET' && pathname.includes('/git/commits/')) {
      return respond(200, { sha: headCommitSha, tree: { sha: baseTreeSha } });
    }

    if (method === 'GET' && pathname.endsWith('/commits')) {
      const targetPath = url.searchParams.get('path') || '';
      return respond(200, [
        {
          sha: headCommitSha,
          html_url: `https://github.com/Ammar-1993/portfolio/commit/${headCommitSha}`,
          commit: {
            message: `chore: initial ${targetPath}`,
            committer: { date: '2026-12-01T12:00:00Z' },
          },
        },
      ]);
    }

    const contentsMarker = '/contents/';
    const cIdx = pathname.indexOf(contentsMarker);
    if (method === 'GET' && cIdx !== -1) {
      const relPath = pathname
        .slice(cIdx + contentsMarker.length)
        .split('/')
        .map(decodeURIComponent)
        .join('/');

      if (files.has(relPath)) {
        const f = files.get(relPath);
        return respond(200, {
          path: relPath,
          sha: f.sha,
          size: f.size,
          content: Buffer.from(f.content, 'utf8').toString('base64'),
        });
      }

      // Directory listing support (e.g. /contents/docs for api/cv.js)
      const dirPrefix = relPath.replace(/\/+$/, '') + '/';
      const entries = [];
      for (const [p, f] of files.entries()) {
        if (p.startsWith(dirPrefix) && !p.slice(dirPrefix.length).includes('/')) {
          entries.push({
            name: path.posix.basename(p),
            path: p,
            sha: f.sha,
            size: f.size,
            html_url: `https://github.com/Ammar-1993/portfolio/blob/main/${p}`,
          });
        }
      }
      if (entries.length > 0) {
        return respond(200, entries);
      }

      return respond(404, { message: `Not Found: ${relPath}` });
    }

    if (method === 'POST' && pathname.endsWith('/git/blobs')) {
      const sha = shaOf(reqBody.content, seq++);
      state.blobsCreated.push({ sha, encoding: reqBody.encoding, content: reqBody.content });
      return respond(201, { sha });
    }

    if (method === 'POST' && pathname.endsWith('/git/trees')) {
      const sha = shaOf(JSON.stringify(reqBody.tree), seq++);
      state.treesCreated.push({ sha, base_tree: reqBody.base_tree, tree: reqBody.tree });
      return respond(201, { sha });
    }

    if (method === 'POST' && pathname.endsWith('/git/commits')) {
      const sha = shaOf(reqBody.message, seq++);
      state.commitsCreated.push({ sha, message: reqBody.message, tree: reqBody.tree });
      return respond(201, { sha });
    }

    if (method === 'PATCH' && pathname.endsWith('/git/refs/heads/main')) {
      headCommitSha = reqBody.sha;
      state.refsUpdated.push({ sha: reqBody.sha });
      return respond(200, { object: { sha: reqBody.sha } });
    }

    return respond(500, { message: `Unhandled mock GitHub route: ${method} ${pathname}` });
  };

  return { mockFetch, state };
}

const MINIMAL_INDEX_AR = `<!DOCTYPE html><html lang="ar"><head>
  <script type="application/ld+json">{"@context":"https://schema.org","@type":"Person","name":"م. عمار النجار"}</script>
  <!-- Portfolio Projects Structured Data (JSON-LD) -->
  <script id="portfolio-jsonld" type="application/ld+json">{}</script>
</head><body>
  <section class="certifications section-padding" id="certifications">
    <div class="container">
      <div class="row"><div class="section-title"><h2>الشهادات</h2></div></div>
      <div class="row cert-grid" id="cert-grid-academic"></div>
    </div>
  </section>
  <!--===== Certifications Section End =====-->
  <section id="portfolio"><div class="container"><div class="row" id="portfolio-grid">
  </div></div></section>
</body></html>`;

const MINIMAL_INDEX_EN = MINIMAL_INDEX_AR.replace('lang="ar"', 'lang="en"');
const MINIMAL_SW = 'const VERSION = "v1.6.26";\n';
const MINIMAL_SITEMAP = '<urlset><url><lastmod>2026-01-01</lastmod></url></urlset>';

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

// ---------------------------------------------------------------------------
// 4. Serverless API Endpoints Unit Tests (/api/*)
// ---------------------------------------------------------------------------

test('/api/auth handles session verification, scrypt login, CSRF origin check, and logout', async () => {
  await withEnv(
    {
      SESSION_SECRET: TEST_SESSION_SECRET,
      ADMIN_PASSWORD_HASH: TEST_STORED_HASH,
      GITHUB_BRANCH: 'main',
      VERCEL_ENV: 'production',
    },
    async () => {
      assert.equal(verifyPassword(TEST_PASSWORD, TEST_STORED_HASH), true);
      assert.equal(verifyPassword('wrong-pass', TEST_STORED_HASH), false);

      // 1) GET unauthenticated
      const resGetAnon = createMockRes();
      await authHandler(createMockReq({ method: 'GET' }), resGetAnon);
      assert.equal(resGetAnon.statusCode, 200);
      assert.equal(resGetAnon.json().authenticated, false);

      // 2) POST with forbidden Origin -> 403
      const resBadOrigin = createMockRes();
      await authHandler(
        createMockReq({
          method: 'POST',
          headers: { origin: 'https://evil.example.com', host: TEST_HOST },
          body: { password: TEST_PASSWORD },
        }),
        resBadOrigin
      );
      assert.equal(resBadOrigin.statusCode, 403);

      // 3) POST valid password -> 200 + HttpOnly cookie
      const resLogin = createMockRes();
      await authHandler(
        createMockReq({
          method: 'POST',
          headers: { origin: TEST_ORIGIN, host: TEST_HOST },
          body: { password: TEST_PASSWORD },
        }),
        resLogin
      );
      assert.equal(resLogin.statusCode, 200);
      assert.equal(resLogin.json().authenticated, true);
      const setCookie = resLogin.getHeader('set-cookie');
      assert.ok(setCookie.includes('HttpOnly') && setCookie.includes('SameSite=Strict'));

      // Extract token and verify GET authenticated
      const tokenPart = decodeURIComponent(setCookie.split(';')[0].split('=')[1]);
      assert.equal(verifySessionToken(tokenPart, TEST_SESSION_SECRET).valid, true);

      const resGetAuth = createMockRes();
      await authHandler(
        createMockReq({
          method: 'GET',
          headers: { cookie: `${COOKIE_NAME}=${encodeURIComponent(tokenPart)}` },
        }),
        resGetAuth
      );
      assert.equal(resGetAuth.statusCode, 200);
      assert.equal(resGetAuth.json().authenticated, true);

      // 4) POST wrong password -> 401 after brute-force delay
      const resWrongPass = createMockRes();
      await authHandler(
        createMockReq({
          method: 'POST',
          headers: { origin: TEST_ORIGIN, host: TEST_HOST },
          body: { password: 'wrong-password-attempt' },
        }),
        resWrongPass
      );
      assert.equal(resWrongPass.statusCode, 401);

      // 5) DELETE logout -> clears cookie
      const resLogout = createMockRes();
      await authHandler(
        createMockReq({
          method: 'DELETE',
          headers: { origin: TEST_ORIGIN, host: TEST_HOST },
        }),
        resLogout
      );
      assert.equal(resLogout.statusCode, 200);
      assert.ok(resLogout.getHeader('set-cookie').includes('Max-Age=0'));
    }
  );
});

test('/api/contact enforces CORS, per-field validation, bot traps, HTML escaping, upstream 502, and 429 rate limit', async () => {
  contactHandler._resetRateLimit();

  await withEnv(
    {
      RESEND_API_KEY: 're_test_mock_key_123',
      CONTACT_TO_EMAIL: 'ammaralnggar@gmail.com',
      VERCEL_ENV: 'production',
    },
    async () => {
      // 1) OPTIONS CORS preflight for GitHub Pages mirror -> 204
      const resOpts = createMockRes();
      await contactHandler(
        createMockReq({
          method: 'OPTIONS',
          headers: { origin: 'https://ammar-1993.github.io' },
        }),
        resOpts
      );
      assert.equal(resOpts.statusCode, 204);
      assert.equal(resOpts.getHeader('access-control-allow-origin'), 'https://ammar-1993.github.io');

      // 2) Forbidden origin -> 403
      const resForbidden = createMockRes();
      await contactHandler(
        createMockReq({
          method: 'POST',
          headers: { origin: 'https://spammer.example.org' },
          body: {},
        }),
        resForbidden
      );
      assert.equal(resForbidden.statusCode, 403);

      // 3) GET -> 405
      const resGet = createMockRes();
      await contactHandler(
        createMockReq({
          method: 'GET',
          headers: { origin: TEST_ORIGIN },
        }),
        resGet
      );
      assert.equal(resGet.statusCode, 405);

      // 4) Field-level validation returns exact field name
      const resInvalidEmail = createMockRes();
      await contactHandler(
        createMockReq({
          method: 'POST',
          headers: { origin: TEST_ORIGIN, 'x-forwarded-for': '198.51.100.1' },
          body: {
            name: 'Ammar Al-Najjar',
            email: 'not-an-email',
            subject: 'Project Inquiry',
            message: 'Hello Ammar, I would like to discuss a software project.',
            lang: 'en',
            elapsedMs: 4500,
          },
        }),
        resInvalidEmail
      );
      assert.equal(resInvalidEmail.statusCode, 400);
      assert.equal(resInvalidEmail.json().field, 'email');

      // 5) Honeypot & fast-bot timing trap short-circuit silently without calling Resend
      let resendCalls = 0;
      await withMockFetch(
        async () => {
          resendCalls++;
          return { ok: true, status: 200, json: async () => ({ id: 'email_1' }) };
        },
        async () => {
          const resHp = createMockRes();
          await contactHandler(
            createMockReq({
              method: 'POST',
              headers: { origin: TEST_ORIGIN, 'x-forwarded-for': '198.51.100.2' },
              body: {
                name: 'Bot',
                email: 'bot@example.com',
                subject: 'Spam',
                message: 'Spam message content here',
                company: 'SpamCorp LLC',
                elapsedMs: 5000,
              },
            }),
            resHp
          );
          assert.equal(resHp.statusCode, 200);
          assert.equal(resendCalls, 0);

          const resFast = createMockRes();
          await contactHandler(
            createMockReq({
              method: 'POST',
              headers: { origin: TEST_ORIGIN, 'x-forwarded-for': '198.51.100.2' },
              body: {
                name: 'Fast Bot',
                email: 'bot@example.com',
                subject: 'Spam',
                message: 'Spam message content here',
                elapsedMs: 250,
              },
            }),
            resFast
          );
          assert.equal(resFast.statusCode, 200);
          assert.equal(resendCalls, 0);
        }
      );

      // 6) Valid payload dispatches escaped HTML & reply_to to Resend
      let capturedPayload = null;
      await withMockFetch(
        async (url, opts) => {
          assert.equal(url, 'https://api.resend.com/emails');
          capturedPayload = JSON.parse(opts.body);
          return { ok: true, status: 200, json: async () => ({ id: 're_msg_99' }) };
        },
        async () => {
          const resOk = createMockRes();
          await contactHandler(
            createMockReq({
              method: 'POST',
              headers: { origin: TEST_ORIGIN, 'x-forwarded-for': '198.51.100.3' },
              body: {
                name: 'Ammar <script>alert(1)</script>',
                email: 'client@example.com',
                subject: 'استشارة تقنية',
                message: 'مرحباً مهندس عمار، نرغب في بناء منصة ويب متكاملة.',
                lang: 'ar',
                elapsedMs: 5200,
              },
            }),
            resOk
          );
          assert.equal(resOk.statusCode, 200);
          assert.equal(resOk.json().ok, true);
          assert.equal(capturedPayload.reply_to, 'client@example.com');
          assert.equal(capturedPayload.subject, '[Portfolio] استشارة تقنية');
          assert.ok(capturedPayload.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
          assert.ok(!capturedPayload.html.includes('<script>alert(1)</script>'));
        }
      );

      // 7) Upstream Resend failure -> 502
      await withMockFetch(
        async () => ({ ok: false, status: 500, json: async () => ({ message: 'Upstream down' }) }),
        async () => {
          const res502 = createMockRes();
          await contactHandler(
            createMockReq({
              method: 'POST',
              headers: { origin: TEST_ORIGIN, 'x-forwarded-for': '198.51.100.4' },
              body: {
                name: 'Valid User',
                email: 'user@example.com',
                subject: 'System Design',
                message: 'Looking forward to collaborating on our backend architecture.',
                lang: 'en',
                elapsedMs: 4000,
              },
            }),
            res502
          );
          assert.equal(res502.statusCode, 502);
        }
      );

      // 8) Per-IP rate limit: 5 requests allowed, 6th blocked with 429 + Retry-After
      contactHandler._resetRateLimit();
      for (let i = 1; i <= 5; i++) {
        const r = createMockRes();
        await contactHandler(
          createMockReq({
            method: 'POST',
            headers: { origin: TEST_ORIGIN, 'x-forwarded-for': '198.51.100.99' },
            body: { company: 'honeypot-shortcircuit' },
          }),
          r
        );
        assert.equal(r.statusCode, 200);
      }
      const res429 = createMockRes();
      await contactHandler(
        createMockReq({
          method: 'POST',
          headers: { origin: TEST_ORIGIN, 'x-forwarded-for': '198.51.100.99' },
          body: { company: 'honeypot-shortcircuit' },
        }),
        res429
      );
      assert.equal(res429.statusCode, 429);
      assert.ok(Number(res429.getHeader('retry-after')) > 0);
      contactHandler._resetRateLimit();
    }
  );
});

test('/api/upload-image validates WebP and PDF magic bytes across portfolio and certs targets', async () => {
  const { mockFetch } = createGitHubApiMock();
  const cookie = makeAuthCookie();

  await withEnv(
    {
      SESSION_SECRET: TEST_SESSION_SECRET,
      GITHUB_TOKEN: 'ghp_mock_token',
      VERCEL_ENV: 'production',
    },
    async () =>
      withMockFetch(mockFetch, async () => {
        // 1) Valid portfolio WebP -> 200
        const resWebp = createMockRes();
        await uploadImageHandler(
          createMockReq({
            method: 'POST',
            headers: { origin: TEST_ORIGIN, host: TEST_HOST, cookie },
            body: {
              target: 'portfolio',
              filename: 'demo-cover.webp',
              contentBase64: makeValidWebpBuffer().toString('base64'),
            },
          }),
          resWebp
        );
        assert.equal(resWebp.statusCode, 200);
        assert.equal(resWebp.json().path, 'images/portfolio/demo-cover.webp');

        // 2) PDF rejected for portfolio target -> 400
        const resPdfOnPortfolio = createMockRes();
        await uploadImageHandler(
          createMockReq({
            method: 'POST',
            headers: { origin: TEST_ORIGIN, host: TEST_HOST, cookie },
            body: {
              target: 'portfolio',
              filename: 'doc-file.pdf',
              contentBase64: makeValidPdfBuffer().toString('base64'),
            },
          }),
          resPdfOnPortfolio
        );
        assert.equal(resPdfOnPortfolio.statusCode, 400);

        // 3) Valid PDF accepted for certs target -> 200
        const resCertPdf = createMockRes();
        await uploadImageHandler(
          createMockReq({
            method: 'POST',
            headers: { origin: TEST_ORIGIN, host: TEST_HOST, cookie },
            body: {
              target: 'certs',
              filename: 'aws-architect.pdf',
              contentBase64: makeValidPdfBuffer().toString('base64'),
            },
          }),
          resCertPdf
        );
        assert.equal(resCertPdf.statusCode, 200);
        assert.equal(resCertPdf.json().path, 'images/certs/aws-architect.pdf');

        // 4) Fake/corrupt magic bytes rejected -> 400
        const resFake = createMockRes();
        await uploadImageHandler(
          createMockReq({
            method: 'POST',
            headers: { origin: TEST_ORIGIN, host: TEST_HOST, cookie },
            body: {
              target: 'portfolio',
              filename: 'fake-image.webp',
              contentBase64: Buffer.from('NOT_A_VALID_RIFF_WEBP_FILE_AT_ALL').toString('base64'),
            },
          }),
          resFake
        );
        assert.equal(resFake.statusCode, 400);
      })
  );
});

test('/api/projects handles GET, POST, PATCH reorder, DELETE orphan cleanup, dryRun, and 409 conflict', async () => {
  const initialProject = {
    id: 'alpha-platform',
    category: 'web-project',
    title: { ar: 'منصة ألفا', en: 'Alpha Platform' },
    cover: 'images/portfolio/alpha-cover.webp',
    coverAlt: { ar: 'ألفا', en: 'Alpha' },
    preview: 'https://alpha.ammar.dev',
    gallery: [],
  };

  const { mockFetch, state } = createGitHubApiMock({
    'data/portfolio.json': JSON.stringify({ projects: [initialProject] }, null, 4),
    'index.html': MINIMAL_INDEX_AR,
    'index-en.html': MINIMAL_INDEX_EN,
    'sw.js': MINIMAL_SW,
    'sitemap.xml': MINIMAL_SITEMAP,
  });
  const cookie = makeAuthCookie();

  await withEnv(
    {
      SESSION_SECRET: TEST_SESSION_SECRET,
      GITHUB_TOKEN: 'ghp_mock_token',
      VERCEL_ENV: 'production',
    },
    async () =>
      withMockFetch(mockFetch, async () => {
        // 1) GET projects
        const resGet = createMockRes();
        await projectsHandler(
          createMockReq({ method: 'GET', headers: { cookie } }),
          resGet
        );
        assert.equal(resGet.statusCode, 200);
        const { baseSha, projects } = resGet.json();
        assert.equal(projects.length, 1);

        // 2) Stale baseSha -> 409 BASE_SHA_CONFLICT
        const res409 = createMockRes();
        await projectsHandler(
          createMockReq({
            method: 'DELETE',
            url: '/api/projects?id=alpha-platform',
            headers: { origin: TEST_ORIGIN, host: TEST_HOST, cookie },
            body: { baseSha: 'ffffffffffffffffffffffffffffffffffffffff' },
          }),
          res409
        );
        assert.equal(res409.statusCode, 409);
        assert.equal(res409.json().code, 'BASE_SHA_CONFLICT');

        // 3) POST create new project (live atomic commit)
        const blobSha = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
        const resPost = createMockRes();
        await projectsHandler(
          createMockReq({
            method: 'POST',
            headers: { origin: TEST_ORIGIN, host: TEST_HOST, cookie },
            body: {
              baseSha,
              position: 'top',
              uploadedBlobs: [{ path: 'images/portfolio/beta-cover.webp', sha: blobSha }],
              project: {
                id: 'beta-mobile',
                category: 'mobile-project',
                title: { ar: 'تطبيق بيتا', en: 'Beta Mobile' },
                cover: 'images/portfolio/beta-cover.webp',
                coverAlt: { ar: 'بيتا', en: 'Beta' },
                preview: 'https://beta.ammar.dev',
                techStack: ['Flutter', 'Firebase'],
                gallery: [],
              },
            },
          }),
          resPost
        );
        assert.equal(resPost.statusCode, 200);
        const postData = resPost.json();
        assert.equal(postData.projects.length, 2);
        assert.equal(postData.projects[0].id, 'beta-mobile');
        assert.equal(state.commitsCreated.length, 1);

        // 4) PATCH reorder projects (dryRun: true)
        const resPatch = createMockRes();
        await projectsHandler(
          createMockReq({
            method: 'PATCH',
            headers: { origin: TEST_ORIGIN, host: TEST_HOST, cookie },
            body: {
              baseSha,
              dryRun: true,
              order: ['alpha-platform'],
            },
          }),
          resPatch
        );
        assert.equal(resPatch.statusCode, 200);
        assert.equal(resPatch.json().commitMessage, 'content(portfolio): reorder projects [admin]');

        // 5) PUT update existing project (dryRun: true)
        const resPut = createMockRes();
        await projectsHandler(
          createMockReq({
            method: 'PUT',
            url: '/api/projects?id=alpha-platform',
            headers: { origin: TEST_ORIGIN, host: TEST_HOST, cookie },
            body: {
              baseSha,
              dryRun: true,
              project: {
                ...initialProject,
                title: { ar: 'منصة ألفا المحدثة', en: 'Alpha Platform v2' },
              },
            },
          }),
          resPut
        );
        assert.equal(resPut.statusCode, 200);
        assert.equal(resPut.json().commitMessage, 'content(portfolio): update alpha-platform [admin]');

        // 6) DELETE alpha-platform (dryRun: true) reports orphan image deletion without committing
        const resDelDry = createMockRes();
        await projectsHandler(
          createMockReq({
            method: 'DELETE',
            url: '/api/projects?id=alpha-platform',
            headers: { origin: TEST_ORIGIN, host: TEST_HOST, cookie },
            body: { baseSha, dryRun: true },
          }),
          resDelDry
        );
        assert.equal(resDelDry.statusCode, 200);
        assert.equal(resDelDry.json().dryRun, true);
        assert.deepEqual(resDelDry.json().deletedImages, ['images/portfolio/alpha-cover.webp']);
        assert.equal(state.commitsCreated.length, 1);
      })
  );
});

test('/api/certificates handles CRUD and preserves shared SVG icons on DELETE', async () => {
  const initialCert = {
    id: 'coursera-cloud',
    group: 'courses',
    title: { ar: 'الحوسبة السحابية', en: 'Cloud Architecture' },
    issuer: { ar: 'كورسيرا', en: 'Coursera' },
    icon: 'images/coursera.svg',
    iconStyle: 'course',
    credentialUrl: 'images/certs/coursera-cloud.pdf',
  };

  const { mockFetch, state } = createGitHubApiMock({
    'data/certificates.json': JSON.stringify({ certificates: [initialCert] }, null, 4),
    'index.html': MINIMAL_INDEX_AR,
    'index-en.html': MINIMAL_INDEX_EN,
    'sw.js': MINIMAL_SW,
    'sitemap.xml': MINIMAL_SITEMAP,
  });
  const cookie = makeAuthCookie();

  await withEnv(
    {
      SESSION_SECRET: TEST_SESSION_SECRET,
      GITHUB_TOKEN: 'ghp_mock_token',
      VERCEL_ENV: 'production',
    },
    async () =>
      withMockFetch(mockFetch, async () => {
        const resGet = createMockRes();
        await certificatesHandler(
          createMockReq({ method: 'GET', headers: { cookie } }),
          resGet
        );
        assert.equal(resGet.statusCode, 200);
        const { baseSha } = resGet.json();

        // POST dryRun add new academic certificate
        const resPostDry = createMockRes();
        await certificatesHandler(
          createMockReq({
            method: 'POST',
            headers: { origin: TEST_ORIGIN, host: TEST_HOST, cookie },
            body: {
              baseSha,
              dryRun: true,
              certificate: {
                id: 'bsc-software-eng',
                group: 'academic',
                featured: true,
                title: { ar: 'بكالوريوس هندسة البرمجيات', en: 'B.Sc. in Software Engineering' },
                issuer: { ar: 'جامعة تعز', en: 'Taiz University' },
                icon: 'default-svg',
                iconStyle: 'academic',
                credentialUrl: 'https://verify.example.edu/cert/123',
              },
            },
          }),
          resPostDry
        );
        assert.equal(resPostDry.statusCode, 200);
        assert.equal(resPostDry.json().certificateCount, 2);

        const resDel = createMockRes();
        await certificatesHandler(
          createMockReq({
            method: 'DELETE',
            url: '/api/certificates?id=coursera-cloud',
            headers: { origin: TEST_ORIGIN, host: TEST_HOST, cookie },
            body: { baseSha },
          }),
          resDel
        );
        assert.equal(resDel.statusCode, 200);
        assert.deepEqual(resDel.json().deletedAssets, ['images/certs/coursera-cloud.pdf']);

        const treeEntries = state.treesCreated[0].tree;
        assert.ok(
          treeEntries.some((e) => e.path === 'images/certs/coursera-cloud.pdf' && e.sha === null)
        );
        assert.ok(!treeEntries.some((e) => e.path === 'images/coursera.svg'));
      })
  );
});

test('/api/cv handles GET metadata, PDF validation, 409 conflict, and atomic CV PDF commit', async () => {
  const existingPdf = makeValidPdfBuffer(400);
  const { mockFetch, state } = createGitHubApiMock({
    'docs/Ammar_Ali_Software_Engineer_CV.pdf': {
      content: existingPdf.toString('latin1'),
      size: existingPdf.length,
    },
    'sw.js': MINIMAL_SW,
    'sitemap.xml': MINIMAL_SITEMAP,
  });
  const cookie = makeAuthCookie();

  await withEnv(
    {
      SESSION_SECRET: TEST_SESSION_SECRET,
      GITHUB_TOKEN: 'ghp_mock_token',
      VERCEL_ENV: 'production',
    },
    async () =>
      withMockFetch(mockFetch, async () => {
        // 1) GET metadata
        const resGet = createMockRes();
        await cvHandler(createMockReq({ method: 'GET', headers: { cookie } }), resGet);
        assert.equal(resGet.statusCode, 200);
        const meta = resGet.json();
        assert.equal(meta.exists, true);
        assert.ok(meta.baseSha);

        // 2) Reject non-PDF payload -> 400
        const resBadPdf = createMockRes();
        await cvHandler(
          createMockReq({
            method: 'POST',
            headers: { origin: TEST_ORIGIN, host: TEST_HOST, cookie },
            body: {
              baseSha: meta.baseSha,
              contentBase64: Buffer.from('plain text masquerading as pdf').toString('base64'),
            },
          }),
          resBadPdf
        );
        assert.equal(resBadPdf.statusCode, 400);

        // 3) Valid PDF atomic update -> 200
        const nextPdf = makeValidPdfBuffer(512);
        const resPost = createMockRes();
        await cvHandler(
          createMockReq({
            method: 'POST',
            headers: { origin: TEST_ORIGIN, host: TEST_HOST, cookie },
            body: {
              baseSha: meta.baseSha,
              note: '2026 Q4 update',
              contentBase64: nextPdf.toString('base64'),
            },
          }),
          resPost
        );
        assert.equal(resPost.statusCode, 200);
        assert.equal(resPost.json().bytes, nextPdf.length);
        assert.equal(state.commitsCreated.length, 1);
        assert.ok(state.commitsCreated[0].message.includes('2026 Q4 update'));
      })
  );
});

// ---------------------------------------------------------------------------
// 5. Static Site, CSP, Asset Existence & Vercel Hobby Limit Integrity Tests
// ---------------------------------------------------------------------------

test('Vercel Hobby serverless function budget (<= 12 endpoints) and no stray test files in api/', () => {
  const apiDir = path.join(ROOT_DIR, 'api');
  const endpoints = fs
    .readdirSync(apiDir, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith('.js'))
    .map((d) => d.name);

  assert.ok(
    endpoints.length <= 12,
    `Vercel Hobby allows at most 12 serverless functions in api/*.js, found ${endpoints.length}`
  );
  for (const name of endpoints) {
    assert.ok(!/\.(test|spec)\.js$/i.test(name), `Test file "${name}" must not live inside api/`);
  }
});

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

test('Vercel Web Analytics module is cookie-free, host-gated, normalizes AR/EN URLs, and bypassed by sw.js', () => {
  const swSource = fs.readFileSync(path.join(ROOT_DIR, 'sw.js'), 'utf8');
  assert.ok(
    swSource.includes('url.pathname.startsWith("/_vercel/")'),
    'sw.js must bypass /_vercel/ routes so Edge analytics scripts are never cached by SW'
  );

  const adminHtml = fs.readFileSync(path.join(ROOT_DIR, 'admin.html'), 'utf8');
  assert.ok(
    !adminHtml.includes('_vercel/insights') && !adminHtml.includes('js/main.js'),
    'admin.html must never load visitor analytics'
  );

  const mainJs = fs.readFileSync(path.join(ROOT_DIR, 'js/main.js'), 'utf8');
  for (const requiredEvent of [
    'cv_download',
    'project_preview',
    'project_repo',
    'case_study_open',
    'contact_submit',
    'contact_channel_click',
    'language_switch',
  ]) {
    assert.ok(mainJs.includes(`'${requiredEvent}'`), `Missing analytics event "${requiredEvent}" in js/main.js`);
  }

  // Extract PortfolioAnalytics block and verify runtime behavior in an isolated VM
  const startMarker = '// ===== Cookie-Free Vercel Web Analytics';
  const endMarker = 'window.PortfolioAnalytics = PortfolioAnalytics;';
  const startIdx = mainJs.indexOf(startMarker);
  const endIdx = mainJs.indexOf(endMarker);
  assert.ok(startIdx !== -1 && endIdx > startIdx, 'Could not locate PortfolioAnalytics block in js/main.js');
  const analyticsSnippet = mainJs.slice(startIdx, endIdx + endMarker.length);

  function evalAnalytics({ hostname, protocol = 'https:', lang = 'ar', vaDisable = null }) {
    const appendedScripts = [];
    const windowObj = {
      location: {
        hostname,
        protocol,
        origin: `${protocol}//${hostname}`,
      },
      requestIdleCallback: (cb) => cb(),
      addEventListener: () => {},
    };
    const documentObj = {
      readyState: 'complete',
      documentElement: { lang },
      head: {
        querySelector: () => null,
        appendChild: (el) => appendedScripts.push(el),
      },
      createElement: (tag) => ({ tagName: tag, dataset: {} }),
    };
    const localStorageObj = {
      getItem: (k) => (k === 'va-disable' ? vaDisable : null),
    };

    const ctx = vm.createContext({
      window: windowObj,
      document: documentObj,
      localStorage: localStorageObj,
      URL,
      setTimeout: (cb) => cb(),
    });
    vm.runInContext(analyticsSnippet, ctx);
    return { windowObj, appendedScripts, api: windowObj.PortfolioAnalytics };
  }

  // 1) Skips script injection on GitHub Pages mirror and localhost (prevents 404 console errors)
  const ghRun = evalAnalytics({ hostname: 'ammar-1993.github.io' });
  assert.equal(ghRun.appendedScripts.length, 0);
  assert.equal(ghRun.windowObj.va, undefined);

  const localRun = evalAnalytics({ hostname: 'localhost', protocol: 'http:' });
  assert.equal(localRun.appendedScripts.length, 0);

  // 2) Activates cleanly on Vercel domain, normalizes /index.html -> /, drops /admin.html, and formats events
  const vercelRun = evalAnalytics({ hostname: 'ammar1993.vercel.app', lang: 'ar' });
  assert.equal(vercelRun.appendedScripts.length, 1);
  assert.equal(vercelRun.appendedScripts[0].src, '/_vercel/insights/script.js');
  assert.equal(vercelRun.appendedScripts[0].defer, true);

  assert.ok(Array.isArray(vercelRun.windowObj.vaq));
  assert.equal(vercelRun.windowObj.vaq[0][0], 'beforeSend');
  const beforeSendFn = vercelRun.windowObj.vaq[0][1];

  const normalizedAr = beforeSendFn({
    type: 'pageview',
    url: 'https://ammar1993.vercel.app/index.html?token=secret123#portfolio',
  });
  assert.equal(normalizedAr.url, 'https://ammar1993.vercel.app/');

  const keptEn = beforeSendFn({
    type: 'pageview',
    url: 'https://ammar1993.vercel.app/index-en.html#contact',
  });
  assert.equal(keptEn.url, 'https://ammar1993.vercel.app/index-en.html');

  assert.equal(
    beforeSendFn({ type: 'pageview', url: 'https://ammar1993.vercel.app/admin.html' }),
    null
  );

  // 3) Custom event payload caps properties at 2 flat keys and matches @vercel/analytics schema
  vercelRun.api.track('project_preview', {
    project: 'safe-comply',
    lang: 'ar',
    extraIgnoredProp: 'dropped',
  });
  const lastQueued = Array.from(vercelRun.windowObj.vaq[vercelRun.windowObj.vaq.length - 1]);
  assert.equal(lastQueued[0], 'event');
  assert.deepEqual(JSON.parse(JSON.stringify(lastQueued[1])), {
    name: 'project_preview',
    data: { project: 'safe-comply', lang: 'ar' },
  });

  // 4) Honors localStorage opt-out flag (va-disable = "1")
  const optOutRun = evalAnalytics({ hostname: 'ammar1993.vercel.app', vaDisable: '1' });
  const optOutBeforeSend = optOutRun.windowObj.vaq[0][1];
  assert.equal(
    optOutBeforeSend({ type: 'pageview', url: 'https://ammar1993.vercel.app/' }),
    null
  );
});

test('Phase 1 security hardening: CSP/HSTS headers, /api/auth 429 lockout, x-real-ip precedence, /api/cv lock, and GitHub 504 timeout', async () => {
  // 1) Verify strict HTTP security headers in vercel.json
  const vercelConfig = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'vercel.json'), 'utf8'));
  const globalBlock = vercelConfig.headers.find((h) => h.source === '/(.*)');
  assert.ok(globalBlock, 'Expected global /(.*) headers block in vercel.json');
  const headerMap = new Map(globalBlock.headers.map((h) => [h.key.toLowerCase(), h.value]));

  const csp = headerMap.get('content-security-policy') || '';
  assert.ok(csp.includes("script-src 'self'"), 'CSP must enforce script-src \'self\'');
  assert.ok(csp.includes("frame-ancestors 'none'"), 'CSP must enforce frame-ancestors \'none\'');
  assert.ok(csp.includes("object-src 'none'"), 'CSP must enforce object-src \'none\' on HTML');
  assert.ok(
    (headerMap.get('strict-transport-security') || '').includes('max-age=31536000'),
    'Missing HSTS header in vercel.json'
  );
  assert.ok(
    (headerMap.get('permissions-policy') || '').includes('camera=()'),
    'Missing Permissions-Policy header in vercel.json'
  );

  const pdfBlock = vercelConfig.headers.find((h) => h.source === '/(.*\\.pdf)');
  assert.ok(pdfBlock, 'Expected /(.*\\.pdf) CSP override block so browser PDF viewers work');

  // 2) Verify getClientIp prioritizes x-real-ip over spoofed x-forwarded-for
  const spoofedReq = createMockReq({
    headers: {
      'x-real-ip': '198.51.100.77',
      'x-forwarded-for': '203.0.113.1, 198.51.100.77',
    },
  });
  assert.equal(getClientIp(spoofedReq), '198.51.100.77');
  const fallbackXffReq = createMockReq({
    headers: { 'x-forwarded-for': '203.0.113.55, 10.0.0.1' },
  });
  assert.equal(getClientIp(fallbackXffReq), '203.0.113.55');

  // 3) Verify /api/auth failed-login rate limiting (5 failed attempts -> 6th returns 429 + Retry-After)
  authHandler._resetRateLimit();
  await withEnv(
    {
      SESSION_SECRET: TEST_SESSION_SECRET,
      ADMIN_PASSWORD_HASH: TEST_STORED_HASH,
      VERCEL_ENV: 'production',
    },
    async () => {
      for (let attempt = 1; attempt <= 5; attempt++) {
        const r = createMockRes();
        await authHandler(
          createMockReq({
            method: 'POST',
            headers: {
              origin: TEST_ORIGIN,
              host: TEST_HOST,
              'x-real-ip': '198.51.100.200',
              'x-forwarded-for': `203.0.113.${attempt}`,
            },
            body: { password: 'wrong-password' },
          }),
          r
        );
        assert.equal(r.statusCode, 401, `Expected 401 on failed attempt ${attempt}`);
      }

      const res429 = createMockRes();
      await authHandler(
        createMockReq({
          method: 'POST',
          headers: {
            origin: TEST_ORIGIN,
            host: TEST_HOST,
            'x-real-ip': '198.51.100.200',
            'x-forwarded-for': '203.0.113.250',
          },
          body: { password: TEST_PASSWORD },
        }),
        res429
      );
      assert.equal(res429.statusCode, 429);
      assert.ok(Number(res429.getHeader('retry-after')) > 0);
    }
  );
  authHandler._resetRateLimit();

  // 4) Verify /api/cv rejects empty/missing baseSha with 409 BASE_SHA_CONFLICT when CV exists
  const existingPdf = makeValidPdfBuffer(400);
  const { mockFetch } = createGitHubApiMock({
    'docs/Ammar_Ali_Software_Engineer_CV.pdf': {
      content: existingPdf.toString('latin1'),
      size: existingPdf.length,
    },
    'sw.js': MINIMAL_SW,
    'sitemap.xml': MINIMAL_SITEMAP,
  });
  const cookie = makeAuthCookie();

  await withEnv(
    {
      SESSION_SECRET: TEST_SESSION_SECRET,
      GITHUB_TOKEN: 'ghp_mock_token',
      VERCEL_ENV: 'production',
    },
    async () =>
      withMockFetch(mockFetch, async () => {
        const resMissingSha = createMockRes();
        await cvHandler(
          createMockReq({
            method: 'POST',
            headers: { origin: TEST_ORIGIN, host: TEST_HOST, cookie },
            body: {
              baseSha: '',
              contentBase64: makeValidPdfBuffer(512).toString('base64'),
            },
          }),
          resMissingSha
        );
        assert.equal(resMissingSha.statusCode, 409);
        assert.equal(resMissingSha.json().code, 'BASE_SHA_CONFLICT');
        assert.ok(resMissingSha.json().currentBaseSha);
      })
  );

  // 5) Verify githubRequest maps TimeoutError / AbortError to 504 GITHUB_TIMEOUT
  await withMockFetch(
    async () => {
      const timeoutErr = new Error('The operation was aborted due to timeout');
      timeoutErr.name = 'TimeoutError';
      throw timeoutErr;
    },
    async () => {
      await assert.rejects(
        () => githubRequest('/repos/Ammar-1993/portfolio', { token: 'ghp_mock_token' }),
        (err) =>
          err instanceof GitHubError &&
          err.status === 504 &&
          err.code === 'GITHUB_TIMEOUT'
      );
    }
  );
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
