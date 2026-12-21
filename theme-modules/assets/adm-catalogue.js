/**
 * Angela Dellutri Music — catalogue scroll unfold + independent coverflow nav
 * GSAP 3.12.5 + ScrollTrigger (vendored).
 *
 * Two independent states:
 *   scrollProgress — expansion (stack → fan), driven only by scroll
 *   center (activeIndex) — which album is centered, driven only by nav
 * Unified renderer combines both every frame.
 */
(function () {
  'use strict';

  var instances = [];
  var NAV_DURATION = 0.85;
  var NAV_EASE = cubicBezierEase(0.22, 1, 0.36, 1);

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  /**
   * CSS cubic-bezier(x1,y1,x2,y2) as a GSAP-compatible ease (progress → eased).
   */
  function cubicBezierEase(x1, y1, x2, y2) {
    var NEWTON = 8;
    var SUB = 1e-7;
    var SAMPLE = 11;
    var STEP = 1 / (SAMPLE - 1);
    var sampleX = new Float32Array(SAMPLE);

    function a(aA1, aA2) {
      return 1 - 3 * aA2 + 3 * aA1;
    }
    function b(aA1, aA2) {
      return 3 * aA2 - 6 * aA1;
    }
    function c(aA1) {
      return 3 * aA1;
    }
    function calc(t, aA1, aA2) {
      return ((a(aA1, aA2) * t + b(aA1, aA2)) * t + c(aA1)) * t;
    }
    function slope(t, aA1, aA2) {
      return 3 * a(aA1, aA2) * t * t + 2 * b(aA1, aA2) * t + c(aA1);
    }

    for (var i = 0; i < SAMPLE; i++) {
      sampleX[i] = calc(i * STEP, x1, x2);
    }

    function tForX(x) {
      var interval = 0;
      var current = 0;
      for (; current !== SAMPLE - 1 && sampleX[current] <= x; current++) {
        interval = current * STEP;
      }
      current -= 1;
      var dist = (x - sampleX[current]) / (sampleX[current + 1] - sampleX[current]);
      var guess = interval + dist * STEP;
      var initialSlope = slope(guess, x1, x2);
      if (initialSlope >= 0.001) {
        for (var j = 0; j < NEWTON; j++) {
          var xEst = calc(guess, x1, x2) - x;
          if (Math.abs(xEst) < SUB) return guess;
          guess -= xEst / slope(guess, x1, x2);
        }
        return guess;
      }
      var lo = interval;
      var hi = interval + STEP;
      var t = guess;
      for (var k = 0; k < 20 && Math.abs(hi - lo) > SUB; k++) {
        var xCalc = calc(t, x1, x2);
        if (xCalc > x) hi = t;
        else lo = t;
        t = (hi + lo) / 2;
      }
      return t;
    }

    return function (p) {
      if (p <= 0) return 0;
      if (p >= 1) return 1;
      return calc(tForX(p), y1, y2);
    };
  }

  function modRange(value, n) {
    return ((value % n) + n) % n;
  }

  /** Shortest signed delta from a (possibly fractional) center toward target index. */
  function shortestDelta(fromCenter, targetIndex, n) {
    var c = modRange(fromCenter, n);
    var diff = targetIndex - c;
    while (diff > n / 2) diff -= n;
    while (diff < -n / 2) diff += n;
    return diff;
  }

  function Catalogue(root) {
    this.root = root;
    this.track = root.querySelector('[data-adm-catalogue-track]');
    this.albums = Array.prototype.slice.call(root.querySelectorAll('[data-adm-catalogue-album]'));
    this.prevBtn = root.querySelector('[data-adm-catalogue-prev]');
    this.nextBtn = root.querySelector('[data-adm-catalogue-next]');
    this.dots = Array.prototype.slice.call(root.querySelectorAll('[data-adm-catalogue-dot]'));
    this.active = parseInt(root.getAttribute('data-adm-active') || '0', 10) || 0;
    this.center = this.active;
    this.progress = 0;
    this.expanded = false;
    this.scrollAnim = root.getAttribute('data-adm-scroll-anim') !== 'false';
    this.mobileAnim = root.getAttribute('data-adm-mobile-anim') !== 'false';
    this.scrollDistance = parseInt(root.getAttribute('data-adm-scroll-distance') || '1400', 10) || 1400;
    this.perspectiveIntensity = parseFloat(root.getAttribute('data-adm-perspective') || '1') || 1;
    this.spacing = parseFloat(root.getAttribute('data-adm-spacing') || '48') || 48;
    this.coverSize = 0;
    this.tween = null;
    this.trigger = null;
    this.navTween = null;
    this.navProxy = { c: this.active };
    this.pointer = { startX: 0, delta: 0, active: false };
    this._onKey = this.onKey.bind(this);
    this._onResize = this.onResize.bind(this);

    if (!this.track || !this.albums.length) return;

    this.active = clamp(this.active, 0, this.albums.length - 1);
    this.center = this.active;
    this.navProxy.c = this.center;
    this.bindUi();
    this.measure();
    this.setupMotion();
    this.applyTransforms();
    this.syncChrome();
    window.addEventListener('resize', this._onResize, { passive: true });
  }

  Catalogue.prototype.destroy = function () {
    window.removeEventListener('resize', this._onResize);
    this.root.removeEventListener('keydown', this._onKey);
    if (this.navTween && this.navTween.kill) this.navTween.kill();
    if (this.trigger && this.trigger.kill) this.trigger.kill();
    if (this.tween && this.tween.kill) this.tween.kill();
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  };

  Catalogue.prototype.measure = function () {
    var sample = this.albums[0];
    this.coverSize = sample ? sample.offsetWidth : 280;
    var style = getComputedStyle(this.root);
    var gap = parseFloat(style.getPropertyValue('--adm-cat-gap')) || this.spacing;
    this.spacing = gap;
  };

  Catalogue.prototype.visibleSlots = function () {
    var w = window.innerWidth || 1200;
    if (w <= 749) return 1;
    if (w <= 989) return 2;
    return 2;
  };

  Catalogue.prototype.bindUi = function () {
    var self = this;
    if (this.prevBtn) {
      this.prevBtn.addEventListener('click', function (e) {
        e.preventDefault();
        self.step(-1);
      });
    }
    if (this.nextBtn) {
      this.nextBtn.addEventListener('click', function (e) {
        e.preventDefault();
        self.step(1);
      });
    }
    this.dots.forEach(function (dot, i) {
      dot.addEventListener('click', function (e) {
        e.preventDefault();
        self.goTo(i);
      });
    });
    this.albums.forEach(function (album, i) {
      album.addEventListener('click', function (e) {
        if (i === self.active) return;
        e.preventDefault();
        self.goTo(i);
      });
    });
    this.root.addEventListener('keydown', this._onKey);

    this.track.addEventListener(
      'pointerdown',
      function (e) {
        if (e.button != null && e.button !== 0) return;
        self.pointer.active = true;
        self.pointer.startX = e.clientX;
        self.pointer.delta = 0;
        try {
          self.track.setPointerCapture(e.pointerId);
        } catch (err) {}
      },
      { passive: true }
    );

    this.track.addEventListener(
      'pointermove',
      function (e) {
        if (!self.pointer.active) return;
        self.pointer.delta = e.clientX - self.pointer.startX;
      },
      { passive: true }
    );

    function endPointer() {
      if (!self.pointer.active) return;
      self.pointer.active = false;
      var d = self.pointer.delta;
      self.pointer.delta = 0;
      if (Math.abs(d) < 48) return;
      self.step(d < 0 ? 1 : -1);
    }

    this.track.addEventListener('pointerup', endPointer);
    this.track.addEventListener('pointercancel', endPointer);
  };

  Catalogue.prototype.onKey = function (e) {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      this.step(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      this.step(1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      this.goTo(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      this.goTo(this.albums.length - 1);
    }
  };

  Catalogue.prototype.onResize = function () {
    this.measure();
    this.applyTransforms();
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  };

  Catalogue.prototype.step = function (dir) {
    this.goTo(this.active + dir);
  };

  /**
   * Change active album only. Preserves scrollProgress.
   * Smooth 3D transition at whatever expansion level is current.
   */
  Catalogue.prototype.goTo = function (index) {
    if (!this.albums.length) return;
    var n = this.albums.length;
    var next = modRange(index, n);
    var delta = shortestDelta(this.center, next, n);

    if (Math.abs(delta) < 0.001 && next === this.active) return;

    this.active = next;
    this.root.setAttribute('data-adm-active', String(this.active));
    this.syncChrome();

    var from = this.center;
    var to = from + delta;

    if (prefersReducedMotion() || !window.gsap) {
      this.center = next;
      this.navProxy.c = next;
      this.applyTransforms();
      return;
    }

    if (this.navTween && this.navTween.kill) this.navTween.kill();

    this.navProxy.c = from;
    var self = this;
    this.navTween = window.gsap.to(this.navProxy, {
      c: to,
      duration: NAV_DURATION,
      ease: NAV_EASE,
      overwrite: true,
      onUpdate: function () {
        self.center = self.navProxy.c;
        self.applyTransforms();
      },
      onComplete: function () {
        self.center = next;
        self.navProxy.c = next;
        self.navTween = null;
        self.applyTransforms();
      },
    });
  };

  Catalogue.prototype.setupMotion = function () {
    var self = this;
    var reduced = prefersReducedMotion();
    var isMobile = (window.innerWidth || 0) <= 749;
    var enableScroll = this.scrollAnim && !reduced && !(isMobile && !this.mobileAnim);

    if (!enableScroll || !window.gsap || !window.ScrollTrigger) {
      this.progress = 1;
      this.expanded = true;
      this.root.classList.add('is-expanded');
      return;
    }

    window.gsap.registerPlugin(window.ScrollTrigger);

    var proxy = { p: 0 };
    this.tween = window.gsap.to(proxy, {
      p: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: this.root,
        start: 'top top',
        end: function () {
          return '+=' + self.scrollDistance;
        },
        pin: true,
        scrub: 0.65,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: function (selfTrigger) {
          // Scroll only updates expansion — never resets active album.
          self.progress = selfTrigger.progress;
          self.expanded = self.progress > 0.92;
          self.root.classList.toggle('is-expanded', self.expanded);
          self.applyTransforms();
        },
        onRefresh: function () {
          self.measure();
        },
      },
    });
    this.trigger = this.tween.scrollTrigger;
  };

  /**
   * Slot layout relative to fractional center at current scroll progress.
   * progress 0 = stacked; 1 = fully fanned (approved mockup). Unchanged math.
   */
  Catalogue.prototype.layoutFor = function (albumIndex, progress, center) {
    var n = this.albums.length;
    var rel = albumIndex - center;
    while (rel > n / 2) rel -= n;
    while (rel < -n / 2) rel += n;

    var maxSide = this.visibleSlots();
    var abs = Math.abs(rel);
    var hidden = abs > maxSide + 0.01;

    var cover = this.coverSize || 280;
    var spread = cover * 0.72 + this.spacing * 0.55;
    var intensity = this.perspectiveIntensity;

    var stackX = rel * 10;
    var stackY = abs * 4;
    var stackRotY = rel * -4 * intensity;
    var stackRotZ = rel * 1.5;
    var stackScale = 1 - abs * 0.03;
    var stackZ = -abs * 30;

    var fanX = rel * spread;
    var fanY = abs * 6;
    var fanRotY = rel * -18 * intensity;
    var fanRotZ = rel * 2.5;
    var fanScale = 1 - abs * 0.1;
    var fanZ = -abs * 80;

    var t = clamp(progress, 0, 1);
    var te = t * t * (3 - 2 * t);

    return {
      x: lerp(stackX, fanX, te),
      y: lerp(stackY, fanY, te),
      rotY: lerp(stackRotY, fanRotY, te),
      rotZ: lerp(stackRotZ, fanRotZ, te),
      scale: lerp(stackScale, fanScale, te),
      z: lerp(stackZ, fanZ, te),
      opacity: hidden ? lerp(0.15, 0, te) : 1,
      zIndex: Math.round(100 - abs * 10 + (abs < 0.15 ? 20 : 0)),
      pointer: !hidden,
    };
  };

  /** Unified renderer: scrollProgress × center → transforms. */
  Catalogue.prototype.applyTransforms = function () {
    var self = this;
    var progress = this.progress;
    var center = this.center;
    var logicalActive = this.active;

    this.albums.forEach(function (el, i) {
      var layout = self.layoutFor(i, progress, center);
      var isActive = i === logicalActive;
      el.classList.toggle('is-active', isActive);
      el.setAttribute('aria-current', isActive ? 'true' : 'false');
      el.style.zIndex = String(layout.zIndex);
      el.style.pointerEvents = layout.pointer ? 'auto' : 'none';
      el.style.opacity = String(layout.opacity);
      el.style.transform =
        'translate(-50%, -50%) translate3d(' +
        layout.x.toFixed(2) +
        'px,' +
        layout.y.toFixed(2) +
        'px,' +
        layout.z.toFixed(2) +
        'px) rotateY(' +
        layout.rotY.toFixed(2) +
        'deg) rotateZ(' +
        layout.rotZ.toFixed(2) +
        'deg) scale(' +
        layout.scale.toFixed(3) +
        ')';
    });
  };

  Catalogue.prototype.syncChrome = function () {
    var self = this;
    this.dots.forEach(function (dot, i) {
      var on = i === self.active;
      dot.classList.toggle('is-active', on);
      dot.setAttribute('aria-current', on ? 'true' : 'false');
    });
    if (this.prevBtn) this.prevBtn.disabled = this.albums.length < 2;
    if (this.nextBtn) this.nextBtn.disabled = this.albums.length < 2;
  };

  function initAll(scope) {
    var roots = (scope || document).querySelectorAll('[data-adm-catalogue]');
    roots.forEach(function (root) {
      if (root.dataset.admCatalogueInit === 'true') return;
      root.dataset.admCatalogueInit = 'true';
      var instance = new Catalogue(root);
      instances.push(instance);
    });
  }

  function destroyAll() {
    instances.forEach(function (inst) {
      if (inst && inst.destroy) inst.destroy();
    });
    instances = [];
  }

  function boot() {
    initAll(document);
  }

  window.ADM = window.ADM || {};
  window.ADM.catalogue = {
    init: initAll,
    destroy: destroyAll,
    instances: function () {
      return instances.slice();
    },
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }

  document.addEventListener('shopify:section:load', function (event) {
    if (!event || !event.target) return;
    initAll(event.target);
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  });

  document.addEventListener('shopify:section:unload', function (event) {
    if (!event || !event.target) return;
    var root = event.target.querySelector('[data-adm-catalogue]');
    instances = instances.filter(function (inst) {
      if (!root || inst.root !== root) return true;
      inst.destroy();
      return false;
    });
  });
})();
