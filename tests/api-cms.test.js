'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const projectsHandler = require('../api/projects');
const certificatesHandler = require('../api/certificates');
const cvHandler = require('../api/cv');

const {
  TEST_SESSION_SECRET,
  TEST_ORIGIN,
  TEST_HOST,
  makeAuthCookie,
  createMockReq,
  createMockRes,
  withEnv,
  withMockFetch,
  makeValidPdfBuffer,
  createGitHubApiMock,
  MINIMAL_INDEX_AR,
  MINIMAL_INDEX_EN,
  MINIMAL_SW,
  MINIMAL_SITEMAP,
} = require('./helpers');

// ---------------------------------------------------------------------------
// Serverless API Tests — Projects, Certificates & CV CMS
// ---------------------------------------------------------------------------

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
