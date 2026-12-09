'use strict';

(() => {
  const MAX_GALLERY_IMAGES = 15;
  const MAX_IMAGE_WIDTH = 1600;
  const MAX_IMAGE_BYTES = 1572864; // 1.5 MB
  const MAX_TECH_STACK = 12;
  const MAX_TECH_TAG_LEN = 40;
  const CARD_VISIBLE_TECH_LIMIT = 4;
  const MAX_CASE_TEXT_LEN = 800;
  const MAX_CASE_HIGHLIGHTS = 8;
  const MAX_CASE_HIGHLIGHT_LEN = 220;
  const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$/;

  const state = {
    authenticated: false,
    activeTab: 'projects',
    branch: 'main',
    projects: [],
    baseSha: '',
    mode: 'create',
    editingId: null,
    manualSlug: false,
    coverItem: null,
    galleryItems: [],
    previewLang: 'ar',
    webpSupported: true,
    busy: false,
    tempCounter: 0,
    reorderDirty: false,
    originalOrderSnapshot: null,
    deletingId: null,
    deleteTriggerEl: null,
  };

  const dom = {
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

    dashboardView: document.getElementById('dashboard-view'),
    projectsCount: document.getElementById('projects-count'),
    btnRefresh: document.getElementById('btn-refresh'),
    btnNewProject: document.getElementById('btn-new-project'),
    dashboardBanner: document.getElementById('dashboard-banner'),
    reorderBar: document.getElementById('reorder-bar'),
    btnSaveOrder: document.getElementById('btn-save-order'),
    btnDryRunOrder: document.getElementById('btn-dry-run-order'),
    btnCancelOrder: document.getElementById('btn-cancel-order'),
    projectsLoading: document.getElementById('projects-loading'),
    projectsList: document.getElementById('projects-list'),

    deleteModal: document.getElementById('delete-modal'),
    btnCloseDeleteModal: document.getElementById('btn-close-delete-modal'),
    deleteProjectName: document.getElementById('delete-project-name'),
    deleteProjectIdBadge: document.getElementById('delete-project-id-badge'),
    btnDeleteModalBackup: document.getElementById('btn-delete-modal-backup'),
    fieldDeleteModalOrphans: document.getElementById('field-delete-modal-orphans'),
    deleteConfirmInput: document.getElementById('delete-confirm-input'),
    deleteDryRunResult: document.getElementById('delete-dry-run-result'),
    deleteModalError: document.getElementById('delete-modal-error'),
    btnConfirmDelete: document.getElementById('btn-confirm-delete'),
    btnDryRunDelete: document.getElementById('btn-dry-run-delete'),
    btnCancelDelete: document.getElementById('btn-cancel-delete'),

    editorView: document.getElementById('editor-view'),
    btnBackList: document.getElementById('btn-back-list'),
    editorHeading: document.getElementById('editor-heading'),
    projectForm: document.getElementById('project-form'),

    fieldTitleAr: document.getElementById('field-title-ar'),
    fieldTitleEn: document.getElementById('field-title-en'),
    fieldId: document.getElementById('field-id'),
    idHelpText: document.getElementById('id-help-text'),
    fieldCategory: document.getElementById('field-category'),
    positionFieldWrap: document.getElementById('position-field-wrap'),
    fieldPosition: document.getElementById('field-position'),
    fieldPreview: document.getElementById('field-preview'),
    fieldRepoUrl: document.getElementById('field-repo-url'),
    fieldTechStack: document.getElementById('field-tech-stack'),
    fieldSummaryAr: document.getElementById('field-summary-ar'),
    fieldSummaryEn: document.getElementById('field-summary-en'),

    caseStudyDetails: document.getElementById('case-study-details'),
    fieldProblemAr: document.getElementById('field-problem-ar'),
    fieldProblemEn: document.getElementById('field-problem-en'),
    fieldSolutionAr: document.getElementById('field-solution-ar'),
    fieldSolutionEn: document.getElementById('field-solution-en'),
    fieldHighlightsAr: document.getElementById('field-highlights-ar'),
    fieldHighlightsEn: document.getElementById('field-highlights-en'),

    webpUnsupportedBanner: document.getElementById('webp-unsupported-banner'),
    duplicateCoverBanner: document.getElementById('duplicate-cover-banner'),
    btnDedupeCover: document.getElementById('btn-dedupe-cover'),
    aspectRatioWarning: document.getElementById('aspect-ratio-warning'),

    coverSlot: document.getElementById('cover-preview-img'),
    coverPlaceholder: document.getElementById('cover-placeholder'),
    coverMetaBadge: document.getElementById('cover-meta-badge'),
    coverFileInput: document.getElementById('cover-file-input'),
    fieldCoverAltAr: document.getElementById('field-cover-alt-ar'),
    fieldCoverAltEn: document.getElementById('field-cover-alt-en'),

    galleryCounter: document.getElementById('gallery-counter'),
    galleryDropzone: document.getElementById('gallery-dropzone'),
    galleryFileInput: document.getElementById('gallery-file-input'),
    galleryList: document.getElementById('gallery-list'),

    orphanCleanupWrap: document.getElementById('orphan-cleanup-wrap'),
    fieldDeleteOrphans: document.getElementById('field-delete-orphans'),

    formErrors: document.getElementById('form-errors'),
    publishProgress: document.getElementById('publish-progress'),
    publishProgressLabel: document.getElementById('publish-progress-label'),
    publishProgressBar: document.getElementById('publish-progress-bar'),
    dryRunResult: document.getElementById('dry-run-result'),

    btnSubmitProject: document.getElementById('btn-submit-project'),
    btnDryRun: document.getElementById('btn-dry-run'),
    btnCancelEditor: document.getElementById('btn-cancel-editor'),

    previewLangAr: document.getElementById('preview-lang-ar'),
    previewLangEn: document.getElementById('preview-lang-en'),
    livePreviewCard: document.getElementById('live-preview-card'),
    previewCardImg: document.getElementById('preview-card-img'),
    previewCardEmpty: document.getElementById('preview-card-empty'),
    previewCardGalleryCount: document.getElementById('preview-card-gallery-count'),
    previewCardTitle: document.getElementById('preview-card-title'),
    previewCardSummary: document.getElementById('preview-card-summary'),
    previewCardTech: document.getElementById('preview-card-tech'),
    previewCardActions: document.getElementById('preview-card-actions'),
    previewCardCasePill: document.getElementById('preview-card-case-pill'),
    previewCardRepo: document.getElementById('preview-card-repo'),
    previewCardLink: document.getElementById('preview-card-link'),
  };

  function parseTechStackInput(raw) {
    if (!raw || typeof raw !== 'string') return [];
    const seen = new Set();
    const out = [];
    raw
      .split(/[,،|]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((tag) => {
        const lower = tag.toLowerCase();
        if (!seen.has(lower)) {
          seen.add(lower);
          out.push(tag);
        }
      });
    return out;
  }

  function parseLines(raw) {
    if (!raw || typeof raw !== 'string') return [];
    return raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  }

  function hasProjectCaseStudy(project) {
    if (!project || !project.caseStudy || typeof project.caseStudy !== 'object') return false;
    const cs = project.caseStudy;
    return Boolean(
      (cs.problem && (cs.problem.ar || cs.problem.en)) ||
      (cs.solution && (cs.solution.ar || cs.solution.en)) ||
      (Array.isArray(cs.highlights) && cs.highlights.length > 0)
    );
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
    const el = document.createElement('div');
    el.className = `toast alert-${type}`;
    el.textContent = message;
    dom.toastRegion.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 5000);
  }

  function setBanner(type, message, actionNode = null) {
    dom.dashboardBanner.className = `alert alert-${type} alert-row`;
    dom.dashboardBanner.textContent = '';
    const span = document.createElement('span');
    span.textContent = message;
    dom.dashboardBanner.appendChild(span);
    if (actionNode) {
      dom.dashboardBanner.appendChild(actionNode);
    }
    dom.dashboardBanner.hidden = false;
  }

  function clearBanner() {
    dom.dashboardBanner.hidden = true;
    dom.dashboardBanner.textContent = '';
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
      reader.onerror = () => reject(new Error('تعذر قراءة بيانات الصورة'));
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
      if (targetW > MAX_IMAGE_WIDTH || targetH > MAX_IMAGE_WIDTH) {
        const ratio = Math.min(MAX_IMAGE_WIDTH / targetW, MAX_IMAGE_WIDTH / targetH);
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
        if (blob.size <= MAX_IMAGE_BYTES) break;
      }

      if (!blob || blob.size > MAX_IMAGE_BYTES) {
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

  function revokeItemUrl(item) {
    if (item && item.isNew && item.objectUrl) {
      URL.revokeObjectURL(item.objectUrl);
    }
  }

  function clearEditorMediaMemory() {
    revokeItemUrl(state.coverItem);
    state.galleryItems.forEach(revokeItemUrl);
    state.coverItem = null;
    state.galleryItems = [];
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

  let onLogoutExtraCleanup = () => {};

  function setAuthenticatedUI(authenticated, branch) {
    state.authenticated = authenticated;
    state.branch = branch || 'main';
    dom.loginView.hidden = authenticated;
    dom.btnLogout.hidden = !authenticated;
    dom.btnBackup.hidden = !authenticated || state.activeTab === 'cv';
    if (dom.adminTabs) dom.adminTabs.hidden = !authenticated;
    dom.branchBadge.textContent = state.branch;
    dom.branchBadge.hidden = !authenticated;
    if (!authenticated) {
      dom.dashboardView.hidden = true;
      dom.editorView.hidden = true;
      clearEditorMediaMemory();
      onLogoutExtraCleanup();
    }
  }

  function showDashboardView() {
    state.activeTab = 'projects';
    dom.editorView.hidden = true;
    dom.dashboardView.hidden = false;
    clearEditorMediaMemory();
  }

  function handleApiError(err) {
    if (err.code === 'GITHUB_TOKEN_EXPIRED') {
      setBanner('danger', err.message || 'صلاحية رمز GitHub انتهت. يرجى تجديده من GitHub ثم تحديثه في Vercel.');
      showToast(err.message, 'danger');
      return true;
    }
    if (err.status === 401) {
      forceCloseDeleteModal();
      setAuthenticatedUI(false);
      showToast('انتهت جلسة تسجيل الدخول، يرجى الدخول مجدداً', 'warning');
      return true;
    }
    if (err.code === 'BASE_SHA_CONFLICT') {
      forceCloseDeleteModal();
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-outline btn-sm';
      btn.textContent = 'تحديث البيانات الآن';
      btn.addEventListener('click', () => {
        showDashboardView();
        loadProjects();
      });
      setBanner('warning', err.message, btn);
      showToast(err.message, 'warning');
      return true;
    }
    return false;
  }

  function downloadBackupJson() {
    const blob = new Blob([JSON.stringify({ projects: state.projects }, null, 4)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `portfolio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function resetReorderState() {
    state.reorderDirty = false;
    state.originalOrderSnapshot = null;
    dom.reorderBar.hidden = true;
    dom.btnNewProject.disabled = false;
  }

  function moveProject(idx, delta) {
    if (state.busy) return;
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= state.projects.length) return;

    if (!state.originalOrderSnapshot) {
      state.originalOrderSnapshot = state.projects.map((p) => p.id);
    }

    const tmp = state.projects[idx];
    state.projects[idx] = state.projects[targetIdx];
    state.projects[targetIdx] = tmp;

    const isStillDirty = state.projects.some((p, i) => p.id !== state.originalOrderSnapshot[i]);
    state.reorderDirty = isStillDirty;
    if (!isStillDirty) {
      state.originalOrderSnapshot = null;
    }
    dom.reorderBar.hidden = !isStillDirty;
    dom.btnNewProject.disabled = isStillDirty;
    renderProjectsList();
  }

  function cancelReorder() {
    if (state.busy || !state.originalOrderSnapshot) return;
    const byId = new Map(state.projects.map((p) => [p.id, p]));
    state.projects = state.originalOrderSnapshot.map((id) => byId.get(id)).filter(Boolean);
    resetReorderState();
    renderProjectsList();
  }

  async function saveReorder({ dryRun = false } = {}) {
    if (state.busy || !state.reorderDirty) return;
    state.busy = true;
    dom.btnSaveOrder.disabled = true;
    dom.btnDryRunOrder.disabled = true;
    dom.btnCancelOrder.disabled = true;
    renderProjectsList();

    try {
      const order = state.projects.map((p) => p.id);
      const res = await apiFetch('/api/projects', {
        method: 'PATCH',
        body: JSON.stringify({
          baseSha: state.baseSha,
          order,
          dryRun,
        }),
      });

      if (dryRun) {
        setBanner(
          'info',
          `معاينة الترتيب (Dry Run): ${res.commitMessage} — المشاريع: ${res.projectCount} — الملفات المحدّثة: ${res.updatedFiles.join('، ')}`
        );
        return;
      }

      state.projects = res.projects;
      state.baseSha = res.baseSha;
      resetReorderState();

      const link = document.createElement('a');
      link.href = res.commitUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'alert-link';
      link.textContent = 'عرض التحديث على GitHub';

      const msg = 'تم حفظ ترتيب المشاريع بنجاح! يتجدد النشر على Vercel خلال ~20 ثانية.';
      setBanner('success', msg, link);
      showToast(msg, 'success');
    } catch (err) {
      if (!handleApiError(err)) {
        setBanner('danger', err.message || 'تعذر حفظ ترتيب المشاريع');
      }
    } finally {
      state.busy = false;
      dom.btnSaveOrder.disabled = false;
      dom.btnDryRunOrder.disabled = false;
      dom.btnCancelOrder.disabled = false;
      renderProjectsList();
    }
  }

  function updateDeleteConfirmState() {
    if (!state.deletingId) {
      dom.btnConfirmDelete.disabled = true;
      return;
    }
    const matches = dom.deleteConfirmInput.value.trim() === state.deletingId;
    dom.btnConfirmDelete.disabled = state.busy || !matches;
  }

  function forceCloseDeleteModal() {
    if (dom.deleteModal.hidden) return;
    dom.deleteModal.hidden = true;
    document.body.style.overflow = '';
    const trigger = state.deleteTriggerEl;
    state.deletingId = null;
    state.deleteTriggerEl = null;
    if (trigger && typeof trigger.focus === 'function' && trigger.isConnected) {
      trigger.focus();
    }
  }

  function closeDeleteModal() {
    if (state.busy) return;
    forceCloseDeleteModal();
  }

  function openDeleteModal(id, triggerEl) {
    const project = state.projects.find((p) => p.id === id);
    if (!project) return;
    state.deletingId = id;
    state.deleteTriggerEl = triggerEl || null;

    dom.deleteProjectName.textContent = project.title.ar || project.title.en;
    dom.deleteProjectIdBadge.textContent = project.id;
    dom.deleteConfirmInput.value = '';
    dom.fieldDeleteModalOrphans.checked = true;
    dom.deleteDryRunResult.hidden = true;
    dom.deleteDryRunResult.textContent = '';
    dom.deleteModalError.hidden = true;
    dom.deleteModalError.textContent = '';
    updateDeleteConfirmState();

    dom.deleteModal.hidden = false;
    document.body.style.overflow = 'hidden';
    dom.deleteConfirmInput.focus();
  }

  async function executeDelete({ dryRun = false } = {}) {
    if (state.busy || !state.deletingId) return;
    if (!dryRun && dom.deleteConfirmInput.value.trim() !== state.deletingId) return;

    dom.deleteModalError.hidden = true;
    dom.deleteDryRunResult.hidden = true;

    state.busy = true;
    dom.btnConfirmDelete.disabled = true;
    dom.btnDryRunDelete.disabled = true;
    dom.btnCancelDelete.disabled = true;
    dom.btnCloseDeleteModal.disabled = true;

    try {
      const targetId = state.deletingId;
      const res = await apiFetch(`/api/projects?id=${encodeURIComponent(targetId)}`, {
        method: 'DELETE',
        body: JSON.stringify({
          baseSha: state.baseSha,
          deleteOrphanImages: dom.fieldDeleteModalOrphans.checked,
          dryRun,
        }),
      });

      if (dryRun) {
        const deletedList =
          res.deletedImages && res.deletedImages.length > 0
            ? res.deletedImages.join('، ')
            : 'لا توجد صور يتيمة ستُحذف';
        dom.deleteDryRunResult.textContent =
          `معاينة الحذف (Dry Run — لم يتم التنفيذ بعد):\n` +
          `• رسالة الـ Commit: ${res.commitMessage}\n` +
          `• المشاريع المتبقية: ${res.projectCount}\n` +
          `• الصور التي ستُحذف (${res.deletedImages.length}): ${deletedList}`;
        dom.deleteDryRunResult.hidden = false;
        return;
      }

      state.projects = res.projects;
      state.baseSha = res.baseSha;
      state.busy = false;
      forceCloseDeleteModal();
      renderProjectsList();

      const link = document.createElement('a');
      link.href = res.commitUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'alert-link';
      link.textContent = 'عرض التحديث على GitHub';

      const deletedCount = Array.isArray(res.deletedImages) ? res.deletedImages.length : 0;
      const msg = `تم حذف المشروع (${deletedCount} صور غير مستخدمة حُذفت). يتجدد النشر على Vercel خلال ~20 ثانية.`;
      setBanner('success', msg, link);
      showToast('تم حذف المشروع بنجاح', 'success');
    } catch (err) {
      if (!handleApiError(err)) {
        dom.deleteModalError.textContent = err.message || 'تعذر حذف المشروع';
        dom.deleteModalError.hidden = false;
      }
    } finally {
      state.busy = false;
      dom.btnDryRunDelete.disabled = false;
      dom.btnCancelDelete.disabled = false;
      dom.btnCloseDeleteModal.disabled = false;
      updateDeleteConfirmState();
    }
  }

  function renderProjectsList() {
    dom.projectsCount.textContent = String(state.projects.length);
    if (dom.tabCountProjects) dom.tabCountProjects.textContent = String(state.projects.length);
    dom.projectsList.textContent = '';

    if (state.projects.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'alert alert-info';
      empty.textContent = 'لا توجد مشاريع حالياً. اضغط على "إضافة مشروع جديد" للبدء.';
      dom.projectsList.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    state.projects.forEach((project, idx) => {
      const card = document.createElement('article');
      card.className = 'project-card';
      card.dataset.projectId = project.id;
      card.dataset.index = String(idx);

      const catLabel = project.category === 'mobile-project' ? 'موبايل' : 'ويب';
      const galleryLen = Array.isArray(project.gallery) ? project.gallery.length : 0;
      const techLen = Array.isArray(project.techStack) ? project.techStack.length : 0;
      const hasCase = hasProjectCaseStudy(project);
      const hasPreview = project.preview && isSafePreviewUrl(project.preview) && !project.preview.includes('example.com');
      const lockMsg = state.reorderDirty ? 'احفظ الترتيب أو ألغِه أولاً' : '';

      card.innerHTML = `
        <div class="project-card-media">
          <img src="${escapeHtml(project.cover)}" alt="${escapeHtml(project.coverAlt ? project.coverAlt.ar : project.title.ar)}" loading="lazy">
        </div>
        <div class="project-card-body">
          <div class="project-card-top">
            <div class="project-card-top-badges">
              <span class="project-order-pill">#${idx + 1}</span>
              <span class="cat-pill">${escapeHtml(catLabel)}</span>
              ${hasCase ? '<span class="cat-pill cat-pill--accent">دراسة حالة ✓</span>' : ''}
            </div>
            <span class="cat-pill">${galleryLen} لقطات${techLen ? ` • ${techLen} تقنيات` : ''}</span>
          </div>
          <h3>${escapeHtml(project.title.ar)}</h3>
          <div class="project-en-sub">${escapeHtml(project.title.en)}</div>
          <div class="project-id-code">${escapeHtml(project.id)}</div>
        </div>
        <div class="project-card-actions">
          <button type="button" class="btn btn-outline btn-sm btn-edit-project" ${state.reorderDirty || state.busy ? 'disabled' : ''} ${lockMsg ? `title="${lockMsg}"` : ''}>تعديل</button>
          <button type="button" class="btn btn-danger-ghost btn-sm btn-delete-project" ${state.reorderDirty || state.busy ? 'disabled' : ''} ${lockMsg ? `title="${lockMsg}"` : ''}>حذف</button>
          ${hasPreview ? `<a class="btn btn-ghost btn-sm" href="${escapeHtml(project.preview)}" target="_blank" rel="noopener noreferrer">معاينة ↗</a>` : ''}
          <div class="project-reorder-group">
            <button type="button" class="btn btn-ghost btn-sm btn-order-up" aria-label="تقديم المشروع للأعلى" ${idx === 0 || state.busy ? 'disabled' : ''}>▲</button>
            <button type="button" class="btn btn-ghost btn-sm btn-order-down" aria-label="تأخير المشروع للأسفل" ${idx === state.projects.length - 1 || state.busy ? 'disabled' : ''}>▼</button>
          </div>
        </div>
      `;

      card.querySelector('.btn-edit-project').addEventListener('click', () => openEditEditor(project.id));
      const deleteBtn = card.querySelector('.btn-delete-project');
      deleteBtn.addEventListener('click', () => openDeleteModal(project.id, deleteBtn));
      card.querySelector('.btn-order-up').addEventListener('click', () => moveProject(idx, -1));
      card.querySelector('.btn-order-down').addEventListener('click', () => moveProject(idx, 1));
      fragment.appendChild(card);
    });

    dom.projectsList.appendChild(fragment);
  }

  async function loadProjects() {
    dom.projectsLoading.hidden = false;
    dom.projectsList.hidden = true;
    resetReorderState();
    try {
      const data = await apiFetch('/api/projects', { method: 'GET' });
      state.projects = Array.isArray(data.projects) ? data.projects : [];
      state.baseSha = data.baseSha || '';
      if (data.branch) {
        state.branch = data.branch;
        dom.branchBadge.textContent = state.branch;
      }
      renderProjectsList();
      dom.projectsList.hidden = false;
    } catch (err) {
      if (!handleApiError(err)) {
        setBanner('danger', err.message || 'تعذر جلب قائمة المشاريع');
      }
    } finally {
      dom.projectsLoading.hidden = true;
    }
  }

  function updateDuplicateCoverBanner() {
    if (!state.coverItem) {
      dom.duplicateCoverBanner.hidden = true;
      return;
    }
    const hasDup = state.galleryItems.some((item) => item.src === state.coverItem.src);
    dom.duplicateCoverBanner.hidden = !hasDup;
  }

  function updateAspectRatioHint() {
    const items = [state.coverItem, ...state.galleryItems].filter((x) => x && x.width && x.height);
    if (items.length < 2) {
      dom.aspectRatioWarning.hidden = true;
      return;
    }
    const ratios = items.map((x) => x.width / x.height);
    const minR = Math.min(...ratios);
    const maxR = Math.max(...ratios);
    if (minR > 0 && (maxR - minR) / minR > 0.25) {
      dom.aspectRatioWarning.textContent = 'ملاحظة: بعض اللقطات الجديدة لها نسبة أبعاد تختلف كثيراً عن البقية. يُفضّل استخدام نسبة متقاربة (16:9 أو 4:3) لتناسق المعرض.';
      dom.aspectRatioWarning.hidden = false;
    } else {
      dom.aspectRatioWarning.hidden = true;
    }
  }

  function renderCoverSlot() {
    if (!state.coverItem) {
      dom.coverSlot.hidden = true;
      dom.coverSlot.removeAttribute('src');
      dom.coverPlaceholder.hidden = false;
      dom.coverMetaBadge.hidden = true;
    } else {
      dom.coverSlot.src = state.coverItem.objectUrl || state.coverItem.src;
      dom.coverSlot.hidden = false;
      dom.coverPlaceholder.hidden = true;
      if (state.coverItem.isNew) {
        dom.coverMetaBadge.textContent = `WebP • ${formatBytes(state.coverItem.bytes)}`;
        dom.coverMetaBadge.hidden = false;
      } else {
        dom.coverMetaBadge.textContent = 'موجودة مسبقاً';
        dom.coverMetaBadge.hidden = false;
      }
    }
    updateDuplicateCoverBanner();
    updateAspectRatioHint();
    updateLivePreview();
  }

  function renderGalleryList() {
    dom.galleryCounter.textContent = `${state.galleryItems.length} / ${MAX_GALLERY_IMAGES}`;
    dom.galleryList.textContent = '';

    state.galleryItems.forEach((item, idx) => {
      const card = document.createElement('div');
      card.className = 'gallery-item-card';

      const thumbSrc = item.objectUrl || item.src;
      const badgeText = item.isNew
        ? `WebP • ${formatBytes(item.bytes)} (وفّرت ${Math.max(0, Math.round((1 - item.bytes / item.origBytes) * 100))}%)`
        : item.src.split('/').pop();

      card.innerHTML = `
        <div class="gallery-thumb-wrap">
          <img src="${escapeHtml(thumbSrc)}" alt="${escapeHtml(item.altAr || 'لقطة شاشة')}">
          <span class="meta-badge">${escapeHtml(badgeText)}</span>
        </div>
        <div class="gallery-item-body">
          <div class="form-grid">
            <div class="form-group">
              <label>النص البديل Alt (عربي) <span class="req">*</span></label>
              <input type="text" class="form-control gallery-alt-ar" maxlength="200" value="${escapeHtml(item.altAr)}" placeholder="مثال: واجهة لوحة التحكم">
            </div>
            <div class="form-group">
              <label>النص البديل Alt (إنجليزي) <span class="req">*</span></label>
              <input type="text" dir="ltr" class="form-control gallery-alt-en" maxlength="200" value="${escapeHtml(item.altEn)}" placeholder="e.g. Dashboard screen">
            </div>
          </div>
          <div class="gallery-item-actions">
            <span class="gallery-order-badge">لقطة #${idx + 1}</span>
            <button type="button" class="btn btn-outline btn-sm btn-set-cover">تعيين كغلاف</button>
            <button type="button" class="btn btn-ghost btn-sm btn-move-up" ${idx === 0 ? 'disabled' : ''}>▲</button>
            <button type="button" class="btn btn-ghost btn-sm btn-move-down" ${idx === state.galleryItems.length - 1 ? 'disabled' : ''}>▼</button>
            <button type="button" class="btn btn-danger-ghost btn-sm btn-remove-shot">حذف</button>
          </div>
        </div>
      `;

      const altArInput = card.querySelector('.gallery-alt-ar');
      const altEnInput = card.querySelector('.gallery-alt-en');
      altArInput.addEventListener('input', (e) => { item.altAr = e.target.value; });
      altEnInput.addEventListener('input', (e) => { item.altEn = e.target.value; });

      card.querySelector('.btn-set-cover').addEventListener('click', () => {
        const previousCover = state.coverItem;
        const chosen = state.galleryItems[idx];
        const prevAltAr = dom.fieldCoverAltAr.value;
        const prevAltEn = dom.fieldCoverAltEn.value;

        state.coverItem = chosen;
        dom.fieldCoverAltAr.value = chosen.altAr || prevAltAr;
        dom.fieldCoverAltEn.value = chosen.altEn || prevAltEn;

        if (previousCover) {
          previousCover.altAr = prevAltAr;
          previousCover.altEn = prevAltEn;
          state.galleryItems.splice(idx, 1, previousCover);
        } else {
          state.galleryItems.splice(idx, 1);
        }
        renderCoverSlot();
        renderGalleryList();
      });

      card.querySelector('.btn-move-up').addEventListener('click', () => {
        if (idx === 0) return;
        const tmp = state.galleryItems[idx - 1];
        state.galleryItems[idx - 1] = state.galleryItems[idx];
        state.galleryItems[idx] = tmp;
        renderGalleryList();
      });

      card.querySelector('.btn-move-down').addEventListener('click', () => {
        if (idx >= state.galleryItems.length - 1) return;
        const tmp = state.galleryItems[idx + 1];
        state.galleryItems[idx + 1] = state.galleryItems[idx];
        state.galleryItems[idx] = tmp;
        renderGalleryList();
      });

      card.querySelector('.btn-remove-shot').addEventListener('click', () => {
        const [removed] = state.galleryItems.splice(idx, 1);
        revokeItemUrl(removed);
        renderGalleryList();
        updateDuplicateCoverBanner();
        updateAspectRatioHint();
        updateLivePreview();
      });

      dom.galleryList.appendChild(card);
    });

    updateDuplicateCoverBanner();
    updateAspectRatioHint();
    updateLivePreview();
  }

  function updateLivePreview() {
    const isEn = state.previewLang === 'en';
    dom.livePreviewCard.setAttribute('dir', isEn ? 'ltr' : 'rtl');
    dom.previewLangAr.classList.toggle('active', !isEn);
    dom.previewLangAr.setAttribute('aria-pressed', String(!isEn));
    dom.previewLangEn.classList.toggle('active', isEn);
    dom.previewLangEn.setAttribute('aria-pressed', String(isEn));

    const title = (isEn ? dom.fieldTitleEn.value : dom.fieldTitleAr.value).trim() || (isEn ? 'Project Title' : 'عنوان المشروع');
    const summary = (isEn ? dom.fieldSummaryEn.value : dom.fieldSummaryAr.value).trim();
    const previewUrl = dom.fieldPreview.value.trim();
    const repoUrl = dom.fieldRepoUrl ? dom.fieldRepoUrl.value.trim() : '';
    const techTags = dom.fieldTechStack ? parseTechStackInput(dom.fieldTechStack.value) : [];
    const hasCaseDraft = Boolean(
      (dom.fieldProblemAr && (dom.fieldProblemAr.value.trim() || dom.fieldProblemEn.value.trim())) ||
      (dom.fieldSolutionAr && (dom.fieldSolutionAr.value.trim() || dom.fieldSolutionEn.value.trim())) ||
      (dom.fieldHighlightsAr && (dom.fieldHighlightsAr.value.trim() || dom.fieldHighlightsEn.value.trim()))
    );

    dom.previewCardTitle.textContent = title;
    if (summary) {
      dom.previewCardSummary.textContent = summary;
      dom.previewCardSummary.hidden = false;
    } else {
      dom.previewCardSummary.hidden = true;
    }

    if (dom.previewCardTech) {
      dom.previewCardTech.textContent = '';
      if (techTags.length > 0) {
        const visible = techTags.slice(0, CARD_VISIBLE_TECH_LIMIT);
        visible.forEach((tag) => {
          const li = document.createElement('li');
          li.className = 'preview-tech-badge';
          li.textContent = tag;
          dom.previewCardTech.appendChild(li);
        });
        if (techTags.length > CARD_VISIBLE_TECH_LIMIT) {
          const more = document.createElement('li');
          more.className = 'preview-tech-badge preview-tech-badge--more';
          more.textContent = `+${techTags.length - CARD_VISIBLE_TECH_LIMIT}`;
          dom.previewCardTech.appendChild(more);
        }
        dom.previewCardTech.hidden = false;
      } else {
        dom.previewCardTech.hidden = true;
      }
    }

    const showLink = Boolean(previewUrl && isSafePreviewUrl(previewUrl) && !previewUrl.includes('example.com') && previewUrl !== '#');
    const showRepo = Boolean(repoUrl && isSafePreviewUrl(repoUrl) && !repoUrl.includes('example.com') && repoUrl !== '#' && repoUrl !== previewUrl);
    if (dom.previewCardCasePill) {
      dom.previewCardCasePill.textContent = isEn ? 'Case Study' : 'دراسة الحالة';
      dom.previewCardCasePill.hidden = !hasCaseDraft;
    }
    if (dom.previewCardRepo) {
      dom.previewCardRepo.hidden = !showRepo;
    }
    dom.previewCardLink.hidden = !showLink;
    if (dom.previewCardActions) {
      dom.previewCardActions.hidden = !(hasCaseDraft || showRepo || showLink);
    }

    if (state.coverItem) {
      dom.previewCardImg.src = state.coverItem.objectUrl || state.coverItem.src;
      dom.previewCardImg.alt = (isEn ? dom.fieldCoverAltEn.value : dom.fieldCoverAltAr.value).trim() || title;
      dom.previewCardImg.hidden = false;
      dom.previewCardEmpty.hidden = true;
    } else {
      dom.previewCardImg.hidden = true;
      dom.previewCardEmpty.hidden = false;
    }

    if (state.galleryItems.length > 0) {
      const total = state.galleryItems.length + (state.coverItem ? 1 : 0);
      dom.previewCardGalleryCount.textContent = isEn ? `${total} images` : `${total} صور`;
      dom.previewCardGalleryCount.hidden = false;
    } else {
      dom.previewCardGalleryCount.hidden = true;
    }
  }

  function resetEditorCommon() {
    dom.formErrors.hidden = true;
    dom.formErrors.textContent = '';
    dom.dryRunResult.hidden = true;
    dom.dryRunResult.textContent = '';
    dom.publishProgress.hidden = true;
    dom.publishProgressBar.value = 0;
    dom.aspectRatioWarning.hidden = true;
    dom.coverFileInput.value = '';
    dom.galleryFileInput.value = '';
  }

  function openCreateEditor() {
    clearBanner();
    clearEditorMediaMemory();
    resetEditorCommon();

    state.mode = 'create';
    state.editingId = null;
    state.manualSlug = false;

    dom.editorHeading.textContent = 'إضافة مشروع جديد';
    dom.btnSubmitProject.textContent = 'نشر المشروع';
    dom.fieldId.readOnly = false;
    dom.positionFieldWrap.hidden = false;
    dom.fieldPosition.value = 'top';
    dom.orphanCleanupWrap.hidden = true;

    dom.fieldTitleAr.value = '';
    dom.fieldTitleEn.value = '';
    dom.fieldId.value = '';
    dom.fieldCategory.value = 'web-project';
    dom.fieldPreview.value = '';
    dom.fieldRepoUrl.value = '';
    dom.fieldTechStack.value = '';
    dom.fieldSummaryAr.value = '';
    dom.fieldSummaryEn.value = '';
    dom.fieldProblemAr.value = '';
    dom.fieldProblemEn.value = '';
    dom.fieldSolutionAr.value = '';
    dom.fieldSolutionEn.value = '';
    dom.fieldHighlightsAr.value = '';
    dom.fieldHighlightsEn.value = '';
    if (dom.caseStudyDetails) dom.caseStudyDetails.open = true;
    dom.fieldCoverAltAr.value = '';
    dom.fieldCoverAltEn.value = '';

    renderCoverSlot();
    renderGalleryList();
    dom.dashboardView.hidden = true;
    dom.editorView.hidden = false;
  }

  function openEditEditor(id) {
    const project = state.projects.find((p) => p.id === id);
    if (!project) return;

    clearBanner();
    clearEditorMediaMemory();
    resetEditorCommon();

    state.mode = 'edit';
    state.editingId = project.id;
    state.manualSlug = true;

    dom.editorHeading.textContent = `تعديل مشروع: ${project.title.ar}`;
    dom.btnSubmitProject.textContent = 'حفظ التعديلات';
    dom.fieldId.readOnly = true;
    dom.positionFieldWrap.hidden = true;
    dom.orphanCleanupWrap.hidden = false;
    dom.fieldDeleteOrphans.checked = true;

    dom.fieldTitleAr.value = project.title.ar || '';
    dom.fieldTitleEn.value = project.title.en || '';
    dom.fieldId.value = project.id;
    dom.fieldCategory.value = project.category || 'web-project';
    dom.fieldPreview.value = project.preview || '';
    dom.fieldRepoUrl.value = project.repoUrl || '';
    dom.fieldTechStack.value = Array.isArray(project.techStack) ? project.techStack.join(', ') : '';
    dom.fieldSummaryAr.value = project.summary ? project.summary.ar || '' : '';
    dom.fieldSummaryEn.value = project.summary ? project.summary.en || '' : '';

    const cs = project.caseStudy && typeof project.caseStudy === 'object' ? project.caseStudy : {};
    dom.fieldProblemAr.value = cs.problem ? cs.problem.ar || '' : '';
    dom.fieldProblemEn.value = cs.problem ? cs.problem.en || '' : '';
    dom.fieldSolutionAr.value = cs.solution ? cs.solution.ar || '' : '';
    dom.fieldSolutionEn.value = cs.solution ? cs.solution.en || '' : '';
    dom.fieldHighlightsAr.value = Array.isArray(cs.highlights)
      ? cs.highlights.map((h) => (h && h.ar) || '').filter(Boolean).join('\n')
      : '';
    dom.fieldHighlightsEn.value = Array.isArray(cs.highlights)
      ? cs.highlights.map((h) => (h && h.en) || '').filter(Boolean).join('\n')
      : '';
    if (dom.caseStudyDetails) dom.caseStudyDetails.open = true;

    dom.fieldCoverAltAr.value = project.coverAlt ? project.coverAlt.ar || '' : '';
    dom.fieldCoverAltEn.value = project.coverAlt ? project.coverAlt.en || '' : '';

    state.coverItem = project.cover
      ? {
          isNew: false,
          src: project.cover,
          altAr: project.coverAlt ? project.coverAlt.ar || '' : '',
          altEn: project.coverAlt ? project.coverAlt.en || '' : '',
        }
      : null;

    state.galleryItems = Array.isArray(project.gallery)
      ? project.gallery.map((g) => ({
          isNew: false,
          src: g.src,
          altAr: g.alt ? g.alt.ar || '' : '',
          altEn: g.alt ? g.alt.en || '' : '',
        }))
      : [];

    renderCoverSlot();
    renderGalleryList();
    dom.dashboardView.hidden = true;
    dom.editorView.hidden = false;
  }

  function collectAndValidateForm({ dryRun = false } = {}) {
    const errors = [];
    const titleAr = dom.fieldTitleAr.value.trim();
    const titleEn = dom.fieldTitleEn.value.trim();
    const id = dom.fieldId.value.trim();
    const category = dom.fieldCategory.value;
    const preview = dom.fieldPreview.value.trim();
    const repoUrl = dom.fieldRepoUrl.value.trim();
    const techStack = parseTechStackInput(dom.fieldTechStack.value);
    const summaryAr = dom.fieldSummaryAr.value.trim();
    const summaryEn = dom.fieldSummaryEn.value.trim();
    const problemAr = dom.fieldProblemAr.value.trim();
    const problemEn = dom.fieldProblemEn.value.trim();
    const solutionAr = dom.fieldSolutionAr.value.trim();
    const solutionEn = dom.fieldSolutionEn.value.trim();
    const highlightsArLines = parseLines(dom.fieldHighlightsAr.value);
    const highlightsEnLines = parseLines(dom.fieldHighlightsEn.value);
    const coverAltAr = dom.fieldCoverAltAr.value.trim();
    const coverAltEn = dom.fieldCoverAltEn.value.trim();

    if (!titleAr) errors.push('اسم المشروع بالعربية مطلوب');
    if (!titleEn) errors.push('اسم المشروع بالإنجليزية مطلوب');
    if (!SLUG_RE.test(id)) errors.push('المعرّف الفريد يجب أن يحتوي أحرفاً إنجليزية صغيرة وأرقاماً وشرطة فقط (3 إلى 80 محرفاً)');
    if (state.mode === 'create' && state.projects.some((p) => p.id === id)) {
      errors.push(`المعرّف "${id}" مستخدم بالفعل لمشروع آخر`);
    }
    if (!['web-project', 'mobile-project'].includes(category)) errors.push('التصنيف غير صالح');
    if (preview && !isSafePreviewUrl(preview)) errors.push('رابط المعاينة يجب أن يبدأ بـ https:// أو http://');
    if (repoUrl && !isSafePreviewUrl(repoUrl)) errors.push('رابط مستودع GitHub يجب أن يبدأ بـ https:// أو http://');

    if (techStack.length > MAX_TECH_STACK) {
      errors.push(`الحد الأقصى لشارات التقنيات هو ${MAX_TECH_STACK} تقنية`);
    }
    if (techStack.some((t) => t.length > MAX_TECH_TAG_LEN)) {
      errors.push(`اسم التقنية الواحدة يجب ألا يتجاوز ${MAX_TECH_TAG_LEN} حرفاً`);
    }

    if ((summaryAr && !summaryEn) || (!summaryAr && summaryEn)) {
      errors.push('عند كتابة الوصف المختصر يجب إدخاله باللغتين العربية والإنجليزية معاً');
    }
    if ((problemAr && !problemEn) || (!problemAr && problemEn)) {
      errors.push('عند كتابة «المشكلة والتحدي» في دراسة الحالة يجب إدخالها باللغتين العربية والإنجليزية معاً');
    }
    if (problemAr.length > MAX_CASE_TEXT_LEN || problemEn.length > MAX_CASE_TEXT_LEN) {
      errors.push(`نص المشكلة والتحدي يجب ألا يتجاوز ${MAX_CASE_TEXT_LEN} حرفاً`);
    }
    if ((solutionAr && !solutionEn) || (!solutionAr && solutionEn)) {
      errors.push('عند كتابة «الحل الهندسي» في دراسة الحالة يجب إدخاله باللغتين العربية والإنجليزية معاً');
    }
    if (solutionAr.length > MAX_CASE_TEXT_LEN || solutionEn.length > MAX_CASE_TEXT_LEN) {
      errors.push(`نص الحل الهندسي يجب ألا يتجاوز ${MAX_CASE_TEXT_LEN} حرفاً`);
    }
    if (highlightsArLines.length !== highlightsEnLines.length) {
      errors.push(`عدد أسطر «أبرز المميزات» بالعربية (${highlightsArLines.length}) يجب أن يطابق عدد الأسطر بالإنجليزية (${highlightsEnLines.length})`);
    } else if (highlightsArLines.length > MAX_CASE_HIGHLIGHTS) {
      errors.push(`الحد الأقصى لنقاط «أبرز المميزات» هو ${MAX_CASE_HIGHLIGHTS} نقاط`);
    } else if (
      highlightsArLines.some((l) => l.length > MAX_CASE_HIGHLIGHT_LEN) ||
      highlightsEnLines.some((l) => l.length > MAX_CASE_HIGHLIGHT_LEN)
    ) {
      errors.push(`كل نقطة في «أبرز المميزات» يجب ألا تتجاوز ${MAX_CASE_HIGHLIGHT_LEN} حرفاً`);
    }

    if (!state.coverItem) {
      errors.push('صورة الغلاف مطلوبة');
    } else {
      if (!coverAltAr) errors.push('وصف الغلاف البديل (عربي) مطلوب');
      if (!coverAltEn) errors.push('وصف الغلاف البديل (إنجليزي) مطلوب');
    }

    if (state.galleryItems.length > MAX_GALLERY_IMAGES) {
      errors.push(`الحد الأقصى للقطات الشاشات هو ${MAX_GALLERY_IMAGES} لقطة`);
    }

    state.galleryItems.forEach((item, idx) => {
      if (!item.altAr.trim() || !item.altEn.trim()) {
        errors.push(`يرجى إدخال النص البديل (عربي وإنجليزي) للقطة #${idx + 1}`);
      }
    });

    if (errors.length > 0) {
      return { valid: false, errors };
    }

    const project = {
      id,
      category,
      title: { ar: titleAr, en: titleEn },
    };
    if (summaryAr && summaryEn) {
      project.summary = { ar: summaryAr, en: summaryEn };
    }
    project.cover = dryRun && state.coverItem.isNew ? `images/portfolio/${state.coverItem.filename}` : state.coverItem.src;
    project.coverAlt = { ar: coverAltAr, en: coverAltEn };
    project.preview = preview;
    if (repoUrl) {
      project.repoUrl = repoUrl;
    }
    if (techStack.length > 0) {
      project.techStack = techStack;
    }
    const hasCase = Boolean((problemAr && problemEn) || (solutionAr && solutionEn) || highlightsArLines.length > 0);
    if (hasCase) {
      project.caseStudy = {};
      if (problemAr && problemEn) {
        project.caseStudy.problem = { ar: problemAr, en: problemEn };
      }
      if (solutionAr && solutionEn) {
        project.caseStudy.solution = { ar: solutionAr, en: solutionEn };
      }
      if (highlightsArLines.length > 0) {
        project.caseStudy.highlights = highlightsArLines.map((arText, idx) => ({
          ar: arText,
          en: highlightsEnLines[idx],
        }));
      }
    }
    project.gallery = state.galleryItems.map((item) => ({
      src: dryRun && item.isNew ? `images/portfolio/${item.filename}` : item.src,
      alt: { ar: item.altAr.trim(), en: item.altEn.trim() },
    }));

    return { valid: true, project };
  }

  function showFormErrors(errors) {
    dom.formErrors.textContent = '';
    const ul = document.createElement('ul');
    errors.forEach((msg) => {
      const li = document.createElement('li');
      li.textContent = msg;
      ul.appendChild(li);
    });
    dom.formErrors.appendChild(ul);
    dom.formErrors.hidden = false;
    dom.formErrors.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function setBusy(isBusy) {
    state.busy = isBusy;
    dom.btnSubmitProject.disabled = isBusy;
    dom.btnDryRun.disabled = isBusy;
    dom.btnCancelEditor.disabled = isBusy;
    dom.btnBackList.disabled = isBusy;
  }

  async function handleSave({ dryRun = false } = {}) {
    if (state.busy) return;
    dom.formErrors.hidden = true;
    dom.dryRunResult.hidden = true;

    const check = collectAndValidateForm({ dryRun });
    if (!check.valid) {
      showFormErrors(check.errors);
      return;
    }

    setBusy(true);
    try {
      const uploadedBlobs = [];
      if (!dryRun) {
        const toUpload = [];
        if (state.coverItem && state.coverItem.isNew && !state.coverItem.uploadedSha) {
          toUpload.push(state.coverItem);
        }
        state.galleryItems.forEach((item) => {
          if (item.isNew && !item.uploadedSha && item !== state.coverItem) {
            toUpload.push(item);
          }
        });

        const totalSteps = toUpload.length + 1;
        dom.publishProgress.hidden = false;

        for (let i = 0; i < toUpload.length; i++) {
          const item = toUpload[i];
          dom.publishProgressLabel.textContent = `جاري رفع الصورة ${i + 1} من ${toUpload.length}...`;
          dom.publishProgressBar.value = Math.round(((i + 0.5) / totalSteps) * 100);

          const upRes = await apiFetch('/api/upload-image', {
            method: 'POST',
            body: JSON.stringify({
              filename: item.filename,
              contentBase64: item.base64,
            }),
          });
          item.uploadedSha = upRes.sha;
          item.src = upRes.path;
        }

        // Collect all blobs uploaded during this session and referenced by project
        const allItems = [state.coverItem, ...state.galleryItems].filter(Boolean);
        allItems.forEach((item) => {
          if (item.isNew && item.uploadedSha) {
            uploadedBlobs.push({ path: item.src, sha: item.uploadedSha });
          }
        });

        // Update project cover/gallery src from uploaded paths
        check.project.cover = state.coverItem.src;
        check.project.gallery.forEach((g, idx) => {
          g.src = state.galleryItems[idx].src;
        });

        dom.publishProgressLabel.textContent = 'جاري حفظ المشروع وتحديث صفحات الموقع...';
        dom.publishProgressBar.value = 90;
      }

      const method = state.mode === 'edit' ? 'PUT' : 'POST';
      const url = state.mode === 'edit' ? `/api/projects?id=${encodeURIComponent(state.editingId)}` : '/api/projects';
      const payload = {
        baseSha: state.baseSha,
        dryRun,
        project: check.project,
        uploadedBlobs,
        ...(state.mode === 'create' ? { position: dom.fieldPosition.value } : { deleteOrphanImages: dom.fieldDeleteOrphans.checked }),
      };

      const res = await apiFetch(url, {
        method,
        body: JSON.stringify(payload),
      });

      if (dryRun) {
        dom.dryRunResult.textContent =
          `معاينة ناجحة (لم يتم النشر بعد):\n` +
          `• رسالة الـ Commit: ${res.commitMessage}\n` +
          `• إجمالي المشاريع بعد العملية: ${res.projectCount}\n` +
          `• صور ستُضاف: ${res.addedImages.length} | صور ستُحذف: ${res.deletedImages.length}\n` +
          `• الملفات المحدّثة: ${res.updatedFiles.join('، ')}`;
        dom.dryRunResult.hidden = false;
        return;
      }

      dom.publishProgressBar.value = 100;
      state.projects = res.projects;
      state.baseSha = res.baseSha;

      showDashboardView();
      renderProjectsList();

      const link = document.createElement('a');
      link.href = res.commitUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'alert-link';
      link.textContent = 'عرض التحديث على GitHub';

      const msg = state.mode === 'edit'
        ? 'تم حفظ تعديلات المشروع بنجاح! يتجدد النشر على Vercel خلال ~20 ثانية.'
        : 'تم نشر المشروع الجديد بنجاح! يتجدد النشر على Vercel خلال ~20 ثانية.';
      setBanner('success', msg, link);
      showToast(msg, 'success');
    } catch (err) {
      if (!handleApiError(err)) {
        showFormErrors([err.message || 'تعذر حفظ المشروع']);
      }
    } finally {
      dom.publishProgress.hidden = true;
      setBusy(false);
    }
  }

  async function handleCoverFileChange(file) {
    if (!file) return;
    try {
      const compressed = await compressImageToWebp(file, dom.fieldId.value || dom.fieldTitleEn.value);
      const prev = state.coverItem;
      state.coverItem = compressed;
      revokeItemUrl(prev);
      if (!dom.fieldCoverAltAr.value.trim() && dom.fieldTitleAr.value.trim()) {
        dom.fieldCoverAltAr.value = `${dom.fieldTitleAr.value.trim()} - الواجهة الرئيسية`;
      }
      if (!dom.fieldCoverAltEn.value.trim() && dom.fieldTitleEn.value.trim()) {
        dom.fieldCoverAltEn.value = `${dom.fieldTitleEn.value.trim()} - Main Interface`;
      }
      renderCoverSlot();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  async function handleGalleryFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const remaining = MAX_GALLERY_IMAGES - state.galleryItems.length;
    if (remaining <= 0) {
      showToast(`وصلت للحد الأقصى (${MAX_GALLERY_IMAGES} لقطة شاشة)`, 'warning');
      return;
    }

    const batch = files.slice(0, remaining);
    if (files.length > remaining) {
      showToast(`تم اختيار أول ${remaining} صور فقط لبلوغ الحد الأقصى (15)`, 'warning');
    }

    const titleAr = dom.fieldTitleAr.value.trim();
    const titleEn = dom.fieldTitleEn.value.trim();

    for (const file of batch) {
      try {
        const item = await compressImageToWebp(file, dom.fieldId.value || titleEn);
        const indexNum = state.galleryItems.length + 1;
        item.altAr = titleAr ? `${titleAr} - واجهة ${indexNum}` : `لقطة شاشة ${indexNum}`;
        item.altEn = titleEn ? `${titleEn} - Interface ${indexNum}` : `Screenshot ${indexNum}`;
        state.galleryItems.push(item);
      } catch (err) {
        showToast(err.message, 'danger');
      }
    }
    renderGalleryList();
  }

  function bindEvents() {
    dom.themeToggle.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      const next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (_) {}
    });

    dom.btnTogglePw.addEventListener('click', () => {
      const show = dom.loginPassword.type === 'password';
      dom.loginPassword.type = show ? 'text' : 'password';
      dom.btnTogglePw.textContent = show ? 'إخفاء' : 'إظهار';
    });

    dom.loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      dom.loginError.hidden = true;
      const password = dom.loginPassword.value;
      if (!password) {
        dom.loginError.textContent = 'يرجى إدخال كلمة المرور';
        dom.loginError.hidden = false;
        return;
      }
      dom.btnLogin.disabled = true;
      try {
        const res = await apiFetch('/api/auth', {
          method: 'POST',
          body: JSON.stringify({ password }),
        });
        dom.loginPassword.value = '';
        setAuthenticatedUI(true, res.branch);
        showDashboardView();
        await loadProjects();
      } catch (err) {
        dom.loginError.textContent = err.message || 'فشل تسجيل الدخول';
        dom.loginError.hidden = false;
      } finally {
        dom.btnLogin.disabled = false;
      }
    });

    dom.btnLogout.addEventListener('click', async () => {
      try {
        await apiFetch('/api/auth', { method: 'DELETE' });
      } catch (_) {}
      setAuthenticatedUI(false);
    });

    dom.btnBackup.addEventListener('click', () => {
      if (state.activeTab === 'certs') downloadCertificatesBackupJson();
      else downloadBackupJson();
    });
    dom.btnDeleteModalBackup.addEventListener('click', downloadBackupJson);

    dom.btnSaveOrder.addEventListener('click', () => saveReorder({ dryRun: false }));
    dom.btnDryRunOrder.addEventListener('click', () => saveReorder({ dryRun: true }));
    dom.btnCancelOrder.addEventListener('click', cancelReorder);

    dom.btnCloseDeleteModal.addEventListener('click', closeDeleteModal);
    dom.btnCancelDelete.addEventListener('click', closeDeleteModal);
    dom.deleteModal.addEventListener('click', (e) => {
      if (e.target === dom.deleteModal) closeDeleteModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !dom.deleteModal.hidden) closeDeleteModal();
    });
    dom.deleteConfirmInput.addEventListener('input', updateDeleteConfirmState);
    dom.btnDryRunDelete.addEventListener('click', () => executeDelete({ dryRun: true }));
    dom.btnConfirmDelete.addEventListener('click', () => executeDelete({ dryRun: false }));

    dom.btnRefresh.addEventListener('click', () => {
      clearBanner();
      loadProjects();
    });

    dom.btnNewProject.addEventListener('click', openCreateEditor);
    dom.btnBackList.addEventListener('click', showDashboardView);
    dom.btnCancelEditor.addEventListener('click', showDashboardView);

    dom.fieldTitleEn.addEventListener('input', () => {
      if (state.mode === 'create' && !state.manualSlug) {
        dom.fieldId.value = slugify(dom.fieldTitleEn.value);
      }
      updateLivePreview();
    });

    dom.fieldId.addEventListener('input', () => {
      if (state.mode === 'create') {
        state.manualSlug = dom.fieldId.value.trim().length > 0;
      }
    });

    [
      dom.fieldTitleAr,
      dom.fieldPreview,
      dom.fieldRepoUrl,
      dom.fieldTechStack,
      dom.fieldSummaryAr,
      dom.fieldSummaryEn,
      dom.fieldProblemAr,
      dom.fieldProblemEn,
      dom.fieldSolutionAr,
      dom.fieldSolutionEn,
      dom.fieldHighlightsAr,
      dom.fieldHighlightsEn,
      dom.fieldCoverAltAr,
      dom.fieldCoverAltEn,
    ].forEach((el) => {
      if (el) el.addEventListener('input', updateLivePreview);
    });

    dom.previewLangAr.addEventListener('click', () => {
      state.previewLang = 'ar';
      updateLivePreview();
    });
    dom.previewLangEn.addEventListener('click', () => {
      state.previewLang = 'en';
      updateLivePreview();
    });

    dom.coverFileInput.addEventListener('change', (e) => {
      handleCoverFileChange(e.target.files && e.target.files[0]);
      e.target.value = '';
    });

    dom.galleryDropzone.addEventListener('click', () => dom.galleryFileInput.click());
    dom.galleryDropzone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        dom.galleryFileInput.click();
      }
    });
    dom.galleryDropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dom.galleryDropzone.classList.add('drag-over');
    });
    dom.galleryDropzone.addEventListener('dragleave', () => {
      dom.galleryDropzone.classList.remove('drag-over');
    });
    dom.galleryDropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dom.galleryDropzone.classList.remove('drag-over');
      handleGalleryFiles(e.dataTransfer && e.dataTransfer.files);
    });
    dom.galleryFileInput.addEventListener('change', (e) => {
      handleGalleryFiles(e.target.files);
      e.target.value = '';
    });

    dom.btnDedupeCover.addEventListener('click', () => {
      if (!state.coverItem) return;
      const before = state.galleryItems.length;
      state.galleryItems = state.galleryItems.filter((item) => {
        const keep = item.src !== state.coverItem.src;
        if (!keep) revokeItemUrl(item);
        return keep;
      });
      if (state.galleryItems.length < before) {
        renderGalleryList();
        showToast('تمت إزالة تكرار صورة الغلاف من المعرض', 'success');
      }
    });

    dom.projectForm.addEventListener('submit', (e) => {
      e.preventDefault();
      handleSave({ dryRun: false });
    });
    dom.btnDryRun.addEventListener('click', () => handleSave({ dryRun: true }));
  }

  // =========================================================================
  // Tabs, Certificates Management (Tab 2) & CV PDF Manager (Tab 3)
  // =========================================================================
  const MAX_CERT_GALLERY = 20;
  const MAX_CERT_PDF_BYTES = 2621440; // 2.5 MB
  const MAX_CV_PDF_BYTES = 3 * 1024 * 1024; // 3 MB

  const ISSUER_PRESETS = {
    udemy: {
      ar: 'Udemy',
      en: 'Udemy',
      icon: 'images/udemy-logo.svg',
      iconStyle: 'course',
    },
    itlegend: {
      ar: 'ITLegend',
      en: 'ITLegend',
      icon: 'images/itlegend-logo.svg',
      iconStyle: 'rounded',
    },
    'million-prompters': {
      ar: 'Million Prompters',
      en: 'Million Prompters',
      icon: 'images/million-prompters-logo.svg',
      iconStyle: 'course-rounded',
    },
    'taiz-university': {
      ar: 'جامعة تعز - اليمن',
      en: 'Taiz University - Yemen',
      icon: 'images/taiz-university-logo.webp',
      iconStyle: 'academic',
    },
    mosadaqa: {
      ar: 'منصة مصادقة - السعودية',
      en: 'Mosadaqa Platform - KSA',
      icon: 'images/mosadaqa-logo.svg',
      iconStyle: 'mosadaqa',
    },
    'default-svg': {
      ar: '',
      en: '',
      icon: 'default-svg',
      iconStyle: 'default',
    },
  };

  const certsState = {
    loaded: false,
    certificates: [],
    baseSha: '',
    mode: 'create',
    editingId: null,
    manualSlug: false,
    previewLang: 'ar',
    customLogoItem: null,
    singleDocItem: null,
    galleryItems: [],
    reorderDirty: false,
    originalOrderSnapshot: null,
    deletingId: null,
    deleteTriggerEl: null,
  };

  const cvState = {
    loaded: false,
    baseSha: '',
    currentBytes: 0,
    staged: null, // { filename, bytes, base64, objectUrl }
  };

  const certsDom = {
    dashboardView: document.getElementById('certs-dashboard-view'),
    count: document.getElementById('certs-count'),
    btnBackup: document.getElementById('btn-certs-backup'),
    btnRefresh: document.getElementById('btn-certs-refresh'),
    btnNew: document.getElementById('btn-new-cert'),
    banner: document.getElementById('certs-banner'),
    reorderBar: document.getElementById('certs-reorder-bar'),
    btnSaveOrder: document.getElementById('btn-save-certs-order'),
    btnDryRunOrder: document.getElementById('btn-dry-run-certs-order'),
    btnCancelOrder: document.getElementById('btn-cancel-certs-order'),
    loading: document.getElementById('certs-loading'),
    list: document.getElementById('certs-list'),

    editorView: document.getElementById('cert-editor-view'),
    btnBackList: document.getElementById('btn-cert-back-list'),
    editorHeading: document.getElementById('cert-editor-heading'),
    form: document.getElementById('cert-form'),
    titleAr: document.getElementById('cert-title-ar'),
    titleEn: document.getElementById('cert-title-en'),
    id: document.getElementById('cert-id'),
    group: document.getElementById('cert-group'),
    positionWrap: document.getElementById('cert-position-wrap'),
    position: document.getElementById('cert-position'),
    issuerPreset: document.getElementById('cert-issuer-preset'),
    issuerAr: document.getElementById('cert-issuer-ar'),
    issuerEn: document.getElementById('cert-issuer-en'),
    customLogoWrap: document.getElementById('cert-custom-logo-wrap'),
    logoFileInput: document.getElementById('cert-logo-file-input'),
    logoPathBadge: document.getElementById('cert-logo-path-badge'),
    iconStyle: document.getElementById('cert-icon-style'),
    meta1Ar: document.getElementById('cert-meta1-ar'),
    meta1En: document.getElementById('cert-meta1-en'),
    meta2Ar: document.getElementById('cert-meta2-ar'),
    meta2En: document.getElementById('cert-meta2-en'),
    featured: document.getElementById('cert-featured'),

    credentialMode: document.getElementById('cert-credential-mode'),
    singleModeBox: document.getElementById('cert-single-mode-box'),
    docPreviewImg: document.getElementById('cert-doc-preview-img'),
    docPlaceholder: document.getElementById('cert-doc-placeholder'),
    docMetaBadge: document.getElementById('cert-doc-meta-badge'),
    docFileInput: document.getElementById('cert-doc-file-input'),
    credentialUrl: document.getElementById('cert-credential-url'),

    galleryModeBox: document.getElementById('cert-gallery-mode-box'),
    galleryCounter: document.getElementById('cert-gallery-counter'),
    galleryDropzone: document.getElementById('cert-gallery-dropzone'),
    galleryFileInput: document.getElementById('cert-gallery-file-input'),
    galleryList: document.getElementById('cert-gallery-list'),

    orphanWrap: document.getElementById('cert-orphan-wrap'),
    deleteOrphans: document.getElementById('cert-delete-orphans'),
    formErrors: document.getElementById('cert-form-errors'),
    progress: document.getElementById('cert-publish-progress'),
    progressLabel: document.getElementById('cert-publish-progress-label'),
    progressBar: document.getElementById('cert-publish-progress-bar'),
    dryRunResult: document.getElementById('cert-dry-run-result'),
    btnSubmit: document.getElementById('btn-submit-cert'),
    btnDryRun: document.getElementById('btn-cert-dry-run'),
    btnCancelEditor: document.getElementById('btn-cancel-cert-editor'),

    previewLangAr: document.getElementById('cert-preview-lang-ar'),
    previewLangEn: document.getElementById('cert-preview-lang-en'),
    livePreview: document.getElementById('cert-live-preview'),
    previewIconImg: document.getElementById('cert-preview-icon-img'),
    previewIconFallback: document.getElementById('cert-preview-icon-fallback'),
    previewTitle: document.getElementById('cert-preview-title'),
    previewIssuer: document.getElementById('cert-preview-issuer'),
    previewMeta: document.getElementById('cert-preview-meta'),
    previewBtn: document.getElementById('cert-preview-btn'),

    deleteModal: document.getElementById('cert-delete-modal'),
    btnCloseDeleteModal: document.getElementById('btn-close-cert-delete-modal'),
    deleteName: document.getElementById('cert-delete-name'),
    deleteIdBadge: document.getElementById('cert-delete-id-badge'),
    btnDeleteBackup: document.getElementById('btn-cert-delete-backup'),
    deleteModalOrphans: document.getElementById('cert-delete-modal-orphans'),
    deleteConfirmInput: document.getElementById('cert-delete-confirm-input'),
    deleteDryRunResult: document.getElementById('cert-delete-dry-run-result'),
    deleteModalError: document.getElementById('cert-delete-modal-error'),
    btnConfirmDelete: document.getElementById('btn-confirm-cert-delete'),
    btnDryRunDelete: document.getElementById('btn-dry-run-cert-delete'),
    btnCancelDelete: document.getElementById('btn-cancel-cert-delete'),
  };

  const cvDom = {
    view: document.getElementById('cv-view'),
    btnRefresh: document.getElementById('btn-cv-refresh'),
    banner: document.getElementById('cv-banner'),
    loading: document.getElementById('cv-loading'),
    content: document.getElementById('cv-content'),
    currentPath: document.getElementById('cv-current-path'),
    currentStatus: document.getElementById('cv-current-status'),
    currentSize: document.getElementById('cv-current-size'),
    currentSha: document.getElementById('cv-current-sha'),
    lastCommit: document.getElementById('cv-last-commit'),
    btnOpenCurrent: document.getElementById('btn-open-current-cv'),
    dropzone: document.getElementById('cv-dropzone'),
    fileInput: document.getElementById('cv-file-input'),
    stagedBox: document.getElementById('cv-staged-box'),
    stagedName: document.getElementById('cv-staged-name'),
    stagedMeta: document.getElementById('cv-staged-meta'),
    btnPreviewStaged: document.getElementById('btn-preview-staged-cv'),
    btnClearStaged: document.getElementById('btn-clear-staged-cv'),
    commitNote: document.getElementById('cv-commit-note'),
    errors: document.getElementById('cv-errors'),
    progress: document.getElementById('cv-progress'),
    progressLabel: document.getElementById('cv-progress-label'),
    progressBar: document.getElementById('cv-progress-bar'),
    dryRunResult: document.getElementById('cv-dry-run-result'),
    btnPublish: document.getElementById('btn-publish-cv'),
    btnDryRun: document.getElementById('btn-dry-run-cv'),
  };

  function clearCertMediaMemory() {
    revokeItemUrl(certsState.customLogoItem);
    revokeItemUrl(certsState.singleDocItem);
    certsState.galleryItems.forEach(revokeItemUrl);
    certsState.customLogoItem = null;
    certsState.singleDocItem = null;
    certsState.galleryItems = [];
  }

  function clearStagedCvMemory() {
    if (cvState.staged && cvState.staged.objectUrl) {
      URL.revokeObjectURL(cvState.staged.objectUrl);
    }
    cvState.staged = null;
    if (cvDom.stagedBox) cvDom.stagedBox.hidden = true;
    if (cvDom.fileInput) cvDom.fileInput.value = '';
    if (cvDom.btnPublish) cvDom.btnPublish.disabled = true;
    if (cvDom.btnDryRun) cvDom.btnDryRun.disabled = true;
  }

  onLogoutExtraCleanup = () => {
    if (certsDom.dashboardView) certsDom.dashboardView.hidden = true;
    if (certsDom.editorView) certsDom.editorView.hidden = true;
    if (cvDom.view) cvDom.view.hidden = true;
    forceCloseCertDeleteModal();
    clearCertMediaMemory();
    clearStagedCvMemory();
  };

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
      throw new Error(`حجم ملف PDF (${formatBytes(file.size)}) يتجاوز الحد المسموح (${formatBytes(maxBytes)})`);
    }

    const buf = new Uint8Array(await file.arrayBuffer());
    const header = String.fromCharCode(buf[0], buf[1], buf[2], buf[3], buf[4]);
    if (header !== '%PDF-') {
      throw new Error('الملف المختار لا يحتوي توقيع PDF صالح (%PDF-)');
    }
    // Check %%EOF near tail (last 4 KB or full file if small)
    const tailStart = Math.max(0, buf.length - 4096);
    let tailAscii = '';
    for (let i = tailStart; i < buf.length; i++) {
      tailAscii += String.fromCharCode(buf[i]);
    }
    if (!tailAscii.includes('%%EOF')) {
      // Fallback scan entire buffer in case trailing metadata exceeds 4 KB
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

  function setSectionBanner(bannerEl, type, message, actionNode = null) {
    if (!bannerEl) return;
    bannerEl.className = `alert alert-${type} alert-row`;
    bannerEl.textContent = '';
    const span = document.createElement('span');
    span.textContent = message;
    bannerEl.appendChild(span);
    if (actionNode) bannerEl.appendChild(actionNode);
    bannerEl.hidden = false;
  }

  function switchAdminTab(tabName) {
    if (state.busy || !state.authenticated) return;
    state.activeTab = tabName;

    [
      [dom.tabBtnProjects, 'projects'],
      [dom.tabBtnCerts, 'certs'],
      [dom.tabBtnCv, 'cv'],
    ].forEach(([btn, key]) => {
      if (!btn) return;
      const active = key === tabName;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    dom.btnBackup.hidden = tabName === 'cv';

    // Hide all content sections first
    dom.dashboardView.hidden = true;
    dom.editorView.hidden = true;
    certsDom.dashboardView.hidden = true;
    certsDom.editorView.hidden = true;
    cvDom.view.hidden = true;

    if (tabName === 'projects') {
      clearEditorMediaMemory();
      dom.dashboardView.hidden = false;
    } else if (tabName === 'certs') {
      clearCertMediaMemory();
      certsDom.dashboardView.hidden = false;
      if (!certsState.loaded) {
        loadCertificates();
      }
    } else if (tabName === 'cv') {
      cvDom.view.hidden = false;
      if (!cvState.loaded) {
        loadCvStatus();
      }
    }
  }

  function downloadCertificatesBackupJson() {
    const blob = new Blob([JSON.stringify({ certificates: certsState.certificates }, null, 4)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `certificates-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // ===== Certificates Dashboard, Reorder, Delete & Editor =====
  function handleCertsApiError(err) {
    if (err.code === 'BASE_SHA_CONFLICT') {
      forceCloseCertDeleteModal();
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-outline btn-sm';
      btn.textContent = 'تحديث الشهادات الآن';
      btn.addEventListener('click', () => {
        showCertsDashboardView();
        loadCertificates();
      });
      setSectionBanner(certsDom.banner, 'warning', err.message, btn);
      showToast(err.message, 'warning');
      return true;
    }
    return handleApiError(err);
  }

  function showCertsDashboardView() {
    certsDom.editorView.hidden = true;
    certsDom.dashboardView.hidden = false;
    clearCertMediaMemory();
  }

  function resetCertsReorderState() {
    certsState.reorderDirty = false;
    certsState.originalOrderSnapshot = null;
    certsDom.reorderBar.hidden = true;
    certsDom.btnNew.disabled = false;
  }

  function moveCertificate(idx, delta) {
    if (state.busy) return;
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= certsState.certificates.length) return;
    if (!certsState.originalOrderSnapshot) {
      certsState.originalOrderSnapshot = certsState.certificates.map((c) => c.id);
    }
    const tmp = certsState.certificates[idx];
    certsState.certificates[idx] = certsState.certificates[targetIdx];
    certsState.certificates[targetIdx] = tmp;

    const dirty = certsState.certificates.some((c, i) => c.id !== certsState.originalOrderSnapshot[i]);
    certsState.reorderDirty = dirty;
    if (!dirty) certsState.originalOrderSnapshot = null;
    certsDom.reorderBar.hidden = !dirty;
    certsDom.btnNew.disabled = dirty;
    renderCertificatesList();
  }

  function cancelCertsReorder() {
    if (state.busy || !certsState.originalOrderSnapshot) return;
    const byId = new Map(certsState.certificates.map((c) => [c.id, c]));
    certsState.certificates = certsState.originalOrderSnapshot.map((id) => byId.get(id)).filter(Boolean);
    resetCertsReorderState();
    renderCertificatesList();
  }

  async function saveCertsReorder({ dryRun = false } = {}) {
    if (state.busy || !certsState.reorderDirty) return;
    state.busy = true;
    certsDom.btnSaveOrder.disabled = true;
    certsDom.btnDryRunOrder.disabled = true;
    certsDom.btnCancelOrder.disabled = true;
    renderCertificatesList();

    try {
      const order = certsState.certificates.map((c) => c.id);
      const res = await apiFetch('/api/certificates', {
        method: 'PATCH',
        body: JSON.stringify({ baseSha: certsState.baseSha, order, dryRun }),
      });

      if (dryRun) {
        setSectionBanner(
          certsDom.banner,
          'info',
          `معاينة ترتيب الشهادات (Dry Run): ${res.commitMessage} — العدد: ${res.certificateCount}`
        );
        return;
      }

      certsState.certificates = res.certificates;
      certsState.baseSha = res.baseSha;
      resetCertsReorderState();

      const link = document.createElement('a');
      link.href = res.commitUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'alert-link';
      link.textContent = 'عرض التحديث على GitHub';

      const msg = 'تم حفظ ترتيب الشهادات بنجاح!';
      setSectionBanner(certsDom.banner, 'success', msg, link);
      showToast(msg, 'success');
    } catch (err) {
      if (!handleCertsApiError(err)) {
        setSectionBanner(certsDom.banner, 'danger', err.message || 'تعذر حفظ ترتيب الشهادات');
      }
    } finally {
      state.busy = false;
      certsDom.btnSaveOrder.disabled = false;
      certsDom.btnDryRunOrder.disabled = false;
      certsDom.btnCancelOrder.disabled = false;
      renderCertificatesList();
    }
  }

  function renderCertificatesList() {
    const len = certsState.certificates.length;
    certsDom.count.textContent = String(len);
    if (dom.tabCountCerts) {
      dom.tabCountCerts.textContent = String(len);
      dom.tabCountCerts.hidden = false;
    }
    certsDom.list.textContent = '';

    if (len === 0) {
      const empty = document.createElement('div');
      empty.className = 'alert alert-info';
      empty.textContent = 'لا توجد شهادات مسجلة حالياً. اضغط على "+ إضافة شهادة جديدة" للبدء.';
      certsDom.list.appendChild(empty);
      return;
    }

    const frag = document.createDocumentFragment();
    certsState.certificates.forEach((cert, idx) => {
      const card = document.createElement('article');
      card.className = 'project-card';
      const groupLabel = cert.group === 'academic' ? 'أكاديمية' : 'دورات وتطوير';
      const galleryLen = Array.isArray(cert.gallery) ? cert.gallery.length : 0;
      const typeLabel = galleryLen > 0
        ? `${galleryLen} صور Lightbox`
        : (cert.credentialUrl && cert.credentialUrl.endsWith('.pdf') ? 'ملف PDF' : 'صورة / رابط');
      const lockMsg = certsState.reorderDirty ? 'احفظ الترتيب أو ألغِه أولاً' : '';

      const iconHtml = !cert.icon || cert.icon === 'default-svg'
        ? '<div class="cert-card-icon-preview"><span>📄</span></div>'
        : `<div class="cert-card-icon-preview"><img src="${escapeHtml(cert.icon)}" alt="" loading="lazy"></div>`;

      card.innerHTML = `
        ${iconHtml}
        <div class="project-card-body">
          <div class="project-card-top">
            <div class="project-card-top-badges">
              <span class="project-order-pill">#${idx + 1}</span>
              <span class="cat-pill">${escapeHtml(groupLabel)}</span>
              ${cert.featured ? '<span class="cat-pill cat-pill--accent">مميزة ★</span>' : ''}
            </div>
            <span class="cat-pill">${escapeHtml(typeLabel)}</span>
          </div>
          <h3>${escapeHtml(cert.title.ar)}</h3>
          <div class="project-en-sub">${escapeHtml(cert.title.en)}</div>
          <div class="field-help">${escapeHtml(cert.issuer.ar)}</div>
          <div class="project-id-code">${escapeHtml(cert.id)}</div>
        </div>
        <div class="project-card-actions">
          <button type="button" class="btn btn-outline btn-sm btn-edit-cert" ${certsState.reorderDirty || state.busy ? 'disabled' : ''} ${lockMsg ? `title="${lockMsg}"` : ''}>تعديل</button>
          <button type="button" class="btn btn-danger-ghost btn-sm btn-delete-cert" ${certsState.reorderDirty || state.busy ? 'disabled' : ''} ${lockMsg ? `title="${lockMsg}"` : ''}>حذف</button>
          ${cert.credentialUrl ? `<a class="btn btn-ghost btn-sm" href="${escapeHtml(cert.credentialUrl)}" target="_blank" rel="noopener noreferrer">فتح ↗</a>` : ''}
          <div class="project-reorder-group">
            <button type="button" class="btn btn-ghost btn-sm btn-cert-up" aria-label="تقديم للأعلى" ${idx === 0 || state.busy ? 'disabled' : ''}>▲</button>
            <button type="button" class="btn btn-ghost btn-sm btn-cert-down" aria-label="تأخير للأسفل" ${idx === len - 1 || state.busy ? 'disabled' : ''}>▼</button>
          </div>
        </div>
      `;

      card.querySelector('.btn-edit-cert').addEventListener('click', () => openEditCertEditor(cert.id));
      const delBtn = card.querySelector('.btn-delete-cert');
      delBtn.addEventListener('click', () => openCertDeleteModal(cert.id, delBtn));
      card.querySelector('.btn-cert-up').addEventListener('click', () => moveCertificate(idx, -1));
      card.querySelector('.btn-cert-down').addEventListener('click', () => moveCertificate(idx, 1));
      frag.appendChild(card);
    });

    certsDom.list.appendChild(frag);
  }

  async function loadCertificates() {
    certsDom.loading.hidden = false;
    certsDom.list.hidden = true;
    resetCertsReorderState();
    try {
      const data = await apiFetch('/api/certificates', { method: 'GET' });
      certsState.certificates = Array.isArray(data.certificates) ? data.certificates : [];
      certsState.baseSha = data.baseSha || '';
      certsState.loaded = true;
      renderCertificatesList();
      certsDom.list.hidden = false;
    } catch (err) {
      if (!handleCertsApiError(err)) {
        setSectionBanner(certsDom.banner, 'danger', err.message || 'تعذر جلب قائمة الشهادات');
      }
    } finally {
      certsDom.loading.hidden = true;
    }
  }

  function detectPresetForCert(cert) {
    for (const [key, preset] of Object.entries(ISSUER_PRESETS)) {
      if (cert.icon === preset.icon) return key;
    }
    return 'custom-logo';
  }

  function getResolvedCertIcon() {
    const presetKey = certsDom.issuerPreset.value;
    if (presetKey === 'custom-logo') {
      if (certsState.customLogoItem) {
        return {
          src: certsState.customLogoItem.objectUrl || certsState.customLogoItem.src,
          repoPath: certsState.customLogoItem.src,
          iconStyle: certsDom.iconStyle.value || 'course',
        };
      }
      const badgePath = (certsDom.logoPathBadge.textContent || '').trim();
      return {
        src: badgePath && badgePath !== 'default-svg' ? badgePath : 'default-svg',
        repoPath: badgePath || 'default-svg',
        iconStyle: certsDom.iconStyle.value || 'course',
      };
    }
    const preset = ISSUER_PRESETS[presetKey] || ISSUER_PRESETS['default-svg'];
    return {
      src: preset.icon,
      repoPath: preset.icon,
      iconStyle: preset.iconStyle,
    };
  }

  function updateCertLivePreview() {
    const isEn = certsState.previewLang === 'en';
    certsDom.livePreview.setAttribute('dir', isEn ? 'ltr' : 'rtl');
    certsDom.livePreview.classList.toggle('is-featured', certsDom.featured.checked);
    certsDom.previewLangAr.classList.toggle('active', !isEn);
    certsDom.previewLangAr.setAttribute('aria-pressed', String(!isEn));
    certsDom.previewLangEn.classList.toggle('active', isEn);
    certsDom.previewLangEn.setAttribute('aria-pressed', String(isEn));

    const title = (isEn ? certsDom.titleEn.value : certsDom.titleAr.value).trim() ||
      (isEn ? 'Certificate Title' : 'عنوان الشهادة');
    const issuer = (isEn ? certsDom.issuerEn.value : certsDom.issuerAr.value).trim() ||
      (isEn ? 'Issuing Organization' : 'الجهة المانحة');

    certsDom.previewTitle.textContent = title;
    certsDom.previewIssuer.textContent = issuer;

    const resolvedIcon = getResolvedCertIcon();
    if (!resolvedIcon.src || resolvedIcon.src === 'default-svg') {
      certsDom.previewIconImg.hidden = true;
      certsDom.previewIconFallback.hidden = false;
    } else {
      certsDom.previewIconImg.src = resolvedIcon.src;
      certsDom.previewIconImg.hidden = false;
      certsDom.previewIconFallback.hidden = true;
    }

    const m1 = (isEn ? certsDom.meta1En.value : certsDom.meta1Ar.value).trim();
    const m2 = (isEn ? certsDom.meta2En.value : certsDom.meta2Ar.value).trim();
    const metas = [m1, m2].filter(Boolean);
    certsDom.previewMeta.textContent = metas.join(' • ');
    certsDom.previewMeta.hidden = metas.length === 0;

    if (certsDom.credentialMode.value === 'gallery') {
      const count = certsState.galleryItems.length;
      certsDom.previewBtn.textContent = isEn
        ? `🎓 View Certificates (${count})`
        : `🎓 عرض الشهادات (${count})`;
    } else {
      certsDom.previewBtn.textContent = isEn ? 'View Certificate' : 'عرض الشهادة';
    }
  }

  function syncCertModeUI() {
    const isGallery = certsDom.credentialMode.value === 'gallery';
    certsDom.singleModeBox.hidden = isGallery;
    certsDom.galleryModeBox.hidden = !isGallery;
    updateCertLivePreview();
  }

  function renderCertSingleDocSlot() {
    const item = certsState.singleDocItem;
    const urlVal = certsDom.credentialUrl.value.trim();

    if (item && !item.isPdf) {
      certsDom.docPreviewImg.src = item.objectUrl || item.src;
      certsDom.docPreviewImg.hidden = false;
      certsDom.docPlaceholder.hidden = true;
      certsDom.docMetaBadge.textContent = `WebP • ${formatBytes(item.bytes)}`;
      certsDom.docMetaBadge.hidden = false;
    } else if (item && item.isPdf) {
      certsDom.docPreviewImg.hidden = true;
      certsDom.docPlaceholder.textContent = `📄 ملف PDF جاهز (${formatBytes(item.bytes)})`;
      certsDom.docPlaceholder.hidden = false;
      certsDom.docMetaBadge.textContent = 'PDF ✓';
      certsDom.docMetaBadge.hidden = false;
    } else if (urlVal && urlVal.endsWith('.webp') && !urlVal.startsWith('http')) {
      certsDom.docPreviewImg.src = urlVal;
      certsDom.docPreviewImg.hidden = false;
      certsDom.docPlaceholder.hidden = true;
      certsDom.docMetaBadge.textContent = 'موجودة مسبقاً';
      certsDom.docMetaBadge.hidden = false;
    } else if (urlVal && urlVal.endsWith('.pdf')) {
      certsDom.docPreviewImg.hidden = true;
      certsDom.docPlaceholder.textContent = `📄 ${urlVal.split('/').pop()}`;
      certsDom.docPlaceholder.hidden = false;
      certsDom.docMetaBadge.textContent = 'PDF';
      certsDom.docMetaBadge.hidden = false;
    } else {
      certsDom.docPreviewImg.hidden = true;
      certsDom.docPlaceholder.textContent = urlVal ? '🔗 رابط خارجي' : 'لم يُرفع ملف بعد';
      certsDom.docPlaceholder.hidden = false;
      certsDom.docMetaBadge.hidden = true;
    }
  }

  function renderCertGalleryList() {
    certsDom.galleryCounter.textContent = `${certsState.galleryItems.length} / ${MAX_CERT_GALLERY}`;
    certsDom.galleryList.textContent = '';

    certsState.galleryItems.forEach((item, idx) => {
      const card = document.createElement('div');
      card.className = 'gallery-item-card';
      const thumbSrc = item.objectUrl || item.src;
      const badgeText = item.isNew
        ? `WebP • ${formatBytes(item.bytes)}`
        : item.src.split('/').pop();

      card.innerHTML = `
        <div class="gallery-thumb-wrap">
          <img src="${escapeHtml(thumbSrc)}" alt="${escapeHtml(item.altAr || 'شهادة')}">
          <span class="meta-badge">${escapeHtml(badgeText)}</span>
        </div>
        <div class="gallery-item-body">
          <div class="form-grid">
            <div class="form-group">
              <label>عنوان الشهادة الفرعية Alt (عربي) <span class="req">*</span></label>
              <input type="text" class="form-control cert-gal-alt-ar" maxlength="200" value="${escapeHtml(item.altAr)}" placeholder="مثال: أساسيات البرمجة الكائنية">
            </div>
            <div class="form-group">
              <label>عنوان الشهادة الفرعية Alt (إنجليزي) <span class="req">*</span></label>
              <input type="text" dir="ltr" class="form-control cert-gal-alt-en" maxlength="200" value="${escapeHtml(item.altEn)}" placeholder="e.g. Object Oriented Programming">
            </div>
          </div>
          <div class="gallery-item-actions">
            <span class="gallery-order-badge">شهادة #${idx + 1}</span>
            <button type="button" class="btn btn-ghost btn-sm btn-cgal-up" ${idx === 0 ? 'disabled' : ''}>▲</button>
            <button type="button" class="btn btn-ghost btn-sm btn-cgal-down" ${idx === certsState.galleryItems.length - 1 ? 'disabled' : ''}>▼</button>
            <button type="button" class="btn btn-danger-ghost btn-sm btn-cgal-del">حذف</button>
          </div>
        </div>
      `;

      card.querySelector('.cert-gal-alt-ar').addEventListener('input', (e) => { item.altAr = e.target.value; });
      card.querySelector('.cert-gal-alt-en').addEventListener('input', (e) => { item.altEn = e.target.value; });
      card.querySelector('.btn-cgal-up').addEventListener('click', () => {
        if (idx === 0) return;
        const t = certsState.galleryItems[idx - 1];
        certsState.galleryItems[idx - 1] = certsState.galleryItems[idx];
        certsState.galleryItems[idx] = t;
        renderCertGalleryList();
      });
      card.querySelector('.btn-cgal-down').addEventListener('click', () => {
        if (idx >= certsState.galleryItems.length - 1) return;
        const t = certsState.galleryItems[idx + 1];
        certsState.galleryItems[idx + 1] = certsState.galleryItems[idx];
        certsState.galleryItems[idx] = t;
        renderCertGalleryList();
      });
      card.querySelector('.btn-cgal-del').addEventListener('click', () => {
        const [removed] = certsState.galleryItems.splice(idx, 1);
        revokeItemUrl(removed);
        renderCertGalleryList();
        updateCertLivePreview();
      });

      certsDom.galleryList.appendChild(card);
    });

    updateCertLivePreview();
  }

  function openCreateCertEditor() {
    certsDom.banner.hidden = true;
    clearCertMediaMemory();
    certsDom.formErrors.hidden = true;
    certsDom.dryRunResult.hidden = true;
    certsDom.progress.hidden = true;

    certsState.mode = 'create';
    certsState.editingId = null;
    certsState.manualSlug = false;

    certsDom.editorHeading.textContent = 'إضافة شهادة جديدة';
    certsDom.btnSubmit.textContent = 'نشر الشهادة';
    certsDom.id.readOnly = false;
    certsDom.positionWrap.hidden = false;
    certsDom.position.value = 'bottom';
    certsDom.orphanWrap.hidden = true;

    certsDom.titleAr.value = '';
    certsDom.titleEn.value = '';
    certsDom.id.value = '';
    certsDom.group.value = 'courses';
    certsDom.issuerPreset.value = 'udemy';
    certsDom.issuerAr.value = 'Udemy';
    certsDom.issuerEn.value = 'Udemy';
    certsDom.customLogoWrap.hidden = true;
    certsDom.logoPathBadge.textContent = 'default-svg';
    certsDom.iconStyle.value = 'course';
    certsDom.meta1Ar.value = '';
    certsDom.meta1En.value = '';
    certsDom.meta2Ar.value = '';
    certsDom.meta2En.value = '';
    certsDom.featured.checked = false;
    certsDom.credentialMode.value = 'single';
    certsDom.credentialUrl.value = '';

    syncCertModeUI();
    renderCertSingleDocSlot();
    renderCertGalleryList();

    certsDom.dashboardView.hidden = true;
    certsDom.editorView.hidden = false;
  }

  function openEditCertEditor(id) {
    const cert = certsState.certificates.find((c) => c.id === id);
    if (!cert) return;

    certsDom.banner.hidden = true;
    clearCertMediaMemory();
    certsDom.formErrors.hidden = true;
    certsDom.dryRunResult.hidden = true;
    certsDom.progress.hidden = true;

    certsState.mode = 'edit';
    certsState.editingId = cert.id;
    certsState.manualSlug = true;

    certsDom.editorHeading.textContent = `تعديل شهادة: ${cert.title.ar}`;
    certsDom.btnSubmit.textContent = 'حفظ تعديلات الشهادة';
    certsDom.id.readOnly = true;
    certsDom.positionWrap.hidden = true;
    certsDom.orphanWrap.hidden = false;
    certsDom.deleteOrphans.checked = true;

    certsDom.titleAr.value = cert.title.ar || '';
    certsDom.titleEn.value = cert.title.en || '';
    certsDom.id.value = cert.id;
    certsDom.group.value = cert.group || 'courses';

    const presetKey = detectPresetForCert(cert);
    certsDom.issuerPreset.value = presetKey;
    certsDom.customLogoWrap.hidden = presetKey !== 'custom-logo';
    certsDom.logoPathBadge.textContent = cert.icon || 'default-svg';
    certsDom.iconStyle.value = cert.iconStyle || 'course';
    certsDom.issuerAr.value = cert.issuer ? cert.issuer.ar || '' : '';
    certsDom.issuerEn.value = cert.issuer ? cert.issuer.en || '' : '';

    const m1 = Array.isArray(cert.meta) && cert.meta[0] ? cert.meta[0] : null;
    const m2 = Array.isArray(cert.meta) && cert.meta[1] ? cert.meta[1] : null;
    certsDom.meta1Ar.value = m1 ? m1.ar || '' : '';
    certsDom.meta1En.value = m1 ? m1.en || '' : '';
    certsDom.meta2Ar.value = m2 ? m2.ar || '' : '';
    certsDom.meta2En.value = m2 ? m2.en || '' : '';
    certsDom.featured.checked = Boolean(cert.featured);

    const hasGal = Array.isArray(cert.gallery) && cert.gallery.length > 0;
    certsDom.credentialMode.value = hasGal ? 'gallery' : 'single';
    certsDom.credentialUrl.value = cert.credentialUrl || '';

    certsState.galleryItems = hasGal
      ? cert.gallery.map((g) => ({
          isNew: false,
          src: g.src,
          altAr: g.alt ? g.alt.ar || '' : '',
          altEn: g.alt ? g.alt.en || '' : '',
        }))
      : [];

    syncCertModeUI();
    renderCertSingleDocSlot();
    renderCertGalleryList();

    certsDom.dashboardView.hidden = true;
    certsDom.editorView.hidden = false;
  }

  async function handleCertSingleFileChange(file) {
    if (!file) return;
    const slugHint = certsDom.id.value || certsDom.titleEn.value || 'cert';
    const isPdf = String(file.name || '').toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';

    try {
      let item;
      if (isPdf) {
        const pdfData = await validateAndReadPdfFile(file, MAX_CERT_PDF_BYTES);
        const filename = nextFilename(slugHint, 'pdf');
        item = {
          isNew: true,
          isPdf: true,
          filename,
          src: `images/certs/${filename}`,
          objectUrl: pdfData.objectUrl,
          base64: pdfData.base64,
          bytes: pdfData.bytes,
          uploadedSha: null,
        };
      } else {
        item = await compressImageToWebp(file, slugHint, 'images/certs');
      }

      revokeItemUrl(certsState.singleDocItem);
      certsState.singleDocItem = item;
      certsDom.credentialUrl.value = item.src;
      renderCertSingleDocSlot();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  async function handleCertCustomLogoChange(file) {
    if (!file) return;
    try {
      const slugHint = `logo-${certsDom.id.value || certsDom.issuerEn.value || 'issuer'}`;
      const compressed = await compressImageToWebp(file, slugHint, 'images/certs');
      revokeItemUrl(certsState.customLogoItem);
      certsState.customLogoItem = compressed;
      certsDom.logoPathBadge.textContent = compressed.src;
      updateCertLivePreview();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  }

  async function handleCertGalleryFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const remaining = MAX_CERT_GALLERY - certsState.galleryItems.length;
    if (remaining <= 0) {
      showToast(`وصلت للحد الأقصى (${MAX_CERT_GALLERY} شهادة في المسار)`, 'warning');
      return;
    }
    const batch = files.slice(0, remaining);
    const titleAr = certsDom.titleAr.value.trim();
    const titleEn = certsDom.titleEn.value.trim();

    for (const file of batch) {
      try {
        const item = await compressImageToWebp(file, certsDom.id.value || titleEn || 'course', 'images/certs');
        const num = certsState.galleryItems.length + 1;
        item.altAr = titleAr ? `${titleAr} - شهادة ${num}` : `شهادة ${num}`;
        item.altEn = titleEn ? `${titleEn} - Certificate ${num}` : `Certificate ${num}`;
        certsState.galleryItems.push(item);
      } catch (err) {
        showToast(err.message, 'danger');
      }
    }
    renderCertGalleryList();
  }

  function collectAndValidateCertForm() {
    const errors = [];
    const titleAr = certsDom.titleAr.value.trim();
    const titleEn = certsDom.titleEn.value.trim();
    const id = certsDom.id.value.trim();
    const group = certsDom.group.value;
    const issuerAr = certsDom.issuerAr.value.trim();
    const issuerEn = certsDom.issuerEn.value.trim();
    const m1Ar = certsDom.meta1Ar.value.trim();
    const m1En = certsDom.meta1En.value.trim();
    const m2Ar = certsDom.meta2Ar.value.trim();
    const m2En = certsDom.meta2En.value.trim();

    if (!titleAr) errors.push('عنوان الشهادة بالعربية مطلوب');
    if (!titleEn) errors.push('عنوان الشهادة بالإنجليزية مطلوب');
    if (!SLUG_RE.test(id)) errors.push('المعرّف الفريد يجب أن يحتوي أحرفاً إنجليزية صغيرة وأرقاماً وشرطة فقط (3 إلى 80 محرفاً)');
    if (certsState.mode === 'create' && certsState.certificates.some((c) => c.id === id)) {
      errors.push(`المعرّف "${id}" مستخدم بالفعل لشهادة أخرى`);
    }
    if (!issuerAr || !issuerEn) errors.push('اسم الجهة المانحة بالعربية والإنجليزية مطلوب');
    if ((m1Ar && !m1En) || (!m1Ar && m1En)) errors.push('الوسم التعريفي 1 يجب إدخاله باللغتين معاً أو تركه فارغاً');
    if ((m2Ar && !m2En) || (!m2Ar && m2En)) errors.push('الوسم التعريفي 2 يجب إدخاله باللغتين معاً أو تركه فارغاً');

    const mode = certsDom.credentialMode.value;
    const credentialUrl = mode === 'single' ? certsDom.credentialUrl.value.trim() : '';

    if (mode === 'single') {
      if (!credentialUrl) {
        errors.push('يرجى رفع صورة/ملف الشهادة أو إدخال رابط التحقق');
      } else if (!credentialUrl.startsWith('images/certs/') && !isSafePreviewUrl(credentialUrl)) {
        errors.push('رابط الشهادة يجب أن يكون مساراً داخل images/certs/ أو رابط https:// صالحاً');
      }
    } else {
      if (certsState.galleryItems.length === 0) {
        errors.push('يرجى رفع صورة شهادة واحدة على الأقل في وضع المسار (Lightbox)');
      }
      certsState.galleryItems.forEach((item, idx) => {
        if (!item.altAr.trim() || !item.altEn.trim()) {
          errors.push(`يرجى إدخال عنوان الشهادة الفرعية #${idx + 1} بالعربية والإنجليزية`);
        }
      });
    }

    if (errors.length > 0) return { valid: false, errors };

    const resolvedIcon = getResolvedCertIcon();
    const meta = [];
    if (m1Ar && m1En) meta.push({ ar: m1Ar, en: m1En });
    if (m2Ar && m2En) meta.push({ ar: m2Ar, en: m2En });

    const certificate = {
      id,
      group,
      ...(certsDom.featured.checked ? { featured: true } : {}),
      title: { ar: titleAr, en: titleEn },
      issuer: { ar: issuerAr, en: issuerEn },
      icon: resolvedIcon.repoPath,
      ...(resolvedIcon.repoPath !== 'default-svg' ? { iconAlt: { ar: issuerAr, en: issuerEn } } : {}),
      iconStyle: resolvedIcon.iconStyle,
      ...(meta.length > 0 ? { meta } : {}),
      ...(mode === 'single'
        ? { credentialUrl }
        : {
            gallery: certsState.galleryItems.map((g) => ({
              src: g.src,
              alt: { ar: g.altAr.trim(), en: g.altEn.trim() },
            })),
          }),
    };

    return { valid: true, certificate, mode };
  }

  function showCertErrors(errors) {
    certsDom.formErrors.textContent = '';
    const ul = document.createElement('ul');
    errors.forEach((msg) => {
      const li = document.createElement('li');
      li.textContent = msg;
      ul.appendChild(li);
    });
    certsDom.formErrors.appendChild(ul);
    certsDom.formErrors.hidden = false;
    certsDom.formErrors.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  async function handleSaveCertificate({ dryRun = false } = {}) {
    if (state.busy) return;
    certsDom.formErrors.hidden = true;
    certsDom.dryRunResult.hidden = true;

    const check = collectAndValidateCertForm();
    if (!check.valid) {
      showCertErrors(check.errors);
      return;
    }

    state.busy = true;
    certsDom.btnSubmit.disabled = true;
    certsDom.btnDryRun.disabled = true;
    certsDom.btnCancelEditor.disabled = true;
    certsDom.btnBackList.disabled = true;

    try {
      const uploadedBlobs = [];
      if (!dryRun) {
        const toUpload = [];
        if (
          certsDom.issuerPreset.value === 'custom-logo' &&
          certsState.customLogoItem &&
          certsState.customLogoItem.isNew &&
          !certsState.customLogoItem.uploadedSha
        ) {
          toUpload.push(certsState.customLogoItem);
        }
        if (
          check.mode === 'single' &&
          certsState.singleDocItem &&
          certsState.singleDocItem.isNew &&
          !certsState.singleDocItem.uploadedSha &&
          check.certificate.credentialUrl === certsState.singleDocItem.src
        ) {
          toUpload.push(certsState.singleDocItem);
        }
        if (check.mode === 'gallery') {
          certsState.galleryItems.forEach((item) => {
            if (item.isNew && !item.uploadedSha) toUpload.push(item);
          });
        }

        const totalSteps = toUpload.length + 1;
        certsDom.progress.hidden = false;

        for (let i = 0; i < toUpload.length; i++) {
          const item = toUpload[i];
          certsDom.progressLabel.textContent = `جاري رفع الملف ${i + 1} من ${toUpload.length}...`;
          certsDom.progressBar.value = Math.round(((i + 0.5) / totalSteps) * 100);

          const upRes = await apiFetch('/api/upload-image', {
            method: 'POST',
            body: JSON.stringify({
              target: 'certs',
              filename: item.filename,
              contentBase64: item.base64,
            }),
          });
          item.uploadedSha = upRes.sha;
          item.src = upRes.path;
        }

        if (certsDom.issuerPreset.value === 'custom-logo' && certsState.customLogoItem && certsState.customLogoItem.uploadedSha) {
          check.certificate.icon = certsState.customLogoItem.src;
          uploadedBlobs.push({ path: certsState.customLogoItem.src, sha: certsState.customLogoItem.uploadedSha });
        }
        if (
          check.mode === 'single' &&
          certsState.singleDocItem &&
          certsState.singleDocItem.uploadedSha &&
          certsDom.credentialUrl.value.trim() === certsState.singleDocItem.src
        ) {
          check.certificate.credentialUrl = certsState.singleDocItem.src;
          uploadedBlobs.push({ path: certsState.singleDocItem.src, sha: certsState.singleDocItem.uploadedSha });
        }
        if (check.mode === 'gallery') {
          certsState.galleryItems.forEach((item, idx) => {
            check.certificate.gallery[idx].src = item.src;
            if (item.isNew && item.uploadedSha) {
              uploadedBlobs.push({ path: item.src, sha: item.uploadedSha });
            }
          });
        }

        certsDom.progressLabel.textContent = 'جاري حفظ الشهادة وتحديث صفحات الموقع...';
        certsDom.progressBar.value = 90;
      }

      const method = certsState.mode === 'edit' ? 'PUT' : 'POST';
      const url = certsState.mode === 'edit'
        ? `/api/certificates?id=${encodeURIComponent(certsState.editingId)}`
        : '/api/certificates';
      const payload = {
        baseSha: certsState.baseSha,
        dryRun,
        certificate: check.certificate,
        uploadedBlobs,
        ...(certsState.mode === 'create'
          ? { position: certsDom.position.value }
          : { deleteOrphanAssets: certsDom.deleteOrphans.checked }),
      };

      const res = await apiFetch(url, { method, body: JSON.stringify(payload) });

      if (dryRun) {
        certsDom.dryRunResult.textContent =
          `معاينة ناجحة (لم يتم النشر بعد):\n` +
          `• رسالة الـ Commit: ${res.commitMessage}\n` +
          `• إجمالي الشهادات بعد العملية: ${res.certificateCount}\n` +
          `• ملفات ستُضاف: ${res.addedAssets.length} | ملفات ستُحذف: ${res.deletedAssets.length}\n` +
          `• الملفات المحدّثة: ${res.updatedFiles.join('، ')}`;
        certsDom.dryRunResult.hidden = false;
        return;
      }

      certsDom.progressBar.value = 100;
      certsState.certificates = res.certificates;
      certsState.baseSha = res.baseSha;

      showCertsDashboardView();
      renderCertificatesList();

      const link = document.createElement('a');
      link.href = res.commitUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'alert-link';
      link.textContent = 'عرض التحديث على GitHub';

      const msg = certsState.mode === 'edit'
        ? 'تم حفظ تعديلات الشهادة بنجاح! يتجدد النشر على Vercel خلال ~20 ثانية.'
        : 'تم نشر الشهادة الجديدة بنجاح! يتجدد النشر على Vercel خلال ~20 ثانية.';
      setSectionBanner(certsDom.banner, 'success', msg, link);
      showToast(msg, 'success');
    } catch (err) {
      if (!handleCertsApiError(err)) {
        showCertErrors([err.message || 'تعذر حفظ الشهادة']);
      }
    } finally {
      certsDom.progress.hidden = true;
      state.busy = false;
      certsDom.btnSubmit.disabled = false;
      certsDom.btnDryRun.disabled = false;
      certsDom.btnCancelEditor.disabled = false;
      certsDom.btnBackList.disabled = false;
    }
  }

  function updateCertDeleteConfirmState() {
    if (!certsState.deletingId) {
      certsDom.btnConfirmDelete.disabled = true;
      return;
    }
    const matches = certsDom.deleteConfirmInput.value.trim() === certsState.deletingId;
    certsDom.btnConfirmDelete.disabled = state.busy || !matches;
  }

  function forceCloseCertDeleteModal() {
    if (!certsDom.deleteModal || certsDom.deleteModal.hidden) return;
    certsDom.deleteModal.hidden = true;
    document.body.style.overflow = '';
    const trigger = certsState.deleteTriggerEl;
    certsState.deletingId = null;
    certsState.deleteTriggerEl = null;
    if (trigger && typeof trigger.focus === 'function' && trigger.isConnected) {
      trigger.focus();
    }
  }

  function closeCertDeleteModal() {
    if (state.busy) return;
    forceCloseCertDeleteModal();
  }

  function openCertDeleteModal(id, triggerEl) {
    const cert = certsState.certificates.find((c) => c.id === id);
    if (!cert) return;
    certsState.deletingId = id;
    certsState.deleteTriggerEl = triggerEl || null;

    certsDom.deleteName.textContent = cert.title.ar || cert.title.en;
    certsDom.deleteIdBadge.textContent = cert.id;
    certsDom.deleteConfirmInput.value = '';
    certsDom.deleteModalOrphans.checked = true;
    certsDom.deleteDryRunResult.hidden = true;
    certsDom.deleteModalError.hidden = true;
    updateCertDeleteConfirmState();

    certsDom.deleteModal.hidden = false;
    document.body.style.overflow = 'hidden';
    certsDom.deleteConfirmInput.focus();
  }

  async function executeCertDelete({ dryRun = false } = {}) {
    if (state.busy || !certsState.deletingId) return;
    if (!dryRun && certsDom.deleteConfirmInput.value.trim() !== certsState.deletingId) return;

    certsDom.deleteModalError.hidden = true;
    certsDom.deleteDryRunResult.hidden = true;

    state.busy = true;
    certsDom.btnConfirmDelete.disabled = true;
    certsDom.btnDryRunDelete.disabled = true;
    certsDom.btnCancelDelete.disabled = true;
    certsDom.btnCloseDeleteModal.disabled = true;

    try {
      const targetId = certsState.deletingId;
      const res = await apiFetch(`/api/certificates?id=${encodeURIComponent(targetId)}`, {
        method: 'DELETE',
        body: JSON.stringify({
          baseSha: certsState.baseSha,
          deleteOrphanAssets: certsDom.deleteModalOrphans.checked,
          dryRun,
        }),
      });

      if (dryRun) {
        const deletedList = res.deletedAssets && res.deletedAssets.length > 0
          ? res.deletedAssets.join('، ')
          : 'لا توجد ملفات يتيمة ستُحذف';
        certsDom.deleteDryRunResult.textContent =
          `معاينة حذف الشهادة (Dry Run):\n` +
          `• رسالة الـ Commit: ${res.commitMessage}\n` +
          `• الشهادات المتبقية: ${res.certificateCount}\n` +
          `• الملفات التي ستُحذف (${res.deletedAssets.length}): ${deletedList}`;
        certsDom.deleteDryRunResult.hidden = false;
        return;
      }

      certsState.certificates = res.certificates;
      certsState.baseSha = res.baseSha;
      state.busy = false;
      forceCloseCertDeleteModal();
      renderCertificatesList();

      const link = document.createElement('a');
      link.href = res.commitUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'alert-link';
      link.textContent = 'عرض التحديث على GitHub';

      setSectionBanner(certsDom.banner, 'success', 'تم حذف الشهادة بنجاح!', link);
      showToast('تم حذف الشهادة بنجاح', 'success');
    } catch (err) {
      if (!handleCertsApiError(err)) {
        certsDom.deleteModalError.textContent = err.message || 'تعذر حذف الشهادة';
        certsDom.deleteModalError.hidden = false;
      }
    } finally {
      state.busy = false;
      certsDom.btnDryRunDelete.disabled = false;
      certsDom.btnCancelDelete.disabled = false;
      certsDom.btnCloseDeleteModal.disabled = false;
      updateCertDeleteConfirmState();
    }
  }

  // ===== CV PDF Manager =====
  function renderCvMetadata(data) {
    cvState.baseSha = data.baseSha || '';
    cvState.currentBytes = data.bytes || 0;
    cvState.loaded = true;

    cvDom.currentPath.textContent = data.path || 'docs/Ammar_Ali_Software_Engineer_CV.pdf';
    if (data.exists) {
      cvDom.currentStatus.textContent = 'منشور ومتاح ✓';
      cvDom.currentSize.textContent = formatBytes(data.bytes);
      cvDom.currentSha.textContent = data.baseSha ? data.baseSha.slice(0, 10) : '—';
      const cacheBust = data.baseSha ? `?v=${data.baseSha.slice(0, 8)}` : '';
      cvDom.btnOpenCurrent.href = `${data.path || 'docs/Ammar_Ali_Software_Engineer_CV.pdf'}${cacheBust}`;
      cvDom.btnOpenCurrent.hidden = false;
    } else {
      cvDom.currentStatus.textContent = 'غير موجود بعد';
      cvDom.currentSize.textContent = '0 B';
      cvDom.currentSha.textContent = '—';
      cvDom.btnOpenCurrent.hidden = true;
    }

    if (data.latestCommit && data.latestCommit.date) {
      const dateStr = new Date(data.latestCommit.date).toLocaleString('ar-EG');
      cvDom.lastCommit.textContent = `${dateStr} — ${data.latestCommit.message || ''}`;
    } else {
      cvDom.lastCommit.textContent = 'متاح في المستودع';
    }
  }

  async function loadCvStatus() {
    cvDom.loading.hidden = false;
    cvDom.errors.hidden = true;
    try {
      const data = await apiFetch('/api/cv', { method: 'GET' });
      renderCvMetadata(data);
    } catch (err) {
      if (!handleApiError(err)) {
        setSectionBanner(cvDom.banner, 'danger', err.message || 'تعذر جلب حالة ملف السيرة الذاتية');
      }
    } finally {
      cvDom.loading.hidden = true;
    }
  }

  async function handleCvFileSelection(file) {
    if (!file) return;
    cvDom.errors.hidden = true;
    cvDom.dryRunResult.hidden = true;
    try {
      const pdfData = await validateAndReadPdfFile(file, MAX_CV_PDF_BYTES);
      clearStagedCvMemory();
      cvState.staged = pdfData;

      cvDom.stagedName.textContent = pdfData.filename;
      const diffNote = cvState.currentBytes > 0
        ? ` (الحالي: ${formatBytes(cvState.currentBytes)})`
        : '';
      cvDom.stagedMeta.textContent = `الحجم الجديد: ${formatBytes(pdfData.bytes)}${diffNote} • سيُحفظ باسم Ammar_Ali_Software_Engineer_CV.pdf`;
      cvDom.btnPreviewStaged.href = pdfData.objectUrl;
      cvDom.stagedBox.hidden = false;
      cvDom.btnPublish.disabled = false;
      cvDom.btnDryRun.disabled = false;
    } catch (err) {
      showToast(err.message, 'danger');
      cvDom.errors.textContent = err.message;
      cvDom.errors.hidden = false;
    }
  }

  async function handlePublishCv({ dryRun = false } = {}) {
    if (state.busy || !cvState.staged) return;
    cvDom.errors.hidden = true;
    cvDom.dryRunResult.hidden = true;

    state.busy = true;
    cvDom.btnPublish.disabled = true;
    cvDom.btnDryRun.disabled = true;
    cvDom.btnClearStaged.disabled = true;
    if (!dryRun) {
      cvDom.progress.hidden = false;
      cvDom.progressBar.value = 35;
      cvDom.progressLabel.textContent = 'جاري رفع ملف PDF وتحديث المستودع والكاش ذرياً...';
    }

    try {
      const res = await apiFetch('/api/cv', {
        method: 'POST',
        body: JSON.stringify({
          baseSha: cvState.baseSha,
          contentBase64: cvState.staged.base64,
          note: cvDom.commitNote.value.trim(),
          dryRun,
        }),
      });

      if (dryRun) {
        cvDom.dryRunResult.textContent =
          `معاينة تحديث السيرة الذاتية (Dry Run — لم يُنشر بعد):\n` +
          `• رسالة الـ Commit: ${res.commitMessage}\n` +
          `• المسار المستهدف: ${res.path}\n` +
          `• الحجم السابق: ${formatBytes(res.previousBytes)} ← الحجم الجديد: ${formatBytes(res.newBytes)}\n` +
          `• الملفات المحدّثة: ${res.updatedFiles.join('، ')}`;
        cvDom.dryRunResult.hidden = false;
        return;
      }

      cvDom.progressBar.value = 100;
      renderCvMetadata({
        path: res.path,
        exists: true,
        baseSha: res.baseSha,
        bytes: res.bytes,
        latestCommit: res.latestCommit,
      });
      cvDom.commitNote.value = '';
      clearStagedCvMemory();

      const link = document.createElement('a');
      link.href = res.commitUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'alert-link';
      link.textContent = 'عرض التحديث على GitHub';

      const msg = 'تم تحديث ونشر السيرة الذاتية PDF بنجاح! يتجدد النشر على Vercel خلال ~20 ثانية.';
      setSectionBanner(cvDom.banner, 'success', msg, link);
      showToast(msg, 'success');
    } catch (err) {
      if (err.code === 'BASE_SHA_CONFLICT') {
        await loadCvStatus();
        cvDom.errors.textContent = 'تم تحديث السيرة الذاتية من مكان آخر؛ تم جلب البصمة الجديدة تلقائياً، يمكنك إعادة الضغط على نشر الآن.';
        cvDom.errors.hidden = false;
      } else if (!handleApiError(err)) {
        cvDom.errors.textContent = err.message || 'تعذر تحديث ملف السيرة الذاتية';
        cvDom.errors.hidden = false;
      }
    } finally {
      cvDom.progress.hidden = true;
      state.busy = false;
      cvDom.btnClearStaged.disabled = false;
      if (cvState.staged) {
        cvDom.btnPublish.disabled = false;
        cvDom.btnDryRun.disabled = false;
      }
    }
  }

  function bindExtendedAdminEvents() {
    // Tabs
    if (dom.tabBtnProjects) dom.tabBtnProjects.addEventListener('click', () => switchAdminTab('projects'));
    if (dom.tabBtnCerts) dom.tabBtnCerts.addEventListener('click', () => switchAdminTab('certs'));
    if (dom.tabBtnCv) dom.tabBtnCv.addEventListener('click', () => switchAdminTab('cv'));

    // Certs Dashboard
    certsDom.btnBackup.addEventListener('click', downloadCertificatesBackupJson);
    certsDom.btnDeleteBackup.addEventListener('click', downloadCertificatesBackupJson);
    certsDom.btnRefresh.addEventListener('click', () => {
      certsDom.banner.hidden = true;
      loadCertificates();
    });
    certsDom.btnNew.addEventListener('click', openCreateCertEditor);
    certsDom.btnBackList.addEventListener('click', showCertsDashboardView);
    certsDom.btnCancelEditor.addEventListener('click', showCertsDashboardView);

    certsDom.btnSaveOrder.addEventListener('click', () => saveCertsReorder({ dryRun: false }));
    certsDom.btnDryRunOrder.addEventListener('click', () => saveCertsReorder({ dryRun: true }));
    certsDom.btnCancelOrder.addEventListener('click', cancelCertsReorder);

    // Certs Delete Modal
    certsDom.btnCloseDeleteModal.addEventListener('click', closeCertDeleteModal);
    certsDom.btnCancelDelete.addEventListener('click', closeCertDeleteModal);
    certsDom.deleteModal.addEventListener('click', (e) => {
      if (e.target === certsDom.deleteModal) closeCertDeleteModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !certsDom.deleteModal.hidden) closeCertDeleteModal();
    });
    certsDom.deleteConfirmInput.addEventListener('input', updateCertDeleteConfirmState);
    certsDom.btnDryRunDelete.addEventListener('click', () => executeCertDelete({ dryRun: true }));
    certsDom.btnConfirmDelete.addEventListener('click', () => executeCertDelete({ dryRun: false }));

    // Certs Editor Form
    certsDom.titleEn.addEventListener('input', () => {
      if (certsState.mode === 'create' && !certsState.manualSlug) {
        certsDom.id.value = slugify(certsDom.titleEn.value);
      }
      updateCertLivePreview();
    });
    certsDom.id.addEventListener('input', () => {
      if (certsState.mode === 'create') {
        certsState.manualSlug = certsDom.id.value.trim().length > 0;
      }
    });

    certsDom.issuerPreset.addEventListener('change', () => {
      const key = certsDom.issuerPreset.value;
      certsDom.customLogoWrap.hidden = key !== 'custom-logo';
      const preset = ISSUER_PRESETS[key];
      if (preset) {
        if (preset.ar) certsDom.issuerAr.value = preset.ar;
        if (preset.en) certsDom.issuerEn.value = preset.en;
        certsDom.iconStyle.value = preset.iconStyle;
      }
      updateCertLivePreview();
    });

    [
      certsDom.titleAr,
      certsDom.issuerAr,
      certsDom.issuerEn,
      certsDom.meta1Ar,
      certsDom.meta1En,
      certsDom.meta2Ar,
      certsDom.meta2En,
      certsDom.iconStyle,
      certsDom.featured,
    ].forEach((el) => {
      el.addEventListener('input', updateCertLivePreview);
      el.addEventListener('change', updateCertLivePreview);
    });

    certsDom.credentialMode.addEventListener('change', syncCertModeUI);
    certsDom.credentialUrl.addEventListener('input', renderCertSingleDocSlot);

    certsDom.docFileInput.addEventListener('change', (e) => {
      handleCertSingleFileChange(e.target.files && e.target.files[0]);
      e.target.value = '';
    });
    certsDom.logoFileInput.addEventListener('change', (e) => {
      handleCertCustomLogoChange(e.target.files && e.target.files[0]);
      e.target.value = '';
    });

    certsDom.galleryDropzone.addEventListener('click', () => certsDom.galleryFileInput.click());
    certsDom.galleryDropzone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        certsDom.galleryFileInput.click();
      }
    });
    certsDom.galleryDropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      certsDom.galleryDropzone.classList.add('drag-over');
    });
    certsDom.galleryDropzone.addEventListener('dragleave', () => {
      certsDom.galleryDropzone.classList.remove('drag-over');
    });
    certsDom.galleryDropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      certsDom.galleryDropzone.classList.remove('drag-over');
      handleCertGalleryFiles(e.dataTransfer && e.dataTransfer.files);
    });
    certsDom.galleryFileInput.addEventListener('change', (e) => {
      handleCertGalleryFiles(e.target.files);
      e.target.value = '';
    });

    certsDom.previewLangAr.addEventListener('click', () => {
      certsState.previewLang = 'ar';
      updateCertLivePreview();
    });
    certsDom.previewLangEn.addEventListener('click', () => {
      certsState.previewLang = 'en';
      updateCertLivePreview();
    });

    certsDom.form.addEventListener('submit', (e) => {
      e.preventDefault();
      handleSaveCertificate({ dryRun: false });
    });
    certsDom.btnDryRun.addEventListener('click', () => handleSaveCertificate({ dryRun: true }));

    // CV Manager Events
    cvDom.btnRefresh.addEventListener('click', () => {
      cvDom.banner.hidden = true;
      loadCvStatus();
    });
    cvDom.dropzone.addEventListener('click', () => cvDom.fileInput.click());
    cvDom.dropzone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        cvDom.fileInput.click();
      }
    });
    cvDom.dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      cvDom.dropzone.classList.add('drag-over');
    });
    cvDom.dropzone.addEventListener('dragleave', () => {
      cvDom.dropzone.classList.remove('drag-over');
    });
    cvDom.dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      cvDom.dropzone.classList.remove('drag-over');
      handleCvFileSelection(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]);
    });
    cvDom.fileInput.addEventListener('change', (e) => {
      handleCvFileSelection(e.target.files && e.target.files[0]);
      e.target.value = '';
    });
    cvDom.btnClearStaged.addEventListener('click', () => {
      clearStagedCvMemory();
      cvDom.dryRunResult.hidden = true;
      cvDom.errors.hidden = true;
    });
    cvDom.btnPublish.addEventListener('click', () => handlePublishCv({ dryRun: false }));
    cvDom.btnDryRun.addEventListener('click', () => handlePublishCv({ dryRun: true }));
  }

  async function init() {
    if (window.location.hostname.endsWith('github.io')) {
      dom.ghPagesWarning.hidden = false;
    }

    state.webpSupported = await checkWebpEncodingSupport();
    if (!state.webpSupported) {
      dom.webpUnsupportedBanner.hidden = false;
      dom.coverFileInput.disabled = true;
      dom.galleryFileInput.disabled = true;
    }

    bindEvents();
    bindExtendedAdminEvents();

    // Clean hook for Phase 5 (Delete & Reorder)
    window.PortfolioAdmin = {
      state,
      dom,
      apiFetch,
      handleApiError,
      renderProjectsList,
      loadProjects,
      setBanner,
      showToast,
    };

    try {
      const session = await apiFetch('/api/auth', { method: 'GET' });
      if (session.authenticated) {
        setAuthenticatedUI(true, session.branch);
        showDashboardView();
        await loadProjects();
      } else {
        setAuthenticatedUI(false);
      }
    } catch (_) {
      setAuthenticatedUI(false);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
