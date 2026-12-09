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
    compressImageToWebp,
    validateAndReadPdfFile,
    revokeItemUrl,
    nextFilename,
    apiFetch,
    handleApiError,
    downloadJsonFile,
    buildCommitLink,
  } = app;

  const { MAX_CERT_GALLERY, MAX_CERT_PDF_BYTES, SLUG_RE } = constants;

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

  function clearCertMediaMemory() {
    revokeItemUrl(certsState.customLogoItem);
    revokeItemUrl(certsState.singleDocItem);
    certsState.galleryItems.forEach(revokeItemUrl);
    certsState.customLogoItem = null;
    certsState.singleDocItem = null;
    certsState.galleryItems = [];
  }

  function hideViews() {
    if (certsDom.dashboardView) certsDom.dashboardView.hidden = true;
    if (certsDom.editorView) certsDom.editorView.hidden = true;
    clearCertMediaMemory();
  }

  function showDashboardView() {
    certsDom.editorView.hidden = true;
    certsDom.dashboardView.hidden = false;
    clearCertMediaMemory();
  }

  function downloadBackupJson() {
    downloadJsonFile({ certificates: certsState.certificates }, 'certificates-backup');
  }

  function handleCertsApiError(err) {
    if (err.status === 401 || err.code === 'BASE_SHA_CONFLICT') {
      forceCloseCertDeleteModal();
    }
    return handleApiError(err, {
      bannerEl: certsDom.banner,
      reloadLabel: 'تحديث الشهادات الآن',
      onConflictReload: () => {
        showDashboardView();
        loadCertificates();
      },
    });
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

    const dirty = certsState.certificates.some(
      (c, i) => c.id !== certsState.originalOrderSnapshot[i]
    );
    certsState.reorderDirty = dirty;
    if (!dirty) certsState.originalOrderSnapshot = null;
    certsDom.reorderBar.hidden = !dirty;
    certsDom.btnNew.disabled = dirty;
    renderCertificatesList();
  }

  function cancelCertsReorder() {
    if (state.busy || !certsState.originalOrderSnapshot) return;
    const byId = new Map(certsState.certificates.map((c) => [c.id, c]));
    certsState.certificates = certsState.originalOrderSnapshot
      .map((id) => byId.get(id))
      .filter(Boolean);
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

      const msg = 'تم حفظ ترتيب الشهادات بنجاح!';
      setSectionBanner(certsDom.banner, 'success', msg, buildCommitLink(res.commitUrl));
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
    if (shellDom.tabCountCerts) {
      shellDom.tabCountCerts.textContent = String(len);
      shellDom.tabCountCerts.hidden = false;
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
      const typeLabel =
        galleryLen > 0
          ? `${galleryLen} صور Lightbox`
          : cert.credentialUrl && cert.credentialUrl.endsWith('.pdf')
            ? 'ملف PDF'
            : 'صورة / رابط';
      const lockMsg = certsState.reorderDirty ? 'احفظ الترتيب أو ألغِه أولاً' : '';

      const iconHtml =
        !cert.icon || cert.icon === 'default-svg'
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

    const title =
      (isEn ? certsDom.titleEn.value : certsDom.titleAr.value).trim() ||
      (isEn ? 'Certificate Title' : 'عنوان الشهادة');
    const issuer =
      (isEn ? certsDom.issuerEn.value : certsDom.issuerAr.value).trim() ||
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

      card.querySelector('.cert-gal-alt-ar').addEventListener('input', (e) => {
        item.altAr = e.target.value;
      });
      card.querySelector('.cert-gal-alt-en').addEventListener('input', (e) => {
        item.altEn = e.target.value;
      });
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
    const isPdf =
      String(file.name || '').toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';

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
        const item = await compressImageToWebp(
          file,
          certsDom.id.value || titleEn || 'course',
          'images/certs'
        );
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
    if (!SLUG_RE.test(id)) {
      errors.push('المعرّف الفريد يجب أن يحتوي أحرفاً إنجليزية صغيرة وأرقاماً وشرطة فقط (3 إلى 80 محرفاً)');
    }
    if (certsState.mode === 'create' && certsState.certificates.some((c) => c.id === id)) {
      errors.push(`المعرّف "${id}" مستخدم بالفعل لشهادة أخرى`);
    }
    if (!issuerAr || !issuerEn) errors.push('اسم الجهة المانحة بالعربية والإنجليزية مطلوب');
    if ((m1Ar && !m1En) || (!m1Ar && m1En)) {
      errors.push('الوسم التعريفي 1 يجب إدخاله باللغتين معاً أو تركه فارغاً');
    }
    if ((m2Ar && !m2En) || (!m2Ar && m2En)) {
      errors.push('الوسم التعريفي 2 يجب إدخاله باللغتين معاً أو تركه فارغاً');
    }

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

        if (
          certsDom.issuerPreset.value === 'custom-logo' &&
          certsState.customLogoItem &&
          certsState.customLogoItem.uploadedSha
        ) {
          check.certificate.icon = certsState.customLogoItem.src;
          uploadedBlobs.push({
            path: certsState.customLogoItem.src,
            sha: certsState.customLogoItem.uploadedSha,
          });
        }
        if (
          check.mode === 'single' &&
          certsState.singleDocItem &&
          certsState.singleDocItem.uploadedSha &&
          certsDom.credentialUrl.value.trim() === certsState.singleDocItem.src
        ) {
          check.certificate.credentialUrl = certsState.singleDocItem.src;
          uploadedBlobs.push({
            path: certsState.singleDocItem.src,
            sha: certsState.singleDocItem.uploadedSha,
          });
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
      const url =
        certsState.mode === 'edit'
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

      showDashboardView();
      renderCertificatesList();

      const msg =
        certsState.mode === 'edit'
          ? 'تم حفظ تعديلات الشهادة بنجاح! يتجدد النشر على Vercel خلال ~20 ثانية.'
          : 'تم نشر الشهادة الجديدة بنجاح! يتجدد النشر على Vercel خلال ~20 ثانية.';
      setSectionBanner(certsDom.banner, 'success', msg, buildCommitLink(res.commitUrl));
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
        const deletedList =
          res.deletedAssets && res.deletedAssets.length > 0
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

      setSectionBanner(
        certsDom.banner,
        'success',
        'تم حذف الشهادة بنجاح!',
        buildCommitLink(res.commitUrl)
      );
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

  function applyWebpSupportState(supported) {
    if (!supported) {
      certsDom.logoFileInput.disabled = true;
      certsDom.galleryFileInput.disabled = true;
    }
  }

  function bindEvents() {
    certsDom.btnBackup.addEventListener('click', downloadBackupJson);
    certsDom.btnDeleteBackup.addEventListener('click', downloadBackupJson);
    certsDom.btnRefresh.addEventListener('click', () => {
      certsDom.banner.hidden = true;
      loadCertificates();
    });
    certsDom.btnNew.addEventListener('click', openCreateCertEditor);
    certsDom.btnBackList.addEventListener('click', showDashboardView);
    certsDom.btnCancelEditor.addEventListener('click', showDashboardView);

    certsDom.btnSaveOrder.addEventListener('click', () => saveCertsReorder({ dryRun: false }));
    certsDom.btnDryRunOrder.addEventListener('click', () => saveCertsReorder({ dryRun: true }));
    certsDom.btnCancelOrder.addEventListener('click', cancelCertsReorder);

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
  }

  registerLogoutCleanup(() => {
    forceCloseCertDeleteModal();
    hideViews();
    resetCertsReorderState();
    certsState.loaded = false;
  });

  app.certificates = {
    state: certsState,
    dom: certsDom,
    ISSUER_PRESETS,
    hideViews,
    showDashboardView,
    loadCertificates,
    downloadBackupJson,
    applyWebpSupportState,
    bindEvents,
  };
})();
