// ===== Contact Form (AJAX via /api/contact) =====
(() => {
  'use strict';

  const form = document.getElementById('contact-form');
  const statusEl = document.getElementById('contact-status');
  if (!form || !statusEl) return;

  const formLoadedAt = Date.now();
  const isArabic = (document.documentElement.lang || '').toLowerCase().startsWith('ar');
  const lang = isArabic ? 'ar' : 'en';
  const endpoint = window.location.hostname === 'ammar-1993.github.io'
    ? 'https://ammar1993.vercel.app/api/contact'
    : '/api/contact';

  const submitBtn = form.querySelector('button[type="submit"]');
  const defaultBtnText = submitBtn ? submitBtn.textContent.trim() : '';

  const fields = {
    name: form.querySelector('#name'),
    email: form.querySelector('#email'),
    subject: form.querySelector('#subject'),
    message: form.querySelector('#message'),
    company: form.querySelector('#company'),
  };

  const errorEls = {
    name: form.querySelector('#name-error'),
    email: form.querySelector('#email-error'),
    subject: form.querySelector('#subject-error'),
    message: form.querySelector('#message-error'),
  };

  const VALIDATED_KEYS = ['name', 'email', 'subject', 'message'];
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  const UI_TEXT = isArabic
    ? {
        sending: 'جاري الإرسال...',
        emptyName: 'يرجى إدخال الاسم.',
        lengthName: 'يجب أن يكون الاسم بين حرفين و100 حرف.',
        emptyEmail: 'يرجى إدخال البريد الإلكتروني.',
        invalidEmail: 'يرجى إدخال بريد إلكتروني صحيح.',
        emptySubject: 'يرجى إدخال الموضوع.',
        lengthSubject: 'يجب أن يكون الموضوع بين حرفين و150 حرفاً.',
        emptyMessage: 'يرجى كتابة الرسالة.',
        lengthMessage: 'يجب أن تكون الرسالة بين 10 و3000 حرف.',
        success: 'تم إرسال رسالتك بنجاح! سأتواصل معك في أقرب وقت.',
        networkError: 'تعذّر الاتصال بالخادم حالياً. يمكنك مراسلتي مباشرة عبر البريد:',
      }
    : {
        sending: 'Sending...',
        emptyName: 'Please enter your name.',
        lengthName: 'Name must be between 2 and 100 characters.',
        emptyEmail: 'Please enter your email address.',
        invalidEmail: 'Please enter a valid email address.',
        emptySubject: 'Please enter a subject.',
        lengthSubject: 'Subject must be between 2 and 150 characters.',
        emptyMessage: 'Please enter your message.',
        lengthMessage: 'Message must be between 10 and 3000 characters.',
        success: 'Your message has been sent successfully! I will get back to you soon.',
        networkError: 'Unable to reach the server right now. You can email me directly at:',
      };

  function clearFieldError(key) {
    const input = fields[key];
    const errEl = errorEls[key];
    if (input) {
      input.removeAttribute('aria-invalid');
      const group = input.closest('.input-group');
      if (group) group.classList.remove('is-invalid');
    }
    if (errEl) {
      errEl.textContent = '';
      errEl.hidden = true;
    }
  }

  function setFieldError(key, message) {
    const input = fields[key];
    const errEl = errorEls[key];
    if (input) {
      input.setAttribute('aria-invalid', 'true');
      const group = input.closest('.input-group');
      if (group) group.classList.add('is-invalid');
    }
    if (errEl && message) {
      errEl.textContent = message;
      errEl.hidden = false;
    }
  }

  function clearStatus() {
    statusEl.hidden = true;
    statusEl.classList.remove('is-success', 'is-error');
    statusEl.textContent = '';
  }

  function showStatus(type, message, includeMailFallback = false) {
    statusEl.classList.remove('is-success', 'is-error');
    statusEl.classList.add(type === 'success' ? 'is-success' : 'is-error');
    statusEl.textContent = '';

    const span = document.createElement('span');
    span.textContent = message;
    statusEl.appendChild(span);

    if (includeMailFallback) {
      statusEl.appendChild(document.createTextNode(' '));
      const link = document.createElement('a');
      link.href = 'mailto:ammaralnggar@gmail.com';
      link.textContent = 'ammaralnggar@gmail.com';
      statusEl.appendChild(link);
    }

    statusEl.hidden = false;
  }

  function validateSingleField(key) {
    const input = fields[key];
    const val = input ? input.value.trim() : '';

    if (key === 'name') {
      if (!val) return UI_TEXT.emptyName;
      if (val.length < 2 || val.length > 100) return UI_TEXT.lengthName;
      return '';
    }
    if (key === 'email') {
      if (!val) return UI_TEXT.emptyEmail;
      if (val.length > 254 || !EMAIL_RE.test(val)) return UI_TEXT.invalidEmail;
      return '';
    }
    if (key === 'subject') {
      if (!val) return UI_TEXT.emptySubject;
      if (val.length < 2 || val.length > 150) return UI_TEXT.lengthSubject;
      return '';
    }
    if (key === 'message') {
      if (!val) return UI_TEXT.emptyMessage;
      if (val.length < 10 || val.length > 3000) return UI_TEXT.lengthMessage;
      return '';
    }
    return '';
  }

  VALIDATED_KEYS.forEach((key) => {
    const el = fields[key];
    if (!el) return;
    el.addEventListener('input', () => {
      if (el.getAttribute('aria-invalid') === 'true') {
        const err = validateSingleField(key);
        if (err) setFieldError(key, err);
        else clearFieldError(key);
      }
      if (!statusEl.hidden && statusEl.classList.contains('is-error')) {
        clearStatus();
      }
    });
  });

  function validateClient() {
    let firstInvalidInput = null;
    let hasErrors = false;

    VALIDATED_KEYS.forEach((key) => {
      const err = validateSingleField(key);
      if (err) {
        setFieldError(key, err);
        hasErrors = true;
        if (!firstInvalidInput && fields[key]) {
          firstInvalidInput = fields[key];
        }
      } else {
        clearFieldError(key);
      }
    });

    if (hasErrors) {
      return { ok: false, firstInvalidInput };
    }

    return {
      ok: true,
      payload: {
        name: fields.name ? fields.name.value.trim() : '',
        email: fields.email ? fields.email.value.trim() : '',
        subject: fields.subject ? fields.subject.value.trim() : '',
        message: fields.message ? fields.message.value.trim() : '',
        company: fields.company ? fields.company.value : '',
        lang,
        elapsedMs: Date.now() - formLoadedAt,
      },
    };
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (form.getAttribute('aria-busy') === 'true') return;

    clearStatus();
    const check = validateClient();
    if (!check.ok) {
      if (check.firstInvalidInput) check.firstInvalidInput.focus();
      return;
    }

    form.setAttribute('aria-busy', 'true');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = UI_TEXT.sending;
    }

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(check.payload),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (data && data.field && fields[data.field] && errorEls[data.field]) {
          setFieldError(data.field, data.error || validateSingleField(data.field));
          fields[data.field].focus();
        } else {
          showStatus(
            'error',
            (data && data.error) || UI_TEXT.networkError,
            !(data && data.error)
          );
        }
        return;
      }

      VALIDATED_KEYS.forEach((key) => clearFieldError(key));
      form.reset();
      PortfolioAnalytics.track('contact_submit', { lang });
      showStatus('success', (data && data.message) || UI_TEXT.success, false);
    } catch (_) {
      showStatus('error', UI_TEXT.networkError, true);
    } finally {
      form.removeAttribute('aria-busy');
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = defaultBtnText;
      }
    }
  });
})();
