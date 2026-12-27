(function () {
  'use strict';

  const root = document.documentElement;
  const prefersReduced =
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Guard against duplicate initialization
  if (root.dataset.animInitialized === 'true') return;
  root.dataset.animInitialized = 'true';

  // Enable progressive enhancement styles immediately
  root.classList.add('js-anim-ready');

  function revealElement(el) {
    if (el.classList.contains('is-visible')) return;
    el.classList.add('is-visible');
    const delay = parseInt(el.style.getPropertyValue('--anim-delay') || '0', 10) || 0;
    window.setTimeout(function () {
      el.classList.add('anim-done');
    }, delay + 720);
  }

  function register(el, variant, delayMs) {
    if (!el || el.classList.contains('anim-reveal')) return el;
    el.classList.add('anim-reveal', variant || 'anim-fade-up');
    if (typeof delayMs === 'number' && delayMs > 0) {
      el.style.setProperty('--anim-delay', Math.min(delayMs, 420) + 'ms');
    }
    return el;
  }

  function registerHero(el, variant, delayMs) {
    if (!el || el.classList.contains('anim-hero-up') || el.classList.contains('anim-hero-scale')) {
      return el;
    }
    el.classList.add(variant || 'anim-hero-up');
    if (typeof delayMs === 'number' && delayMs > 0) {
      el.style.setProperty('--anim-delay', Math.min(delayMs, 520) + 'ms');
    }
    return el;
  }

  function initAnimations() {
    // 1. Hero section — reliable pure CSS keyframe entrance
    const hero = document.querySelector('#home');
    if (hero) {
      const heroTextCol = hero.querySelector('.lg\\:col-span-7, .lg\\:col-span-8');
      if (heroTextCol) {
        let heroDelay = 60;
        Array.from(heroTextCol.children).forEach(function (child) {
          if (child.getAttribute('aria-hidden') === 'true') return;
          registerHero(child, 'anim-hero-up', heroDelay);
          heroDelay += 90;
        });
      }
      const heroVisualCol = hero.querySelector('.lg\\:col-span-5, .lg\\:col-span-4');
      if (heroVisualCol) {
        registerHero(heroVisualCol, 'anim-hero-scale', 180);
      }
    }

    // If user prefers reduced motion, stop after adding hero classes (CSS disables motion)
    if (prefersReduced) {
      return;
    }

    // 2. About section — heading, bio copy, and info cards
    const about = document.querySelector('#about');
    if (about) {
      about.querySelectorAll('h2').forEach(function (h) {
        register(h, 'anim-fade-up', 0);
      });
      const aboutIntro = about.querySelectorAll('.lg\\:col-span-4 p, .lg\\:col-span-8 > p');
      aboutIntro.forEach(function (p, i) {
        register(p, 'anim-fade-up', 80 + i * 60);
      });
      const aboutCards = about.querySelectorAll('.rounded-xl');
      aboutCards.forEach(function (card, i) {
        register(card, 'anim-fade-up', (i % 3) * 90);
      });
    }

    // 3. Skills section — staggered skill cards
    const skills = document.querySelector('#skills');
    if (skills) {
      skills.querySelectorAll('h2').forEach(function (h) {
        register(h, 'anim-fade-up', 0);
        if (h.nextElementSibling && h.nextElementSibling.tagName === 'P') {
          register(h.nextElementSibling, 'anim-fade-up', 80);
        }
      });
      skills.querySelectorAll('article').forEach(function (card, i) {
        register(card, 'anim-fade-up', (i % 3) * 85);
      });
    }

    // 4. Projects section — individual card reveals + subtle image scale-in
    const projects = document.querySelector('#projects');
    if (projects) {
      projects.querySelectorAll('h2, h3').forEach(function (h) {
        if (h.closest('article')) return;
        register(h, 'anim-fade-up', 0);
        if (h.nextElementSibling && h.nextElementSibling.tagName === 'P') {
          register(h.nextElementSibling, 'anim-fade-up', 80);
        }
      });
      projects.querySelectorAll('article').forEach(function (article, i) {
        const isCompact = article.closest('.grid.md\\:grid-cols-3');
        register(article, 'anim-fade-up', isCompact ? (i % 3) * 95 : 0);
        const imgWrap = article.querySelector('.aspect-video');
        if (imgWrap) {
          register(imgWrap, 'anim-scale-in', 110);
        }
      });
    }

    // 5. Experience (slide-in) & Education (fade-up)
    const experience = document.querySelector('#experience');
    if (experience) {
      const cols = experience.querySelectorAll('.lg\\:col-span-6');
      cols.forEach(function (col, colIdx) {
        const heading = col.querySelector('h2');
        if (heading) register(heading, 'anim-fade-up', 0);
        const variant = colIdx === 0 ? 'anim-slide-right' : 'anim-fade-up';
        col.querySelectorAll('article, .rounded-xl').forEach(function (card, i) {
          if (card.parentElement && card.parentElement.closest('article, .rounded-xl')) return;
          register(card, variant, i * 95);
        });
      });
    }

    // 6. Achievements & Certifications — staggered reveals
    const achievements = document.querySelector('#achievements');
    if (achievements) {
      achievements.querySelectorAll('h2').forEach(function (h) {
        register(h, 'anim-fade-up', 0);
      });
      achievements.querySelectorAll('article, .rounded-xl').forEach(function (card, i) {
        if (card.parentElement && card.parentElement.closest('article, .rounded-xl')) return;
        register(card, 'anim-fade-up', (i % 3) * 85);
      });
    }

    // 7. Contact section — smooth entrance
    const contact = document.querySelector('#contact');
    if (contact) {
      contact.querySelectorAll('h2').forEach(function (h) {
        register(h, 'anim-fade-up', 0);
        if (h.nextElementSibling && h.nextElementSibling.tagName === 'P') {
          register(h.nextElementSibling, 'anim-fade-up', 70);
        }
      });
      contact.querySelectorAll('.rounded-xl').forEach(function (card, i) {
        register(card, i === 0 ? 'anim-slide-right' : 'anim-slide-left', i * 100);
      });
    }

    // 8. Project detail pages (when not on home page)
    if (!hero) {
      const mainBlocks = document.querySelectorAll('main section, main article, main .rounded-xl');
      mainBlocks.forEach(function (block, i) {
        if (
          block.parentElement &&
          block.parentElement.closest('main section, main article, main .rounded-xl')
        ) {
          return;
        }
        register(block, 'anim-fade-up', (i % 4) * 80);
      });
    }

    // 9. Footer
    const footer = document.querySelector('body > div > footer, body > footer');
    if (footer) {
      register(footer, 'anim-fade-in', 60);
    }

    const targets = Array.from(document.querySelectorAll('.anim-reveal'));
    if (targets.length === 0) return;

    // Fallback if IntersectionObserver is unavailable
    if (!('IntersectionObserver' in window)) {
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
        threshold: 0.12,
        rootMargin: '0px 0px -60px 0px',
      }
    );

    // Observe all scroll-reveal elements; reveal only ones ALREADY inside viewport on load
    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
    targets.forEach(function (el) {
      const rect = el.getBoundingClientRect();
      if (rect.top < vh * 0.92 && rect.bottom > 0) {
        revealElement(el);
      } else {
        observer.observe(el);
      }
    });

    // Safe scroll-up / fast-jump fallback (only reveals elements genuinely inside the viewport)
    let scrollTicking = false;
    function checkVisibleOnScroll() {
      scrollTicking = false;
      const currentVh = window.innerHeight || 800;
      targets.forEach(function (el) {
        if (el.classList.contains('is-visible')) return;
        const r = el.getBoundingClientRect();
        if (r.top < currentVh * 0.88 && r.bottom > 20) {
          revealElement(el);
          observer.unobserve(el);
        }
      });
    }

    window.addEventListener(
      'scroll',
      function () {
        if (!scrollTicking) {
          scrollTicking = true;
          requestAnimationFrame(checkVisibleOnScroll);
        }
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
