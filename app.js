/*
 * app.js — screen flow: splash → mic → photo + voice for each player →
 * pick a game → countdown → play → results.
 */
(function () {
  'use strict';

  var RECORD_MS = 2500;
  // Drawn as real artwork in animals.js — emoji in a canvas could not be
  // relied on to render at all.
  var ANIMALS = Animals.list();

  var SKINS = [
    { color: '#ff8a2b', glow: '#ffd24c', emoji: '🦁' },
    { color: '#31d8ff', glow: '#a78bfa', emoji: '🐯' }
  ];

  var playerCount = 2;
  var pendingGame = null;         // set when a game was chosen from the list
  var best = 0;                   // solo high score for this session
  var players = [newPlayer(0), newPlayer(1)];
  var current = 0;
  var mode = 'grab';
  var inputMode = 'tap';          // tap by default — kinder on small throats
  var series = [0, 0];            // rounds won this session
  var roundsPlayed = 0;
  var recording = false;
  var redoingVoices = false;
  var wakeLock = null;

  function newPlayer(i) {
    return {
      name: 'Player ' + (i + 1),
      photo: '',
      img: null,
      color: SKINS[i].color,
      glow: SKINS[i].glow,
      animal: null
    };
  }

  function active() { return players.slice(0, playerCount); }

  function $(id) { return document.getElementById(id); }
  function $$(sel) { return document.querySelector(sel); }
  function on(id, fn) { var e = $(id); if (e) e.addEventListener('click', fn); }

  /* ── the games ────────────────────────────────────────────────
     One list, rendered as tiles on the first screen and again on ALL GAMES, so
     the two can never drift apart. Play first, then the learning ones — that is
     the order a child reaches for them in. */

  var GAMES = [
    { id: 'grab',    emoji: '🖐️', name: 'GRAB IT!',      note: 'tap to grab the treats',     kind: 'play' },
    { id: 'roar',    emoji: '📊', name: 'ROAR METER',    note: 'loudest beast wins',         kind: 'play' },
    { id: 'balloon', emoji: '🎈', name: 'HOT AIR BALLOON', note: 'by Sienna 🦄',             kind: 'play' },
    { id: 'spell',   emoji: '🐝', name: 'SPELLING BEE',  note: 'find the missing letters',   kind: 'learn' },
    { id: 'clock',   emoji: '🕐', name: "WHAT'S THE TIME?", note: 'learn to read a clock',   kind: 'learn' },
    { id: 'count',   emoji: '🔢', name: 'COUNTING',      note: 'zero to forever',            kind: 'learn' },
    { id: 'calc',    emoji: '🧮', name: 'CALCULATOR',    note: "Sienna's, and it talks",     kind: 'learn' },
    { id: 'minis',   emoji: '🎮', name: 'MINI GAMES',    note: 'quick ones to play',        kind: 'mini' }
  ];

  // The mini games: small, quick, nothing to learn. Their own shelf, so the
  // main list stays the proper games and does not turn into a wall of tiles.
  var MINIS = [
    { id: 'snake', emoji: '🐍', name: 'SNAKE',      note: 'eat the apples',      kind: 'mini' },
    { id: 'run',   emoji: '🏃', name: 'RUN!',       note: 'jump the obstacles',  kind: 'mini' },
    { id: 'duel',  emoji: '👽', name: 'SPACE DUEL', note: 'beat the alien',      kind: 'mini' },
    { id: 'pairs', emoji: '🃏', name: 'PAIRS',       note: 'find the matches',    kind: 'mini' },
    { id: 'catch', emoji: '🧺', name: 'CATCH IT!',   note: 'dodge the bombs',     kind: 'mini' },
    { id: 'bounce', emoji: '🧱', name: 'BOUNCE',     note: 'break all the blocks', kind: 'mini' },
    { id: 'tree',  emoji: '🌳', name: 'GROW A TREE', note: 'and pick the fruit',  kind: 'mini' },
    { id: 'copy',  emoji: '🎵', name: 'COPY ME',     note: 'play the tune back',  kind: 'mini' },
    { id: 'odd',   emoji: '🔍', name: 'ODD ONE OUT', note: 'spot the odd one',    kind: 'mini' },
    { id: 'cups',  emoji: '🥤', name: 'WHICH CUP?',  note: 'follow the mouse',    kind: 'mini' },
    { id: 'colour', emoji: '🖍️', name: 'COLOURING',  note: 'tap to colour it in', kind: 'mini' },
    { id: 'draw',  emoji: '🎨', name: 'DRAWING',     note: 'a page and a finger', kind: 'mini' },
    { id: 'cross', emoji: '✏️', name: 'CROSSWORD',   note: 'picture clues',       kind: 'mini' },
    { id: 'ws',    emoji: '🔤', name: 'WORD SEARCH', note: 'find the hidden words', kind: 'mini' },
    { id: 'slice', emoji: '🍉', name: 'SLICE IT!',   note: 'swipe the fruit',      kind: 'mini' },
    { id: 'animal', emoji: '🐐', name: 'ANIMAL WORLD', note: 'now with a unicorn!',   kind: 'mini' },
    { id: 'make',  emoji: '🌱', name: 'MAKE IT GAME', note: 'make the weather',       kind: 'mini' },
    { id: 'bubble', emoji: '🫧', name: 'BUBBLE POP',  note: 'find it fast!',         kind: 'mini' },
    { id: 'goods', emoji: '🖌️', name: 'COLORING GOODS', note: 'the colouring app',     kind: 'mini' }
    // Retired, on purpose: NO SMACK GAME. Whatever it taught, a game with a
    // person and a hand in it was the wrong thing to put in front of a small
    // child, so it is off the shelf. The game itself is untouched and still in
    // the page — game-smack.js, #screen-smack, startSmack() below — so bringing
    // it back is putting this line back here and its line back in LAUNCH:
    //   { id: 'smack', emoji: '💗', name: 'NO SMACK GAME', note: 'be gentle · we do not smack', kind: 'mini' }
  ];

  function tileHTML(g) {
    return '<button class="tile tile--' + g.kind + '" type="button" data-game="' + g.id + '">' +
             '<span class="tile-emoji" aria-hidden="true">' + g.emoji + '</span>' +
             '<b class="tile-name">' + g.name + '</b>' +
             '<i class="tile-note">' + g.note + '</i>' +
           '</button>';
  }

  function buildTiles() {
    var html = GAMES.map(tileHTML).join('');
    ['home-tiles', 'all-tiles'].forEach(function (id) {
      var box = $(id);
      if (box) box.innerHTML = html;
    });
    var minis = $('mini-tiles');
    if (minis) minis.innerHTML = MINIS.map(tileHTML).join('');
    MINIS.forEach(function (g) { MINI_IDS[g.id] = 1; });
  }

  var LAUNCH = {
    grab:    function () { stopEverything(); pendingGame = 'grab'; show('screen-count'); },
    roar:    function () { stopEverything(); pendingGame = 'roar'; show('screen-count'); },
    balloon: function () { RoarAudio.resume(); startBalloon(); },
    count:   function () { RoarAudio.resume(); startCounting(); },
    calc:    function () { RoarAudio.resume(); startCalc(); },
    spell:   function () { RoarAudio.resume(); startSpell(); },
    clock:   function () { RoarAudio.resume(); startClock(); },
    minis:   function () { RoarAudio.resume(); stopEverything(); show('screen-minis'); },
    snake:   function () { RoarAudio.resume(); startSnake(); },
    run:     function () { RoarAudio.resume(); stopEverything(); showRunPick(); },
    duel:    function () { RoarAudio.resume(); startDuel(); },
    pairs:   function () { RoarAudio.resume(); startPairs(); },
    catch:   function () { RoarAudio.resume(); startCatch(); },
    bounce:  function () { RoarAudio.resume(); startBounce(); },
    tree:    function () { RoarAudio.resume(); startTree(); },
    copy:    function () { RoarAudio.resume(); startCopy(); },
    odd:     function () { RoarAudio.resume(); startOdd(); },
    cups:    function () { RoarAudio.resume(); startCups(); },
    colour:  function () { RoarAudio.resume(); startColour(); },
    draw:    function () { RoarAudio.resume(); startDraw(); },
    ws:      function () { RoarAudio.resume(); startWordSearch(); },
    slice:   function () { RoarAudio.resume(); startSlice(); },
    animal:  function () { RoarAudio.resume(); stopEverything(); show('screen-animal-pick'); },
    make:    function () { RoarAudio.resume(); startMake(); },
    bubble:  function () { RoarAudio.resume(); startBubble(); },
    cross:   function () { RoarAudio.resume(); startCross(); },
    goods:   function () { RoarAudio.resume(); startGoods(); }
    // Retired with its tile (see MINIS). Nothing launches the smack game, so
    // nothing can reach it. To bring it back, put this line back:
    //   smack:   function () { RoarAudio.resume(); startSmack(); }
  };

  var MINI_IDS = {};   // filled from MINIS, so the list stays the one truth

  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-game]') : null;
    if (!t) return;
    var id = t.getAttribute('data-game');
    var go = LAUNCH[id];
    if (!go) return;
    // Mini games are the ones that get locked: they are the ones she will
    // happily play for an hour. The proper games and the shelf itself never
    // ask for a key.
    try { Track.event('Pick', 'tap', id); } catch (e) {}
    if (MINI_IDS[id] && Unlock.needed()) { askKey(id, go); return; }
    if (MINI_IDS[id]) Unlock.played();
    go();
  });

  /* ── the key ──────────────────────────────────────────────────
     Every third mini game or so, one small question first. It is not
     rationing; it is a few seconds of thinking dropped into a long stretch of
     playing, and getting it wrong only asks something else. */

  function askKey(id, go) {
    var game = MINIS.filter(function (g) { return g.id === id; })[0];
    var asked = Date.now();
    try { Track.event('Key', 'asked', id); } catch (e) {}
    Unlock.ask({
      name: game ? game.name : null,
      els: {
        sheet: $('key-sheet'), title: $('key-title'), note: $('key-note'),
        emoji: $('key-emoji'), show: $('key-show'), opts: $('key-opts'),
        say: true
      },
      onPass: function () {
        // How long the question took, and how many goes it took, is the only
        // honest measure of whether it is pitched at the right level.
        try {
          Track.event('Key', 'passed', id, (Date.now() - asked) / 1000);
          Track.event('Key', 'tries', id, (Unlock.tries || 0) + 1);
        } catch (e) {}
        Unlock.played();
        go();
      }
    });
  }

  $('key-opts').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-a]') : null;
    if (b) Unlock.answer(b.getAttribute('data-a'));
  });
  on('key-back', function () {
    try { Track.event('Key', 'gave up', Unlock.q ? Unlock.q.kind : 'key'); } catch (e) {}
    Unlock.close();
  });
  $('key-sheet').addEventListener('click', function (e) {
    if (e.target === this) Unlock.close();
  });

  /* ── screens ──────────────────────────────────────────────── */

  var PLAYING = { 'screen-countdown': 1, 'screen-grab': 1, 'screen-roar': 1,
                  'screen-sides': 1, 'screen-balloon': 1, 'screen-counting': 1,
                  'screen-calc': 1, 'screen-spell': 1, 'screen-clock': 1,
                  'screen-snake': 1, 'screen-duel': 1, 'screen-run': 1,
                  'screen-pairs': 1, 'screen-catch': 1, 'screen-bounce': 1,
                  'screen-tree': 1, 'screen-copy': 1, 'screen-odd': 1,
                  'screen-cups': 1, 'screen-colour': 1, 'screen-draw': 1,
                  'screen-ws': 1, 'screen-slice': 1, 'screen-animal': 1, 'screen-smack': 1,
                  'screen-make': 1, 'screen-bubble': 1,
                  'screen-cross': 1 };

  // Anything that is running gets torn down before a new screen appears, so a
  // stray tap can never leave two game loops fighting over the same canvas.
  function stopEverything() {
    try { if (GrabGame.running) GrabGame.stop(); } catch (e) {}
    try { if (RoarGame.running) RoarGame.stop(); } catch (e) {}
    try { if (BalloonGame.running) BalloonGame.stop(); } catch (e) {}
    try { if (CountGame.running) CountGame.stop(); } catch (e) {}
    try { if (CalcGame.running) CalcGame.stop(); } catch (e) {}
    try { if (SpellGame.running) SpellGame.stop(); } catch (e) {}
    try { if (ClockGame.running) ClockGame.stop(); } catch (e) {}
    try { if (SnakeGame.running) SnakeGame.stop(); } catch (e) {}
    try { if (DuelGame.running) DuelGame.stop(); } catch (e) {}
    try { if (RunGame.running) RunGame.stop(); } catch (e) {}
    try { if (PairsGame.running) PairsGame.stop(); } catch (e) {}
    try { if (CatchGame.running) CatchGame.stop(); } catch (e) {}
    try { if (BounceGame.running) BounceGame.stop(); } catch (e) {}
    try { if (TreeGame.running) TreeGame.stop(); } catch (e) {}
    try { if (CopyGame.running) CopyGame.stop(); } catch (e) {}
    try { if (OddGame.running) OddGame.stop(); } catch (e) {}
    try { if (CupsGame.running) CupsGame.stop(); } catch (e) {}
    try { if (ColourGame.running) ColourGame.stop(); } catch (e) {}
    try { if (DrawGame.running) DrawGame.stop(); } catch (e) {}
    try { if (WordSearch.running) WordSearch.stop(); } catch (e) {}
    try { if (SliceGame.running) SliceGame.stop(); } catch (e) {}
    try { if (AnimalSim.running) AnimalSim.stop(); } catch (e) {}
    try { if (MakeGame.running) MakeGame.stop(); } catch (e) {}
    try { if (BubbleGame.running) BubbleGame.stop(); } catch (e) {}
    try { if (CrossGame.running) CrossGame.stop(); } catch (e) {}
    try { if (SmackGame.running) SmackGame.stop(); } catch (e) {}
    clearTimeout(countdownTimer);
    pendingStart = null;
    RoarAudio.stopAllVoices();
  }

  /* ── leaving a game ───────────────────────────────────────────
     Every ✕ goes through here. Whatever is playing is held while the question
     is up — the clock stops, the balloon hangs still, the counting waits — so
     the answer is never rushed, and answering "keep playing" puts you back
     exactly where you were rather than costing you the round. */

  var quitAsk = null;     // the pending "yes, leave" action
  var pendingJump = null; // where to land if GAMES raised the question

  function askQuit(opts) {
    quitAsk = opts.onLeave;
    $('quit-emoji').textContent = opts.emoji || '👋';
    $('quit-title').textContent = opts.title || 'Leave the game?';
    $('quit-msg').textContent = opts.msg || "Your score won't be saved.";
    $('quit-stay').textContent = opts.stay || 'KEEP PLAYING';
    $('quit-go').textContent = opts.leave || 'LEAVE';
    // Only tinted when something is actually lost. Finishing a flight ends with
    // your score on screen, so it is not a warning.
    $('quit-go').classList.toggle('btn--quit', opts.loses !== false);
    $('quit-sheet').hidden = false;
    holdPlay(true);
  }

  function closeQuit() {
    $('quit-sheet').hidden = true;
    quitAsk = null;
    pendingJump = null;
    holdPlay(false);
  }

  // Only what we actually stopped gets started again — someone who had already
  // pressed ⏸ on the counting keeps their pause when they answer "keep going".
  var held = [];

  function holdPlay(on) {
    if (on) {
      /* Do NOT clear the list first. Two sheets in a row — a question over a
         question — used to wipe it, and the second pass then skipped every
         game because it was already paused, so nothing was ever on the list
         to start again. The game stayed frozen for the rest of the session,
         which in Pairs meant a card you turned over kept showing its back. */
      [GrabGame, RoarGame, BalloonGame, CountGame, SnakeGame, DuelGame, RunGame,
       PairsGame, CatchGame, BounceGame, TreeGame, CopyGame, OddGame,
       CupsGame, ColourGame, DrawGame, WordSearch, SliceGame, AnimalSim, SmackGame,
       BubbleGame, CrossGame].forEach(function (g) {
        if (!g || !g.running || !g.setPaused || g.paused) return;
        try { g.setPaused(true); held.push(g); } catch (e) {}
      });
    } else {
      held.forEach(function (g) {
        if (g.running) { try { g.setPaused(false); } catch (e) {} }
      });
      held = [];
    }
  }

  on('quit-stay', closeQuit);
  on('quit-go', function () {
    var go = quitAsk, jump = pendingJump;
    $('quit-sheet').hidden = true;
    quitAsk = null;
    pendingJump = null;
    if (jump) { stopEverything(); show(jump); return; }
    if (go) go();
  });

  // Tapping the dark surround is the same as "keep playing" — the safe answer,
  // since that is where a stray finger lands.
  $('quit-sheet').addEventListener('click', function (e) {
    if (e.target === this) closeQuit();
  });

  /* ── the navigation bar ───────────────────────────────────────
     Where you are, where you came from, and the way out — the same three
     things in the same place on every screen. Each game says how to leave it
     (some of them have a question to ask first) by putting itself in LEAVE;
     anywhere else, Back simply retraces your steps. */

  var LEAVE = {};          // screen id → how to leave that screen
  var trail = [];          // the screens behind you, oldest first
  var HOME = 'screen-splash';

  var WHERE = {
    'screen-splash': 'Roar Battle', 'screen-games': 'All games',
    'screen-count': 'Players', 'screen-how': 'How to play', 'screen-mic': 'Microphone',
    'screen-setup': 'Your beasts', 'screen-modes': 'Pick a game',
    'screen-sides': 'Get ready', 'screen-countdown': 'Get ready',
    'screen-grab': 'Grab it!', 'screen-roar': 'Roar meter',
    'screen-balloon': 'Hot air balloon', 'screen-counting': 'Counting',
    'screen-calc': 'Calculator', 'screen-spell': 'Spelling bee',
    'screen-clock': "What's the time?", 'screen-result': 'Results',
    'screen-minis': 'Mini games', 'screen-snake': 'Snake',
    'screen-duel': 'Space duel', 'screen-run': 'Run!', 'screen-run-pick': 'Run!',
    'screen-pairs': 'Pairs', 'screen-catch': 'Catch it!', 'screen-bounce': 'Bounce',
    'screen-tree': 'Grow a tree', 'screen-copy': 'Copy me',
    'screen-odd': 'Odd one out', 'screen-cups': 'Which cup?',
    'screen-colour': 'Colouring', 'screen-draw': 'Drawing', 'screen-ws': 'Word search',
    'screen-slice': 'Slice it!', 'screen-animal': 'Animal world', 'screen-animal-pick': 'Animal world',
    'screen-smack': 'No smack game', 'screen-make': 'Make it game'
  };

  function showBar(id) {
    $('topbar').hidden = false;
    document.body.classList.add('has-topbar');
    $('tb-where').textContent = WHERE[id] || 'Roar Battle';
    // On the very first screen there is nowhere behind you, so Back stands down
    // rather than lying about it.
    $('tb-back').classList.toggle('is-idle', id === HOME && !trail.length);
    $('tb-games').classList.toggle('is-idle', id === 'screen-games');
  }

  function show(id) {
    var all = document.querySelectorAll('.screen');
    var cur = null;
    for (var i = 0; i < all.length; i++) {
      if (all[i].classList.contains('is-active')) cur = all[i].id;
      all[i].classList.remove('is-active');
    }
    // Retracing your steps shortens the trail rather than lengthening it, so
    // going in and out of a game a few times cannot build a maze behind you.
    // A game is never *behind* you either: you have just left it, and Back
    // walking you straight back in is the opposite of what it means.
    if (cur && cur !== id) {
      var seen = trail.indexOf(id);
      if (seen >= 0) trail.length = seen;           // retracing: shorten it
      else if (!PLAYING[cur]) trail.push(cur);      // a game is never behind you
      if (trail.length > 12) trail.shift();
    }
    $(id).classList.add('is-active');
    // A screen that changes underneath the question (a timer running out, say)
    // takes the question with it, and nothing is left frozen behind it.
    $('quit-sheet').hidden = true;
    $('set-sheet').hidden = true;
    $('key-sheet').hidden = true;
    quitAsk = null;
    holdPlay(false);
    showBar(id);
    try { Track.screen(id, WHERE[id]); } catch (e) {}
  }

  function currentScreen() {
    var e = document.querySelector('.screen.is-active');
    return e ? e.id : HOME;
  }

  // Back means one of two things and it is worth keeping them apart: inside a
  // game it is that game's way out, question and all; everywhere else it is
  // simply the screen before this one.
  function goBack() {
    var id = currentScreen();
    if (LEAVE[id]) { LEAVE[id](); return; }
    var to = trail.pop() || HOME;
    var keep = trail.slice();          // show() would push this screen back on
    show(to);
    trail = keep;
    showBar(to);
  }

  on('tb-back', goBack);
  on('tb-games', function () {
    var id = currentScreen();
    if (id === 'screen-games') return;
    // Leaving a game to go to the games list still asks first — it is the same
    // door, so it gets the same question.
    if (LEAVE[id]) { pendingJump = 'screen-games'; LEAVE[id](); return; }
    stopEverything();
    show('screen-games');
  });

  /* ── settings ─────────────────────────────────────────────────
     One sheet, reachable from every screen, holding the things that used to be
     buried inside whichever game happened to own them. */

  function setLabels() {
    $('set-sound-v').textContent = RoarAudio.muted ? 'off' : 'on';
    $('set-spooky-v').textContent = spooky() ? 'on' : 'off';
    $('set-voice-v').textContent = Say.packName();
    $('set-keys-v').textContent = SpellGame.layout === 'abc' ? 'abc' : 'qwerty';
    $('set-case-v').textContent = SpellGame.lower ? 'abc' : 'ABC';
    $('set-time-v').textContent = ClockGame.digitalWords ? 'three thirty' : 'half past three';
    $('set-add-v').textContent = installed() ? 'done ✓' : 'show me';
  }

  function openSettings() { setLabels(); $('set-sheet').hidden = false; }

  on('tb-set', openSettings);
  on('set-done', function () { $('set-sheet').hidden = true; });
  $('set-sheet').addEventListener('click', function (e) {
    if (e.target === this) this.hidden = true;
  });
  function setChanged(what, to) {
    try { Track.event('Setting', what, String(to)); } catch (e) {}
  }
  on('set-sound', function () {
    setSound(RoarAudio.muted); setLabels();
    setChanged('sound', RoarAudio.muted ? 'off' : 'on');
  });
  // The Halloween look. index.html switches it on before the first paint; this
  // flips it and remembers, so a child who finds it too spooky never sees it again.
  function spooky() { return document.documentElement.classList.contains('spooky'); }
  on('set-spooky', function () {
    var to = !spooky();
    document.documentElement.classList.toggle('spooky', to);
    try { localStorage.setItem('spooky', to ? 'on' : 'off'); } catch (e) {}
    setLabels(); setChanged('halloween', to ? 'on' : 'off');
  });
  on('set-voice', function () { $('set-sheet').hidden = true; openVoices(); });
  // The choice is the spelling game's to keep, so it is set there whether or
  // not the game happens to be on screen at the time.
  on('set-keys', function () {
    SpellGame.toggleLayout(); setLabels(); setChanged('keyboard', SpellGame.layout);
  });
  on('set-case', function () {
    SpellGame.toggleCase(); setLabels(); setChanged('letters', SpellGame.lower ? 'abc' : 'ABC');
  });
  on('set-time', function () {
    ClockGame.toggleWords(); setLabels();
    setChanged('clock words', ClockGame.digitalWords ? 'three thirty' : 'half past three');
  });

  /* ── putting it on the home screen ────────────────────────────
     Added to the home screen it opens full screen with its own icon and no
     address bar, which on a phone handed to a five-year-old is the difference
     between a game and a web page she can tap her way out of.

     Every phone hides this somewhere different, and none of them will let a
     page do it unasked — so the honest thing is to say exactly where the
     button is on the phone in her hand. Android and desktop Chrome do allow
     it on request, and there we offer the button itself rather than
     directions to one. */

  var installPrompt = null;       // Chrome's offer, if it makes one

  addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();           // ...so we can make the offer in our own words
    installPrompt = e;
  });
  addEventListener('appinstalled', function () {
    installPrompt = null;
    try { Track.event('Install', 'added', 'home screen'); } catch (e) {}
  });

  function installed() {
    return !!(navigator.standalone ||
              (matchMedia && matchMedia('(display-mode: standalone)').matches));
  }

  // The share glyph, drawn rather than named: a box with an arrow out of it.
  var SHARE = '<svg viewBox="0 0 14 17" aria-hidden="true">' +
              '<path d="M7 1.6v8"/><path d="M4.2 4.2 7 1.4l2.8 2.8"/>' +
              '<path d="M3.2 7.4H2v8h10v-8h-1.2"/></svg>';

  function key(label, glyph) {
    return '<span class="add-key">' + (glyph || '') + label + '</span>';
  }

  function howToAdd() {
    var ua = navigator.userAgent;
    var iOS = /iPad|iPhone|iPod/.test(ua) ||
              (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var android = /Android/.test(ua);
    // Every browser on iOS is Safari underneath, so the tell is the badge each
    // one adds to the user agent rather than the engine.
    var iosOther = iOS && /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);

    if (iOS) {
      return [
        'Tap ' + key('Share', SHARE) + (iosOther
          ? ' — the one in your browser\u2019s menu bar'
          : ' at the bottom of the screen'),
        'Scroll down the list',
        'Tap ' + key('Add to Home Screen') + ' ➕',
        'Tap ' + key('Add') + ' at the top right'
      ];
    }
    if (android) {
      return [
        'Tap ' + key('⋮') + ' at the top right',
        'Tap ' + key('Add to Home screen') + ' or ' + key('Install app'),
        'Tap ' + key('Install')
      ];
    }
    return [
      'Look for ' + key('⊕') + ' at the right-hand end of the address bar',
      'Click it, then click ' + key('Install')
    ];
  }

  function openAdd() {
    $('set-sheet').hidden = true;
    var steps = $('add-steps'), go = $('add-go');

    if (installed()) {
      // Nothing to do, and saying so is kinder than a list she cannot follow.
      $('add-title').textContent = 'Already on the Home Screen 🎉';
      $('add-why').textContent = "You're playing it as an app right now.";
      steps.innerHTML = '';
      go.hidden = true;
    } else {
      $('add-title').textContent = 'Put it on the Home Screen';
      $('add-why').textContent = 'Then it opens like a proper app — full ' +
        'screen, its own icon, no address bar.';
      steps.innerHTML = howToAdd().map(function (t) { return '<li>' + t + '</li>'; }).join('');
      // Chrome will do it on request. Nothing else will, at any price.
      go.hidden = !installPrompt;
    }
    $('add-sheet').hidden = false;
    try { Track.event('Install', 'asked how', installed() ? 'already' : 'not yet'); } catch (e) {}
  }

  on('set-add', openAdd);
  on('add-done', function () { $('add-sheet').hidden = true; });
  $('add-sheet').addEventListener('click', function (e) {
    if (e.target === this) this.hidden = true;
  });
  on('add-go', function () {
    if (!installPrompt) return;
    var p = installPrompt;
    installPrompt = null;
    $('add-go').hidden = true;
    try {
      p.prompt();
      p.userChoice.then(function (r) {
        try { Track.event('Install', 'prompt', r && r.outcome); } catch (e) {}
        if (r && r.outcome === 'accepted') $('add-sheet').hidden = true;
      });
    } catch (e) {}
  });

  // Rotating the phone changes every dimension the canvases were sized from,
  // and iOS reports the new size a beat after the event — so refit more than
  // once rather than trusting the first reading.
  function refit() {
    [GrabGame, BalloonGame, ClockGame, SnakeGame, DuelGame, RunGame,
     PairsGame, CatchGame, BounceGame, TreeGame, CopyGame, OddGame,
     CupsGame].forEach(function (g) {
      if (!g || !g.running) return;
      // Canvas games that need repainting say so with _refit; the rest just
      // need their backing store resized.
      try { if (g._refit) g._refit(); else if (g._fit) g._fit(); } catch (e) {}
    });
  }

  function onViewportChange() {
    refit();
    setTimeout(refit, 120);
    setTimeout(refit, 400);
  }

  addEventListener('orientationchange', onViewportChange);
  addEventListener('resize', onViewportChange);
  if (global_visualViewport()) {
    global_visualViewport().addEventListener('resize', onViewportChange);
  }
  function global_visualViewport() { return window.visualViewport || null; }

  // The sound lives in settings now: one place for it rather than a button
  // floating over whichever game happened to be underneath it.
  function setSound(on) {
    RoarAudio.setMuted(!on);
    if (!on) Say.stop();
  }

  // Recorded where we have it, the browser voice where we do not.
  var SAID = { 'Pick a game!': 'm-pickagame' };

  function say(text) {
    if (RoarAudio.muted) return;
    Say.line(SAID[text] || null, text, { rate: 1, pitch: 1.15 });
  }

  function keepAwake() {
    try {
      if (navigator.wakeLock && !wakeLock) {
        navigator.wakeLock.request('screen').then(function (l) { wakeLock = l; }, function () {});
      }
    } catch (e) {}
  }

  /* ── photos ───────────────────────────────────────────────── */

  // Square centre-crop down to 320px so we can draw it into canvas cheaply
  // and never hold a 12-megapixel iPhone photo in memory.
  function squarePhoto(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var S = 320;
        var cv = document.createElement('canvas');
        cv.width = cv.height = S;
        var c = cv.getContext('2d');
        var side = Math.min(img.width, img.height);
        c.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, S, S);
        URL.revokeObjectURL(url);
        resolve(cv.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('bad image')); };
      img.src = url;
    });
  }

  function setPhoto(dataUrl) {
    var p = players[current];
    p.photo = dataUrl;
    p.img = new Image();
    p.img.src = dataUrl;

    var prev = $('avatar-preview');
    prev.src = dataUrl;
    prev.hidden = false;
    $('avatar-plus').hidden = true;
    $('avatar-drop').classList.add('has-photo');
    $('btn-photo-next').disabled = false;
  }

  /* ── animal picker ────────────────────────────────────────── */

  function buildAnimalGrid() {
    var grid = $('animal-grid');
    ANIMALS.forEach(function (a) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'animal';
      b.setAttribute('aria-label', a.name);
      b.innerHTML = '<img class="animal-face" alt="" src="' +
                    Animals.avatar(a.key, SKINS[0]) + '">' +
                    '<span class="animal-name">' + a.name + '</span>';
      b.addEventListener('click', function () { pickAnimal(a); });
      grid.appendChild(b);
    });
  }

  function openAnimals() {
    var sheet = $('animal-sheet');
    // Tint the picker with whichever player is choosing.
    sheet.style.setProperty('--c', SKINS[current].color);
    sheet.style.setProperty('--g', SKINS[current].glow);
    var imgs = sheet.querySelectorAll('.animal-face');
    for (var i = 0; i < imgs.length && i < ANIMALS.length; i++) {
      imgs[i].src = Animals.avatar(ANIMALS[i].key, SKINS[current]);
    }
    sheet.hidden = false;
  }

  function closeAnimals() { $('animal-sheet').hidden = true; }

  function pickAnimal(a) {
    players[current].animal = a.key;
    // A kid who cannot type yet still ends up with a name they chose.
    var nameEl = $('name-input');
    if (!nameEl.value.trim()) nameEl.value = a.name;
    setPhoto(Animals.avatar(a.key, SKINS[current]));
    RoarAudio.sfx('spawn');
    closeAnimals();
  }

  /* ── setup flow ───────────────────────────────────────────── */

  function startSetup(i, voicesOnly) {
    current = i;
    var p = players[i];

    $('setup-chip').textContent = 'PLAYER ' + (i + 1);
    $('setup-chip').className = 'player-chip player-chip--p' + (i + 1);
    $('step-photo').hidden = false;
    $('step-voice').hidden = true;

    var prev = $('avatar-preview');
    prev.hidden = !p.photo;
    prev.src = p.photo || '';
    $('avatar-plus').hidden = !!p.photo;
    $('avatar-drop').classList.toggle('has-photo', !!p.photo);
    $('btn-photo-next').disabled = !p.photo;
    $('name-input').value = p.name.indexOf('Player ') === 0 ? '' : p.name;
    $('photo-input').value = '';

    closeAnimals();
    show('screen-setup');

    // "Re-record our sounds" keeps the photos, so jump straight to the mic.
    if (voicesOnly) { redoingVoices = true; toVoiceStep(); return; }
    say('Player ' + (i + 1) + '. Add your photo!');
  }

  function toVoiceStep() {
    var p = players[current];
    var typed = $('name-input').value.trim();
    if (typed) p.name = typed;

    $('step-photo').hidden = true;
    $('step-voice').hidden = false;
    $('orb-photo').src = p.photo;
    $('btn-record').className = 'record-orb record-orb--p' + (current + 1);
    $('orb-label').textContent = 'TAP & ROAR';
    $('orb-ring').style.setProperty('--p', '0');
    $('rec-status').innerHTML = '&nbsp;';
    $('btn-voice-next').hidden = true;
    $('btn-rerecord').hidden = true;
    $('btn-hear').hidden = true;
    $('rec-meter-fill').style.width = '0%';

    say(p.name + ', make your sound!');
  }

  function doRecord() {
    if (recording) return;
    recording = true;

    var ring = $('orb-ring'), meter = $('rec-meter-fill');
    $('btn-record').classList.add('is-recording');
    $('orb-label').textContent = 'GO!';
    $('rec-status').textContent = 'Listening…';
    $('btn-voice-next').hidden = true;
    $('btn-rerecord').hidden = true;

    RoarAudio.ensureMic().then(function () {
      return RoarAudio.recordProfile(RECORD_MS, function (progress, level) {
      ring.style.setProperty('--p', progress);
        meter.style.width = Math.round(level * 100) + '%';
      });
    }).then(function (res) {
      recording = false;
      $('btn-record').classList.remove('is-recording');
      meter.style.width = '0%';

      if (!res.ok) {
        ring.style.setProperty('--p', '0');
        $('orb-label').textContent = 'TRY AGAIN';
        $('rec-status').textContent = res.reason === 'quiet'
          ? "We couldn't hear you! Get closer and go BIG. 🔊"
          : 'Keep the sound going the whole time! 🎵';
        say('Louder!');
        return;
      }

      RoarAudio.profiles[current] = res.profile;
      $('orb-label').textContent = 'NICE!';
      $('rec-status').textContent = 'Got it! That sound is yours now. 🎉';
      $('btn-voice-next').hidden = false;
      $('btn-rerecord').hidden = false;
      $('btn-hear').hidden = false;
      $('rec-status').textContent = res.profile.recorded
        ? 'Got it! Tap ▶️ to hear yourself. 🎉'
        : 'Got it! (We made you a growl to use.) 🎉';
      RoarAudio.sfx('go');
    }, function () {
      recording = false;
      $('btn-record').classList.remove('is-recording');
      $('rec-status').textContent = 'We need the microphone to record your sound.';
    });
  }

  // The mic must be live to hear the calibration, so play the preview back
  // only after we have let it go — otherwise iOS keeps it on the earpiece.
  function hearMyself() {
    RoarAudio.releaseMic();
    setTimeout(function () { RoarAudio.playVoiceOnce(current, 1); }, 120);
  }

  function afterVoice() {
    if (current === 0 && playerCount === 2) { startSetup(1, redoingVoices); return; }
    redoingVoices = false;
    toModes();
  }

  /* ── mode picker ──────────────────────────────────────────── */

  function toModes() {
    for (var i = 0; i < 2; i++) {
      var on = i < playerCount;
      $('vs-photo-' + (i + 1)).src = on ? players[i].photo : '';
      $('vs-photo-' + (i + 1)).hidden = !on;
      $('vs-name-' + (i + 1)).textContent = on ? players[i].name : '';
    }
    document.querySelector('.vs-badge').hidden = playerCount === 1;

    $('voice-warn').innerHTML = '⚠️ In <b>SHOUT</b> mode your two sounds are <b>very</b> alike, ' +
      'so we might mix you up. Either use <b>TAP</b>, or re-record with really different sounds — ' +
      'one high MEOW, one deep ROAR.';

    applyMicPolicy();
    setInputMode(inputMode);

    if (pendingGame) {
      var go = pendingGame;
      pendingGame = null;
      if (go === 'grab') playGrab(); else playRoar();
      return;
    }

    show('screen-modes');
    say('Pick a game!');
  }

  var MODE_COPY = {
    grab: {
      tap: 'Phone flat in the middle. Hold your own side to shoot your claw out and grab the treats — but never the bombs! Gets faster and faster.',
      voice: 'Phone flat in the middle. Shout to shoot your claw out and grab the treats — but never the bombs! Gets faster and faster.'
    },
    roar: {
      tap: 'Hold the phone up between you. Hold your own side and push your bar to the sky.',
      voice: 'Hold the phone up between you. Roar your loudest and push your bar to the sky.'
    }
  };

  // Exactly one input system is live at a time: TAP releases the microphone,
  // SHOUT takes it back.
  function applyMicPolicy() {
    if (inputMode === 'tap') {
      RoarAudio.releaseMic();
      return Promise.resolve(true);
    }
    return RoarAudio.ensureMic().then(function () { return true; }, function () { return false; });
  }

  function setInputMode(m) {
    inputMode = m;
    $('seg-tap').classList.toggle('is-on', m === 'tap');
    $('seg-voice').classList.toggle('is-on', m === 'voice');
    $('btn-mode-grab').querySelector('i').textContent = MODE_COPY.grab[m];
    $('btn-mode-roar').querySelector('i').textContent = MODE_COPY.roar[m];
    // The look-alike-voices warning only matters when we're listening.
    $('voice-warn').hidden = m === 'tap' || RoarAudio.profileClash() <= 0.55;
  }

  function showCombo(i, mult) {
    var el = $('grab-combo-' + (i + 1));
    if (mult > 1) {
      el.hidden = false;
      el.textContent = 'x' + mult;
      el.classList.remove('pop');
      void el.offsetWidth;
      el.classList.add('pop');
    } else {
      el.hidden = true;
    }
  }

  /* ── countdown + play ─────────────────────────────────────── */

  // Two players share one screen, so say out loud who owns which end
  // before anything starts moving.
  function takeSides(then) {
    if (playerCount === 1) { countdown(then); return; }

    for (var i = 0; i < 2; i++) {
      $('side-photo-' + (i + 1)).src = players[i].photo;
      $('side-name-' + (i + 1)).textContent = players[i].name;
    }
    $('side-split-label').textContent = mode === 'grab'
      ? 'phone flat — sit facing each other'
      : 'hold the phone up between you';
    $('screen-sides').classList.toggle('is-lr', mode === 'roar');

    show('screen-sides');
    say(players[0].name + ', you are on this side. ' + players[1].name + ', you are on the other side.');
    pendingStart = then;
  }

  var pendingStart = null;

  var countdownTimer = null;

  function countdown(then) {
    clearTimeout(countdownTimer);
    show('screen-countdown');
    keepAwake();
    RoarAudio.resume();

    var seq = ['3', '2', '1', 'GO!'];
    var i = 0;

    (function step() {
      var a = $('countdown-num'), b = $('countdown-num-2');
      a.textContent = b.textContent = seq[i];
      a.classList.toggle('is-go', seq[i] === 'GO!');
      b.classList.toggle('is-go', seq[i] === 'GO!');
      a.classList.remove('pop'); b.classList.remove('pop');
      void a.offsetWidth;
      a.classList.add('pop'); b.classList.add('pop');
      RoarAudio.sfx(seq[i] === 'GO!' ? 'go' : 'tick');

      i++;
      countdownTimer = setTimeout(i < seq.length ? step : then, i < seq.length ? 700 : 450);
    })();
  }

  function playGrab() {
    stopEverything();
    mode = 'grab';
    $('grab-name-1').textContent = players[0].name;
    $('grab-name-2').textContent = players[1].name;
    $('grab-score-1').textContent = '0';
    $('grab-score-2').textContent = '0';
    $('grab-combo-1').hidden = true;
    $('grab-combo-2').hidden = true;
    $('grab-tap').hidden = inputMode !== 'tap';

    takeSides(function () {
      show('screen-grab');
      GrabGame.start({
        canvas: $('grab-canvas'),
        touchTarget: $('grab-tap'),
        inputMode: inputMode,
        players: active(),
        duration: 45,
        onScore: function (i, total, mult) {
          showCombo(i, mult);
          var el = $('grab-score-' + (i + 1));
          el.textContent = total;
          el.classList.remove('pop');
          void el.offsetWidth;
          el.classList.add('pop');
        },
        onLevel: function (n) { flash('LEVEL ' + n + '!'); },
        onEnd: finish
      });
    });
  }

  function playRoar() {
    stopEverything();
    mode = 'roar';
    for (var i = 0; i < 2; i++) {
      $('bar-photo-' + (i + 1)).src = players[i].photo;
      $('bar-name-' + (i + 1)).textContent = players[i].name;
    }
    $('roar-tap').hidden = inputMode !== 'tap';
    $('lane-2').hidden = playerCount === 1;
    takeSides(function () {
      show('screen-roar');
      RoarGame.start({
        duration: 20,
        inputMode: inputMode,
        touchTarget: $('roar-tap'),
        players: active(),
        onEnd: finish
      });
    });
  }

  function flash(text) {
    var el = $('grab-flash');
    el.textContent = text;
    el.hidden = false;
    el.classList.remove('go');
    void el.offsetWidth;
    el.classList.add('go');
    setTimeout(function () { el.hidden = true; }, 1200);
  }

  /* ── the hot air balloon ──────────────────────────────────── */

  function startBalloon() {
    stopEverything();
    $('bl-end').hidden = true;
    $('bl-score').textContent = '0';
    show('screen-balloon');
    keepAwake();
    RoarAudio.resume();
    RoarAudio.releaseMic();       // the balloon never listens

    $('bl-place').hidden = true;
    $('bl-trip').hidden = true;
    $('bl-view').textContent = '👁️ outside';

    BalloonGame.start({
      canvas: $('balloon-canvas'),
      controls: $('bl-controls'),
      onScore: function (score) { $('bl-score').textContent = Math.round(score); },
      // The trip button only appears when there is somewhere to go: high above
      // the earth, or standing on the moon wanting to come home.
      onTrip: function (can, world) {
        var b = $('bl-trip');
        b.hidden = !can;
        b.textContent = world === 'moon' ? '🌍 take me back to earth' : '🌙 to the moon';
        b.classList.toggle('is-home', world === 'moon');
      },
      onView: function (v) {
        $('bl-view').textContent = v === 'out' ? '👁️ inside' : '👁️ outside';
      },
      onPlace: function (text) {
        var e = $('bl-place');
        e.hidden = !text;
        if (text) e.textContent = text;
      }
    });
    say('The hot air balloon. A game by Sienna!');
  }

  function endBalloon() {
    var g = BalloonGame;
    var got = g.collected;
    g.stop();
    $('bl-end-score').textContent = Math.round(g.score);
    $('bl-end-tally').textContent =
      '🍎 ' + got.food + '   ☁️ ' + got.cloud + '   🦄 ' + got.unicorn +
      (got.alien ? '   👽 ' + got.alien : '') +
      (g.reachedSpace ? '   🚀 space' : '') +
      (g.landedOnce ? '   🌱 landed' : '');
    $('bl-end').hidden = false;
    Confetti.start(['#ffd24c', '#ff8a2b', '#e6b3ff', '#7ec8ff', '#ffffff']);
    RoarAudio.sfx('win');
  }

  LEAVE['screen-balloon'] = function () {
    askQuit({
      emoji: '🎈',
      title: 'Finish the flight?',
      msg: 'You will land and see how you did.',
      stay: 'KEEP FLYING',
      leave: 'FINISH',
      loses: false,
      onLeave: endBalloon
    });
  };
  on('bl-view', function () { BalloonGame.toggleView(); });
  on('bl-trip', function () { BalloonGame.goTrip(); });
  on('bl-again', function () { Confetti.stop(); startBalloon(); });
  on('bl-menu', function () {
    Confetti.stop();
    stopEverything();
    show('screen-games');
  });

  /* ── counting ─────────────────────────────────────────────── */

  function startCounting() {
    stopEverything();
    show('screen-counting');
    keepAwake();
    RoarAudio.releaseMic();       // counting never listens
    $('ct-warn').hidden = true;

    CountGame.start({
      els: {
        number: $('ct-number'), word: $('ct-word'), dots: $('ct-dots'),
        ring: $('ct-ring'), toggle: $('ct-toggle'),
        warn: $('ct-warn')
      }
    });
  }

  on('ct-toggle', function () { CountGame.toggle(); });
  on('ct-restart', function () { CountGame.restart(); });
  on('ct-voice-next', openVoices);
  on('voice-done', function () { $('voice-sheet').hidden = true; });
  $('voice-sheet').addEventListener('click', function (e) {
    if (e.target === this) this.hidden = true;
  });

  /* The voices are the recorded ones now, not whatever the phone happens to
     have — so the picker lists those, and the choice applies to every game. */
  function openVoices() {
    var box = $('voice-list');
    box.innerHTML = '';
    Say.retry();                 // in case an earlier attempt was unlucky

    if (!Say.packs.length) {
      box.innerHTML = '<p class="subheading">No voices — the phone will read ' +
                      'to you instead.</p>';
    }
    Say.packs.forEach(function (v) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'voice-row' + (Say.pack && v.id === Say.pack.id ? ' is-on' : '');
      b.innerHTML = '<b>' + v.name + '</b><span>' + v.note + '</span>';
      b.addEventListener('click', function () {
        Say.setPack(v.id);
        showVoiceName();
        var rows = box.querySelectorAll('.voice-row');
        for (var k = 0; k < rows.length; k++) {
          rows[k].classList.toggle('is-on', rows[k] === b);
        }
        Say.sample();
      });
      box.appendChild(b);
    });
    $('voice-sheet').hidden = false;
  }

  // Wherever the current voice is named on screen, keep it true.
  function showVoiceName() {
    var name = Say.packName();
    ['ct-voice-name', 'set-voice-v'].forEach(function (id) {
      var e = $(id);
      if (e) e.textContent = name;
    });
  }
  Say.onready = showVoiceName;
  LEAVE['screen-counting'] = function () {
    askQuit({
      emoji: '🔢',
      title: 'Stop counting?',
      msg: 'It will start again from zero next time.',
      stay: 'KEEP COUNTING',
      leave: 'STOP',
      onLeave: function () {
        $('voice-sheet').hidden = true;
        stopEverything();
        show('screen-games');
      }
    });
  };

  /* ── Sienna's calculator ──────────────────────────────────── */

  function startCalc() {
    stopEverything();
    show('screen-calc');
    RoarAudio.releaseMic();
    CalcGame.start({
      els: { sum: $('cl-sum'), out: $('cl-out'), speak: $('cl-speak') }
    });
  }

  // One delegated listener rather than twenty, so a fast double-press on a
  // key can never leave a stray handler behind.
  $('cl-pad').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-k]') : null;
    if (b) CalcGame.press(b.getAttribute('data-k'));
  });

  on('cl-speak', function () { CalcGame.setSpeak(!CalcGame.speak); });
  LEAVE['screen-calc'] = function () {
    askQuit({
      emoji: '🧮',
      title: 'Close the calculator?',
      msg: 'The sum on the screen will be cleared.',
      stay: 'KEEP USING IT',
      leave: 'CLOSE',
      onLeave: function () { stopEverything(); show('screen-games'); }
    });
  };

  /* ── spelling bee ─────────────────────────────────────────── */

  function startSpell() {
    stopEverything();
    show('screen-spell');
    RoarAudio.releaseMic();      // it only ever speaks, it never listens
    keepAwake();
    SpellGame.start({
      els: {
        word: $('sp-word'), emoji: $('sp-emoji'), clue: $('sp-clue'),
        stars: $('sp-stars'), streak: $('sp-streak'), keys: $('sp-keys'),
        pad: $('sp-pad'), win: $('sp-win'), winWord: $('sp-win-word'),
        winStars: $('sp-win-stars'), winPraise: $('sp-win-praise'),
        build: $('sp-build'), stickers: $('sp-stickers'), winBuild: $('sp-win-build'),
        layout: $('sp-layout'), case: $('sp-case'), modes: $('sp-modes'),
        launchWrap: $('launch'), launchCanvas: $('launch-canvas'),
        launchWord: $('launch-word')
      },
      // Having flown all that way, she gets to meet whoever lives there.
      // Coming out of the duel puts her back on the spelling card, which is
      // where the flight would have left her.
      onLanded: function (planet) {
        if (!planet) return false;
        startDuel(planet, 'screen-spell');
        duelReturn = function () { SpellGame._afterRocket(); };
        return true;
      }
    });
  }

  // One listener for all twenty-six letters.
  $('sp-keys').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-l]') : null;
    if (b) SpellGame.guess(b.getAttribute('data-l'));
  });

  on('sp-hear', function () { SpellGame.hear(); });
  on('sp-spell', function () { SpellGame.spellOut(); });
  on('sp-hint', function () { SpellGame.hint(); });
  on('sp-next', function () { SpellGame.next(); });
  on('sp-layout', function () { SpellGame.toggleLayout(); });
  on('sp-case', function () { SpellGame.toggleCase(); });
  on('launch-skip', function () { SpellGame.skipLaunch(); });
  on('launch-canvas', function () { SpellGame.skipLaunch(); });

  LEAVE['screen-spell'] = function () {
    askQuit({
      emoji: '🐝',
      title: 'Stop spelling?',
      msg: 'You will keep your stars for next time... but the words start again.',
      stay: 'KEEP SPELLING',
      leave: 'STOP',
      onLeave: function () { stopEverything(); show('screen-games'); }
    });
  };

  /* ── what's the time? ─────────────────────────────────────── */

  function startClock() {
    stopEverything();
    show('screen-clock');
    RoarAudio.releaseMic();
    keepAwake();
    ClockGame.start({
      els: {
        canvas: $('ck-canvas'), clockWrap: $('ck-clockwrap'),
        ask: $('ck-ask'), digital: $('ck-digital'), inWords: $('ck-inwords'),
        digitalWrap: document.querySelector('.ck-digital-wrap'),
        options: $('ck-options'), teach: $('ck-teach'), ring: $('ck-ring'),
        words: $('ck-words'),
        stars: $('ck-stars'), streak: $('ck-streak'), level: $('ck-level'),
        tell: $('ck-tell'),
        win: $('ck-win'), winStars: $('ck-win-stars'), winTime: $('ck-win-time'),
        winDigital: $('ck-win-digital'), winLevel: $('ck-win-level')
      }
    });
  }

  $('ck-options').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-i]') : null;
    if (b) ClockGame.choose(+b.getAttribute('data-i'));
  });

  on('ck-hear', function () { ClockGame.hear(); });
  on('ck-tell', function () { ClockGame.tell(); });
  on('ck-ring', function () { ClockGame.toggleMinutes(); });
  on('ck-words', function () { ClockGame.toggleWords(); });
  on('ck-next', function () { ClockGame.next(); });

  function clockMode(play) {
    $('ck-mode-quiz').classList.toggle('is-on', !play);
    $('ck-mode-play').classList.toggle('is-on', play);
    // Nothing to answer in hands-on mode, so the clock takes the whole screen.
    $('screen-clock').classList.toggle('is-play', play);
    ClockGame.setPlay(play);
  }
  on('ck-mode-quiz', function () { clockMode(false); });
  on('ck-mode-play', function () { clockMode(true); });
  LEAVE['screen-clock'] = function () {
    askQuit({
      emoji: '🕐',
      title: 'Stop learning the time?',
      msg: 'You can come back and carry on whenever you like.',
      stay: 'KEEP GOING',
      leave: 'STOP',
      onLeave: function () { stopEverything(); show('screen-games'); }
    });
  };

  /* ── snake ────────────────────────────────────────────────── */

  function startSnake() {
    stopEverything();
    show('screen-snake');
    keepAwake();
    RoarAudio.releaseMic();      // snake neither listens nor talks
    $('sn-over').hidden = true;
    SnakeGame.start({
      canvas: $('snake-canvas'),
      pad: $('sn-pad'),
      els: {
        score: $('sn-score'), best: $('sn-best'), len: $('sn-len'),
        over: $('sn-over'), overScore: $('sn-over-score'), overBest: $('sn-over-best')
      }
    });
  }

  on('sn-again', function () { Confetti.stop(); SnakeGame.again(); });

  LEAVE['screen-snake'] = function () {
    askQuit({
      emoji: '🐍',
      title: 'Stop playing snake?',
      msg: 'Your best score is kept.',
      stay: 'KEEP PLAYING',
      leave: 'STOP',
      onLeave: function () { stopEverything(); show('screen-minis'); }
    });
  };

  /* ── space duel ───────────────────────────────────────────────
     The little game with whoever lives on the planet. It is reached two ways:
     off the end of a rocket landing, which is where it means the most, and
     straight off the mini games shelf. */

  var duelBack = 'screen-minis';   // where "done" goes, which differs by route
  var duelReturn = null;           // ...and anything to do once she is back

  function startDuel(planet, back) {
    // Coming off a rocket landing the spelling game is still going underneath
    // — she has a word waiting on the card — so it must not be torn down here.
    if (back === 'screen-spell') {
      try { if (RocketLaunch.running) RocketLaunch.stop(); } catch (e) {}
    } else {
      stopEverything();
    }
    duelBack = back || 'screen-minis';
    duelReturn = null;
    show('screen-duel');
    keepAwake();
    RoarAudio.releaseMic();
    $('du-over').hidden = true;

    var where = planet || Aliens.kinds[(Math.random() * Aliens.kinds.length) | 0];
    $('du-them-name').textContent = Aliens.of(where).name;
    DuelGame.start({
      canvas: $('duel-canvas'),
      planet: where,
      els: {
        title: $('du-title'), how: $('du-how'), bar: $('du-bar'),
        you: $('du-you'), them: $('du-them'),
        over: $('du-over'), overTitle: $('du-over-title'),
        overMsg: $('du-over-msg'), overWins: $('du-wins')
      }
    });
  }

  on('du-again', function () { Confetti.stop(); DuelGame.again(); });
  function leaveDuel() {
    var after = duelReturn;
    duelReturn = null;
    Confetti.stop();
    try { if (DuelGame.running) DuelGame.stop(); } catch (e) {}
    show(duelBack);
    if (after) after();
  }

  on('du-done', leaveDuel);

  LEAVE['screen-duel'] = function () {
    askQuit({
      emoji: '👽',
      title: 'Leave the alien?',
      msg: 'They will not mind — you can come back.',
      stay: 'KEEP PLAYING',
      leave: 'LEAVE',
      loses: false,
      onLeave: leaveDuel
    });
  };

  /* ── run! ─────────────────────────────────────────────────────
     Pick who you are and how fast, then run. Both choices are remembered, so
     the second go is one tap away. */

  var runWho = null, runLevel = null;

  function showRunPick() {
    stopEverything();
    try { runWho = runWho || localStorage.getItem('run.who'); } catch (e) {}
    try { runLevel = runLevel || localStorage.getItem('run.level'); } catch (e) {}
    runWho = runWho || RunGame.RUNNERS[0].id;
    runLevel = runLevel || RunGame.LEVELS[0].id;

    $('rn-runners').innerHTML = RunGame.RUNNERS.map(function (r) {
      return '<button class="rn-pick' + (r.id === runWho ? ' is-on' : '') +
             '" type="button" data-who="' + r.id + '">' +
             '<span aria-hidden="true">' + r.emoji + '</span><b>' + r.name + '</b></button>';
    }).join('');
    $('rn-levels').innerHTML = RunGame.LEVELS.map(function (l) {
      return '<button class="rn-level-btn' + (l.id === runLevel ? ' is-on' : '') +
             '" type="button" data-level="' + l.id + '">' +
             '<span aria-hidden="true">' + l.emoji + '</span><b>' + l.name + '</b></button>';
    }).join('');
    show('screen-run-pick');
  }

  function pickIn(box, attr, value) {
    var all = box.querySelectorAll('[' + attr + ']');
    for (var i = 0; i < all.length; i++) {
      all[i].classList.toggle('is-on', all[i].getAttribute(attr) === value);
    }
  }

  $('rn-runners').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-who]') : null;
    if (!b) return;
    runWho = b.getAttribute('data-who');
    try { localStorage.setItem('run.who', runWho); } catch (err) {}
    pickIn(this, 'data-who', runWho);
    RoarAudio.sfx('tick');
  });

  $('rn-levels').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-level]') : null;
    if (!b) return;
    runLevel = b.getAttribute('data-level');
    try { localStorage.setItem('run.level', runLevel); } catch (err) {}
    pickIn(this, 'data-level', runLevel);
    RoarAudio.sfx('tick');
  });

  on('rn-go', startRun);

  function startRun() {
    stopEverything();
    show('screen-run');
    keepAwake();
    RoarAudio.releaseMic();
    $('rn-over').hidden = true;
    RunGame.start({
      canvas: $('run-canvas'),
      runner: runWho, level: runLevel,
      els: {
        score: $('rn-score'), best: $('rn-best'), level: $('rn-level'),
        over: $('rn-over'), overScore: $('rn-over-score'),
        overBest: $('rn-over-best'), overWho: $('rn-over-who')
      }
    });
  }

  on('rn-again', function () { Confetti.stop(); RunGame.again(); });
  on('rn-change', function () { Confetti.stop(); showRunPick(); });

  LEAVE['screen-run'] = function () {
    askQuit({
      emoji: '🏃',
      title: 'Stop running?',
      msg: 'Your best is kept.',
      stay: 'KEEP RUNNING',
      leave: 'STOP',
      onLeave: function () { stopEverything(); show('screen-minis'); }
    });
  };

  /* ── pairs, catch it! and bounce ──────────────────────────────
     Three of a shape: start it, wire the same handful of elements, and give
     it the same way out. */

  function miniLeave(id, opts) {
    LEAVE[id] = function () {
      askQuit({
        emoji: opts.emoji, title: opts.title, msg: 'Your best is kept.',
        stay: opts.stay, leave: 'STOP',
        onLeave: function () { stopEverything(); show('screen-minis'); }
      });
    };
  }

  function startPairs() {
    stopEverything();
    show('screen-pairs');
    keepAwake();
    RoarAudio.releaseMic();
    $('pr-over').hidden = true;
    PairsGame.start({
      canvas: $('pairs-canvas'),
      els: { turns: $('pr-turns'), found: $('pr-found'), best: $('pr-best'),
             over: $('pr-over'), overTurns: $('pr-over-turns'), overBest: $('pr-over-best') }
    });
  }
  on('pr-again', function () { Confetti.stop(); PairsGame.again(); });
  miniLeave('screen-pairs', { emoji: '🃏', title: 'Stop finding pairs?', stay: 'KEEP LOOKING' });

  function startCatch() {
    stopEverything();
    show('screen-catch');
    keepAwake();
    RoarAudio.releaseMic();
    $('ca-over').hidden = true;
    CatchGame.start({
      canvas: $('catch-canvas'),
      els: { score: $('ca-score'), best: $('ca-best'), lives: $('ca-lives'),
             over: $('ca-over'), overScore: $('ca-over-score'), overBest: $('ca-over-best') }
    });
  }
  on('ca-again', function () { Confetti.stop(); CatchGame.again(); });
  miniLeave('screen-catch', { emoji: '🧺', title: 'Stop catching?', stay: 'KEEP CATCHING' });

  function startCross() {
    stopEverything();
    show('screen-cross');
    keepAwake();
    RoarAudio.releaseMic();
    CrossGame.start({
      els: { modes: $('cx-modes'), grid: $('cx-grid'), clues: $('cx-clues'), keys: $('cx-keys'), ask: $('cx-ask'),
             score: $('cx-score'), note: $('cx-note'), over: $('cx-over'),
             overScore: $('cx-over-score'), overSub: $('cx-over-sub'), caseBtn: $('cx-case') }
    });
  }
  on('cx-next', function () { CrossGame.next(); });
  on('cx-hear', function () { CrossGame.hear(); });
  on('cx-hint', function () { CrossGame.hint(); });
  on('cx-case', function () { CrossGame.toggleCase(); });
  miniLeave('screen-cross', { emoji: '✏️', title: 'Stop the crossword?', stay: 'KEEP GOING' });

  function startBubble() {
    stopEverything();
    show('screen-bubble');
    keepAwake();
    RoarAudio.releaseMic();
    $('bu-over').hidden = true;
    BubbleGame.start({
      canvas: $('bubble-canvas'),
      els: { stars: $('bu-stars'), round: $('bu-round'), ask: $('bu-ask'), best: $('bu-best'),
             overTitle: $('bu-over-title'),
             over: $('bu-over'), overScore: $('bu-over-score'), overBest: $('bu-over-best') }
    });
  }
  on('bu-again', function () { Confetti.stop(); BubbleGame.again(); });
  miniLeave('screen-bubble', { emoji: '🫧', title: 'Stop popping?', stay: 'KEEP POPPING' });

  function startBounce() {
    stopEverything();
    show('screen-bounce');
    keepAwake();
    RoarAudio.releaseMic();
    $('bo-over').hidden = true;
    BounceGame.start({
      canvas: $('bounce-canvas'),
      els: { score: $('bo-score'), best: $('bo-best'), lives: $('bo-lives'),
             level: $('bo-level'), over: $('bo-over'),
             overScore: $('bo-over-score'), overBest: $('bo-over-best') }
    });
  }
  on('bo-again', function () { Confetti.stop(); BounceGame.again(); });
  miniLeave('screen-bounce', { emoji: '🧱', title: 'Stop bouncing?', stay: 'KEEP BOUNCING' });

  function startTree() {
    stopEverything();
    show('screen-tree');
    keepAwake();
    RoarAudio.releaseMic();
    $('tr-over').hidden = true;
    TreeGame.start({
      canvas: $('tree-canvas'),
      els: { score: $('tr-score'), best: $('tr-best'), wilts: $('tr-wilts'),
             stage: $('tr-stage'), want: $('tr-want'), over: $('tr-over'),
             overScore: $('tr-over-score'), overPicked: $('tr-over-picked'),
             overBest: $('tr-over-best') }
    });
  }
  $('tr-tools').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-give]') : null;
    if (b) TreeGame.give(b.getAttribute('data-give'));
  });
  on('tr-again', function () { Confetti.stop(); TreeGame.again(); });
  miniLeave('screen-tree', { emoji: '🌳', title: 'Leave the tree?', stay: 'KEEP GROWING' });

  function startCopy() {
    stopEverything();
    show('screen-copy');
    keepAwake();
    RoarAudio.releaseMic();
    $('cp-over').hidden = true;
    CopyGame.start({
      canvas: $('copy-canvas'),
      els: { score: $('cp-score'), best: $('cp-best'), lives: $('cp-lives'),
             replay: $('cp-replay'), over: $('cp-over'),
             overScore: $('cp-over-score'), overBest: $('cp-over-best') }
    });
  }
  on('cp-replay', function () { CopyGame.replay(); });
  on('cp-again', function () { Confetti.stop(); CopyGame.again(); });
  miniLeave('screen-copy', { emoji: '🎵', title: 'Stop copying?', stay: 'KEEP PLAYING' });

  function startOdd() {
    stopEverything();
    show('screen-odd');
    keepAwake();
    RoarAudio.releaseMic();
    $('od-over').hidden = true;
    OddGame.start({
      canvas: $('odd-canvas'),
      els: { score: $('od-score'), best: $('od-best'), note: $('od-note'),
             over: $('od-over'), overScore: $('od-over-score'),
             overBest: $('od-over-best') }
    });
  }
  on('od-again', function () { Confetti.stop(); OddGame.again(); });
  miniLeave('screen-odd', { emoji: '🔍', title: 'Stop looking?', stay: 'KEEP LOOKING' });

  function startCups() {
    stopEverything();
    show('screen-cups');
    keepAwake();
    RoarAudio.releaseMic();
    $('cu-over').hidden = true;
    CupsGame.start({
      canvas: $('cups-canvas'),
      els: { score: $('cu-score'), best: $('cu-best'), lives: $('cu-lives'),
             over: $('cu-over'), overScore: $('cu-over-score'),
             overBest: $('cu-over-best') }
    });
  }
  on('cu-again', function () { Confetti.stop(); CupsGame.again(); });
  miniLeave('screen-cups', { emoji: '🥤', title: 'Stop chasing him?', stay: 'KEEP WATCHING' });

  /* ── colouring, drawing and word search ───────────────────────
     The two picture ones keep whatever she made, so leaving them is not a
     loss and the question says so. Wiping a picture is the one thing that
     cannot be undone, so that gets the same sheet before it happens. */

  function askWipe(opts, wipe) {
    askQuit({
      emoji: opts.emoji, title: opts.title, msg: 'It will be gone for good.',
      stay: 'KEEP IT', leave: 'START AGAIN',
      onLeave: function () { wipe(); holdPlay(false); }
    });
  }

  function startColour() {
    stopEverything();
    show('screen-colour');
    keepAwake();
    RoarAudio.releaseMic();
    ColourGame.start({
      canvas: $('colour-canvas'),
      els: { name: $('co-name'), count: $('co-count'), best: $('co-best'),
             palette: $('co-palette'), done: $('co-done') },
      onDone: function (id) { try { Track.event('Colour', 'finished', id); } catch (e) {} }
    });
  }
  on('co-prev', function () { ColourGame.next(-1); });
  on('co-next', function () { ColourGame.next(1); });
  on('co-clear', function () {
    askWipe({ emoji: '🧽', title: 'Rub it all out?' }, function () { ColourGame.clear(); });
  });
  LEAVE['screen-colour'] = function () {
    askQuit({ emoji: '🖍️', title: 'Stop colouring?', msg: 'Your picture is kept.',
              stay: 'KEEP COLOURING', leave: 'STOP', loses: false,
              onLeave: function () { stopEverything(); show('screen-minis'); } });
  };

  function startDraw() {
    stopEverything();
    show('screen-draw');
    keepAwake();
    RoarAudio.releaseMic();
    DrawGame.start({
      canvas: $('draw-canvas'),
      els: { tools: $('dr-tools'), palette: $('dr-palette'), stickers: $('dr-stickers'),
             undo: $('dr-undo'),
             cam: { wrap: $('dr-cam'), video: $('dr-cam-video'), count: $('dr-cam-count'),
                    hint: $('dr-cam-hint'), skip: $('dr-cam-skip'), snap: $('dr-cam-snap') },
             saved: { wrap: $('dr-saved'), img: $('dr-saved-img'), hint: $('dr-saved-hint'),
                      share: $('dr-saved-share'), keep: $('dr-saved-keep'),
                      again: $('dr-saved-again'), gallery: $('dr-saved-gallery') },
             gallery: { wrap: $('dr-gallery'), grid: $('dr-gal-grid'), close: $('dr-gallery-close') },
             toast: $('dr-toast') }
    });
  }
  on('dr-clear', function () {
    askWipe({ emoji: '🗑️', title: 'Clean page?' }, function () { DrawGame.clear(); });
  });
  LEAVE['screen-draw'] = function () {
    askQuit({ emoji: '🎨', title: 'Stop drawing?', msg: 'Your drawing is kept.',
              stay: 'KEEP DRAWING', leave: 'STOP', loses: false,
              onLeave: function () { stopEverything(); show('screen-minis'); } });
  };

  function startWordSearch() {
    stopEverything();
    show('screen-ws');
    keepAwake();
    RoarAudio.releaseMic();
    $('ws-over').hidden = true;
    WordSearch.start({
      canvas: $('ws-canvas'),
      els: { modes: $('ws-modes'), score: $('ws-score'), note: $('ws-note'), best: $('ws-best'),
             words: $('ws-words'), over: $('ws-over'), overScore: $('ws-over-score') },
      onOver: function (n) { try { Track.event('WordSearch', 'finished', 'puzzle', n); } catch (e) {} }
    });
  }
  on('ws-hint', function () { WordSearch.showHint(); });
  on('ws-next', function () { Confetti.stop(); WordSearch.next(); });
  // Tapping a word in the list reads it out, so the list is a help and not a test.
  $('ws-words').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-word]') : null;
    if (b) WordSearch.say(parseInt(b.getAttribute('data-word'), 10));
  });
  miniLeave('screen-ws', { emoji: '🔤', title: 'Stop searching?', stay: 'KEEP LOOKING' });

  function startSlice() {
    stopEverything();
    show('screen-slice');
    keepAwake();
    RoarAudio.releaseMic();
    SliceGame.start({
      canvas: $('slice-canvas'),
      els: { score: $('sl-score'), best: $('sl-best') }
    });
  }
  miniLeave('screen-slice', { emoji: '🍉', title: 'Stop slicing?', stay: 'KEEP SLICING' });

  function startMake() {
    stopEverything();
    show('screen-make');
    keepAwake();
    RoarAudio.releaseMic();
    MakeGame.start({
      canvas: $('make-canvas'),
      els: { score: $('mk-score'), best: $('mk-best'), note: $('mk-note') }
    });
  }
  on('mk-help', function () { MakeGame.help(); });
  miniLeave('screen-make', { emoji: '🌱', title: 'Stop making things?', stay: 'KEEP MAKING' });

  /* ── COLORING GOODS ───────────────────────────────────────────
     Not a screen but a whole app laid over the page, bar and all, so it has
     the full canvas to itself. Its own ✕ EXIT closes it and lands back on
     the shelf it came from. Nothing of hers is lost by leaving: the canvas
     and every colouring page are kept as she goes. */
  function startGoods() {
    stopEverything();
    show('screen-minis');
    keepAwake();
    RoarAudio.releaseMic();
    ColorGoods.open({
      root: $('goods'),
      standaloneURL: 'colorgoods.html',
      onExit: function () { show('screen-minis'); }
    });
    try { Track.screen('goods', 'Coloring Goods'); } catch (e) {}
  }

  // Retired: nothing calls this any more (see MINIS and LAUNCH). It is left
  // whole and working so the game is one line away from coming back.
  function startSmack() {
    stopEverything();
    show('screen-smack');
    keepAwake();
    RoarAudio.releaseMic();
    SmackGame.start({
      canvas: $('smack-canvas'),
      els: { score: $('sm-score'), best: $('sm-best'), note: $('sm-note') }
    });
  }
  on('sm-new', function () { SmackGame.again(); });
  miniLeave('screen-smack', { emoji: '💗', title: 'Leave the no smack game?', stay: 'KEEP PLAYING' });

  function startAnimal(kind) {
    stopEverything();
    show('screen-animal');
    keepAwake();
    RoarAudio.releaseMic();
    AnimalSim.start({
      canvas: $('animal-canvas'),
      animal: kind,
      els: { buttons: { poop: $$('#an-btns [data-act="poop"]'), butt: $$('#an-btns [data-act="butt"]'),
                        jump: $$('#an-btns [data-act="jump"]'), zoom: $$('#an-btns [data-act="zoom"]'),
                        up: $$('#an-btns [data-act="up"]'), down: $$('#an-btns [data-act="down"]') },
             pad: $('an-pad'), score: $('an-score'), best: $('an-best'), quest: $('an-quest'),
             qIcon: $('an-q-icon'), qText: $('an-q-text'), qDots: $('an-q-dots'), qStars: $('an-q-stars') }
    });
  }

  $('an-picks').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-animal]') : null;
    if (b) { RoarAudio.resume(); startAnimal(b.getAttribute('data-animal')); }
  });
  on('an-quest', function () { AnimalSim.sayQuest(); });
  miniLeave('screen-animal', { emoji: '🐐', title: 'Stop roaming?', stay: 'KEEP PLAYING' });

  /* ── results ──────────────────────────────────────────────── */

  function finish(scores) {
    if (playerCount === 1) { finishSolo(scores[0]); return; }
    var tie = scores[0] === scores[1];
    var w = scores[0] >= scores[1] ? 0 : 1;
    var winner = players[w];

    $('winner-photo').src = winner.photo;
    $('winner-photo').style.borderColor = winner.color;

    if (tie) {
      $('winner-photo').src = players[0].photo;
      $('winner-name').textContent = "IT'S A TIE!";
      $('winner-line').textContent = 'Two mighty beasts! 🦁🐯';
    } else {
      $('winner-name').textContent = winner.name;
      $('winner-line').textContent = mode === 'grab' ? 'is the FASTEST GRABBER!' : 'is the LOUDEST BEAST!';
    }

    if (!tie) series[w]++;
    roundsPlayed++;
    var sEl = $('series');
    if (roundsPlayed > 1) {
      sEl.hidden = false;
      sEl.innerHTML = '<b>' + series[0] + '</b> &ndash; <b>' + series[1] + '</b><span>rounds won</span>';
    } else {
      sEl.hidden = true;
    }

    $('final-1').hidden = false;
    $('final-2').hidden = false;
    $('final-name-1').textContent = players[0].name;
    $('final-name-2').textContent = players[1].name;
    $('final-score-1').textContent = scores[0];
    $('final-score-2').textContent = scores[1];

    show('screen-result');
    Confetti.start([SKINS[0].color, SKINS[0].glow, SKINS[1].color, SKINS[1].glow, '#ffffff']);
    RoarAudio.sfx('win');
    if (!tie) setTimeout(function () { RoarAudio.playVoiceOnce(w, 1); }, 520);
    say(tie ? "It's a tie!" : winner.name + ' wins!');
  }

  function finishSolo(score) {
    var beaten = score > best;
    if (beaten) best = score;

    $('winner-photo').src = players[0].photo;
    $('winner-photo').style.borderColor = players[0].color;
    $('winner-name').textContent = score;
    $('winner-line').textContent = beaten ? 'NEW BEST SCORE! 🎉' : 'Best so far: ' + best;

    $('series').hidden = true;
    $('final-1').hidden = false;
    $('final-2').hidden = true;
    $('final-name-1').textContent = players[0].name;
    $('final-score-1').textContent = score;

    show('screen-result');
    Confetti.start([SKINS[0].color, SKINS[0].glow, '#ffffff', '#9df08a']);
    RoarAudio.sfx('win');
    if (beaten) setTimeout(function () { RoarAudio.playVoiceOnce(0, 1); }, 520);
    say(beaten ? 'New best score!' : 'You scored ' + score);
  }

  function leaveResult() {
    Confetti.stop();
  }

  /* ── wiring ───────────────────────────────────────────────── */

  on('btn-begin', function () {
    RoarAudio.resume();          // unlock audio on the first real gesture
    pendingGame = null;
    show('screen-count');
  });

  on('btn-games-back', function () { stopEverything(); show('screen-splash'); });

  // Picking from the list remembers the choice and skips the mode screen.
  // Leaving mid-round drops you back on the mode screen rather than all the
  // way out, so the players stay set up and another go is one tap away.
  function quitToModes() {
    askQuit({
      emoji: '👋',
      title: 'Leave the game?',
      msg: "This round won't count.",
      leave: 'LEAVE',
      onLeave: function () { stopEverything(); toModes(); }
    });
  }

  LEAVE['screen-grab'] = quitToModes;
  LEAVE['screen-roar'] = quitToModes;
  LEAVE['screen-sides'] = quitToModes;
  LEAVE['screen-countdown'] = quitToModes;


  on('count-1', function () { playerCount = 1; show('screen-how'); });
  on('count-2', function () { playerCount = 2; show('screen-how'); });

  on('how-tap', function () { setInputMode('tap'); askMic(); });
  on('how-voice', function () { setInputMode('voice'); askMic(); });


  function askMic() {
    show('screen-mic');
    $('btn-mic-retry').hidden = true;
    $('mic-title').textContent = 'Can we use the microphone?';
    $('mic-msg').innerHTML = 'Tap <b>Allow</b> so we can hear your mighty roars!';

    RoarAudio.init().then(function () {
      $('mic-emoji').textContent = '👂';
      $('mic-title').textContent = 'Great!';
      $('mic-msg').innerHTML = 'Everybody be quiet for a second…';
      $('mic-listening').hidden = false;
      return RoarAudio.measureAmbient(1100);
    }).then(function () {
      $('mic-listening').hidden = true;
      startSetup(0);
    }).catch(function (err) {
      $('mic-emoji').textContent = '🙉';
      $('mic-title').textContent = 'We need the microphone';
      $('mic-msg').innerHTML = err && err.message === 'unsupported'
        ? 'This browser can\'t hear us. Try <b>Safari</b> or <b>Chrome</b> on your phone.'
        : 'The game is all about roaring, so we need to listen!<br />Open <b>Settings → Safari → Microphone</b> and allow it, then try again.';
      $('mic-listening').hidden = true;
      $('btn-mic-retry').hidden = false;
    });
  }

  on('btn-mic-retry', askMic);

  $('photo-input').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    squarePhoto(file).then(setPhoto).catch(function () {
      alert("We couldn't open that picture. Try another one!");
    });
  });

  on('btn-surprise', openAnimals);
  on('btn-animal-cancel', closeAnimals);
  $('animal-sheet').addEventListener('click', function (e) {
    if (e.target === this) closeAnimals();     // tap the backdrop to dismiss
  });
  buildAnimalGrid();

  on('btn-photo-next', toVoiceStep);
  on('btn-record', doRecord);
  on('btn-rerecord', doRecord);
  on('btn-hear', hearMyself);
  on('btn-voice-next', afterVoice);

  on('seg-tap', function () { setInputMode('tap'); applyMicPolicy(); });
  on('seg-voice', function () {
    setInputMode('voice');
    applyMicPolicy().then(function (ok) {
      if (ok) return;
      setInputMode('tap');
      alert("We couldn't get the microphone back, so let's stay on TAP.");
    });
  });

  on('btn-sides-ready', function () {
    var go = pendingStart;
    pendingStart = null;
    if (go) countdown(go);
  });

  on('btn-mode-grab', playGrab);
  on('btn-mode-roar', playRoar);

  on('btn-redo-voices', function () {
    RoarAudio.profiles = [null, null];
    startSetup(0, true);
  });

  on('btn-again', function () {
    leaveResult();
    if (mode === 'grab') playGrab(); else playRoar();
  });

  on('btn-pick-mode', function () { leaveResult(); toModes(); });

  on('btn-new-players', function () {
    leaveResult();
    redoingVoices = false;
    series = [0, 0];
    roundsPlayed = 0;
    best = 0;
    players = [newPlayer(0), newPlayer(1)];
    RoarAudio.profiles = [null, null];
    startSetup(0);
  });

  // Keep the page pinned: no rubber-band scrolling or double-tap zoom mid-roar.
  document.addEventListener('touchmove', function (e) {
    if (e.touches.length > 1) e.preventDefault();
  }, { passive: false });

  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      stopEverything();
    }
  });

  // The tiles are the first thing on screen, so they are built before anything
  // else can be tapped.
  buildTiles();
  // The splash is already on screen from the markup, so the bar has to be told
  // where it is rather than waiting for the first show().
  showBar(currentScreen());
  Say.init();

  /* ── which build am I running? ────────────────────────────────
     The deploy stamps the commit into <meta name="build">, and every script
     and stylesheet is fetched with that same ?v=, so a fresh deploy can never
     be half-cached. This little tag on the splash says which one is loaded;
     tapping it forces a reload past whatever Safari is holding on to. */
  (function buildTag() {
    var meta = document.querySelector('meta[name="build"]');
    var build = (meta && meta.content) || 'dev';
    var tag = document.getElementById('build-tag');
    if (!tag) return;
    tag.textContent = build === 'dev' ? 'local build' : 'build ' + build;
    tag.addEventListener('click', function () {
      var u = location.href.split('#')[0].split('?')[0];
      location.replace(u + '?fresh=' + Date.now());
    });
  })();
})();
