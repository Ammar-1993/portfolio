'use strict';

(() => {
  const app = window.__AdminApp;
  const {
    state,
    shellDom,
    checkWebpEncodingSupport,
    apiFetch,
    setAuthenticatedUI,
    projects,
    certificates,
    cv,
  } = app;

  function switchAdminTab(tabName) {
    if (state.busy || !state.authenticated) return;
    state.activeTab = tabName;

    [
      [shellDom.tabBtnProjects, 'projects'],
      [shellDom.tabBtnCerts, 'certs'],
      [shellDom.tabBtnCv, 'cv'],
    ].forEach(([btn, key]) => {
      if (!btn) return;
      const active = key === tabName;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    shellDom.btnBackup.hidden = tabName === 'cv';

    projects.hideViews();
    certificates.hideViews();
    cv.hideView();

    if (tabName === 'projects') {
      projects.showDashboardView();
    } else if (tabName === 'certs') {
      certificates.showDashboardView();
      if (!certificates.state.loaded) {
        certificates.loadCertificates();
      }
    } else if (tabName === 'cv') {
      cv.showView();
      if (!cv.state.loaded) {
        cv.loadCvStatus();
      }
    }
  }

  function bindShellEvents() {
    shellDom.themeToggle.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      const next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try {
        localStorage.setItem('theme', next);
      } catch (_) {}
    });

    shellDom.btnTogglePw.addEventListener('click', () => {
      const show = shellDom.loginPassword.type === 'password';
      shellDom.loginPassword.type = show ? 'text' : 'password';
      shellDom.btnTogglePw.textContent = show ? 'إخفاء' : 'إظهار';
    });

    shellDom.loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      shellDom.loginError.hidden = true;
      const password = shellDom.loginPassword.value;
      if (!password) {
        shellDom.loginError.textContent = 'يرجى إدخال كلمة المرور';
        shellDom.loginError.hidden = false;
        return;
      }
      shellDom.btnLogin.disabled = true;
      try {
        const res = await apiFetch('/api/auth', {
          method: 'POST',
          body: JSON.stringify({ password }),
        });
        shellDom.loginPassword.value = '';
        setAuthenticatedUI(true, res.branch);
        switchAdminTab('projects');
        await projects.loadProjects();
      } catch (err) {
        shellDom.loginError.textContent = err.message || 'فشل تسجيل الدخول';
        shellDom.loginError.hidden = false;
      } finally {
        shellDom.btnLogin.disabled = false;
      }
    });

    shellDom.btnLogout.addEventListener('click', async () => {
      try {
        await apiFetch('/api/auth', { method: 'DELETE' });
      } catch (_) {}
      setAuthenticatedUI(false);
    });

    shellDom.btnBackup.addEventListener('click', () => {
      if (state.activeTab === 'certs') {
        certificates.downloadBackupJson();
      } else {
        projects.downloadBackupJson();
      }
    });

    if (shellDom.tabBtnProjects) {
      shellDom.tabBtnProjects.addEventListener('click', () => switchAdminTab('projects'));
    }
    if (shellDom.tabBtnCerts) {
      shellDom.tabBtnCerts.addEventListener('click', () => switchAdminTab('certs'));
    }
    if (shellDom.tabBtnCv) {
      shellDom.tabBtnCv.addEventListener('click', () => switchAdminTab('cv'));
    }
  }

  async function init() {
    if (window.location.hostname.endsWith('github.io')) {
      shellDom.ghPagesWarning.hidden = false;
    }

    state.webpSupported = await checkWebpEncodingSupport();
    projects.applyWebpSupportState(state.webpSupported);
    certificates.applyWebpSupportState(state.webpSupported);

    bindShellEvents();
    projects.bindEvents();
    certificates.bindEvents();
    cv.bindEvents();

    try {
      const session = await apiFetch('/api/auth', { method: 'GET' });
      if (session.authenticated) {
        setAuthenticatedUI(true, session.branch);
        switchAdminTab('projects');
        await projects.loadProjects();
      } else {
        setAuthenticatedUI(false);
      }
    } catch (_) {
      setAuthenticatedUI(false);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
