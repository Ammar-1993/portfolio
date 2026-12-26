'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  COOKIE_NAME,
  createSessionToken,
  verifySessionToken,
  verifyPassword,
} = require('../api/_lib/auth');
const authHandler = require('../api/auth');
const contactHandler = require('../api/contact');
const uploadImageHandler = require('../api/upload-image');

const {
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
  makeValidWebpBuffer,
  makeValidPdfBuffer,
  createGitHubApiMock,
} = require('./helpers');

// ---------------------------------------------------------------------------
// Serverless API Tests — Auth, Contact & Upload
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
