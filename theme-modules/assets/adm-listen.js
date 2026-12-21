/**
 * ADM Where to Listen — compact cinematic band reveal (GSAP + ScrollTrigger).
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

  function ListenSection(root) {
    this.root = root;
    this.enabled = root.getAttribute('data-adm-animate') !== 'false';
    this.tweens = [];
    this._fallbackTimer = null;
    if (!this.root) return;
    this.setup();
  }

  ListenSection.prototype.markRevealed = function () {
    this.root.classList.remove('is-anim-ready');
    this.root.classList.add('is-revealed');
    if (this._fallbackTimer) {
      window.clearTimeout(this._fallbackTimer);
      this._fallbackTimer = null;
    }
  };

  ListenSection.prototype.setup = function () {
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
    var bg = this.root.querySelector('[data-adm-listen-bg]');
    var heading = this.root.querySelector('[data-adm-listen-heading]');
    var description = this.root.querySelector('[data-adm-listen-description]');
    var amazon = this.root.querySelector('[data-adm-listen-amazon]');
    var platforms = this.root.querySelectorAll('[data-adm-listen-platform]');
    var bios = this.root.querySelector('[data-adm-listen-bios]');

    var markRevealed = function () {
      self.markRevealed();
    };

    this._fallbackTimer = window.setTimeout(markRevealed, 2500);

    if (bg) {
      this.tweens.push(
        window.gsap.fromTo(
          bg,
          { scale: 1.03 },
          {
            scale: 1,
            duration: 1.05,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: this.root,
              start: 'top 85%',
              once: true,
              onEnter: markRevealed,
            },
            onComplete: markRevealed,
          }
        )
      );
    } else {
      markRevealed();
    }

    if (heading) {
      this.tweens.push(
        window.gsap.fromTo(
          heading,
          { opacity: 0, y: 16 },
          {
            opacity: 1,
            y: 0,
            duration: 0.7,
            ease: ease,
            scrollTrigger: {
              trigger: this.root,
              start: 'top 80%',
              once: true,
            },
          }
        )
      );
    }

    if (description) {
      this.tweens.push(
        window.gsap.fromTo(
          description,
          { opacity: 0, y: 12 },
          {
            opacity: 1,
            y: 0,
            duration: 0.65,
            delay: 0.06,
            ease: ease,
            scrollTrigger: {
              trigger: this.root,
              start: 'top 80%',
              once: true,
            },
          }
        )
      );
    }

    if (amazon) {
      this.tweens.push(
        window.gsap.fromTo(
          amazon,
          { opacity: 0, y: 14 },
          {
            opacity: 1,
            y: 0,
            duration: 0.6,
            ease: ease,
            scrollTrigger: {
              trigger: amazon,
              start: 'top 92%',
              once: true,
            },
          }
        )
      );
    }

    if (platforms.length) {
      this.tweens.push(
        window.gsap.fromTo(
          platforms,
          { opacity: 0, y: 12 },
          {
            opacity: 1,
            y: 0,
            duration: 0.55,
            ease: ease,
            stagger: 0.05,
            scrollTrigger: {
              trigger: this.root.querySelector('[data-adm-listen-platforms]') || this.root,
              start: 'top 90%',
              once: true,
            },
          }
        )
      );
    }

    if (bios) {
      this.tweens.push(
        window.gsap.fromTo(
          bios,
          { opacity: 0, y: 14 },
          {
            opacity: 1,
            y: 0,
            duration: 0.65,
            ease: ease,
            scrollTrigger: {
              trigger: bios,
              start: 'top 90%',
              once: true,
            },
          }
        )
      );
    }
  };

  ListenSection.prototype.destroy = function () {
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
    var roots = (scope || document).querySelectorAll('[data-adm-listen]');
    roots.forEach(function (root) {
      if (root.dataset.admListenInit === 'true') return;
      root.dataset.admListenInit = 'true';
      instances.push(new ListenSection(root));
    });
  }

  function destroyIn(scope) {
    var root = scope && scope.querySelector ? scope.querySelector('[data-adm-listen]') : null;
    instances = instances.filter(function (inst) {
      if (!root || inst.root !== root) return true;
      inst.destroy();
      return false;
    });
  }

  window.ADM = window.ADM || {};
  window.ADM.listen = { init: initAll, destroy: destroyIn };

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
