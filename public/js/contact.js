(function () {
  'use strict';

  const form = document.getElementById('contact-form');
  if (!form) return;

  const nameInput = document.getElementById('contact-name');
  const emailInput = document.getElementById('contact-email');
  const phoneInput = document.getElementById('contact-phone');
  const subjectInput = document.getElementById('contact-subject');
  const messageInput = document.getElementById('contact-message');
  const honeypotInput = document.getElementById('contact-website');
  const submitBtn = document.getElementById('contact-submit-btn');
  const submitLabel = document.getElementById('contact-submit-label');
  const submitIcon = document.getElementById('contact-submit-icon');
  const submitSpinner = document.getElementById('contact-submit-spinner');
  const statusBanner = document.getElementById('contact-status');
  const turnstileWrapper = document.getElementById('turnstile-wrapper');
  const turnstileContainer = document.getElementById('turnstile-container');

  const fieldMap = {
    fullName: { input: nameInput, errorEl: document.getElementById('error-contact-name') },
    email: { input: emailInput, errorEl: document.getElementById('error-contact-email') },
    phone: { input: phoneInput, errorEl: document.getElementById('error-contact-phone') },
    subject: { input: subjectInput, errorEl: document.getElementById('error-contact-subject') },
    message: { input: messageInput, errorEl: document.getElementById('error-contact-message') },
  };

  const EMAIL_REGEX =
    /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;
  const PHONE_CHARS_REGEX = /^\+?[0-9\s().-]+$/;

  let isSubmitting = false;
  let turnstileEnabled = false;
  let turnstileWidgetId = null;
  let turnstileToken = '';

  function clearFieldErrors() {
    Object.values(fieldMap).forEach(function (entry) {
      if (entry.errorEl) {
        entry.errorEl.textContent = '';
        entry.errorEl.classList.add('hidden');
      }
      if (entry.input) {
        entry.input.removeAttribute('aria-invalid');
        entry.input.classList.remove('border-error');
      }
    });
  }

  function showFieldError(field, message) {
    const entry = fieldMap[field];
    if (!entry) return;
    if (entry.errorEl) {
      entry.errorEl.textContent = message;
      entry.errorEl.classList.remove('hidden');
    }
    if (entry.input) {
      entry.input.setAttribute('aria-invalid', 'true');
      entry.input.classList.add('border-error');
    }
  }

  function showStatus(type, message) {
    if (!statusBanner) return;
    statusBanner.classList.remove(
      'hidden',
      'bg-tertiary-container/15',
      'border-tertiary/40',
      'text-tertiary',
      'bg-error-container/20',
      'border-error/40',
      'text-error'
    );
    if (type === 'success') {
      statusBanner.classList.add(
        'bg-tertiary-container/15',
        'border-tertiary/40',
        'text-tertiary'
      );
      statusBanner.setAttribute('role', 'status');
    } else {
      statusBanner.classList.add(
        'bg-error-container/20',
        'border-error/40',
        'text-error'
      );
      statusBanner.setAttribute('role', 'alert');
    }
    statusBanner.textContent = message;
  }

  function hideStatus() {
    if (!statusBanner) return;
    statusBanner.textContent = '';
    statusBanner.classList.add('hidden');
  }

  function setLoading(loading) {
    isSubmitting = loading;
    if (submitBtn) {
      submitBtn.disabled = loading;
      submitBtn.setAttribute('aria-busy', loading ? 'true' : 'false');
      if (loading) {
        submitBtn.classList.add('opacity-70', 'cursor-not-allowed');
      } else {
        submitBtn.classList.remove('opacity-70', 'cursor-not-allowed');
      }
    }
    if (submitLabel) {
      submitLabel.textContent = loading ? 'Sending...' : 'Send Message';
    }
    if (submitIcon) {
      submitIcon.classList.toggle('hidden', loading);
    }
    if (submitSpinner) {
      submitSpinner.classList.toggle('hidden', !loading);
    }
  }

  function resetTurnstile() {
    turnstileToken = '';
    if (turnstileWidgetId !== null && window.turnstile) {
      try {
        window.turnstile.reset(turnstileWidgetId);
      } catch (_err) {
        // Ignore widget reset errors
      }
    }
  }

  function validateClientSide(payload) {
    const errors = {};

    if (!payload.fullName || payload.fullName.length < 2) {
      errors.fullName = 'Please enter your full name (at least 2 characters).';
    }

    if (!payload.email || payload.email.includes('..') || !EMAIL_REGEX.test(payload.email)) {
      errors.email = 'Please enter a valid email address.';
    }

    if (payload.phone) {
      const digits = payload.phone.replace(/\D/g, '');
      if (!PHONE_CHARS_REGEX.test(payload.phone) || digits.length < 7 || digits.length > 15) {
        errors.phone = 'Please enter a valid phone number (7–15 digits, optional + country code).';
      }
    }

    if (!payload.subject || payload.subject.length < 2) {
      errors.subject = 'Please enter a subject for your enquiry.';
    }

    if (!payload.message || payload.message.length < 10) {
      errors.message = 'Please share a brief message (at least 10 characters).';
    }

    return errors;
  }

  // Load Cloudflare Turnstile only if enabled on the server
  function initTurnstile() {
    fetch('/api/contact/config', { headers: { Accept: 'application/json' } })
      .then(function (res) {
        return res.ok ? res.json() : null;
      })
      .then(function (config) {
        if (!config || !config.turnstileEnabled || !config.turnstileSiteKey) {
          return;
        }
        turnstileEnabled = true;
        if (turnstileWrapper) {
          turnstileWrapper.classList.remove('hidden');
        }

        window.onPortfolioTurnstileLoad = function () {
          if (!window.turnstile || !turnstileContainer) return;
          turnstileWidgetId = window.turnstile.render(turnstileContainer, {
            sitekey: config.turnstileSiteKey,
            theme: 'dark',
            callback: function (token) {
              turnstileToken = token || '';
            },
            'expired-callback': function () {
              turnstileToken = '';
            },
            'error-callback': function () {
              turnstileToken = '';
            },
          });
        };

        const script = document.createElement('script');
        script.src =
          'https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onPortfolioTurnstileLoad&render=explicit';
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      })
      .catch(function () {
        // Non-fatal: server remains authoritative
      });
  }

  // Clear field-specific error styling as soon as the user edits a field
  Object.entries(fieldMap).forEach(function ([field, entry]) {
    if (!entry.input) return;
    entry.input.addEventListener('input', function () {
      if (entry.errorEl) {
        entry.errorEl.textContent = '';
        entry.errorEl.classList.add('hidden');
      }
      entry.input.removeAttribute('aria-invalid');
      entry.input.classList.remove('border-error');
    });
  });

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (isSubmitting) return;

    clearFieldErrors();
    hideStatus();

    const payload = {
      fullName: (nameInput?.value || '').trim(),
      email: (emailInput?.value || '').trim(),
      phone: (phoneInput?.value || '').trim(),
      subject: (subjectInput?.value || '').trim(),
      message: (messageInput?.value || '').trim(),
      website: honeypotInput ? honeypotInput.value : '',
      turnstileToken: turnstileToken,
    };

    const clientErrors = validateClientSide(payload);
    if (Object.keys(clientErrors).length > 0) {
      Object.entries(clientErrors).forEach(function ([field, msg]) {
        showFieldError(field, msg);
      });
      showStatus('error', 'Please fix the highlighted fields before submitting.');
      const firstInvalidKey = Object.keys(clientErrors)[0];
      if (fieldMap[firstInvalidKey]?.input) {
        fieldMap[firstInvalidKey].input.focus();
      }
      return;
    }

    if (turnstileEnabled && !turnstileToken) {
      showStatus('error', 'Please complete the security verification check.');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });

      let result = null;
      try {
        result = await response.json();
      } catch (_parseErr) {
        result = null;
      }

      if (response.ok && result && result.success === true && result.id) {
        showStatus(
          'success',
          result.message ||
            'Your enquiry has been sent successfully. Thank you for reaching out!'
        );
        form.reset();
        resetTurnstile();
      } else {
        if (result && result.errors && typeof result.errors === 'object') {
          Object.entries(result.errors).forEach(function ([field, msg]) {
            if (typeof msg === 'string') {
              showFieldError(field, msg);
            }
          });
        }
        const errorMsg =
          (result && typeof result.error === 'string' && result.error) ||
          'Unable to send your message right now. Please try again later.';
        showStatus('error', errorMsg);
        resetTurnstile();
      }
    } catch (_networkErr) {
      showStatus(
        'error',
        'Network error. Please check your connection and try again.'
      );
      resetTurnstile();
    } finally {
      setLoading(false);
    }
  });

  initTurnstile();
})();
