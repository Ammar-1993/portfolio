// ===== Service Worker Registration =====
(() => {
  const BASE = './';
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register(`${BASE}sw.js`).catch(console.error);
    });
  }
})();

// ===== PWA Install Button & App Installed Handler =====
(() => {
  const installBtns = document.querySelectorAll('.install-btn-trigger');
  if (installBtns.length === 0) return;

  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
  if (isStandalone) {
    installBtns.forEach((btn) => { btn.hidden = true; });
    return;
  }

  let deferredPrompt = null;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installBtns.forEach((btn) => { btn.hidden = false; });
  });

  installBtns.forEach((installBtn) => {
    installBtn.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      installBtn.disabled = true;
      try {
        await deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;

        if (outcome === 'accepted') {
          const i18n = document.getElementById('i18n-data');
          const installedText = i18n ? i18n.dataset.installed : 'Installed ✅';
          installBtns.forEach((btn) => {
            const label = btn.querySelector('.btn-install__label');
            if (label) label.textContent = installedText;
            setTimeout(() => { btn.hidden = true; }, 1600);
          });
          deferredPrompt = null;
        } else {
          installBtns.forEach((btn) => {
            btn.hidden = true;
            btn.disabled = false;
          });
        }
      } catch (err) {
        console.error('Install prompt failed:', err);
        installBtns.forEach((btn) => { btn.disabled = false; });
      } finally {
        deferredPrompt = null;
      }
    });
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    const i18n = document.getElementById('i18n-data');
    const installedText = i18n ? i18n.dataset.installed : 'Installed ✅';
    installBtns.forEach((btn) => {
      const label = btn.querySelector('.btn-install__label');
      if (label) label.textContent = installedText;
      setTimeout(() => { btn.hidden = true; }, 1200);
    });
  });
})();

// ===== Delegated Visitor Interaction Tracking (Passive, Zero Latency) =====
(() => {
  'use strict';

  function resolveProjectLabel(anchorEl) {
    const item = anchorEl.closest('.portfolio-item');
    if (item) {
      const id = item.getAttribute('data-project-id');
      if (id) return id;
      const heading = item.querySelector('h3');
      if (heading && heading.textContent) return heading.textContent.trim();
    }
    const modalTitle = document.getElementById('case-modal-title');
    if (modalTitle && modalTitle.textContent) {
      return modalTitle.textContent.trim();
    }
    return 'unknown';
  }

  document.addEventListener(
    'click',
    (e) => {
      const target = e.target && typeof e.target.closest === 'function' ? e.target : null;
      if (!target) return;

      const lang = PortfolioAnalytics.getPageLang();

      // 1. CV / Resume PDF View or Download
      const cvLink = target.closest(
        'a[data-platform="resume"], a[href$="Ammar_Ali_Software_Engineer_CV.pdf"]'
      );
      if (cvLink) {
        PortfolioAnalytics.track('cv_download', { lang });
        return;
      }

      // 2. Project Live Preview (Card or Case Study Modal)
      const previewLink = target.closest('a.project-preview, #case-modal-preview-btn');
      if (previewLink) {
        PortfolioAnalytics.track('project_preview', {
          project: resolveProjectLabel(previewLink),
          lang,
        });
        return;
      }

      // 3. Project GitHub Repository (Card or Case Study Modal)
      const repoLink = target.closest('a.project-repo, #case-modal-repo-btn');
      if (repoLink) {
        PortfolioAnalytics.track('project_repo', {
          project: resolveProjectLabel(repoLink),
          lang,
        });
        return;
      }

      // 4. Direct Contact Channels (WhatsApp, Email, Phone)
      const waLink = target.closest('a.wa-fab, a[href^="https://wa.me/"]');
      if (waLink) {
        PortfolioAnalytics.track('contact_channel_click', { channel: 'whatsapp', lang });
        return;
      }

      const mailLink = target.closest('a[href^="mailto:"]');
      if (mailLink) {
        PortfolioAnalytics.track('contact_channel_click', { channel: 'email', lang });
        return;
      }

      const telLink = target.closest('a[href^="tel:"]');
      if (telLink) {
        PortfolioAnalytics.track('contact_channel_click', { channel: 'phone', lang });
      }
    },
    { passive: true }
  );
})();

// ===== Dynamic Copyright Year & Offline Retry Handler (CSP-strict) =====
(() => {
  'use strict';

  const yearEl = document.getElementById('copyright-year');
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  const offlineRetryBtn = document.getElementById('offline-retry-btn');
  if (offlineRetryBtn) {
    offlineRetryBtn.addEventListener('click', () => {
      window.location.reload();
    });
  }
})();
