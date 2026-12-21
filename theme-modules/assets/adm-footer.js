/**
 * ADM Footer — newsletter band reveal + Back to Top.
 */
(function () {
  'use strict';

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function isMobileViewport() {
    return window.matchMedia && window.matchMedia('(max-width: 749px)').matches;
  }

  function FooterSection(root) {
    this.root = root;
    this.enabled = root.getAttribute('data-adm-animate') !== 'false';
    this.tweens = [];
    this._fallbackTimer = null;
    if (!this.root) return;
    this.bindBackTop();
    this.setup();
  }

  FooterSection.prototype.bindBackTop = function () {
    var btn = this.root.querySelector('[data-adm-footer-top]');
    if (!btn) return;
    btn.addEventListener('click', function (event) {
      event.preventDefault();
      var behavior = prefersReducedMotion() ? 'auto' : 'smooth';
      window.scrollTo({ top: 0, behavior: behavior });
    });
  };

  FooterSection.prototype.markRevealed = function () {
    this.root.classList.remove('is-anim-ready');
    this.root.classList.add('is-revealed');
    if (this._fallbackTimer) {
      window.clearTimeout(this._fallbackTimer);
      this._fallbackTimer = null;
    }
  };

  FooterSection.prototype.setup = function () {
    if (!this.enabled || prefersReducedMotion() || !window.gsap || isMobileViewport()) {
      this.markRevealed();
      return;
    }

    if (window.ScrollTrigger) {
      window.gsap.registerPlugin(window.ScrollTrigger);
    }

    this.root.classList.add('is-anim-ready');

    var self = this;
    var copy = this.root.querySelector('[data-adm-footer-newsletter-copy]');
    var form = this.root.querySelector('[data-adm-footer-form]');
    var cols = this.root.querySelectorAll('[data-adm-footer-col]');
    var markRevealed = function () {
      self.markRevealed();
    };

    this._fallbackTimer = window.setTimeout(markRevealed, 2500);

    if (copy) {
      this.tweens.push(
        window.gsap.fromTo(
          copy,
          { opacity: 0, y: 18 },
          {
            opacity: 1,
            y: 0,
            duration: 0.75,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: this.root,
              start: 'top 88%',
              once: true,
              onEnter: markRevealed,
            },
          }
        )
      );
    }

    if (form) {
      this.tweens.push(
        window.gsap.fromTo(
          form,
          { opacity: 0, y: 16 },
          {
            opacity: 1,
            y: 0,
            duration: 0.7,
            delay: 0.08,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: this.root,
              start: 'top 88%',
              once: true,
            },
          }
        )
      );
    }

    if (cols.length) {
      this.tweens.push(
        window.gsap.fromTo(
          cols,
          { opacity: 0, y: 18 },
          {
            opacity: 1,
            y: 0,
            duration: 0.65,
            stagger: 0.08,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: this.root.querySelector('[data-adm-footer-columns]') || this.root,
              start: 'top 90%',
              once: true,
              onEnter: markRevealed,
            },
          }
        )
      );
    } else {
      markRevealed();
    }
  };

  FooterSection.prototype.destroy = function () {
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
    var roots = (scope || document).querySelectorAll('[data-adm-footer]');
    roots.forEach(function (root) {
      if (root.dataset.admFooterInit === 'true') return;
      root.dataset.admFooterInit = 'true';
      new FooterSection(root);
    });
  }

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
})();
