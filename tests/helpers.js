'use strict';

const path = require('node:path');
const crypto = require('node:crypto');

const ROOT_DIR = path.resolve(__dirname, '..');

const { COOKIE_NAME, createSessionToken } = require('../api/_lib/auth');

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

module.exports = {
  ROOT_DIR,
  TEST_SESSION_SECRET,
  TEST_ORIGIN,
  TEST_HOST,
  TEST_PASSWORD,
  TEST_SALT_HEX,
  TEST_HASH_HEX,
  TEST_STORED_HASH,
  makeAuthCookie,
  createMockReq,
  createMockRes,
  withEnv,
  withMockFetch,
  makeValidWebpBuffer,
  makeValidPdfBuffer,
  createGitHubApiMock,
  MINIMAL_INDEX_AR,
  MINIMAL_INDEX_EN,
  MINIMAL_SW,
  MINIMAL_SITEMAP,
};
