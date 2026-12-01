/*
 * game-cross.js — "CROSSWORD"
 *
 * A picture crossword. Every clue is a picture (🐱 →, 🦊 ↓) and the words
 * cross over each other, so a letter found in one word is a head start on
 * the next. It is spelling with a puzzle around it, for a child who already
 * likes both.
 *
 * Built fresh every time from the SPELLING BEE list, so it never runs out:
 * the first puzzles are four short words, and each one finished adds a word
 * and lets longer ones in, up to seven words of up to seven letters.
 *
 * Nothing is ever marked wrong in red and left there. A finished word that is
 * not right gives a little shake and keeps only the letters that were right,
 * so she can see how close she was. 🔊 says the word, 💡 gives one letter.
 * A solved word paints its squares in its own colour, so the grid fills up
 * like a colouring page as she goes.
 */
(function (global) {
  'use strict';

  var SAVED = 'cross.done';
  var CASE = 'cross.upper';
  var KEYS = 'abcdefghijklmnopqrstuvwxyz';
  var PAINT = ['#ff8fb1', '#ffd24c', '#9df08a', '#7ec8ff', '#c3a6ff', '#ffb36b', '#7ff0e0'];

  function rnd(n) { return (Math.random() * n) | 0; }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function saved(k, d) {
    try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; }
  }
  function save(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* ── making a puzzle ──────────────────────────────────────────
     Lay the first word across, then keep trying to hang another word off a
     letter already on the grid, crossing it at right angles. A placement only
     counts if it touches nothing except where it crosses, so the grid never
     grows accidental two-letter "words". */

  function pool(level) {
    var bands = global.SpellWords || [];
    var maxBand = Math.min(level < 2 ? 1 : level < 5 ? 2 : level < 9 ? 3 : 4, bands.length - 1);
    var out = [], seen = {};
    for (var b = 0; b <= maxBand; b++) {
      (bands[b] || []).forEach(function (w) {
        var word = w[0].toLowerCase();
        if (!/^[a-z]+$/.test(word) || seen[word]) return;
        seen[word] = 1;
        out.push({ word: word, pic: w[1], clue: w[2] });
      });
    }
    return shuffle(out);
  }

  function build(level) {
    var want = Math.min(4 + Math.floor(level / 2), 7);
    var best = null;
    for (var tries = 0; tries < 30; tries++) {
      var p = attempt(pool(level), want);
      if (!best || p.words.length > best.words.length) best = p;
      if (best.words.length >= want) break;
    }
    return crop(best);
  }

  function attempt(cands, want) {
    var N = 15, grid = {}, words = [];
    function at(r, c) { return grid[r + ',' + c]; }
    function fits(w, r, c, dr, dc) {
      var crosses = 0;
      if (r < 0 || c < 0 || r + dr * (w.length - 1) >= N || c + dc * (w.length - 1) >= N) return -1;
      if (at(r - dr, c - dc) || at(r + dr * w.length, c + dc * w.length)) return -1;
      for (var i = 0; i < w.length; i++) {
        var rr = r + dr * i, cc = c + dc * i, here = at(rr, cc);
        if (here) {
          if (here !== w[i]) return -1;
          crosses++;
        } else if (at(rr + dc, cc + dr) || at(rr - dc, cc - dr)) {
          return -1;          // would sit right alongside another word
        }
      }
      return crosses;
    }
    function put(item, r, c, dr, dc) {
      for (var i = 0; i < item.word.length; i++) grid[(r + dr * i) + ',' + (c + dc * i)] = item.word[i];
      words.push({ word: item.word, pic: item.pic, clue: item.clue, r: r, c: c, down: dr === 1 });
    }

    var first = cands[0];
    put(first, 7, Math.floor((N - first.word.length) / 2), 0, 1);

    for (var k = 1; k < cands.length && words.length < want; k++) {
      var w = cands[k].word, spots = [];
      for (var j = 0; j < words.length; j++) {
        var o = words[j];
        for (var a = 0; a < o.word.length; a++) {
          for (var b = 0; b < w.length; b++) {
            if (o.word[a] !== w[b]) continue;
            var down = !o.down;
            var r = (o.down ? o.r + a : o.r) - (down ? b : 0);
            var c = (o.down ? o.c : o.c + a) - (down ? 0 : b);
            var n = fits(w, r, c, down ? 1 : 0, down ? 0 : 1);
            if (n > 0) spots.push([r, c, down, n]);
          }
        }
      }
      if (!spots.length) continue;
      var s = spots[rnd(spots.length)];
      put(cands[k], s[0], s[1], s[2] ? 1 : 0, s[2] ? 0 : 1);
    }
    return { words: words };
  }

  function crop(p) {
    var r0 = 99, c0 = 99, r1 = 0, c1 = 0;
    p.words.forEach(function (w) {
      var er = w.r + (w.down ? w.word.length - 1 : 0), ec = w.c + (w.down ? 0 : w.word.length - 1);
      r0 = Math.min(r0, w.r); c0 = Math.min(c0, w.c); r1 = Math.max(r1, er); c1 = Math.max(c1, ec);
    });
    p.words.forEach(function (w, i) {
      w.r -= r0; w.c -= c0; w.paint = PAINT[i % PAINT.length];
      w.cells = [];
      for (var k = 0; k < w.word.length; k++) {
        w.cells.push((w.r + (w.down ? k : 0)) + ',' + (w.c + (w.down ? 0 : k)));
      }
    });
    // reading order for the numbers: top to bottom, left to right
    p.words.sort(function (a, b) { return a.r - b.r || a.c - b.c; });
    p.rows = r1 - r0 + 1;
    p.cols = c1 - c0 + 1;
    return p;
  }

  /* ── the game ─────────────────────────────────────────────── */

  var CrossGame = {
    running: false,

    start: function (cfg) {
      var self = this;
      this.stop();
      this.cfg = cfg;
      this.el = cfg.els;
      this.done = parseInt(saved(SAVED, '0'), 10) || 0;
      this.upper = saved(CASE, '0') === '1';
      this.running = true;
      this.paused = false;
      this._keyboard();
      this._onKey = function (e) {
        if (self.paused || !self.running) return;
        if (e.key === 'Backspace') { self.back(); e.preventDefault(); }
        else if (/^[a-zA-Z]$/.test(e.key)) { self.type(e.key.toLowerCase()); e.preventDefault(); }
      };
      addEventListener('keydown', this._onKey);
      this._next();
      return this;
    },

    stop: function () {
      this.running = false;
      if (this._onKey) removeEventListener('keydown', this._onKey);
      this._onKey = null;
      clearTimeout(this._t);
      try { global.Confetti.stop(); } catch (e) {}
    },

    setPaused: function (on) { this.paused = !!on; },

    next: function () {
      if (!this.running) return;
      try { global.Confetti.stop(); } catch (e) {}
      this._next();
    },

    _next: function () {
      this.p = build(this.done);
      this.fill = {};
      this.solved = {};
      this.hints = 0;
      this.el.over.hidden = true;
      this._grid();
      this._pick(0);
      global.RoarAudio.sfx('go');
    },

    /* ── input ───────────────────────────────────────────────── */

    type: function (ch) {
      var w = this.p.words[this.sel];
      if (!w || this.solved[this.sel]) return;
      if (this._locked(w.cells[this.cur])) {
        var e = this._emptyAfter(w, -1);
        if (e < 0) return;
        this.cur = e;
      }
      this.fill[w.cells[this.cur]] = ch;
      global.RoarAudio.sfx('tick');
      // on to the next square still empty, else stay at the end
      var n = this._emptyAfter(w, this.cur);
      if (n < 0) { this._paint(); this._check(this.sel); return; }
      this.cur = n;
      this._paint();
    },

    back: function () {
      var w = this.p.words[this.sel];
      if (!w || this.solved[this.sel]) return;
      var key = w.cells[this.cur];
      if ((!this.fill[key] || this._locked(key)) && this.cur > 0) this.cur--;
      key = w.cells[this.cur];
      if (!this._locked(key)) delete this.fill[key];
      this._paint();
    },

    // abc or ABC, on the keys and in the squares alike; kept for next time
    toggleCase: function () {
      this.upper = !this.upper;
      save(CASE, this.upper ? '1' : '0');
      this._caseKeys();
      this._paint();
    },

    _caseKeys: function () {
      var up = this.upper;
      Array.prototype.forEach.call(this.el.keys.querySelectorAll('.cx-key[data-ch]'), function (b) {
        var ch = b.getAttribute('data-ch');
        b.textContent = up ? ch.toUpperCase() : ch;
      });
      if (this.el.caseBtn) this.el.caseBtn.textContent = up ? '🔡 abc' : '🔠 ABC';
    },

    hear: function () {
      var w = this.p.words[this.sel];
      if (w) global.Say.line('w-' + w.word, w.word);
    },

    // one letter, in the square she is on (or the first empty one)
    hint: function () {
      var w = this.p.words[this.sel];
      if (!w || this.solved[this.sel]) return;
      var i = this.fill[w.cells[this.cur]] === w.word[this.cur] ? this._emptyAfter(w, -1) : this.cur;
      if (i < 0) i = this.cur;
      this.fill[w.cells[i]] = w.word[i];
      this.hints++;
      global.RoarAudio.sfx('sparkle');
      var n = this._emptyAfter(w, i);
      this.cur = n < 0 ? i : n;
      this._paint();
      if (this._full(w)) this._check(this.sel);
    },

    _emptyAfter: function (w, i) {
      for (var k = i + 1; k < w.cells.length; k++) if (!this.fill[w.cells[k]]) return k;
      return -1;
    },
    _full: function (w) {
      for (var k = 0; k < w.cells.length; k++) if (!this.fill[w.cells[k]]) return false;
      return true;
    },
    // a square belonging to a word already solved can't be changed
    _locked: function (key) {
      for (var i = 0; i < this.p.words.length; i++) {
        if (this.solved[i] && this.p.words[i].cells.indexOf(key) >= 0) return true;
      }
      return false;
    },

    _check: function (i) {
      var self = this, w = this.p.words[i], right = true, k;
      for (k = 0; k < w.cells.length; k++) if (this.fill[w.cells[k]] !== w.word[k]) right = false;
      if (right) {
        this.solved[i] = true;
        global.RoarAudio.sfx('spellgood');
        global.Say.line('w-' + w.word, w.word);
        this._paint();
        // a word finished by crossing letters counts too
        this.p.words.forEach(function (o, j) {
          if (!self.solved[j] && self._full(o)) {
            var ok = true;
            for (var m = 0; m < o.cells.length; m++) if (self.fill[o.cells[m]] !== o.word[m]) ok = false;
            if (ok) self.solved[j] = true;
          }
        });
        if (Object.keys(this.solved).length === this.p.words.length) { this._win(); return; }
        this._t = setTimeout(function () { self._pick(self._nextOpen(i)); }, 500);
        return;
      }
      // not quite: shake, keep the right letters, clear the rest
      global.RoarAudio.sfx('spellbad');
      this._shake(w);
      this._t = setTimeout(function () {
        for (var m = 0; m < w.cells.length; m++) {
          if (self.fill[w.cells[m]] !== w.word[m] && !self._locked(w.cells[m])) delete self.fill[w.cells[m]];
        }
        var n = self._emptyAfter(w, -1);
        self.cur = n < 0 ? 0 : n;
        self._paint();
      }, 600);
    },

    _nextOpen: function (from) {
      var n = this.p.words.length;
      for (var k = 1; k <= n; k++) if (!this.solved[(from + k) % n]) return (from + k) % n;
      return from;
    },

    _win: function () {
      var self = this;
      this.done++;
      save(SAVED, String(this.done));
      this.sel = -1;
      this._paint();
      global.RoarAudio.sfx('spellwin');
      try { global.Confetti.start(PAINT); } catch (e) {}
      this._t = setTimeout(function () {
        self.el.overScore.textContent = self.done;
        self.el.overSub.textContent = self.hints ? 'with ' + self.hints + ' 💡' : 'and no 💡 at all!';
        self.el.over.hidden = false;
        self._render();
      }, 900);
      this._render();
    },

    _pick: function (i, cellKey) {
      var w = this.p.words[i];
      if (!w) return;
      this.sel = i;
      var at = cellKey ? w.cells.indexOf(cellKey) : -1;
      if (at < 0) { at = this._emptyAfter(w, -1); if (at < 0) at = 0; }
      this.cur = at;
      this._paint();
    },

    // tapping a square: pick its word; tapping it again flips across/down
    _tapCell: function (key) {
      if (this.paused) return;
      var hits = [], self = this;
      this.p.words.forEach(function (w, i) { if (w.cells.indexOf(key) >= 0) hits.push(i); });
      if (!hits.length) return;
      var i = hits[0];
      if (hits.length > 1 && hits[0] === this.sel && this.p.words[this.sel].cells[this.cur] === key) i = hits[1];
      else if (hits.indexOf(this.sel) >= 0) i = this.sel;
      // prefer a word that isn't solved yet
      if (this.solved[i]) hits.forEach(function (j) { if (!self.solved[j]) i = j; });
      this._pick(i, key);
    },

    /* ── drawing ─────────────────────────────────────────────── */

    _grid: function () {
      var self = this, p = this.p, box = this.el.grid;
      box.innerHTML = '';
      box.style.gridTemplateColumns = 'repeat(' + p.cols + ', 1fr)';
      box.style.setProperty('--cx-cols', p.cols);
      box.style.setProperty('--cx-rows', p.rows);
      this.cells = {};
      var used = {}, nums = {};
      p.words.forEach(function (w, i) {
        w.cells.forEach(function (k) { used[k] = 1; });
        w.num = nums[w.cells[0]] || (nums[w.cells[0]] = Object.keys(nums).length + 1);
      });
      for (var r = 0; r < p.rows; r++) {
        for (var c = 0; c < p.cols; c++) {
          var key = r + ',' + c;
          if (!used[key]) { box.appendChild(h('div', 'cx-gap')); continue; }
          var cell = h('button', 'cx-cell');
          cell.type = 'button';
          if (nums[key]) cell.appendChild(h('i', 'cx-num', nums[key]));
          cell.appendChild(h('b', 'cx-ch'));
          (function (k) { cell.addEventListener('click', function () { self._tapCell(k); }); })(key);
          box.appendChild(cell);
          this.cells[key] = cell;
        }
      }
      var clues = this.el.clues;
      clues.innerHTML = '';
      this.chips = p.words.map(function (w, i) {
        var b = h('button', 'cx-clue');
        b.type = 'button';
        b.innerHTML = '<i>' + w.num + '</i><span>' + w.pic + '</span><em>' + (w.down ? '↓' : '→') + '</em>';
        b.addEventListener('click', function () { if (!self.paused) { self._pick(i); self.hear(); } });
        clues.appendChild(b);
        return b;
      });
      this._render();
    },

    _paint: function () {
      var self = this, p = this.p, w = p.words[this.sel], k;
      for (k in this.cells) {
        var cell = this.cells[k];
        var ch = this.fill[k] || '';
        cell.querySelector('.cx-ch').textContent = this.upper ? ch.toUpperCase() : ch;
        cell.classList.remove('is-word', 'is-cur', 'is-done');
        cell.style.background = '';
      }
      p.words.forEach(function (o, i) {
        if (!self.solved[i]) return;
        o.cells.forEach(function (c) {
          self.cells[c].classList.add('is-done');
          self.cells[c].style.background = o.paint;
        });
      });
      if (w) {
        w.cells.forEach(function (c) { self.cells[c].classList.add('is-word'); });
        this.cells[w.cells[this.cur]].classList.add('is-cur');
      }
      this.chips.forEach(function (b, i) {
        b.classList.toggle('is-sel', i === self.sel);
        b.classList.toggle('is-done', !!self.solved[i]);
        b.style.background = self.solved[i] ? p.words[i].paint : '';
      });
      this.el.ask.textContent = w ? w.clue : 'All done! 🎉';
      this._render();
    },

    _shake: function (w) {
      var self = this;
      w.cells.forEach(function (c) {
        var e = self.cells[c];
        e.classList.remove('is-shake'); void e.offsetWidth; e.classList.add('is-shake');
      });
    },

    _render: function () {
      var n = Object.keys(this.solved || {}).length;
      this.el.score.textContent = n + ' / ' + this.p.words.length;
      this.el.note.textContent = 'puzzle ' + (this.done + (this.el.over.hidden ? 1 : 0));
    },

    _keyboard: function () {
      var self = this, box = this.el.keys;
      if (box.childNodes.length) { this._caseKeys(); return; }
      KEYS.split('').forEach(function (ch) {
        var b = h('button', 'cx-key', ch);
        b.type = 'button';
        b.setAttribute('data-ch', ch);
        b.addEventListener('click', function () { if (!self.paused) self.type(ch); });
        box.appendChild(b);
      });
      var del = h('button', 'cx-key cx-key--del', '⌫');
      del.type = 'button';
      del.addEventListener('click', function () { if (!self.paused) self.back(); });
      box.appendChild(del);
      this._caseKeys();
    }
  };

  global.CrossGame = CrossGame;
})(window);
