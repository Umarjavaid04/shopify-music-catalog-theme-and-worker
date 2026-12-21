/**
 * ADM Latest Releases — editorial scroll reveal (GSAP + ScrollTrigger when present).
 * Does not touch catalogue motion or music resolver internals.
 */
(function () {
  'use strict';

  var instances = [];

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function isMobileViewport() {
    return window.matchMedia && window.matchMedia('(max-width: 749px)').matches;
  }

  function LatestReleases(root) {
    this.root = root;
    this.enabled = root.getAttribute('data-adm-animate') !== 'false';
    this.trigger = null;
    this.tweens = [];
    this._fallbackTimer = null;
    if (!this.root) return;
    this.setup();
  }

  LatestReleases.prototype.markRevealed = function () {
    this.root.classList.remove('is-anim-ready');
    this.root.classList.add('is-revealed');
    if (this._fallbackTimer) {
      window.clearTimeout(this._fallbackTimer);
      this._fallbackTimer = null;
    }
  };

  LatestReleases.prototype.setup = function () {
    if (!this.enabled || prefersReducedMotion() || !window.gsap || isMobileViewport()) {
      this.markRevealed();
      return;
    }

    if (window.ScrollTrigger) {
      window.gsap.registerPlugin(window.ScrollTrigger);
    }

    this.root.classList.add('is-anim-ready');

    var self = this;
    var header = this.root.querySelector('[data-adm-lr-header]');
    var cards = this.root.querySelectorAll('[data-adm-lr-card]');
    var ease = 'power3.out';

    this._fallbackTimer = window.setTimeout(function () {
      self.markRevealed();
    }, 2500);

    if (header) {
      this.tweens.push(
        window.gsap.fromTo(
          header,
          { opacity: 0, y: 22 },
          {
            opacity: 1,
            y: 0,
            duration: 0.75,
            ease: ease,
            scrollTrigger: {
              trigger: this.root,
              start: 'top 78%',
              once: true,
              onEnter: function () {
                self.markRevealed();
              },
            },
          }
        )
      );
    }

    if (cards.length) {
      this.tweens.push(
        window.gsap.fromTo(
          cards,
          { opacity: 0, y: 26 },
          {
            opacity: 1,
            y: 0,
            duration: 0.7,
            ease: ease,
            stagger: 0.09,
            scrollTrigger: {
              trigger: this.root.querySelector('[data-adm-lr-grid]') || this.root,
              start: 'top 80%',
              once: true,
              onEnter: function () {
                self.markRevealed();
              },
            },
          }
        )
      );
    }

    if (!header && !cards.length) {
      this.markRevealed();
    }
  };

  LatestReleases.prototype.destroy = function () {
    if (this._fallbackTimer) {
      window.clearTimeout(this._fallbackTimer);
      this._fallbackTimer = null;
    }
    this.tweens.forEach(function (t) {
      if (t && t.scrollTrigger && t.scrollTrigger.kill) t.scrollTrigger.kill();
      if (t && t.kill) t.kill();
    });
    this.tweens = [];
  };

  function initAll(scope) {
    var roots = (scope || document).querySelectorAll('[data-adm-latest-releases]');
    roots.forEach(function (root) {
      if (root.dataset.admLrInit === 'true') return;
      root.dataset.admLrInit = 'true';
      instances.push(new LatestReleases(root));
    });
  }

  function destroyIn(scope) {
    var root = scope && scope.querySelector ? scope.querySelector('[data-adm-latest-releases]') : null;
    instances = instances.filter(function (inst) {
      if (!root || inst.root !== root) return true;
      inst.destroy();
      return false;
    });
  }

  window.ADM = window.ADM || {};
  window.ADM.latestReleases = { init: initAll, destroy: destroyIn };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      initAll(document);
    }, { once: true });
  } else {
    initAll(document);
  }

  document.addEventListener('shopify:section:load', function (event) {
    if (!event || !event.target) return;
    initAll(event.target);
    if (window.ADM.musicResolver && window.ADM.musicResolver.scan) {
      window.ADM.musicResolver.scan(event.target);
    }
  });

  document.addEventListener('shopify:section:unload', function (event) {
    if (!event || !event.target) return;
    destroyIn(event.target);
  });
})();
