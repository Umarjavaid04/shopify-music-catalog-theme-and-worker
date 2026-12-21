/**
 * ADM Official Merchandise — compact band scroll reveal (GSAP + ScrollTrigger).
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

  function Merchandise(root) {
    this.root = root;
    this.enabled = root.getAttribute('data-adm-animate') !== 'false';
    this.tweens = [];
    this._fallbackTimer = null;
    if (!this.root) return;
    this.setup();
  }

  Merchandise.prototype.markRevealed = function () {
    this.root.classList.remove('is-anim-ready');
    this.root.classList.add('is-revealed');
    if (this._fallbackTimer) {
      window.clearTimeout(this._fallbackTimer);
      this._fallbackTimer = null;
    }
  };

  Merchandise.prototype.setup = function () {
    if (!this.enabled || prefersReducedMotion() || !window.gsap || isMobileViewport()) {
      this.markRevealed();
      return;
    }

    if (window.ScrollTrigger) {
      window.gsap.registerPlugin(window.ScrollTrigger);
    }

    this.root.classList.add('is-anim-ready');

    var self = this;
    var ease = 'power3.out';
    var clip = this.root.querySelector('[data-adm-merch-clip]');
    var copy = this.root.querySelector('[data-adm-merch-copy]');
    var products = this.root.querySelectorAll('[data-adm-merch-product]');
    var faq = this.root.querySelector('[data-adm-merch-faq]');

    this._fallbackTimer = window.setTimeout(function () {
      self.markRevealed();
    }, 2500);

    if (clip) {
      this.tweens.push(
        window.gsap.fromTo(
          clip,
          { clipPath: 'inset(0 100% 0 0)' },
          {
            clipPath: 'inset(0 0% 0 0)',
            duration: 1.05,
            ease: 'power2.inOut',
            scrollTrigger: {
              trigger: this.root,
              start: 'top 80%',
              once: true,
              onEnter: function () {
                self.markRevealed();
              },
            },
            onComplete: function () {
              self.markRevealed();
            },
          }
        )
      );
    }

    if (copy) {
      this.tweens.push(
        window.gsap.fromTo(
          copy,
          { opacity: 0, y: 16 },
          {
            opacity: 1,
            y: 0,
            duration: 0.7,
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

    if (products.length) {
      this.tweens.push(
        window.gsap.fromTo(
          products,
          { opacity: 0, y: 18 },
          {
            opacity: 1,
            y: 0,
            duration: 0.65,
            ease: ease,
            stagger: 0.08,
            scrollTrigger: {
              trigger: this.root.querySelector('[data-adm-merch-products]') || this.root,
              start: 'top 82%',
              once: true,
            },
          }
        )
      );
    }

    if (faq) {
      this.tweens.push(
        window.gsap.fromTo(
          faq,
          { opacity: 0, y: 10 },
          {
            opacity: 1,
            y: 0,
            duration: 0.55,
            ease: ease,
            scrollTrigger: {
              trigger: faq,
              start: 'top 95%',
              once: true,
            },
          }
        )
      );
    }

    if (!clip && !copy && !products.length && !faq) {
      this.markRevealed();
    }
  };

  Merchandise.prototype.destroy = function () {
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
    var roots = (scope || document).querySelectorAll('[data-adm-merchandise]');
    roots.forEach(function (root) {
      if (root.dataset.admMerchInit === 'true') return;
      root.dataset.admMerchInit = 'true';
      instances.push(new Merchandise(root));
    });
  }

  function destroyIn(scope) {
    var root = scope && scope.querySelector ? scope.querySelector('[data-adm-merchandise]') : null;
    instances = instances.filter(function (inst) {
      if (!root || inst.root !== root) return true;
      inst.destroy();
      return false;
    });
  }

  window.ADM = window.ADM || {};
  window.ADM.merchandise = { init: initAll, destroy: destroyIn };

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
  });

  document.addEventListener('shopify:section:unload', function (event) {
    if (!event || !event.target) return;
    destroyIn(event.target);
  });
})();
