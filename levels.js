/*
 * levels.js — EASY · MEDIUM · HARD · STREAK, for the word games.
 *
 * STREAK is how the games always worked: it starts small and gets harder as
 * puzzles are finished. The other three stay at one size, for the days she
 * just wants a quick one without being pushed along. The choice is kept per
 * game, on this phone.
 */
(function (global) {
  'use strict';

  var MODES = [
    ['easy', '🌱 Easy'], ['medium', '⭐ Medium'], ['hard', '🔥 Hard'], ['streak', '🏆 Streak']
  ];

  var Levels = {
    MODES: MODES,

    get: function (game) {
      var v = null;
      try { v = localStorage.getItem('mode.' + game); } catch (e) {}
      for (var i = 0; i < MODES.length; i++) if (MODES[i][0] === v) return v;
      return 'streak';
    },

    name: function (mode) {
      for (var i = 0; i < MODES.length; i++) if (MODES[i][0] === mode) return MODES[i][1];
      return '';
    },

    // A row of four buttons in `box`; tapping one saves it and calls onChange.
    mount: function (box, game, onChange) {
      if (!box) return;
      box.innerHTML = '';
      var now = Levels.get(game);
      MODES.forEach(function (m) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'lv-mode' + (m[0] === now ? ' is-on' : '');
        b.textContent = m[1];
        b.addEventListener('click', function () {
          try { localStorage.setItem('mode.' + game, m[0]); } catch (e) {}
          Array.prototype.forEach.call(box.children, function (x) { x.classList.toggle('is-on', x === b); });
          try { global.RoarAudio.sfx('tick'); } catch (e) {}
          onChange(m[0]);
        });
        box.appendChild(b);
      });
    }
  };

  global.Levels = Levels;
})(window);
