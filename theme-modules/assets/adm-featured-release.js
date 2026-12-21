/**
 * Angela Dellutri Music — featured release audio preview
 * Native HTML5 audio. Single active preview across the page.
 */
(function () {
  'use strict';

  window.ADM = window.ADM || {};

  var registry = [];
  var activePlayer = null;

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    var total = Math.floor(seconds);
    var m = Math.floor(total / 60);
    var s = total % 60;
    return m + ':' + (s < 10 ? '0' + s : String(s));
  }

  function pauseOthers(except) {
    registry.forEach(function (player) {
      if (player === except) return;
      player.pause(true);
    });
  }

  function createPlayer(root) {
    var audio = root.querySelector('[data-adm-audio]');
    var playBtn = root.querySelector('[data-adm-audio-play]');
    var seek = root.querySelector('[data-adm-audio-seek]');
    var currentEl = root.querySelector('[data-adm-audio-current]');
    var durationEl = root.querySelector('[data-adm-audio-duration]');
    var errorEl = root.querySelector('[data-adm-audio-error]');
    var src = root.getAttribute('data-adm-audio-src') || (audio && audio.getAttribute('src')) || '';

    if (!audio || !playBtn || !seek) return null;
    if (!src) {
      root.classList.add('is-disabled');
      root.setAttribute('aria-disabled', 'true');
      playBtn.disabled = true;
      seek.disabled = true;
      return null;
    }

    var seeking = false;
    var ready = false;

    function showError(message) {
      if (!errorEl) return;
      errorEl.textContent = message || 'Preview unavailable.';
      errorEl.hidden = false;
    }

    function clearError() {
      if (!errorEl) return;
      errorEl.hidden = true;
      errorEl.textContent = '';
    }

    function syncPlayingUi(isPlaying) {
      root.classList.toggle('is-playing', isPlaying);
      playBtn.setAttribute('aria-pressed', isPlaying ? 'true' : 'false');
      playBtn.setAttribute('aria-label', isPlaying ? 'Pause preview' : 'Play preview');
    }

    function updateProgress() {
      if (seeking) return;
      var duration = audio.duration;
      var current = audio.currentTime || 0;
      if (Number.isFinite(duration) && duration > 0) {
        seek.max = String(duration);
        seek.value = String(current);
        seek.setAttribute('aria-valuemax', String(Math.floor(duration)));
        seek.setAttribute('aria-valuenow', String(Math.floor(current)));
        if (durationEl) durationEl.textContent = formatTime(duration);
      }
      if (currentEl) currentEl.textContent = formatTime(current);
    }

    function pause(fromExternal) {
      audio.pause();
      syncPlayingUi(false);
      if (!fromExternal && activePlayer === api) {
        activePlayer = null;
      }
    }

    function play() {
      clearError();
      pauseOthers(api);
      var playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(function () {
            syncPlayingUi(true);
            activePlayer = api;
          })
          .catch(function () {
            syncPlayingUi(false);
            showError('Unable to play this preview.');
          });
      } else {
        syncPlayingUi(true);
        activePlayer = api;
      }
    }

    function toggle() {
      if (audio.paused) play();
      else pause(false);
    }

    playBtn.addEventListener('click', function (event) {
      event.preventDefault();
      toggle();
    });

    seek.addEventListener('pointerdown', function () {
      seeking = true;
    });

    seek.addEventListener('pointerup', function () {
      seeking = false;
      updateProgress();
    });

    seek.addEventListener('input', function () {
      var next = parseFloat(seek.value);
      if (!Number.isFinite(next)) return;
      audio.currentTime = next;
      if (currentEl) currentEl.textContent = formatTime(next);
    });

    seek.addEventListener('change', function () {
      seeking = false;
      updateProgress();
    });

    audio.addEventListener('loadedmetadata', function () {
      ready = true;
      updateProgress();
    });

    audio.addEventListener('timeupdate', updateProgress);
    audio.addEventListener('ended', function () {
      syncPlayingUi(false);
      audio.currentTime = 0;
      updateProgress();
      if (activePlayer === api) activePlayer = null;
    });

    audio.addEventListener('error', function () {
      ready = false;
      syncPlayingUi(false);
      showError('Preview failed to load.');
      playBtn.disabled = true;
      seek.disabled = true;
      root.classList.add('is-disabled');
    });

    // Keyboard: Space/Enter on focused play control (native button already handles Enter/Space)
    root.addEventListener('keydown', function (event) {
      if (event.target !== seek) return;
      if (event.key === 'Home') {
        event.preventDefault();
        audio.currentTime = 0;
        updateProgress();
      } else if (event.key === 'End' && Number.isFinite(audio.duration)) {
        event.preventDefault();
        audio.currentTime = audio.duration;
        updateProgress();
      }
    });

    var api = {
      root: root,
      pause: pause,
      play: play,
      isReady: function () {
        return ready;
      },
    };

    // Kick metadata load without autoplay
    try {
      audio.load();
    } catch (err) {
      showError('Preview failed to load.');
    }

    return api;
  }

  function initPlayers(scope) {
    var roots = (scope || document).querySelectorAll('[data-adm-audio-player]');
    roots.forEach(function (root) {
      if (root.dataset.admAudioInit === 'true') return;
      root.dataset.admAudioInit = 'true';
      var player = createPlayer(root);
      if (player) registry.push(player);
    });
  }

  window.ADM.audio = {
    init: initPlayers,
    pauseAll: function () {
      pauseOthers(null);
      activePlayer = null;
    },
  };

  function boot() {
    initPlayers(document);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }

  document.addEventListener('shopify:section:load', function (event) {
    if (!event || !event.target) return;
    initPlayers(event.target);
  });
})();
