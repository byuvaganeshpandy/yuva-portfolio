(function () {
  'use strict';

  const root = document.documentElement;
  const prefersReduced =
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Enable progressive enhancement styles immediately
  root.classList.add('js-anim-ready');

  function revealElement(el) {
    el.classList.add('is-visible');
  }

  function register(el, variant, delayMs) {
    if (!el || el.classList.contains('anim-reveal')) return el;
    el.classList.add('anim-reveal', variant || 'anim-fade-up');
    if (typeof delayMs === 'number' && delayMs > 0) {
      el.style.setProperty('--anim-delay', Math.min(delayMs, 480) + 'ms');
    }
    return el;
  }

  function initAnimations() {
    // 1. Hero section — crisp staggered entrance
    const hero = document.querySelector('#home');
    if (hero) {
      const heroChildren = hero.querySelectorAll(
        'h1, h2, p, .flex.flex-wrap.items-center.gap-3, .flex.flex-wrap.gap-3, .flex.flex-wrap.gap-2, .lg\\:col-span-5, .lg\\:col-span-4'
      );
      let heroDelay = 40;
      heroChildren.forEach(function (el) {
        if (el.closest('[aria-hidden="true"]')) return;
        const isMedia = el.matches('.lg\\:col-span-5, .lg\\:col-span-4');
        register(el, isMedia ? 'anim-scale-in' : 'anim-fade-up', heroDelay);
        heroDelay += 70;
      });
    }

    // 2. About, Skills, Experience, Achievements, Contact sections
    const sectionSelectors = [
      { id: '#about', cardSelector: 'article, .rounded-xl, .rounded-lg' },
      { id: '#skills', cardSelector: 'article, .rounded-xl' },
      { id: '#experience', cardSelector: 'article, .rounded-xl, li' },
      { id: '#achievements', cardSelector: 'article, .rounded-xl' },
      { id: '#contact', cardSelector: '.rounded-xl' },
    ];

    sectionSelectors.forEach(function (cfg) {
      const section = document.querySelector(cfg.id);
      if (!section) return;

      // Section headings
      const headings = section.querySelectorAll(':scope > div > div > h2, :scope > div > h2');
      headings.forEach(function (h) {
        register(h, 'anim-fade-up', 0);
        if (h.nextElementSibling && h.nextElementSibling.tagName === 'P') {
          register(h.nextElementSibling, 'anim-fade-up', 70);
        }
      });

      // Cards & timeline items with subtle stagger
      const items = section.querySelectorAll(cfg.cardSelector);
      let idx = 0;
      items.forEach(function (item) {
        // Avoid double-wrapping nested cards
        if (item.parentElement && item.parentElement.closest(cfg.cardSelector)) return;
        const variant = cfg.id === '#experience' ? 'anim-slide-right' : 'anim-fade-up';
        register(item, variant, (idx % 4) * 75);
        idx += 1;
      });
    });

    // 3. Projects section — featured cards, images, and compact ML cards
    const projects = document.querySelector('#projects');
    if (projects) {
      const projHeading = projects.querySelector('h2');
      if (projHeading) {
        register(projHeading, 'anim-fade-up', 0);
        if (projHeading.nextElementSibling && projHeading.nextElementSibling.tagName === 'P') {
          register(projHeading.nextElementSibling, 'anim-fade-up', 70);
        }
      }

      const projArticles = projects.querySelectorAll('article');
      projArticles.forEach(function (article, i) {
        register(article, 'anim-fade-up', (i % 3) * 80);
        const imgWrap = article.querySelector('.aspect-video');
        if (imgWrap) {
          register(imgWrap, 'anim-scale-in', 100);
        }
      });
    }

    // 4. Detail pages (main sections / cards when not on home page)
    if (!hero) {
      const mainBlocks = document.querySelectorAll('main section, main article, main .rounded-xl');
      mainBlocks.forEach(function (block, i) {
        if (block.parentElement && block.parentElement.closest('main section, main article, main .rounded-xl')) {
          return;
        }
        register(block, 'anim-fade-up', (i % 4) * 70);
      });
    }

    // 5. Footer
    const footer = document.querySelector('body > div > footer, body > footer');
    if (footer) {
      register(footer, 'anim-fade-in', 40);
    }

    const targets = Array.from(document.querySelectorAll('.anim-reveal'));
    if (targets.length === 0) return;

    // Reduced motion or no IntersectionObserver support: show everything immediately
    if (prefersReduced || !('IntersectionObserver' in window)) {
      targets.forEach(revealElement);
      return;
    }

    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            revealElement(entry.target);
            observer.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.08,
        rootMargin: '0px 0px -36px 0px',
      }
    );

    const vh = window.innerHeight || document.documentElement.clientHeight || 800;

    targets.forEach(function (el) {
      const rect = el.getBoundingClientRect();
      // Reveal hero / above-the-fold elements cleanly on first paint
      if (rect.top < vh * 0.96 && rect.bottom > 0) {
        requestAnimationFrame(function () {
          revealElement(el);
        });
      } else {
        observer.observe(el);
      }
    });

    // Safety net: ensure no element remains hidden after rapid scrolling or tall viewports
    window.addEventListener(
      'scroll',
      function () {
        const currentVh = window.innerHeight || 800;
        targets.forEach(function (el) {
          if (el.classList.contains('is-visible')) return;
          const r = el.getBoundingClientRect();
          if (r.top < currentVh * 1.05) {
            revealElement(el);
            observer.unobserve(el);
          }
        });
      },
      { passive: true }
    );
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAnimations);
  } else {
    initAnimations();
  }
})();
