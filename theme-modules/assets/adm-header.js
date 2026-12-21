/**
 * Angela Dellutri Music — header behavior
 * Transparent/solid scroll state, sticky config, accessible mobile drawer.
 */
(function () {
  'use strict';

  var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function qs(root, sel) {
    return root.querySelector(sel);
  }

  function qsa(root, sel) {
    return Array.prototype.slice.call(root.querySelectorAll(sel));
  }

  function getFocusable(container) {
    return qsa(
      container,
      'a[href], button:not([disabled]), textarea, input, select, details summary, [tabindex]:not([tabindex="-1"])'
    ).filter(function (el) {
      return !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true';
    });
  }

  function AdmHeader(root) {
    this.root = root;
    this.header = qs(root, '[data-adm-header]');
    if (!this.header) return;

    this.drawer = qs(root, '[data-adm-nav-drawer]');
    this.openBtn = qs(root, '[data-adm-nav-open]');
    this.closeBtn = qs(root, '[data-adm-nav-close]');
    this.overlay = qs(root, '[data-adm-nav-overlay]');
    this.panel = qs(root, '[data-adm-nav-panel]');
    this.spacer = qs(root, '[data-adm-header-spacer]');

    this.sticky = this.header.getAttribute('data-sticky') !== 'false';
    this.transparentHome = this.header.getAttribute('data-transparent-home') === 'true';
    this.scrollThreshold = parseInt(this.header.getAttribute('data-scroll-threshold') || '24', 10);
    this.lastFocused = null;
    this.drawerOpen = false;

    this.onScroll = this.onScroll.bind(this);
    this.onKeydown = this.onKeydown.bind(this);
    this.onResize = this.onResize.bind(this);

    this.setHeaderHeight();
    this.updateSolidState(true);
    this.bindDrawer();
    this.bindSearchStyles();

    window.addEventListener('scroll', this.onScroll, { passive: true });
    window.addEventListener('resize', this.onResize, { passive: true });
  }

  AdmHeader.prototype.hasHero = function () {
    return !!document.querySelector('[data-adm-hero], .adm-hero');
  };

  AdmHeader.prototype.isHomepage = function () {
    return document.body.classList.contains('template-index') || this.header.getAttribute('data-template') === 'index';
  };

  AdmHeader.prototype.canBeTransparent = function () {
    return this.transparentHome && this.isHomepage() && this.hasHero();
  };

  AdmHeader.prototype.setHeaderHeight = function () {
    var height = Math.round(this.header.getBoundingClientRect().height) || 72;
    document.documentElement.style.setProperty('--adm-header-height', height + 'px');
    if (this.spacer) {
      this.spacer.style.height = height + 'px';
    }
  };

  AdmHeader.prototype.updateSolidState = function (force) {
    var overlayingHero = false;
    var shouldSolid = true;

    if (this.canBeTransparent()) {
      shouldSolid = window.scrollY > this.scrollThreshold;
      overlayingHero = !shouldSolid;
      this.header.classList.remove('adm-header--force-solid');
    } else {
      // Before hero exists (or on inner pages): keep readable solid cream header.
      shouldSolid = true;
      if (this.transparentHome && this.isHomepage() && !this.hasHero()) {
        this.header.classList.add('adm-header--force-solid');
      } else {
        this.header.classList.remove('adm-header--force-solid');
      }
    }

    var isSolid = this.header.classList.contains('is-solid');
    if (force || isSolid !== shouldSolid) {
      this.header.classList.toggle('is-solid', shouldSolid);
    }

    this.root.classList.toggle('is-overlaying-hero', overlayingHero);
    if (this.spacer) {
      // Keep spacer when fixed/sticky unless header is overlaying the hero.
      var spacerOn = (this.sticky || this.header.classList.contains('adm-header--transparent')) && !overlayingHero;
      this.spacer.classList.toggle('is-active', spacerOn);
    }
  };

  AdmHeader.prototype.onScroll = function () {
    this.updateSolidState(false);
  };

  AdmHeader.prototype.onResize = function () {
    this.setHeaderHeight();
    if (window.innerWidth >= 990 && this.drawerOpen) {
      this.closeDrawer();
    }
  };

  AdmHeader.prototype.bindDrawer = function () {
    var self = this;
    if (!this.drawer || !this.openBtn) return;

    this.openBtn.addEventListener('click', function () {
      self.openDrawer();
    });

    if (this.closeBtn) {
      this.closeBtn.addEventListener('click', function () {
        self.closeDrawer();
      });
    }

    if (this.overlay) {
      this.overlay.addEventListener('click', function () {
        self.closeDrawer();
      });
    }
  };

  AdmHeader.prototype.openDrawer = function () {
    if (!this.drawer || this.drawerOpen) return;
    this.drawerOpen = true;
    this.lastFocused = document.activeElement;
    this.drawer.classList.add('is-open');
    this.drawer.setAttribute('aria-hidden', 'false');
    this.openBtn.setAttribute('aria-expanded', 'true');
    document.body.classList.add('adm-nav-open');
    document.addEventListener('keydown', this.onKeydown);

    var focusables = getFocusable(this.panel || this.drawer);
    var target = this.closeBtn || focusables[0];
    if (target) {
      window.setTimeout(function () {
        target.focus();
      }, REDUCED ? 0 : 50);
    }
  };

  AdmHeader.prototype.closeDrawer = function () {
    if (!this.drawer || !this.drawerOpen) return;
    this.drawerOpen = false;
    this.drawer.classList.remove('is-open');
    this.drawer.setAttribute('aria-hidden', 'true');
    this.openBtn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('adm-nav-open');
    document.removeEventListener('keydown', this.onKeydown);

    if (this.lastFocused && typeof this.lastFocused.focus === 'function') {
      this.lastFocused.focus();
    }
  };

  AdmHeader.prototype.onKeydown = function (event) {
    if (!this.drawerOpen) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeDrawer();
      return;
    }

    if (event.key !== 'Tab' || !this.panel) return;

    var focusables = getFocusable(this.panel);
    if (!focusables.length) return;

    var first = focusables[0];
    var last = focusables[focusables.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  AdmHeader.prototype.bindSearchStyles = function () {
    // Keep Dawn predictive search markup; ensure icon inherits header color.
    qsa(this.header, '.header__search .header__icon, .header__search summary').forEach(function (el) {
      el.classList.add('adm-header__icon-btn');
    });
  };

  function init() {
    qsa(document, '[data-adm-header-root]').forEach(function (root) {
      if (root.__admHeader) return;
      root.__admHeader = new AdmHeader(root);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }

  document.addEventListener('shopify:section:load', init);
  document.addEventListener('shopify:section:reorder', init);
})();
