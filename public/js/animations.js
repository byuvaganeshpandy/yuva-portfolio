(function () {
  'use strict';

  const root = document.documentElement;
  const prefersReduced =
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Guard against duplicate observer initialization
  if (root.dataset.animInitialized === 'true') return;
  root.dataset.animInitialized = 'true';

  root.classList.add('js-anim-ready');

  function revealElement(el) {
    if (el.classList.contains('is-visible')) return;
    el.classList.add('is-visible');
    const delay = parseInt(el.style.getPropertyValue('--anim-delay') || '0', 10) || 0;
    window.setTimeout(function () {
      el.classList.add('anim-done');
    }, delay + 840);
  }

  function register(el, variant, delayMs) {
    if (!el || el.classList.contains('anim-reveal')) return el;
    el.classList.add('anim-reveal', variant || 'anim-fade-up');
    if (typeof delayMs === 'number' && delayMs > 0) {
      el.style.setProperty('--anim-delay', Math.min(delayMs, 480) + 'ms');
    }
    return el;
  }

  function registerHero(el, variant, delayMs) {
    if (
      !el ||
      el.classList.contains('anim-hero-up') ||
      el.classList.contains('anim-hero-scale')
    ) {
      return el;
    }
    el.classList.add(variant || 'anim-hero-up');
    if (typeof delayMs === 'number' && delayMs > 0) {
      el.style.setProperty('--anim-delay', Math.min(delayMs, 540) + 'ms');
    }
    return el;
  }

  // Subtle GPU-accelerated scroll progress bar at top of viewport
  function initScrollProgress() {
    if (document.querySelector('.scroll-progress-bar')) return;
    const bar = document.createElement('div');
    bar.className = 'scroll-progress-bar';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);

    let ticking = false;
    function updateBar() {
      ticking = false;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / docHeight)) : 0;
      bar.style.transform = 'scaleX(' + progress.toFixed(4) + ')';
    }

    updateBar();
    window.addEventListener(
      'scroll',
      function () {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(updateBar);
        }
      },
      { passive: true }
    );
  }

  // Subtle active-section navigation indicator (Scrollspy)
  function initActiveNav() {
    const navLinks = Array.from(
      document.querySelectorAll('header nav a[href^="#"]')
    );
    if (navLinks.length === 0 || !('IntersectionObserver' in window)) return;

    const sectionIds = Array.from(
      new Set(
        navLinks
          .map(function (a) { return a.getAttribute('href').slice(1); })
          .filter(Boolean)
      )
    );
    const sections = sectionIds
      .map(function (id) { return document.getElementById(id); })
      .filter(Boolean);
    if (sections.length === 0) return;

    function setActive(id) {
      navLinks.forEach(function (link) {
        const match = link.getAttribute('href') === '#' + id;
        link.classList.toggle('nav-active', match);
        if (match) {
          link.setAttribute('aria-current', 'true');
        } else {
          link.removeAttribute('aria-current');
        }
      });
    }

    setActive(sections[0].id);

    const spy = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            setActive(entry.target.id);
          }
        });
      },
      {
        rootMargin: '-35% 0px -55% 0px',
        threshold: 0,
      }
    );

    sections.forEach(function (sec) {
      spy.observe(sec);
    });
  }

  function initAnimations() {
    // Always activate subtle active nav indicator
    initActiveNav();

    // 1. Hero section — staggered CSS keyframe entrance
    const hero = document.querySelector('#home');
    if (hero) {
      const heroTextCol = hero.querySelector('.lg\\:col-span-7, .lg\\:col-span-8');
      if (heroTextCol) {
        let heroDelay = 40;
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

    if (prefersReduced) {
      return;
    }

    initScrollProgress();

    // 2. About section — heading, bio copy, portrait (scale-up), and interest tiles
    const about = document.querySelector('#about');
    if (about) {
      about.querySelectorAll('h2, h3').forEach(function (h) {
        register(h, 'anim-fade-up', 0);
      });
      about.querySelectorAll('.lg\\:col-span-4 > p').forEach(function (p) {
        register(p, 'anim-fade-up', 90);
      });
      about.querySelectorAll('.rounded-xl').forEach(function (card, i) {
        const hasImg = Boolean(card.querySelector('img'));
        register(card, hasImg ? 'anim-scale-up' : 'anim-fade-up', (i % 3) * 90);
      });
      about.querySelectorAll('.rounded-lg').forEach(function (tile, i) {
        if (tile.closest('.rounded-xl')) return;
        register(tile, 'anim-fade-up', (i % 3) * 75);
      });
    }

    // 3. Skills section — heading + staggered skill cards
    const skills = document.querySelector('#skills');
    if (skills) {
      skills.querySelectorAll('h2').forEach(function (h) {
        register(h, 'anim-fade-up', 0);
        if (h.nextElementSibling && h.nextElementSibling.tagName === 'P') {
          register(h.nextElementSibling, 'anim-fade-up', 80);
        }
      });
      skills.querySelectorAll('article').forEach(function (card, i) {
        register(card, 'anim-fade-up', (i % 3) * 90);
      });
    }

    // 4. Projects section — individual card reveals + subtle image scale-up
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
        const isCompact = Boolean(article.closest('.grid.md\\:grid-cols-3'));
        register(article, 'anim-fade-up', isCompact ? (i % 3) * 100 : 0);
        const imgWrap = article.querySelector('.aspect-video');
        if (imgWrap) {
          register(imgWrap, 'anim-scale-up', 120);
        }
      });
    }

    // 5. Experience (slide-right) & Education (slide-left)
    const experience = document.querySelector('#experience');
    if (experience) {
      const cols = experience.querySelectorAll('.lg\\:col-span-6');
      cols.forEach(function (col, colIdx) {
        const heading = col.querySelector('h2');
        if (heading) register(heading, 'anim-fade-up', 0);
        const variant = colIdx === 0 ? 'anim-slide-right' : 'anim-slide-left';
        col.querySelectorAll('article, .rounded-xl').forEach(function (card, i) {
          if (card.parentElement && card.parentElement.closest('article, .rounded-xl')) return;
          register(card, variant, i * 100);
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
        register(card, 'anim-fade-up', (i % 3) * 90);
      });
    }

    // 7. Project detail pages (when not on home page)
    if (!hero) {
      const mainBlocks = document.querySelectorAll('main section, main article, main .rounded-xl');
      mainBlocks.forEach(function (block, i) {
        if (
          block.parentElement &&
          block.parentElement.closest('main section, main article, main .rounded-xl')
        ) {
          return;
        }
        register(block, 'anim-fade-up', (i % 4) * 85);
      });
    }

    // 8. Footer — gentle fade-in
    const footer = document.querySelector('body > div > footer, body > footer');
    if (footer) {
      register(footer, 'anim-fade-in', 60);
    }

    const targets = Array.from(document.querySelectorAll('.anim-reveal'));
    if (targets.length === 0) return;

    if (!('IntersectionObserver' in window)) {
      targets.forEach(revealElement);
      return;
    }

    // Play-once IntersectionObserver with skipped-above-viewport protection
    const observer = new IntersectionObserver(
      function (entries) {
        let highestRevealedBottom = -Infinity;
        entries.forEach(function (entry) {
          if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight) {
            revealElement(entry.target);
            observer.unobserve(entry.target);
            if (entry.boundingClientRect.bottom > highestRevealedBottom) {
              highestRevealedBottom = entry.boundingClientRect.bottom;
            }
          }
        });
        if (highestRevealedBottom > -Infinity) {
          targets.forEach(function (el) {
            if (el.classList.contains('is-visible')) return;
            if (el.getBoundingClientRect().top < window.innerHeight * 0.96) {
              revealElement(el);
              observer.unobserve(el);
            }
          });
        }
      },
      {
        threshold: 0.08,
        rootMargin: '0px 0px -36px 0px',
      }
    );

    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
    targets.forEach(function (el) {
      const rect = el.getBoundingClientRect();
      if (rect.top < vh * 0.95) {
        revealElement(el);
      } else {
        observer.observe(el);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAnimations);
  } else {
    initAnimations();
  }
})();
