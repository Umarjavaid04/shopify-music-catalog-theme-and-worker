/**
 * Angela Dellutri Music — global motion / interaction foundation
 * Prefix: adm-
 * No third-party libraries. Respects prefers-reduced-motion.
 */
(function () {
  'use strict';

  var MOTION_QUERY = '(prefers-reduced-motion: reduce)';

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia(MOTION_QUERY).matches;
  }

  function markReducedMotion() {
    if (prefersReducedMotion()) {
      document.documentElement.classList.add('adm-reduced-motion');
    } else {
      document.documentElement.classList.remove('adm-reduced-motion');
    }
  }

  /**
   * Scroll-triggered reveals for .adm-reveal elements.
   * Toggle: document.documentElement.dataset.admReveals !== 'false'
   */
  function initReveals() {
    if (prefersReducedMotion()) {
      document.querySelectorAll('.adm-reveal').forEach(function (el) {
        el.classList.add('is-visible');
      });
      return;
    }

    if (document.documentElement.dataset.admReveals === 'false') return;
    if (!('IntersectionObserver' in window)) {
      document.querySelectorAll('.adm-reveal').forEach(function (el) {
        el.classList.add('is-visible');
      });
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      {
        root: null,
        rootMargin: '0px 0px -8% 0px',
        threshold: 0.12,
      }
    );

    document.querySelectorAll('.adm-reveal').forEach(function (el) {
      observer.observe(el);
    });
  }

  /**
   * Subtle parallax for [data-adm-parallax] elements.
   * data-adm-parallax="0.12" = intensity (default 0.08)
   */
  function initParallax() {
    if (prefersReducedMotion()) return;

    var nodes = Array.prototype.slice.call(
      document.querySelectorAll('[data-adm-parallax]')
    );
    if (!nodes.length) return;

    var ticking = false;

    function update() {
      ticking = false;
      var viewportHeight = window.innerHeight || 1;

      nodes.forEach(function (el) {
        var intensity = parseFloat(el.getAttribute('data-adm-parallax') || '0.08');
        if (Number.isNaN(intensity)) intensity = 0.08;
        var rect = el.getBoundingClientRect();
        var progress = (rect.top + rect.height / 2 - viewportHeight / 2) / viewportHeight;
        var offset = progress * intensity * -40;
        el.style.transform = 'translate3d(0, ' + offset.toFixed(2) + 'px, 0)';
      });
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
  }

  /**
   * Public hooks for later carousel / media transition work.
   */
  window.ADM = window.ADM || {};
  window.ADM.prefersReducedMotion = prefersReducedMotion;
  window.ADM.initReveals = initReveals;
  window.ADM.initParallax = initParallax;
  window.ADM.ready = function (callback) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', callback, { once: true });
    } else {
      callback();
    }
  };

  window.ADM.ready(function () {
    markReducedMotion();
    if (window.matchMedia) {
      window.matchMedia(MOTION_QUERY).addEventListener('change', function () {
        markReducedMotion();
        initReveals();
      });
    }
    initReveals();
    initParallax();
  });
})();
