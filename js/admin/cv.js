'use strict';

(() => {
  const app = window.__AdminApp;
  const {
    constants,
    state,
    registerLogoutCleanup,
    formatBytes,
    showToast,
    setSectionBanner,
    validateAndReadPdfFile,
    apiFetch,
    handleApiError,
    buildCommitLink,
  } = app;

  const { MAX_CV_PDF_BYTES } = constants;

  const cvState = {
    loaded: false,
    baseSha: '',
    currentBytes: 0,
    staged: null,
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

  function hideView() {
    if (cvDom.view) cvDom.view.hidden = true;
  }

  function showView() {
    cvDom.view.hidden = false;
  }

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
      if (!handleApiError(err, { bannerEl: cvDom.banner })) {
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
      const diffNote =
        cvState.currentBytes > 0 ? ` (الحالي: ${formatBytes(cvState.currentBytes)})` : '';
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

      const msg = 'تم تحديث ونشر السيرة الذاتية PDF بنجاح! يتجدد النشر على Vercel خلال ~20 ثانية.';
      setSectionBanner(cvDom.banner, 'success', msg, buildCommitLink(res.commitUrl));
      showToast(msg, 'success');
    } catch (err) {
      if (err.code === 'BASE_SHA_CONFLICT') {
        await loadCvStatus();
        cvDom.errors.textContent =
          'تم تحديث السيرة الذاتية من مكان آخر؛ تم جلب البصمة الجديدة تلقائياً، يمكنك إعادة الضغط على نشر الآن.';
        cvDom.errors.hidden = false;
      } else if (!handleApiError(err, { bannerEl: cvDom.banner })) {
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

  function bindEvents() {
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

  registerLogoutCleanup(() => {
    hideView();
    clearStagedCvMemory();
    cvState.loaded = false;
  });

  app.cv = {
    state: cvState,
    dom: cvDom,
    hideView,
    showView,
    loadCvStatus,
    bindEvents,
  };
})();
