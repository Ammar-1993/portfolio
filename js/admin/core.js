'use strict';

(() => {
  const app = (window.__AdminApp = window.__AdminApp || {});

  const constants = {
    MAX_GALLERY_IMAGES: 15,
    MAX_IMAGE_WIDTH: 1600,
    MAX_IMAGE_BYTES: 1572864, // 1.5 MB
    MAX_TECH_STACK: 12,
    MAX_TECH_TAG_LEN: 40,
    CARD_VISIBLE_TECH_LIMIT: 4,
    MAX_CASE_TEXT_LEN: 800,
    MAX_CASE_HIGHLIGHTS: 8,
    MAX_CASE_HIGHLIGHT_LEN: 220,
    MAX_CERT_GALLERY: 20,
    MAX_CERT_PDF_BYTES: 2621440, // 2.5 MB
    MAX_CV_PDF_BYTES: 3 * 1024 * 1024, // 3 MB
    SLUG_RE: /^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$/,
  };

  const state = {
    authenticated: false,
    activeTab: 'projects',
    branch: 'main',
    webpSupported: true,
    busy: false,
    tempCounter: 0,
  };

  const shellDom = {
    ghPagesWarning: document.getElementById('gh-pages-warning'),
    toastRegion: document.getElementById('toast-region'),
    branchBadge: document.getElementById('branch-badge'),
    btnBackup: document.getElementById('btn-backup'),
    themeToggle: document.getElementById('theme-toggle'),
    btnLogout: document.getElementById('btn-logout'),

    adminTabs: document.getElementById('admin-tabs'),
    tabBtnProjects: document.getElementById('tab-btn-projects'),
    tabBtnCerts: document.getElementById('tab-btn-certs'),
    tabBtnCv: document.getElementById('tab-btn-cv'),
    tabCountProjects: document.getElementById('tab-count-projects'),
    tabCountCerts: document.getElementById('tab-count-certs'),

    loginView: document.getElementById('login-view'),
    loginForm: document.getElementById('login-form'),
    loginPassword: document.getElementById('login-password'),
    btnTogglePw: document.getElementById('btn-toggle-pw'),
    loginError: document.getElementById('login-error'),
    btnLogin: document.getElementById('btn-login'),
  };

  const logoutCleanups = [];

  function registerLogoutCleanup(fn) {
    if (typeof fn === 'function') {
      logoutCleanups.push(fn);
    }
  }

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function slugify(text) {
    return String(text || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 78);
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function isSafePreviewUrl(url) {
    const s = String(url || '').trim();
    if (!s) return true;
    if (/[\s\u0000-\u001F\u007F]/.test(s)) return false;
    try {
      const parsed = new URL(s);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch (_) {
      return false;
    }
  }

  function showToast(message, type = 'info') {
    if (!shellDom.toastRegion) return;
    const el = document.createElement('div');
    el.className = `toast alert-${type}`;
    el.textContent = message;
    shellDom.toastRegion.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 5000);
  }

  function setSectionBanner(bannerEl, type, message, actionNode = null) {
    if (!bannerEl) return;
    bannerEl.className = `alert alert-${type} alert-row`;
    bannerEl.textContent = '';
    const span = document.createElement('span');
    span.textContent = message;
    bannerEl.appendChild(span);
    if (actionNode) {
      bannerEl.appendChild(actionNode);
    }
    bannerEl.hidden = false;
  }

  function clearSectionBanner(bannerEl) {
    if (!bannerEl) return;
    bannerEl.hidden = true;
    bannerEl.textContent = '';
  }

  function checkWebpEncodingSupport() {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      canvas.width = 2;
      canvas.height = 2;
      if (typeof canvas.toBlob !== 'function') {
        resolve(false);
        return;
      }
      canvas.toBlob(
        (blob) => {
          resolve(Boolean(blob && blob.type === 'image/webp'));
        },
        'image/webp',
        0.8
      );
    });
  }

  async function decodeImage(file) {
    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(file);
        return {
          width: bitmap.width,
          height: bitmap.height,
          drawTo: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
          cleanup: () => bitmap.close(),
        };
      } catch (_) {
        // Fallback below
      }
    }
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        resolve({
          width: img.naturalWidth,
          height: img.naturalHeight,
          drawTo: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
          cleanup: () => URL.revokeObjectURL(url),
        });
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('تعذر قراءة ملف الصورة المحدد'));
      };
      img.src = url;
    });
  }

  function canvasToWebpBlob(canvas, quality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.type !== 'image/webp') {
            reject(new Error('المتصفح لم ينتج صورة WebP. يرجى استخدام Chrome أو Edge.'));
            return;
          }
          resolve(blob);
        },
        'image/webp',
        quality
      );
    });
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const str = String(reader.result || '');
        const comma = str.indexOf(',');
        resolve(comma === -1 ? str : str.slice(comma + 1));
      };
      reader.onerror = () => reject(new Error('تعذر قراءة بيانات الملف'));
      reader.readAsDataURL(blob);
    });
  }

  function nextFilename(slug, ext = 'webp') {
    state.tempCounter += 1;
    const base = slugify(slug) || 'item';
    const stamp = Date.now().toString(36);
    return `${base.slice(0, 60)}-${stamp}-${state.tempCounter}.${ext}`;
  }

  async function compressImageToWebp(file, slugHint, dirPrefix = 'images/portfolio') {
    if (!state.webpSupported) {
      throw new Error('متصفحك لا يدعم ضغط WebP. يرجى استخدام Chrome أو Edge.');
    }
    if (!file || !String(file.type || '').startsWith('image/')) {
      throw new Error(`الملف "${file ? file.name : ''}" ليس صورة صالحة`);
    }

    const decoded = await decodeImage(file);
    try {
      let targetW = decoded.width;
      let targetH = decoded.height;
      if (targetW > constants.MAX_IMAGE_WIDTH || targetH > constants.MAX_IMAGE_WIDTH) {
        const ratio = Math.min(
          constants.MAX_IMAGE_WIDTH / targetW,
          constants.MAX_IMAGE_WIDTH / targetH
        );
        targetW = Math.max(1, Math.round(targetW * ratio));
        targetH = Math.max(1, Math.round(targetH * ratio));
      }

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      decoded.drawTo(ctx, targetW, targetH);

      let blob = null;
      for (const q of [0.82, 0.72, 0.62, 0.52]) {
        blob = await canvasToWebpBlob(canvas, q);
        if (blob.size <= constants.MAX_IMAGE_BYTES) break;
      }

      if (!blob || blob.size > constants.MAX_IMAGE_BYTES) {
        throw new Error(`حجم الصورة "${file.name}" لا يزال أكبر من 1.5 MB بعد الضغط`);
      }

      const base64 = await blobToBase64(blob);
      const filename = nextFilename(slugHint, 'webp');
      return {
        isNew: true,
        isPdf: false,
        filename,
        src: `${dirPrefix}/${filename}`,
        objectUrl: URL.createObjectURL(blob),
        base64,
        bytes: blob.size,
        origBytes: file.size,
        width: targetW,
        height: targetH,
        uploadedSha: null,
        altAr: '',
        altEn: '',
      };
    } finally {
      decoded.cleanup();
    }
  }

  async function validateAndReadPdfFile(file, maxBytes) {
    if (!file) throw new Error('لم يتم اختيار ملف');
    const isPdfName = String(file.name || '').toLowerCase().endsWith('.pdf');
    const isPdfMime = file.type === 'application/pdf' || file.type === '';
    if (!isPdfName && !isPdfMime) {
      throw new Error('يرجى اختيار ملف بصيغة PDF فقط (.pdf)');
    }
    if (file.size < 256) {
      throw new Error('ملف الـ PDF صغير جداً أو تالف');
    }
    if (file.size > maxBytes) {
      throw new Error(
        `حجم ملف PDF (${formatBytes(file.size)}) يتجاوز الحد المسموح (${formatBytes(maxBytes)})`
      );
    }

    const buf = new Uint8Array(await file.arrayBuffer());
    const header = String.fromCharCode(buf[0], buf[1], buf[2], buf[3], buf[4]);
    if (header !== '%PDF-') {
      throw new Error('الملف المختار لا يحتوي توقيع PDF صالح (%PDF-)');
    }

    const tailStart = Math.max(0, buf.length - 4096);
    let tailAscii = '';
    for (let i = tailStart; i < buf.length; i++) {
      tailAscii += String.fromCharCode(buf[i]);
    }
    if (!tailAscii.includes('%%EOF')) {
      let found = false;
      for (let i = 0; i <= buf.length - 5; i++) {
        if (
          buf[i] === 0x25 &&
          buf[i + 1] === 0x25 &&
          buf[i + 2] === 0x45 &&
          buf[i + 3] === 0x4f &&
          buf[i + 4] === 0x46
        ) {
          found = true;
          break;
        }
      }
      if (!found) {
        throw new Error('ملف الـ PDF غير مكتمل (علامة النهاية %%EOF مفقودة)');
      }
    }

    const base64 = await blobToBase64(file);
    return {
      filename: file.name,
      bytes: file.size,
      base64,
      objectUrl: URL.createObjectURL(file),
    };
  }

  function revokeItemUrl(item) {
    if (item && item.isNew && item.objectUrl) {
      URL.revokeObjectURL(item.objectUrl);
    }
  }

  async function apiFetch(url, options = {}) {
    const res = await fetch(url, {
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    });
    let data = {};
    try {
      data = await res.json();
    } catch (_) {
      data = {};
    }
    if (!res.ok) {
      const err = new Error(data.error || `خطأ في الاتصال (${res.status})`);
      err.status = res.status;
      err.code = data.code || '';
      err.data = data;
      throw err;
    }
    return data;
  }

  function setAuthenticatedUI(authenticated, branch) {
    state.authenticated = authenticated;
    state.branch = branch || 'main';
    shellDom.loginView.hidden = authenticated;
    shellDom.btnLogout.hidden = !authenticated;
    shellDom.btnBackup.hidden = !authenticated || state.activeTab === 'cv';
    if (shellDom.adminTabs) shellDom.adminTabs.hidden = !authenticated;
    shellDom.branchBadge.textContent = state.branch;
    shellDom.branchBadge.hidden = !authenticated;

    if (!authenticated) {
      logoutCleanups.forEach((cleanup) => {
        try {
          cleanup();
        } catch (_) {}
      });
    }
  }

  function handleApiError(err, { bannerEl = null, reloadLabel = 'تحديث البيانات الآن', onConflictReload = null } = {}) {
    if (err.code === 'GITHUB_TOKEN_EXPIRED') {
      const msg = err.message || 'صلاحية رمز GitHub انتهت. يرجى تجديده من GitHub ثم تحديثه في Vercel.';
      if (bannerEl) setSectionBanner(bannerEl, 'danger', msg);
      showToast(msg, 'danger');
      return true;
    }
    if (err.status === 401) {
      setAuthenticatedUI(false);
      showToast('انتهت جلسة تسجيل الدخول، يرجى الدخول مجدداً', 'warning');
      return true;
    }
    if (err.code === 'BASE_SHA_CONFLICT' && typeof onConflictReload === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-outline btn-sm';
      btn.textContent = reloadLabel;
      btn.addEventListener('click', onConflictReload);
      if (bannerEl) setSectionBanner(bannerEl, 'warning', err.message, btn);
      showToast(err.message, 'warning');
      return true;
    }
    return false;
  }

  function downloadJsonFile(payload, filenamePrefix) {
    const blob = new Blob([JSON.stringify(payload, null, 4)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function buildCommitLink(commitUrl) {
    const link = document.createElement('a');
    link.href = commitUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className = 'alert-link';
    link.textContent = 'عرض التحديث على GitHub';
    return link;
  }

  Object.assign(app, {
    constants,
    state,
    shellDom,
    registerLogoutCleanup,
    escapeHtml,
    slugify,
    formatBytes,
    isSafePreviewUrl,
    showToast,
    setSectionBanner,
    clearSectionBanner,
    checkWebpEncodingSupport,
    compressImageToWebp,
    validateAndReadPdfFile,
    revokeItemUrl,
    nextFilename,
    apiFetch,
    setAuthenticatedUI,
    handleApiError,
    downloadJsonFile,
    buildCommitLink,
  });
})();
