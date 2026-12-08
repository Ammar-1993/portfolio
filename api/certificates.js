'use strict';

const {
  isSafeCertAssetPath,
  validateCertificate,
  injectCertificatesSection,
  serializeCertificatesJson,
  collectReferencedCertAssets,
  findOrphanCertAssets,
} = require('../lib/certificates-builder');
const { bumpSwVersion, updateSitemapLastmod } = require('../lib/portfolio-builder');
const { sendJson, readJsonBody, requireAuth } = require('./_lib/auth');
const { GitHubError, getBranchHead, getFile, createBlob, commitAtomicChanges } = require('./_lib/github');

const SHA1_RE = /^[a-f0-9]{40}$/i;
const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function getQueryId(req) {
  if (req.query && typeof req.query.id === 'string') {
    return req.query.id.trim();
  }
  try {
    const url = new URL(req.url || '/', 'https://localhost');
    return (url.searchParams.get('id') || '').trim();
  } catch (_) {
    return '';
  }
}

function validateUploadedBlobs(rawBlobs, allowedPathsSet) {
  if (rawBlobs === undefined || rawBlobs === null) return { valid: true, blobs: [] };
  if (!Array.isArray(rawBlobs)) {
    return { valid: false, error: 'uploadedBlobs must be an array' };
  }
  const seen = new Set();
  const blobs = [];
  for (const item of rawBlobs) {
    if (!item || typeof item !== 'object') {
      return { valid: false, error: 'Invalid uploadedBlobs entry' };
    }
    const path = typeof item.path === 'string' ? item.path.trim() : '';
    const sha = typeof item.sha === 'string' ? item.sha.trim() : '';
    if (!isSafeCertAssetPath(path) || !SHA1_RE.test(sha)) {
      return { valid: false, error: 'Invalid uploadedBlobs path or sha' };
    }
    if (allowedPathsSet && !allowedPathsSet.has(path)) {
      return { valid: false, error: `Uploaded asset "${path}" is not referenced by the certificate` };
    }
    if (!seen.has(path)) {
      seen.add(path);
      blobs.push({ path, sha });
    }
  }
  return { valid: true, blobs };
}

function applyOperation({ method, req, body, currentCertificates }) {
  const existingIds = currentCertificates.map((c) => c.id);

  if (method === 'POST') {
    const check = validateCertificate(body.certificate, { existingIds, mode: 'create' });
    if (!check.valid) {
      return { errorStatus: 400, error: check.errors.join(' | '), errors: check.errors };
    }
    const position = body.position === 'bottom' ? 'bottom' : 'top';
    const nextCertificates =
      position === 'bottom'
        ? [...currentCertificates, check.certificate]
        : [check.certificate, ...currentCertificates];
    const blobCheck = validateUploadedBlobs(body.uploadedBlobs, collectReferencedCertAssets(check.certificate));
    if (!blobCheck.valid) {
      return { errorStatus: 400, error: blobCheck.error };
    }
    return {
      nextCertificates,
      deleteOrphans: false,
      uploadedBlobs: blobCheck.blobs,
      commitMessage: `content(certificates): add ${check.certificate.id} [admin]`,
    };
  }

  if (method === 'PUT') {
    const id = getQueryId(req);
    const idx = currentCertificates.findIndex((c) => c.id === id);
    if (!id || idx === -1) {
      return { errorStatus: 404, error: 'الشهادة المطلوب تعديلها غير موجودة' };
    }
    const check = validateCertificate(body.certificate, { existingIds, mode: 'edit', currentId: id });
    if (!check.valid) {
      return { errorStatus: 400, error: check.errors.join(' | '), errors: check.errors };
    }
    const nextCertificates = [...currentCertificates];
    nextCertificates[idx] = check.certificate;
    const blobCheck = validateUploadedBlobs(body.uploadedBlobs, collectReferencedCertAssets(check.certificate));
    if (!blobCheck.valid) {
      return { errorStatus: 400, error: blobCheck.error };
    }
    return {
      nextCertificates,
      deleteOrphans: Boolean(body.deleteOrphanAssets),
      uploadedBlobs: blobCheck.blobs,
      commitMessage: `content(certificates): update ${id} [admin]`,
    };
  }

  if (method === 'DELETE') {
    const id = getQueryId(req);
    const idx = currentCertificates.findIndex((c) => c.id === id);
    if (!id || idx === -1) {
      return { errorStatus: 404, error: 'الشهادة المطلوب حذفها غير موجودة' };
    }
    const nextCertificates = currentCertificates.filter((c) => c.id !== id);
    return {
      nextCertificates,
      deleteOrphans: body.deleteOrphanAssets !== false,
      uploadedBlobs: [],
      commitMessage: `content(certificates): delete ${id} [admin]`,
    };
  }

  if (method === 'PATCH') {
    const order = body.order;
    if (!Array.isArray(order) || order.length !== currentCertificates.length) {
      return { errorStatus: 400, error: 'قائمة الترتيب يجب أن تطابق عدد الشهادات الحالية بالكامل' };
    }
    const byId = new Map(currentCertificates.map((c) => [c.id, c]));
    const seen = new Set();
    const nextCertificates = [];
    for (const rawId of order) {
      const id = typeof rawId === 'string' ? rawId.trim() : '';
      if (!byId.has(id) || seen.has(id)) {
        return { errorStatus: 400, error: 'قائمة الترتيب تحتوي على معرّفات غير صالحة أو مكررة' };
      }
      seen.add(id);
      nextCertificates.push(byId.get(id));
    }
    return {
      nextCertificates,
      deleteOrphans: false,
      uploadedBlobs: [],
      commitMessage: 'content(certificates): reorder certificates [admin]',
    };
  }

  return { errorStatus: 405, error: 'Method Not Allowed' };
}

module.exports = async (req, res) => {
  const method = (req.method || 'GET').toUpperCase();

  if (method === 'GET') {
    const auth = requireAuth(req, res, { checkOrigin: false });
    if (!auth.ok) return;

    try {
      const head = await getBranchHead();
      const certsFile = await getFile('data/certificates.json', head.commitSha);
      const parsed = JSON.parse(certsFile.content);
      return sendJson(res, 200, {
        certificates: parsed.certificates || [],
        baseSha: certsFile.sha,
        headSha: head.commitSha,
        branch: head.branch,
      });
    } catch (err) {
      if (err instanceof GitHubError) {
        return sendJson(res, err.status, { error: err.message, code: err.code });
      }
      return sendJson(res, 500, { error: 'تعذر جلب قائمة الشهادات من GitHub' });
    }
  }

  if (!MUTATION_METHODS.has(method)) {
    res.setHeader('Allow', 'GET, POST, PUT, PATCH, DELETE');
    return sendJson(res, 405, { error: 'Method Not Allowed' });
  }

  const auth = requireAuth(req, res, { checkOrigin: true });
  if (!auth.ok) return;

  let body;
  try {
    body = await readJsonBody(req, 256 * 1024);
  } catch (err) {
    return sendJson(res, err.status || 400, { error: err.message });
  }

  const baseSha = typeof body.baseSha === 'string' ? body.baseSha.trim() : '';
  if (!SHA1_RE.test(baseSha)) {
    return sendJson(res, 400, { error: 'بصمة التزامن (baseSha) مفقودة أو غير صالحة' });
  }

  const dryRun = Boolean(body.dryRun);

  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const head = await getBranchHead();
      const [certsFile, indexArFile, indexEnFile, swFile, sitemapFile] = await Promise.all([
        getFile('data/certificates.json', head.commitSha),
        getFile('index.html', head.commitSha),
        getFile('index-en.html', head.commitSha),
        getFile('sw.js', head.commitSha),
        getFile('sitemap.xml', head.commitSha),
      ]);

      if (certsFile.sha !== baseSha) {
        return sendJson(res, 409, {
          error: 'تم تعديل قائمة الشهادات من مكان آخر منذ فتح الصفحة. يرجى تحديث البيانات والمحاولة مجدداً.',
          code: 'BASE_SHA_CONFLICT',
          currentBaseSha: certsFile.sha,
        });
      }

      const currentData = JSON.parse(certsFile.content);
      const currentCertificates = Array.isArray(currentData.certificates) ? currentData.certificates : [];
      const result = applyOperation({ method, req, body, currentCertificates });

      if (result.errorStatus) {
        return sendJson(res, result.errorStatus, {
          error: result.error,
          ...(result.errors ? { errors: result.errors } : {}),
        });
      }

      const nextData = { ...currentData, certificates: result.nextCertificates };
      const nextJsonStr = serializeCertificatesJson(nextData);
      const nextIndexAr = injectCertificatesSection(indexArFile.content, result.nextCertificates, 'ar');
      const nextIndexEn = injectCertificatesSection(indexEnFile.content, result.nextCertificates, 'en');
      const nextSw = bumpSwVersion(swFile.content);
      const nextSitemap = updateSitemapLastmod(sitemapFile.content);
      const orphanAssets = result.deleteOrphans
        ? findOrphanCertAssets(currentCertificates, result.nextCertificates)
        : [];

      if (dryRun) {
        return sendJson(res, 200, {
          dryRun: true,
          commitMessage: result.commitMessage,
          certificateCount: result.nextCertificates.length,
          addedAssets: result.uploadedBlobs.map((b) => b.path),
          deletedAssets: orphanAssets,
          updatedFiles: ['data/certificates.json', 'index.html', 'index-en.html', 'sw.js', 'sitemap.xml'],
        });
      }

      const [jsonBlob, arBlob, enBlob, swBlob, sitemapBlob] = await Promise.all([
        createBlob(nextJsonStr, 'utf-8'),
        createBlob(nextIndexAr, 'utf-8'),
        createBlob(nextIndexEn, 'utf-8'),
        createBlob(nextSw, 'utf-8'),
        createBlob(nextSitemap, 'utf-8'),
      ]);

      const treeEntries = [
        { path: 'data/certificates.json', mode: '100644', type: 'blob', sha: jsonBlob.sha },
        { path: 'index.html', mode: '100644', type: 'blob', sha: arBlob.sha },
        { path: 'index-en.html', mode: '100644', type: 'blob', sha: enBlob.sha },
        { path: 'sw.js', mode: '100644', type: 'blob', sha: swBlob.sha },
        { path: 'sitemap.xml', mode: '100644', type: 'blob', sha: sitemapBlob.sha },
        ...result.uploadedBlobs.map((b) => ({
          path: b.path,
          mode: '100644',
          type: 'blob',
          sha: b.sha,
        })),
        ...orphanAssets.map((assetPath) => ({
          path: assetPath,
          mode: '100644',
          type: 'blob',
          sha: null,
        })),
      ];

      try {
        const committed = await commitAtomicChanges({
          baseTreeSha: head.treeSha,
          parentCommitSha: head.commitSha,
          entries: treeEntries,
          message: result.commitMessage,
        });

        return sendJson(res, 200, {
          ok: true,
          commitSha: committed.commitSha,
          commitUrl: committed.commitUrl,
          branch: committed.branch,
          baseSha: jsonBlob.sha,
          certificates: result.nextCertificates,
          deletedAssets: orphanAssets,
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
    return sendJson(res, 500, { error: err.message || 'حدث خطأ غير متوقع أثناء حفظ الشهادات' });
  }
};
