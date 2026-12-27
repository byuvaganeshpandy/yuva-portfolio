(function () {
  'use strict';

  const trigger = document.getElementById('get-in-touch-trigger');
  const heroTrigger = document.getElementById('hero-contact-trigger');
  const panel = document.getElementById('get-in-touch-panel');
  const chevron = document.getElementById('get-in-touch-chevron');

  if (!panel || !trigger) return;

  let isOpen = false;

  function setPanelOpen(nextOpen) {
    isOpen = Boolean(nextOpen);
    trigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    if (heroTrigger) {
      heroTrigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    }

    if (isOpen) {
      panel.removeAttribute('hidden');
      // Force layout before applying open class so transition always plays smoothly
      void panel.offsetWidth;
      panel.classList.add('is-open');
      if (chevron) {
        chevron.style.transform = 'rotate(180deg)';
      }
    } else {
      panel.classList.remove('is-open');
      if (chevron) {
        chevron.style.transform = 'rotate(0deg)';
      }
      window.setTimeout(function () {
        if (!isOpen) {
          panel.setAttribute('hidden', '');
        }
      }, 240);
    }
  }

  function togglePanel(event) {
    event.preventDefault();
    event.stopPropagation();
    setPanelOpen(!isOpen);
  }

  trigger.addEventListener('click', togglePanel);

  if (heroTrigger) {
    heroTrigger.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      // Scroll smoothly to top so the header dropdown is clearly visible, then open
      if (window.scrollY > 120) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      setPanelOpen(!isOpen);
    });
  }

  // Close when clicking outside the panel or trigger buttons
  document.addEventListener('click', function (event) {
    if (!isOpen) return;
    const target = event.target;
    if (
      panel.contains(target) ||
      trigger.contains(target) ||
      (heroTrigger && heroTrigger.contains(target))
    ) {
      return;
    }
    setPanelOpen(false);
  });

  // Close on Escape key for keyboard accessibility
  document.addEventListener('keydown', function (event) {
    if (isOpen && event.key === 'Escape') {
      setPanelOpen(false);
      trigger.focus();
    }
  });
})();
