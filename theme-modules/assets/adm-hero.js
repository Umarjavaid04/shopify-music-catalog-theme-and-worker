/**
 * Angela Dellutri Music — hero entrance + optional parallax
 */
(function () {
  'use strict';

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function initHero(root) {
    if (!root || root.__admHero) return;
    root.__admHero = true;

    if (root.getAttribute('data-adm-animate') === 'true' && !prefersReducedMotion()) {
      requestAnimationFrame(function () {
        root.classList.add('is-ready');
      });
    } else {
      root.classList.add('is-ready');
    }

    if (root.getAttribute('data-adm-parallax') !== 'true' || prefersReducedMotion()) return;

    var media = root.querySelector('[data-adm-hero-parallax]');
    if (!media) return;

    var intensity = parseFloat(root.getAttribute('data-adm-parallax-intensity') || '0.12');
    var ticking = false;

    function update() {
      ticking = false;
      var rect = root.getBoundingClientRect();
      var progress = (rect.top + rect.height / 2) / (window.innerHeight || 1);
      var offset = (progress - 0.5) * intensity * 80;
      media.style.transform = 'translate3d(0, ' + offset.toFixed(2) + 'px, 0) scale(1.05)';
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    }

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
  }

  function boot() {
    document.querySelectorAll('[data-adm-hero]').forEach(initHero);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }

  document.addEventListener('shopify:section:load', function (event) {
    if (!event.target) return;
    var hero = event.target.querySelector('[data-adm-hero]') || event.target;
    if (hero && hero.hasAttribute && hero.hasAttribute('data-adm-hero')) {
      hero.__admHero = false;
      initHero(hero);
    }
  });
})();
