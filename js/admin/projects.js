'use strict';

(() => {
  const app = window.__AdminApp;
  const {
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
    compressImageToWebp,
    revokeItemUrl,
    apiFetch,
    handleApiError,
    downloadJsonFile,
    buildCommitLink,
  } = app;

  const {
    MAX_GALLERY_IMAGES,
    MAX_TECH_STACK,
    MAX_TECH_TAG_LEN,
    CARD_VISIBLE_TECH_LIMIT,
    MAX_CASE_TEXT_LEN,
    MAX_CASE_HIGHLIGHTS,
    MAX_CASE_HIGHLIGHT_LEN,
    SLUG_RE,
  } = constants;

  const projectsState = {
    projects: [],
    baseSha: '',
    mode: 'create',
    editingId: null,
    manualSlug: false,
    coverItem: null,
    galleryItems: [],
    previewLang: 'ar',
    reorderDirty: false,
    originalOrderSnapshot: null,
    deletingId: null,
    deleteTriggerEl: null,
  };

  const dom = {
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

  function setBanner(type, message, actionNode = null) {
    setSectionBanner(dom.dashboardBanner, type, message, actionNode);
  }

  function clearBanner() {
    clearSectionBanner(dom.dashboardBanner);
  }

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

  function clearEditorMediaMemory() {
    revokeItemUrl(projectsState.coverItem);
    projectsState.galleryItems.forEach(revokeItemUrl);
    projectsState.coverItem = null;
    projectsState.galleryItems = [];
  }

  function hideViews() {
    dom.dashboardView.hidden = true;
    dom.editorView.hidden = true;
    clearEditorMediaMemory();
  }

  function showDashboardView() {
    state.activeTab = 'projects';
    dom.editorView.hidden = true;
    dom.dashboardView.hidden = false;
    clearEditorMediaMemory();
  }

  function handleProjectsApiError(err) {
    if (err.status === 401 || err.code === 'BASE_SHA_CONFLICT') {
      forceCloseDeleteModal();
    }
    return handleApiError(err, {
      bannerEl: dom.dashboardBanner,
      reloadLabel: 'تحديث البيانات الآن',
      onConflictReload: () => {
        showDashboardView();
        loadProjects();
      },
    });
  }

  function downloadBackupJson() {
    downloadJsonFile({ projects: projectsState.projects }, 'portfolio-backup');
  }

  function resetReorderState() {
    projectsState.reorderDirty = false;
    projectsState.originalOrderSnapshot = null;
    dom.reorderBar.hidden = true;
    dom.btnNewProject.disabled = false;
  }

  function moveProject(idx, delta) {
    if (state.busy) return;
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= projectsState.projects.length) return;

    if (!projectsState.originalOrderSnapshot) {
      projectsState.originalOrderSnapshot = projectsState.projects.map((p) => p.id);
    }

    const tmp = projectsState.projects[idx];
    projectsState.projects[idx] = projectsState.projects[targetIdx];
    projectsState.projects[targetIdx] = tmp;

    const isStillDirty = projectsState.projects.some(
      (p, i) => p.id !== projectsState.originalOrderSnapshot[i]
    );
    projectsState.reorderDirty = isStillDirty;
    if (!isStillDirty) {
      projectsState.originalOrderSnapshot = null;
    }
    dom.reorderBar.hidden = !isStillDirty;
    dom.btnNewProject.disabled = isStillDirty;
    renderProjectsList();
  }

  function cancelReorder() {
    if (state.busy || !projectsState.originalOrderSnapshot) return;
    const byId = new Map(projectsState.projects.map((p) => [p.id, p]));
    projectsState.projects = projectsState.originalOrderSnapshot
      .map((id) => byId.get(id))
      .filter(Boolean);
    resetReorderState();
    renderProjectsList();
  }

  async function saveReorder({ dryRun = false } = {}) {
    if (state.busy || !projectsState.reorderDirty) return;
    state.busy = true;
    dom.btnSaveOrder.disabled = true;
    dom.btnDryRunOrder.disabled = true;
    dom.btnCancelOrder.disabled = true;
    renderProjectsList();

    try {
      const order = projectsState.projects.map((p) => p.id);
      const res = await apiFetch('/api/projects', {
        method: 'PATCH',
        body: JSON.stringify({
          baseSha: projectsState.baseSha,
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

      projectsState.projects = res.projects;
      projectsState.baseSha = res.baseSha;
      resetReorderState();

      const msg = 'تم حفظ ترتيب المشاريع بنجاح! يتجدد النشر على Vercel خلال ~20 ثانية.';
      setBanner('success', msg, buildCommitLink(res.commitUrl));
      showToast(msg, 'success');
    } catch (err) {
      if (!handleProjectsApiError(err)) {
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
    if (!projectsState.deletingId) {
      dom.btnConfirmDelete.disabled = true;
      return;
    }
    const matches = dom.deleteConfirmInput.value.trim() === projectsState.deletingId;
    dom.btnConfirmDelete.disabled = state.busy || !matches;
  }

  function forceCloseDeleteModal() {
    if (!dom.deleteModal || dom.deleteModal.hidden) return;
    dom.deleteModal.hidden = true;
    document.body.style.overflow = '';
    const trigger = projectsState.deleteTriggerEl;
    projectsState.deletingId = null;
    projectsState.deleteTriggerEl = null;
    if (trigger && typeof trigger.focus === 'function' && trigger.isConnected) {
      trigger.focus();
    }
  }

  function closeDeleteModal() {
    if (state.busy) return;
    forceCloseDeleteModal();
  }

  function openDeleteModal(id, triggerEl) {
    const project = projectsState.projects.find((p) => p.id === id);
    if (!project) return;
    projectsState.deletingId = id;
    projectsState.deleteTriggerEl = triggerEl || null;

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
    if (state.busy || !projectsState.deletingId) return;
    if (!dryRun && dom.deleteConfirmInput.value.trim() !== projectsState.deletingId) return;

    dom.deleteModalError.hidden = true;
    dom.deleteDryRunResult.hidden = true;

    state.busy = true;
    dom.btnConfirmDelete.disabled = true;
    dom.btnDryRunDelete.disabled = true;
    dom.btnCancelDelete.disabled = true;
    dom.btnCloseDeleteModal.disabled = true;

    try {
      const targetId = projectsState.deletingId;
      const res = await apiFetch(`/api/projects?id=${encodeURIComponent(targetId)}`, {
        method: 'DELETE',
        body: JSON.stringify({
          baseSha: projectsState.baseSha,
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

      projectsState.projects = res.projects;
      projectsState.baseSha = res.baseSha;
      state.busy = false;
      forceCloseDeleteModal();
      renderProjectsList();

      const deletedCount = Array.isArray(res.deletedImages) ? res.deletedImages.length : 0;
      const msg = `تم حذف المشروع (${deletedCount} صور غير مستخدمة حُذفت). يتجدد النشر على Vercel خلال ~20 ثانية.`;
      setBanner('success', msg, buildCommitLink(res.commitUrl));
      showToast('تم حذف المشروع بنجاح', 'success');
    } catch (err) {
      if (!handleProjectsApiError(err)) {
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
    const count = projectsState.projects.length;
    dom.projectsCount.textContent = String(count);
    if (shellDom.tabCountProjects) shellDom.tabCountProjects.textContent = String(count);
    dom.projectsList.textContent = '';

    if (count === 0) {
      const empty = document.createElement('div');
      empty.className = 'alert alert-info';
      empty.textContent = 'لا توجد مشاريع حالياً. اضغط على "إضافة مشروع جديد" للبدء.';
      dom.projectsList.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    projectsState.projects.forEach((project, idx) => {
      const card = document.createElement('article');
      card.className = 'project-card';
      card.dataset.projectId = project.id;
      card.dataset.index = String(idx);

      const catLabel = project.category === 'mobile-project' ? 'موبايل' : 'ويب';
      const galleryLen = Array.isArray(project.gallery) ? project.gallery.length : 0;
      const techLen = Array.isArray(project.techStack) ? project.techStack.length : 0;
      const hasCase = hasProjectCaseStudy(project);
      const hasPreview =
        project.preview && isSafePreviewUrl(project.preview) && !project.preview.includes('example.com');
      const lockMsg = projectsState.reorderDirty ? 'احفظ الترتيب أو ألغِه أولاً' : '';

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
          <button type="button" class="btn btn-outline btn-sm btn-edit-project" ${projectsState.reorderDirty || state.busy ? 'disabled' : ''} ${lockMsg ? `title="${lockMsg}"` : ''}>تعديل</button>
          <button type="button" class="btn btn-danger-ghost btn-sm btn-delete-project" ${projectsState.reorderDirty || state.busy ? 'disabled' : ''} ${lockMsg ? `title="${lockMsg}"` : ''}>حذف</button>
          ${hasPreview ? `<a class="btn btn-ghost btn-sm" href="${escapeHtml(project.preview)}" target="_blank" rel="noopener noreferrer">معاينة ↗</a>` : ''}
          <div class="project-reorder-group">
            <button type="button" class="btn btn-ghost btn-sm btn-order-up" aria-label="تقديم المشروع للأعلى" ${idx === 0 || state.busy ? 'disabled' : ''}>▲</button>
            <button type="button" class="btn btn-ghost btn-sm btn-order-down" aria-label="تأخير المشروع للأسفل" ${idx === count - 1 || state.busy ? 'disabled' : ''}>▼</button>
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
      projectsState.projects = Array.isArray(data.projects) ? data.projects : [];
      projectsState.baseSha = data.baseSha || '';
      if (data.branch) {
        state.branch = data.branch;
        shellDom.branchBadge.textContent = state.branch;
      }
      renderProjectsList();
      dom.projectsList.hidden = false;
    } catch (err) {
      if (!handleProjectsApiError(err)) {
        setBanner('danger', err.message || 'تعذر جلب قائمة المشاريع');
      }
    } finally {
      dom.projectsLoading.hidden = true;
    }
  }

  function updateDuplicateCoverBanner() {
    if (!projectsState.coverItem) {
      dom.duplicateCoverBanner.hidden = true;
      return;
    }
    const hasDup = projectsState.galleryItems.some((item) => item.src === projectsState.coverItem.src);
    dom.duplicateCoverBanner.hidden = !hasDup;
  }

  function updateAspectRatioHint() {
    const items = [projectsState.coverItem, ...projectsState.galleryItems].filter(
      (x) => x && x.width && x.height
    );
    if (items.length < 2) {
      dom.aspectRatioWarning.hidden = true;
      return;
    }
    const ratios = items.map((x) => x.width / x.height);
    const minR = Math.min(...ratios);
    const maxR = Math.max(...ratios);
    if (minR > 0 && (maxR - minR) / minR > 0.25) {
      dom.aspectRatioWarning.textContent =
        'ملاحظة: بعض اللقطات الجديدة لها نسبة أبعاد تختلف كثيراً عن البقية. يُفضّل استخدام نسبة متقاربة (16:9 أو 4:3) لتناسق المعرض.';
      dom.aspectRatioWarning.hidden = false;
    } else {
      dom.aspectRatioWarning.hidden = true;
    }
  }

  function renderCoverSlot() {
    if (!projectsState.coverItem) {
      dom.coverSlot.hidden = true;
      dom.coverSlot.removeAttribute('src');
      dom.coverPlaceholder.hidden = false;
      dom.coverMetaBadge.hidden = true;
    } else {
      dom.coverSlot.src = projectsState.coverItem.objectUrl || projectsState.coverItem.src;
      dom.coverSlot.hidden = false;
      dom.coverPlaceholder.hidden = true;
      dom.coverMetaBadge.textContent = projectsState.coverItem.isNew
        ? `WebP • ${formatBytes(projectsState.coverItem.bytes)}`
        : 'موجودة مسبقاً';
      dom.coverMetaBadge.hidden = false;
    }
    updateDuplicateCoverBanner();
    updateAspectRatioHint();
    updateLivePreview();
  }

  function renderGalleryList() {
    dom.galleryCounter.textContent = `${projectsState.galleryItems.length} / ${MAX_GALLERY_IMAGES}`;
    dom.galleryList.textContent = '';

    projectsState.galleryItems.forEach((item, idx) => {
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
            <button type="button" class="btn btn-ghost btn-sm btn-move-down" ${idx === projectsState.galleryItems.length - 1 ? 'disabled' : ''}>▼</button>
            <button type="button" class="btn btn-danger-ghost btn-sm btn-remove-shot">حذف</button>
          </div>
        </div>
      `;

      card.querySelector('.gallery-alt-ar').addEventListener('input', (e) => {
        item.altAr = e.target.value;
      });
      card.querySelector('.gallery-alt-en').addEventListener('input', (e) => {
        item.altEn = e.target.value;
      });

      card.querySelector('.btn-set-cover').addEventListener('click', () => {
        const previousCover = projectsState.coverItem;
        const chosen = projectsState.galleryItems[idx];
        const prevAltAr = dom.fieldCoverAltAr.value;
        const prevAltEn = dom.fieldCoverAltEn.value;

        projectsState.coverItem = chosen;
        dom.fieldCoverAltAr.value = chosen.altAr || prevAltAr;
        dom.fieldCoverAltEn.value = chosen.altEn || prevAltEn;

        if (previousCover) {
          previousCover.altAr = prevAltAr;
          previousCover.altEn = prevAltEn;
          projectsState.galleryItems.splice(idx, 1, previousCover);
        } else {
          projectsState.galleryItems.splice(idx, 1);
        }
        renderCoverSlot();
        renderGalleryList();
      });

      card.querySelector('.btn-move-up').addEventListener('click', () => {
        if (idx === 0) return;
        const tmp = projectsState.galleryItems[idx - 1];
        projectsState.galleryItems[idx - 1] = projectsState.galleryItems[idx];
        projectsState.galleryItems[idx] = tmp;
        renderGalleryList();
      });

      card.querySelector('.btn-move-down').addEventListener('click', () => {
        if (idx >= projectsState.galleryItems.length - 1) return;
        const tmp = projectsState.galleryItems[idx + 1];
        projectsState.galleryItems[idx + 1] = projectsState.galleryItems[idx];
        projectsState.galleryItems[idx] = tmp;
        renderGalleryList();
      });

      card.querySelector('.btn-remove-shot').addEventListener('click', () => {
        const [removed] = projectsState.galleryItems.splice(idx, 1);
        revokeItemUrl(removed);
        renderGalleryList();
      });

      dom.galleryList.appendChild(card);
    });

    updateDuplicateCoverBanner();
    updateAspectRatioHint();
    updateLivePreview();
  }

  function updateLivePreview() {
    const isEn = projectsState.previewLang === 'en';
    dom.livePreviewCard.setAttribute('dir', isEn ? 'ltr' : 'rtl');
    dom.previewLangAr.classList.toggle('active', !isEn);
    dom.previewLangAr.setAttribute('aria-pressed', String(!isEn));
    dom.previewLangEn.classList.toggle('active', isEn);
    dom.previewLangEn.setAttribute('aria-pressed', String(isEn));

    const title =
      (isEn ? dom.fieldTitleEn.value : dom.fieldTitleAr.value).trim() ||
      (isEn ? 'Project Title' : 'عنوان المشروع');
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
        techTags.slice(0, CARD_VISIBLE_TECH_LIMIT).forEach((tag) => {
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

    const showLink = Boolean(
      previewUrl && isSafePreviewUrl(previewUrl) && !previewUrl.includes('example.com') && previewUrl !== '#'
    );
    const showRepo = Boolean(
      repoUrl &&
        isSafePreviewUrl(repoUrl) &&
        !repoUrl.includes('example.com') &&
        repoUrl !== '#' &&
        repoUrl !== previewUrl
    );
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

    if (projectsState.coverItem) {
      dom.previewCardImg.src = projectsState.coverItem.objectUrl || projectsState.coverItem.src;
      dom.previewCardImg.alt =
        (isEn ? dom.fieldCoverAltEn.value : dom.fieldCoverAltAr.value).trim() || title;
      dom.previewCardImg.hidden = false;
      dom.previewCardEmpty.hidden = true;
    } else {
      dom.previewCardImg.hidden = true;
      dom.previewCardEmpty.hidden = false;
    }

    if (projectsState.galleryItems.length > 0) {
      const total = projectsState.galleryItems.length + (projectsState.coverItem ? 1 : 0);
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

    projectsState.mode = 'create';
    projectsState.editingId = null;
    projectsState.manualSlug = false;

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
    const project = projectsState.projects.find((p) => p.id === id);
    if (!project) return;

    clearBanner();
    clearEditorMediaMemory();
    resetEditorCommon();

    projectsState.mode = 'edit';
    projectsState.editingId = project.id;
    projectsState.manualSlug = true;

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

    projectsState.coverItem = project.cover
      ? {
          isNew: false,
          src: project.cover,
          altAr: project.coverAlt ? project.coverAlt.ar || '' : '',
          altEn: project.coverAlt ? project.coverAlt.en || '' : '',
        }
      : null;

    projectsState.galleryItems = Array.isArray(project.gallery)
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
    if (!SLUG_RE.test(id)) {
      errors.push('المعرّف الفريد يجب أن يحتوي أحرفاً إنجليزية صغيرة وأرقاماً وشرطة فقط (3 إلى 80 محرفاً)');
    }
    if (projectsState.mode === 'create' && projectsState.projects.some((p) => p.id === id)) {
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
      errors.push(
        `عدد أسطر «أبرز المميزات» بالعربية (${highlightsArLines.length}) يجب أن يطابق عدد الأسطر بالإنجليزية (${highlightsEnLines.length})`
      );
    } else if (highlightsArLines.length > MAX_CASE_HIGHLIGHTS) {
      errors.push(`الحد الأقصى لنقاط «أبرز المميزات» هو ${MAX_CASE_HIGHLIGHTS} نقاط`);
    } else if (
      highlightsArLines.some((l) => l.length > MAX_CASE_HIGHLIGHT_LEN) ||
      highlightsEnLines.some((l) => l.length > MAX_CASE_HIGHLIGHT_LEN)
    ) {
      errors.push(`كل نقطة في «أبرز المميزات» يجب ألا تتجاوز ${MAX_CASE_HIGHLIGHT_LEN} حرفاً`);
    }

    if (!projectsState.coverItem) {
      errors.push('صورة الغلاف مطلوبة');
    } else {
      if (!coverAltAr) errors.push('وصف الغلاف البديل (عربي) مطلوب');
      if (!coverAltEn) errors.push('وصف الغلاف البديل (إنجليزي) مطلوب');
    }

    if (projectsState.galleryItems.length > MAX_GALLERY_IMAGES) {
      errors.push(`الحد الأقصى للقطات الشاشات هو ${MAX_GALLERY_IMAGES} لقطة`);
    }

    projectsState.galleryItems.forEach((item, idx) => {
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
    project.cover =
      dryRun && projectsState.coverItem.isNew
        ? `images/portfolio/${projectsState.coverItem.filename}`
        : projectsState.coverItem.src;
    project.coverAlt = { ar: coverAltAr, en: coverAltEn };
    project.preview = preview;
    if (repoUrl) project.repoUrl = repoUrl;
    if (techStack.length > 0) project.techStack = techStack;

    const hasCase = Boolean(
      (problemAr && problemEn) || (solutionAr && solutionEn) || highlightsArLines.length > 0
    );
    if (hasCase) {
      project.caseStudy = {};
      if (problemAr && problemEn) project.caseStudy.problem = { ar: problemAr, en: problemEn };
      if (solutionAr && solutionEn) project.caseStudy.solution = { ar: solutionAr, en: solutionEn };
      if (highlightsArLines.length > 0) {
        project.caseStudy.highlights = highlightsArLines.map((arText, idx) => ({
          ar: arText,
          en: highlightsEnLines[idx],
        }));
      }
    }

    project.gallery = projectsState.galleryItems.map((item) => ({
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
        if (projectsState.coverItem && projectsState.coverItem.isNew && !projectsState.coverItem.uploadedSha) {
          toUpload.push(projectsState.coverItem);
        }
        projectsState.galleryItems.forEach((item) => {
          if (item.isNew && !item.uploadedSha && item !== projectsState.coverItem) {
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

        [projectsState.coverItem, ...projectsState.galleryItems]
          .filter(Boolean)
          .forEach((item) => {
            if (item.isNew && item.uploadedSha) {
              uploadedBlobs.push({ path: item.src, sha: item.uploadedSha });
            }
          });

        check.project.cover = projectsState.coverItem.src;
        check.project.gallery.forEach((g, idx) => {
          g.src = projectsState.galleryItems[idx].src;
        });

        dom.publishProgressLabel.textContent = 'جاري حفظ المشروع وتحديث صفحات الموقع...';
        dom.publishProgressBar.value = 90;
      }

      const method = projectsState.mode === 'edit' ? 'PUT' : 'POST';
      const url =
        projectsState.mode === 'edit'
          ? `/api/projects?id=${encodeURIComponent(projectsState.editingId)}`
          : '/api/projects';
      const payload = {
        baseSha: projectsState.baseSha,
        dryRun,
        project: check.project,
        uploadedBlobs,
        ...(projectsState.mode === 'create'
          ? { position: dom.fieldPosition.value }
          : { deleteOrphanImages: dom.fieldDeleteOrphans.checked }),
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
      projectsState.projects = res.projects;
      projectsState.baseSha = res.baseSha;

      showDashboardView();
      renderProjectsList();

      const msg =
        projectsState.mode === 'edit'
          ? 'تم حفظ تعديلات المشروع بنجاح! يتجدد النشر على Vercel خلال ~20 ثانية.'
          : 'تم نشر المشروع الجديد بنجاح! يتجدد النشر على Vercel خلال ~20 ثانية.';
      setBanner('success', msg, buildCommitLink(res.commitUrl));
      showToast(msg, 'success');
    } catch (err) {
      if (!handleProjectsApiError(err)) {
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
      const compressed = await compressImageToWebp(
        file,
        dom.fieldId.value || dom.fieldTitleEn.value
      );
      const prev = projectsState.coverItem;
      projectsState.coverItem = compressed;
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
    const remaining = MAX_GALLERY_IMAGES - projectsState.galleryItems.length;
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
        const indexNum = projectsState.galleryItems.length + 1;
        item.altAr = titleAr ? `${titleAr} - واجهة ${indexNum}` : `لقطة شاشة ${indexNum}`;
        item.altEn = titleEn ? `${titleEn} - Interface ${indexNum}` : `Screenshot ${indexNum}`;
        projectsState.galleryItems.push(item);
      } catch (err) {
        showToast(err.message, 'danger');
      }
    }
    renderGalleryList();
  }

  function applyWebpSupportState(supported) {
    if (!supported) {
      dom.webpUnsupportedBanner.hidden = false;
      dom.coverFileInput.disabled = true;
      dom.galleryFileInput.disabled = true;
    }
  }

  function bindEvents() {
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
      if (projectsState.mode === 'create' && !projectsState.manualSlug) {
        dom.fieldId.value = slugify(dom.fieldTitleEn.value);
      }
      updateLivePreview();
    });

    dom.fieldId.addEventListener('input', () => {
      if (projectsState.mode === 'create') {
        projectsState.manualSlug = dom.fieldId.value.trim().length > 0;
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
      projectsState.previewLang = 'ar';
      updateLivePreview();
    });
    dom.previewLangEn.addEventListener('click', () => {
      projectsState.previewLang = 'en';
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
      if (!projectsState.coverItem) return;
      const before = projectsState.galleryItems.length;
      projectsState.galleryItems = projectsState.galleryItems.filter((item) => {
        const keep = item.src !== projectsState.coverItem.src;
        if (!keep) revokeItemUrl(item);
        return keep;
      });
      if (projectsState.galleryItems.length < before) {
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

  registerLogoutCleanup(() => {
    forceCloseDeleteModal();
    hideViews();
    resetReorderState();
  });

  app.projects = {
    state: projectsState,
    dom,
    hideViews,
    showDashboardView,
    loadProjects,
    downloadBackupJson,
    applyWebpSupportState,
    bindEvents,
  };
})();
