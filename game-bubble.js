/*
 * game-bubble.js — "BUBBLE POP"
 *
 * Bubbles float up from the bottom, each with an animal inside. The top of
 * the screen asks for one — "pop the 🐶!" — and popping that one wins a star.
 * Popping any other bubble is still fun: it pops, the animal floats off, and
 * nothing is lost. No timer, no lives, no way to fail.
 *
 * Ten stars is a round. Each round after that has more things in the
 * bubbles (animals, then food, things that go, and so on), more bubbles at
 * once, smaller and faster — so there is always something new to find.
 * The furthest round reached is kept.
 */
(function (global) {
  'use strict';

  var EMOJI = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", system-ui, sans-serif';
  var SAVED = 'bubble.round';
  var GOAL = 10;
  // What can be in a bubble. Round 1 is the first twelve animals; each round
  // after lets more in, so there are more look-alikes to choose between.
  var THINGS = [
    ['🐶', 'dog'], ['🐱', 'cat'], ['🐰', 'bunny'], ['🐸', 'frog'], ['🐵', 'monkey'], ['🐷', 'pig'],
    ['🐮', 'cow'], ['🦁', 'lion'], ['🐧', 'penguin'], ['🐢', 'turtle'], ['🦄', 'unicorn'], ['🐙', 'octopus'],
    ['🐯', 'tiger'], ['🐻', 'bear'], ['🐼', 'panda'], ['🐨', 'koala'], ['🦊', 'fox'], ['🐭', 'mouse'],
    ['🐔', 'chicken'], ['🦉', 'owl'], ['🐝', 'bee'], ['🦋', 'butterfly'], ['🐞', 'ladybird'], ['🐠', 'fish'],
    ['🐳', 'whale'], ['🦈', 'shark'], ['🐬', 'dolphin'], ['🦀', 'crab'], ['🐘', 'elephant'], ['🦒', 'giraffe'],
    ['🦓', 'zebra'], ['🐊', 'crocodile'], ['🦕', 'dinosaur'], ['🐍', 'snake'], ['🦔', 'hedgehog'], ['🦩', 'flamingo'],
    ['🍎', 'apple'], ['🍌', 'banana'], ['🍓', 'strawberry'], ['🍇', 'grapes'], ['🍉', 'watermelon'], ['🍒', 'cherries'],
    ['🥕', 'carrot'], ['🍕', 'pizza'], ['🍰', 'cake'], ['🍩', 'donut'], ['🍦', 'ice cream'], ['🧁', 'cupcake'],
    ['🚗', 'car'], ['🚌', 'bus'], ['🚂', 'train'], ['✈️', 'plane'], ['🚀', 'rocket'], ['🚲', 'bike'],
    ['⭐', 'star'], ['🌙', 'moon'], ['☀️', 'sun'], ['🌈', 'rainbow'], ['❤️', 'heart'], ['🎈', 'balloon'],
    ['⚽', 'football'], ['🎁', 'present'], ['👑', 'crown'], ['🌸', 'flower'], ['🍄', 'mushroom'], ['🎸', 'guitar']
  ];
  var TINTS = ['#7ec8ff', '#ff9ad5', '#9df08a', '#ffd24c', '#c3a6ff', '#7ff0e0'];
  function poolFor(round) { return THINGS.slice(0, Math.min(THINGS.length, 12 + (round - 1) * 12)); }
  function nameOf(emoji) {
    for (var i = 0; i < THINGS.length; i++) if (THINGS[i][0] === emoji) return THINGS[i][1];
    return '';
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[(Math.random() * a.length) | 0]; }
  function saved(k, d) {
    try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; }
  }
  function save(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  var BubbleGame = {
    running: false,

    start: function (cfg) {
      var self = this;
      this.stop();
      this.cfg = cfg;
      this.el = cfg.els || {};
      this.canvas = cfg.canvas;
      this.ctx = this.canvas.getContext('2d');
      this.best = parseInt(saved(SAVED, '0'), 10) || 0;
      this.round = 1;
      this.paused = false;
      this.running = true;
      this._fit();
      this._newGame();

      this._onResize = function () { self._fit(); };
      addEventListener('resize', this._onResize);
      this._down = function (e) {
        var r = self.canvas.getBoundingClientRect();
        self._tap(e.clientX - r.left, e.clientY - r.top);
        e.preventDefault();
      };
      this.canvas.addEventListener('pointerdown', this._down, { passive: false });

      this.last = performance.now();
      this.raf = requestAnimationFrame(function (t) { self._loop(t); });
      return this;
    },

    stop: function () {
      this.running = false;
      cancelAnimationFrame(this.raf);
      if (this._onResize) removeEventListener('resize', this._onResize);
      if (this._down) this.canvas.removeEventListener('pointerdown', this._down);
      this._onResize = this._down = null;
      try { global.Confetti.stop(); } catch (e) {}
    },

    setPaused: function (on) { this.paused = !!on; this.last = performance.now(); },

    // NEXT ROUND: one harder than the round just finished
    again: function () {
      if (!this.running) return;
      try { global.Confetti.stop(); } catch (e) {}
      this.round++;
      this._newGame();
      global.RoarAudio.sfx('go');
    },

    _newGame: function () {
      this.stars = 0;
      this.taps = 0;
      this.bubbles = [];
      this.pops = [];
      this.next = 0;
      this.over = false;
      this.newBest = false;
      this.pool = poolFor(this.round).map(function (t) { return t[0]; });
      this.speed = Math.min(2.2, 1 + (this.round - 1) * 0.2);
      this.most = Math.min(18, 7 + this.round * 2);
      this._fit();
      this._newTarget();
      // a few to start with, so the screen is never empty
      for (var i = 0; i < 4; i++) {
        var b = this._bubble(); b.y = rnd(this.H * 0.35, this.H * 0.95); this.bubbles.push(b);
      }
      this._ensureTarget();
      this._render();
    },

    _newTarget: function () {
      var was = this.target, t;
      do { t = pick(this.pool); } while (t === was);
      this.target = t;
    },

    _ensureTarget: function () {
      for (var i = 0; i < this.bubbles.length; i++) if (this.bubbles[i].a === this.target) return;
      var b = this._bubble(this.target); b.y = this.H + b.r; this.bubbles.push(b);
    },

    _fit: function () {
      var d = Math.min(global.devicePixelRatio || 1, 2);
      this.W = this.canvas.clientWidth || 320;
      this.H = this.canvas.clientHeight || 420;
      this.canvas.width = Math.floor(this.W * d);
      this.canvas.height = Math.floor(this.H * d);
      this.ctx.setTransform(d, 0, 0, d, 0, 0);
      var shrink = Math.max(0.075, 0.11 - ((this.round || 1) - 1) * 0.008);
      this.R = Math.max(26, Math.min(this.W, this.H) * shrink);
    },

    _bubble: function (a) {
      var r = this.R * rnd(0.9, 1.15);
      return {
        a: a || pick(this.pool), r: r, tint: pick(TINTS),
        x: rnd(r, this.W - r), y: this.H + r,
        vy: rnd(38, 62) * this.speed, wob: rnd(0, 6.28), wobV: rnd(1, 2)
      };
    },

    _tap: function (x, y) {
      if (this.paused || this.over) return;
      // the front-most bubble under the finger, a little generous for small hands
      for (var i = this.bubbles.length - 1; i >= 0; i--) {
        var b = this.bubbles[i], bx = b.x + Math.sin(b.wob) * 8;
        var dx = x - bx, dy = y - b.y;
        if (dx * dx + dy * dy < (b.r * 1.2) * (b.r * 1.2)) {
          this.bubbles.splice(i, 1);
          this.taps++;
          this._popped(b, bx);
          return;
        }
      }
    },

    _popped: function (b, bx) {
      var right = b.a === this.target;
      this.pops.push({ x: bx, y: b.y, a: b.a, age: 0, ring: b.tint, star: right });
      if (right) {
        this.stars++;
        global.RoarAudio.sfx('gold');
        if (this.stars >= GOAL) { this._finish(); return; }
        this._newTarget();
        this._ensureTarget();
      } else {
        global.RoarAudio.sfx('puff');
      }
      this._render();
    },

    _finish: function () {
      this.over = true;
      this.newBest = this.round > this.best;
      if (this.newBest) { this.best = this.round; save(SAVED, String(this.best)); }
      global.RoarAudio.sfx('win');
      try { global.Confetti.start(['#ffd24c', '#9df08a', '#7ec8ff', '#ff9ad5']); } catch (e) {}
      this._render();
    },

    _render: function () {
      var e = this.el;
      if (e.stars) e.stars.textContent = '⭐ ' + this.stars + ' / ' + GOAL;
      if (e.round) e.round.textContent = 'round ' + this.round;
      if (e.ask) e.ask.textContent = 'Pop the ' + nameOf(this.target) + ' ' + this.target;
      if (e.best) e.best.textContent = this.best ? '★ round ' + this.best : '★ —';
      if (e.over) {
        e.over.hidden = !this.over;
        if (this.over) {
          if (e.overTitle) e.overTitle.textContent = 'Round ' + this.round + ' done!';
          if (e.overScore) e.overScore.textContent = this.taps + ' taps';
          if (e.overBest) {
            e.overBest.textContent = this.newBest ? '🎉 Your best round yet!' : 'best ★ round ' + this.best;
            e.overBest.classList.toggle('is-new', !!this.newBest);
          }
        }
      }
    },

    _loop: function (now) {
      var self = this;
      var dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      if (!this.paused) this._update(dt);
      this._draw();
      if (this.running) this.raf = requestAnimationFrame(function (t) { self._loop(t); });
    },

    _update: function (dt) {
      var i;
      for (i = this.pops.length - 1; i >= 0; i--) {
        this.pops[i].age += dt;
        if (this.pops[i].age > 1.2) this.pops.splice(i, 1);
      }
      if (this.over) return;

      this.next -= dt;
      if (this.next <= 0 && this.bubbles.length < this.most) {
        this.bubbles.push(this._bubble());
        this.next = rnd(0.6, 1.1) / this.speed;
      }
      for (i = this.bubbles.length - 1; i >= 0; i--) {
        var b = this.bubbles[i];
        b.y -= b.vy * dt;
        b.wob += b.wobV * dt;
        if (b.y < -b.r) this.bubbles.splice(i, 1);
      }
      // the one she is looking for always comes back round
      this._ensureTarget();
    },

    _draw: function () {
      var c = this.ctx, W = this.W, H = this.H, i;
      var sea = c.createLinearGradient(0, 0, 0, H);
      sea.addColorStop(0, '#2a7fc0');
      sea.addColorStop(1, '#0d3b6b');
      c.fillStyle = sea;
      c.fillRect(0, 0, W, H);

      c.textAlign = 'center';
      c.textBaseline = 'middle';

      for (i = 0; i < this.bubbles.length; i++) {
        var b = this.bubbles[i], x = b.x + Math.sin(b.wob) * 8;
        c.fillStyle = 'rgba(255,255,255,.12)';
        c.beginPath(); c.arc(x, b.y, b.r, 0, 6.283); c.fill();
        c.lineWidth = 3;
        c.strokeStyle = b.tint;
        c.stroke();
        c.fillStyle = 'rgba(255,255,255,.7)';
        c.beginPath(); c.arc(x - b.r * 0.4, b.y - b.r * 0.4, b.r * 0.16, 0, 6.283); c.fill();
        c.font = (b.r * 1.05) + 'px ' + EMOJI;
        c.fillText(b.a, x, b.y + b.r * 0.05);
      }

      for (i = 0; i < this.pops.length; i++) {
        var p = this.pops[i], k = p.age / 1.2;
        c.globalAlpha = Math.max(0, 1 - k);
        c.strokeStyle = p.ring;
        c.lineWidth = 3;
        c.beginPath(); c.arc(p.x, p.y, this.R * (1 + k * 1.2), 0, 6.283); c.stroke();
        c.font = (this.R * (p.star ? 1.3 : 0.9)) + 'px ' + EMOJI;
        c.fillText(p.star ? '⭐' : p.a, p.x, p.y - k * this.R * 2);
        c.globalAlpha = 1;
      }
    }
  };

  global.BubbleGame = BubbleGame;
})(window);
