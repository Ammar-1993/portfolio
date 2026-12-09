'use strict';

const { bumpSwVersion, updateSitemapLastmod } = require('../lib/portfolio-builder');
const { sendJson, readJsonBody, requireAuth } = require('./_lib/auth');
const {
  GitHubError,
  getBranchHead,
  getFile,
  getDirectoryEntryMeta,
  getLatestFileCommit,
  createBlob,
  commitAtomicChanges,
} = require('./_lib/github');

const CV_DIR = 'docs';
const CV_FILENAME = 'Ammar_Ali_Software_Engineer_CV.pdf';
const CV_PATH = `${CV_DIR}/${CV_FILENAME}`;
const SHA1_RE = /^[a-f0-9]{40}$/i;
const BASE64_DATA_RE = /^[A-Za-z0-9+/]+={0,2}$/;
const MAX_CV_BYTES = 3 * 1024 * 1024; // 3 MB raw PDF (~4.0 MB base64 JSON, safely below Vercel 4.5 MB limit)
const MAX_REQUEST_BYTES = Math.ceil(4.3 * 1024 * 1024);

function isValidPdfBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 256 || buf.length > MAX_CV_BYTES) {
    return false;
  }
  return (
    buf.subarray(0, 5).toString('ascii') === '%PDF-' &&
    buf.includes(Buffer.from('%%EOF', 'ascii'))
  );
}

function sanitizeCommitNote(note) {
  if (typeof note !== 'string') return '';
  return note
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 72);
}

module.exports = async (req, res) => {
  const method = (req.method || 'GET').toUpperCase();

  if (method === 'GET') {
    const auth = requireAuth(req, res, { checkOrigin: false });
    if (!auth.ok) return;

    try {
      const head = await getBranchHead();
      const [meta, latestCommit] = await Promise.all([
        getDirectoryEntryMeta(CV_DIR, CV_FILENAME, head.commitSha),
        getLatestFileCommit(CV_PATH, head.branch),
      ]);

      return sendJson(res, 200, {
        path: CV_PATH,
        filename: CV_FILENAME,
        exists: meta.exists,
        baseSha: meta.sha || '',
        bytes: meta.size || 0,
        htmlUrl: meta.htmlUrl || null,
        branch: head.branch,
        headSha: head.commitSha,
        maxBytes: MAX_CV_BYTES,
        latestCommit,
      });
    } catch (err) {
      if (err instanceof GitHubError) {
        return sendJson(res, err.status, { error: err.message, code: err.code });
      }
      return sendJson(res, 500, { error: 'تعذر جلب بيانات ملف السيرة الذاتية من GitHub' });
    }
  }

  if (method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }

  const auth = requireAuth(req, res, { checkOrigin: true });
  if (!auth.ok) return;

  let body;
  try {
    body = await readJsonBody(req, MAX_REQUEST_BYTES);
  } catch (err) {
    return sendJson(res, err.status || 400, { error: err.message });
  }

  const baseSha = typeof body.baseSha === 'string' ? body.baseSha.trim() : '';
  if (baseSha && !SHA1_RE.test(baseSha)) {
    return sendJson(res, 400, { error: 'بصمة التزامن (baseSha) غير صالحة' });
  }

  if (typeof body.contentBase64 !== 'string' || !body.contentBase64.trim()) {
    return sendJson(res, 400, { error: 'بيانات ملف السيرة الذاتية PDF مفقودة' });
  }

  const cleanBase64 = body.contentBase64
    .trim()
    .replace(/^data:application\/pdf;base64,/i, '')
    .replace(/\s+/g, '');

  if (!cleanBase64 || !BASE64_DATA_RE.test(cleanBase64)) {
    return sendJson(res, 400, { error: 'ترميز Base64 لملف PDF غير صالح' });
  }

  const pdfBuf = Buffer.from(cleanBase64, 'base64');
  if (pdfBuf.length > MAX_CV_BYTES) {
    return sendJson(res, 400, { error: 'حجم ملف السيرة الذاتية يتجاوز الحد الأقصى المسموح به (3 MB)' });
  }
  if (!isValidPdfBuffer(pdfBuf)) {
    return sendJson(res, 400, { error: 'الملف المرفوع ليس مستند PDF صالحاً ومكتملاً (%PDF- ... %%EOF)' });
  }

  const dryRun = Boolean(body.dryRun);
  const note = sanitizeCommitNote(body.note);
  const commitMessage = note
    ? `content(cv): update ${CV_FILENAME} — ${note} [admin]`
    : `content(cv): update ${CV_FILENAME} [admin]`;

  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const head = await getBranchHead();
      const [meta, swFile, sitemapFile] = await Promise.all([
        getDirectoryEntryMeta(CV_DIR, CV_FILENAME, head.commitSha),
        getFile('sw.js', head.commitSha),
        getFile('sitemap.xml', head.commitSha),
      ]);

      if (meta.exists && (!baseSha || meta.sha !== baseSha)) {
        return sendJson(res, 409, {
          error: 'تم تحديث ملف السيرة الذاتية من مكان آخر منذ فتح الصفحة. يرجى تحديث البيانات والمحاولة مجدداً.',
          code: 'BASE_SHA_CONFLICT',
          currentBaseSha: meta.sha,
        });
      }

      if (dryRun) {
        return sendJson(res, 200, {
          dryRun: true,
          commitMessage,
          path: CV_PATH,
          previousBytes: meta.size || 0,
          newBytes: pdfBuf.length,
          updatedFiles: [CV_PATH, 'sw.js', 'sitemap.xml'],
        });
      }

      const nextSw = bumpSwVersion(swFile.content);
      const nextSitemap = updateSitemapLastmod(sitemapFile.content);

      const [cvBlob, swBlob, sitemapBlob] = await Promise.all([
        createBlob(pdfBuf.toString('base64'), 'base64'),
        createBlob(nextSw, 'utf-8'),
        createBlob(nextSitemap, 'utf-8'),
      ]);

      const treeEntries = [
        { path: CV_PATH, mode: '100644', type: 'blob', sha: cvBlob.sha },
        { path: 'sw.js', mode: '100644', type: 'blob', sha: swBlob.sha },
        { path: 'sitemap.xml', mode: '100644', type: 'blob', sha: sitemapBlob.sha },
      ];

      try {
        const committed = await commitAtomicChanges({
          baseTreeSha: head.treeSha,
          parentCommitSha: head.commitSha,
          entries: treeEntries,
          message: commitMessage,
        });

        return sendJson(res, 200, {
          ok: true,
          path: CV_PATH,
          bytes: pdfBuf.length,
          baseSha: cvBlob.sha,
          commitSha: committed.commitSha,
          commitUrl: committed.commitUrl,
          branch: committed.branch,
          latestCommit: {
            sha: committed.commitSha,
            shortSha: committed.commitSha.slice(0, 7),
            message: commitMessage,
            date: new Date().toISOString(),
            htmlUrl: committed.commitUrl,
          },
        });
      } catch (err) {
        if (err instanceof GitHubError && err.code === 'REF_CONFLICT' && attempt === 0) {
          continue;
        }
        throw err;
      }
    }
  } catch (err) {
    if (err instanceof GitHubError) {
      return sendJson(res, err.status, { error: err.message, code: err.code });
    }
    return sendJson(res, 500, { error: err.message || 'حدث خطأ غير متوقع أثناء تحديث ملف السيرة الذاتية' });
  }
};
