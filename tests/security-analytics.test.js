'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const { getClientIp } = require('../api/_lib/auth');
const { GitHubError, githubRequest } = require('../api/_lib/github');
const authHandler = require('../api/auth');
const cvHandler = require('../api/cv');

const {
  ROOT_DIR,
  TEST_SESSION_SECRET,
  TEST_ORIGIN,
  TEST_HOST,
  TEST_PASSWORD,
  TEST_STORED_HASH,
  makeAuthCookie,
  createMockReq,
  createMockRes,
  withEnv,
  withMockFetch,
  makeValidPdfBuffer,
  createGitHubApiMock,
  MINIMAL_SW,
  MINIMAL_SITEMAP,
} = require('./helpers');

// ---------------------------------------------------------------------------
// Security Hardening, Vercel Limits & Analytics Integrity Tests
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
