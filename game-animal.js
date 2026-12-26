/*
 * game-animal.js — "ANIMAL WORLD"
 *
 * A real 3D meadow you roam as an animal — a goat, a fly, a monkey or a
 * unicorn — eating, pooping, headbutting and generally messing about. Built on
 * Three.js (the vendored copy in vendor/), so it has real lighting, a sun that
 * casts shadows, rolling ground and fog for distance. No image assets: every
 * animal, tree, rock, sheep and chicken is built from primitives in code.
 *
 * The world: gently rolling terrain from layered sines (everything sits on it,
 * you included), thousands of instanced grass blades, trees whose canopies hold
 * fruit you can shake loose, rocks you can knock rolling, a pond, a barn, a
 * fence round the edge, wandering sheep and chickens that scatter when you
 * charge them, butterflies over the flowers and clouds drifting overhead.
 *
 * Controls: six buttons. Forward, back, a step to either side, and turn left
 * or right. ONLY the turn buttons (or dragging the picture) turn the animal,
 * and the camera is fixed behind it, so "up" on the pad is always up the
 * screen. It used to be a thumb-stick steering relative to a camera that was
 * itself chasing the animal round, and the two fed each other: hold back and
 * you span on the spot, four turns in six seconds — and its left and right were the
 * wrong way round besides. The pad is one surface, so a thumb can slide from
 * button to button, and a thumb on the join between two presses both.
 *
 * Quests come in threes, never ask for more than three of anything, are read
 * out loud, and show where to go: a beam of light stands over the thing, and
 * the turn button that faces her towards it glows. Three quests is a party and
 * something new to wear. There's no timer and nothing to lose.
 */
(function (global) {
  'use strict';

  var SAVED = 'animal.best', HATKEY = 'animal.hats';
  var TAU = Math.PI * 2;
  var R = 108;                          // the meadow's radius, ringed by a fence
  var POND = { x: -42, z: 30, r: 13 };
  var BARN = { x: 38, z: -38, r: 7.5 };

  var ANIMALS = {
    goat:    { name: 'GOAT',    eats: { grass: 1, flower: 1, apple: 1 }, special: 'butt',
               speed: 11, camDist: 10.5, camH: 6.4, size: 1, hat: [0, 0.36, 0.02, 1], eyes: [0, 0.13, 0.46, 1.05] },
    fly:     { name: 'FLY',     eats: { poop: 1, apple: 1 }, fly: true, special: 'alt',
               speed: 12, camDist: 7.6, camH: 3.6, size: 0.75, hat: [0, 0.22, 0, 0.62], eyes: [0, 0.07, 0.33, 0.78] },
    monkey:  { name: 'MONKEY',  eats: { banana: 1, apple: 1 }, special: 'jump',
               speed: 11.5, camDist: 10, camH: 6.2, size: 1, hat: [0, 0.44, 0, 1], eyes: [0, 0.08, 0.64, 0.95] },
    unicorn: { name: 'UNICORN', eats: { grass: 1, flower: 1, apple: 1 }, special: 'zoom',
               speed: 12.5, camDist: 11.5, camH: 7, size: 1, hat: [0, 0.36, -0.14, 0.85], eyes: [0, 0.07, 0.4, 1.1] }
  };

  /* Quests. `key` is what has to happen, `n` how many times (never over three:
     that is as many as she can keep hold of), `do` which button does it, if
     one does. Each line is spoken from a recorded clip, filed as aw-<id>. */
  var Q = {
    flower: { key: 'flower', n: 3, icon: '🌸', text: 'Eat flowers',       say: 'Eat three flowers!' },
    apple:  { key: 'apple',  n: 2, icon: '🍎', text: 'Eat apples',        say: 'Eat two apples!' },
    banana: { key: 'banana', n: 2, icon: '🍌', text: 'Eat bananas',       say: 'Jump under a tree to get a banana!', do: 'jump' },
    shake:  { key: 'shake',  n: 2, icon: '🌳', text: 'Bump the trees',    say: 'Bump a tree to shake the apples down!', do: 'butt' },
    rock:   { key: 'rock',   n: 2, icon: '🪨', text: 'Bump the rocks',    say: 'Bump the big rocks!', do: 'butt' },
    star:   { key: 'star',   n: 3, icon: '⭐', text: 'Catch the stars',   say: 'Catch three stars!' },
    jstar:  { key: 'star',   n: 3, icon: '⭐', text: 'Jump for stars',    say: 'Jump up and catch the stars!', do: 'jump' },
    hoop:   { key: 'hoop',   n: 3, icon: '🌈', text: 'Through the hoops', say: 'Go through the rainbow hoops!' },
    hello:  { key: 'hello',  n: 3, icon: '👋', text: 'Say hello',         say: 'Say hello to the animals!' },
    chick:  { key: 'chick',  n: 1, icon: '🐥', text: 'Take chick home',   say: 'The baby chick is lost. Take it home to the barn!' },
    ball:   { key: 'ball',   n: 1, icon: '🏐', text: 'Ball in the pond',  say: 'Push the ball into the pond!' },
    splash: { key: 'splash', n: 1, icon: '💦', text: 'Splash!',           say: 'Go for a splash in the pond!' },
    pond:   { key: 'splash', n: 1, icon: '💦', text: 'Buzz the pond',     say: 'Fly over the pond!' },
    poop:   { key: 'poop',   n: 1, icon: '💩', text: 'Do a poop',         say: 'Do a great big poop!', do: 'poop' },
    yuck:   { key: 'yuck',   n: 3, icon: '💩', text: 'Eat poop. Yum!',    say: 'Eat some poop. Yum yum!' },
    high:   { key: 'high',   n: 1, icon: '☁️', text: 'Up to the clouds',  say: 'Fly right up to the clouds!', do: 'up' },
    bloom:  { key: 'bloom',  n: 3, icon: '🌷', text: 'Grow flowers',      say: 'Zoom to make the flowers grow!', do: 'zoom' },
    paint:  { key: 'paint',  n: 3, icon: '🎨', text: 'Rainbow friends',   say: 'Zoom past the animals to turn them rainbow!', do: 'zoom' }
  };
  Object.keys(Q).forEach(function (id) { Q[id].id = id; });
  // Three to a party. The first of the first three is always an easy one.
  var QUESTS = {
    goat:    [['flower', 'star', 'shake'], ['hello', 'rock', 'splash'], ['poop', 'ball', 'chick']],
    monkey:  [['banana', 'jstar', 'hello'], ['splash', 'ball', 'poop'], ['apple', 'chick', 'jstar']],
    fly:     [['yuck', 'hoop', 'hello'], ['high', 'pond', 'star'], ['apple', 'poop', 'chick']],
    unicorn: [['star', 'bloom', 'paint'], ['hoop', 'apple', 'splash'], ['poop', 'hello', 'chick']]
  };

  // What a party wins, in order. Once won it is worn, whichever animal she is.
  var HATS = [
    { id: 'party',   icon: '🥳', say: 'You won a party hat!' },
    { id: 'shades',  icon: '😎', say: 'You won some cool sunglasses!' },
    { id: 'flowers', icon: '🌼', say: 'You won a crown of flowers!' },
    { id: 'top',     icon: '🎩', say: 'You won a magic top hat!' },
    { id: 'crown',   icon: '👑', say: 'You won a golden crown!' }
  ];
  var LINES = { 'aw-party': 'Hooray! Party time!', 'aw-done': 'You did it!', 'aw-hungry': 'Eat something first!' };
  Object.keys(Q).forEach(function (id) { LINES['aw-' + id] = Q[id].say; });
  HATS.forEach(function (h) { LINES['aw-hat-' + h.id] = h.say; });

  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[(Math.random() * a.length) | 0]; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function saved(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function angLerp(a, b, t) {
    var d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI;
    return a + d * t;
  }
  function hash(a, b) {
    var h = (a * 374761393 + b * 668265263) | 0;
    h = (h ^ (h >> 13)) * 1274126177 | 0;
    return ((h ^ (h >> 16)) >>> 0) / 4294967295;
  }

  // The lie of the land: soft hills from a few sines, flattened to a shelf
  // around the pond and the barn so the water sits still and the barn stands
  // level. Everything in the world asks this where the ground is.
  function groundY(x, z) {
    var h = 1.7 * Math.sin(x * 0.045 + 0.4) * Math.cos(z * 0.05 - 0.2)
          + 0.9 * Math.sin(x * 0.11 + 1.3) * Math.sin(z * 0.09 + 0.7)
          + 0.35 * Math.sin(x * 0.3) * Math.cos(z * 0.27);
    var dp = Math.hypot(x - POND.x, z - POND.z);
    if (dp < POND.r + 8) h = lerp(-0.6, h, clamp((dp - POND.r) / 8, 0, 1));
    var db = Math.hypot(x - BARN.x, z - BARN.z);
    if (db < BARN.r + 6) h = lerp(0.4, h, clamp((db - BARN.r) / 6, 0, 1));
    return h;
  }

  var RAINBOW = [0xff5d73, 0xff9f43, 0xffe14d, 0x5bd66f, 0x4db8ff, 0xb57bff];

  var M = {};   // shared materials (made once THREE exists)
  function mats() {
    if (M.ready) return M;
    var T = global.THREE;
    function std(c, extra) { var o = { color: c, roughness: 0.85, metalness: 0 }; if (extra) for (var k in extra) o[k] = extra[k]; return new T.MeshStandardMaterial(o); }
    M.trunk = std(0x6b4a2b); M.leaf = std(0x3f9a3a); M.leaf2 = std(0x55b04a); M.leaf3 = std(0x2f8a4a);
    M.rock = std(0x8e8e93, { roughness: 0.95 }); M.rock2 = std(0x7a7f86, { roughness: 0.95 });
    M.poop = std(0x5a3a1e, { roughness: 0.7 });
    M.apple = std(0xe8322f, { roughness: 0.5 }); M.banana = std(0xffd23f, { roughness: 0.6 });
    M.stem = std(0x2e7d32); M.white = std(0xf4f4f4); M.black = std(0x222222);
    M.cream = std(0xf1e6cf); M.hoof = std(0x3a2a1c); M.horn = std(0xcfc4a6); M.pink = std(0xf5a3b3);
    M.brown = std(0x7a4a2a); M.tan = std(0xd9b58c); M.orange = std(0xff9800); M.red = std(0xd62828);
    M.eye = std(0x111111, { roughness: 0.3 });
    M.flyBody = new T.MeshStandardMaterial({ color: 0x2b2f3a, roughness: 0.35, metalness: 0.5 });
    M.flyEye = new T.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.3, metalness: 0.2, emissive: 0x3a0a08 });
    M.wing = new T.MeshPhongMaterial({ color: 0xcfe9ff, transparent: true, opacity: 0.42, side: T.DoubleSide, shininess: 120 });
    M.water = new T.MeshPhongMaterial({ color: 0x3aa6e0, transparent: true, opacity: 0.8, shininess: 140, specular: 0xbfeaff });
    M.sand = std(0xd8c48c); M.lily = std(0x4caf50);
    M.barn = std(0xb0322c); M.roof = std(0x5c2e2a); M.door = std(0x3a1f1a); M.fence = std(0xb08a5a);
    M.grassEat = std(0x7ee04a, { emissive: 0x143a00 });
    M.uni = std(0xfff4fb, { roughness: 0.55 }); M.uniHoof = std(0xe9a8ff, { roughness: 0.4 });
    M.gold = std(0xffd24c, { roughness: 0.25, metalness: 0.35, emissive: 0x5a3c00 });
    M.rainbow = RAINBOW.map(function (c) { return std(c, { roughness: 0.55 }); });
    M.cloud = new T.MeshLambertMaterial({ color: 0xffffff });
    M.wisp = new T.MeshBasicMaterial({ color: 0x9be36a, transparent: true, opacity: 0.35, depthWrite: false });
    M.ready = true;
    return M;
  }

  var AnimalSim = {
    running: false,
    ANIMALS: ANIMALS,
    QUESTS: QUESTS, Q: Q, HATS: HATS, LINES: LINES,
    groundY: groundY,

    start: function (cfg) {
      var self = this;
      this.stop();
      if (!global.THREE) { console.warn('AnimalSim: THREE missing'); return this; }
      this.cfg = cfg;
      this.el = cfg.els || {};
      this.canvas = cfg.canvas;
      this.kind = ANIMALS[cfg.animal] ? cfg.animal : 'goat';
      this.A = ANIMALS[this.kind];
      this.best = parseInt(saved(SAVED, '0'), 10) || 0;
      this.paused = false;
      this.running = true;
      this._renderer();
      this._build();
      this._fit();
      this._showButtons();
      this._onResize = function () { self._fit(); };
      addEventListener('resize', this._onResize);
      this._bind();
      this._render();
      this.last = performance.now();
      this.raf = requestAnimationFrame(function (t) { self._loop(t); });
      return this;
    },

    stop: function () {
      this.running = false;
      cancelAnimationFrame(this.raf);
      clearTimeout(this._confT);
      if (this._partying) { this._partying = false; try { global.Confetti.stop(); } catch (e) {} }
      if (this._onResize) removeEventListener('resize', this._onResize);
      this._onResize = null;
      this._unbind();
      this._teardown();
    },

    setPaused: function (on) {
      this.paused = !!on;
      this._letGo();
      this.last = performance.now();
    },

    /* ── renderer & sizing ──────────────────────────────────────── */

    _renderer: function () {
      var T = global.THREE;
      if (this.renderer) return;
      var r = new T.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
      r.shadowMap.enabled = true;
      r.shadowMap.type = T.PCFSoftShadowMap;
      if ('outputColorSpace' in r) r.outputColorSpace = T.SRGBColorSpace; else r.outputEncoding = T.sRGBEncoding;
      this.renderer = r;
    },

    _fit: function () {
      var W = this.canvas.clientWidth || 320, H = this.canvas.clientHeight || 480;
      this.W = W; this.H = H;
      var d = Math.min(global.devicePixelRatio || 1, 1.75);
      this.renderer.setPixelRatio(d);
      this.renderer.setSize(W, H, false);
      if (this.camera) { this.camera.aspect = W / H; this.camera.updateProjectionMatrix(); }
    },

    /* ── building the world ────────────────────────────────────── */

    _build: function () {
      var T = global.THREE, m = mats(), i;
      var scene = this.scene = new T.Scene();
      scene.background = new T.Color(0xbfe4ff);
      scene.fog = new T.Fog(0xcfe9ff, 70, 190);
      this.camera = new T.PerspectiveCamera(58, 1.5, 0.3, 600);

      // sky dome, gradient by height (no shader: vertex colours on the inside of a ball)
      var sky = new T.SphereGeometry(420, 24, 14);
      var col = [], pos = sky.attributes.position, top = new T.Color(0x3d8fe8), hor = new T.Color(0xcfe9ff), low = new T.Color(0xa8d8ff);
      for (i = 0; i < pos.count; i++) {
        var y = pos.getY(i) / 420, c = y > 0 ? hor.clone().lerp(top, Math.pow(y, 0.6)) : hor.clone().lerp(low, -y);
        col.push(c.r, c.g, c.b);
      }
      sky.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      this.sky = new T.Mesh(sky, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false }));
      scene.add(this.sky);

      // lights: a warm sun with shadows that follow you, and sky/ground bounce
      var hemi = new T.HemisphereLight(0xdfefff, 0x6f9a48, 0.75);
      scene.add(hemi);
      var sun = this.sun = new T.DirectionalLight(0xfff2d6, 1.15);
      sun.castShadow = true;
      // a lighter shadow map on a phone: the screen is small, and the battery matters
      var sm = Math.min(global.innerWidth || 800, global.innerHeight || 800) < 600 ? 1024 : 2048;
      sun.shadow.mapSize.set(sm, sm);
      sun.shadow.camera.near = 5; sun.shadow.camera.far = 160;
      sun.shadow.camera.left = -46; sun.shadow.camera.right = 46;
      sun.shadow.camera.top = 46; sun.shadow.camera.bottom = -46;
      sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
      scene.add(sun); scene.add(sun.target);
      var sunSprite = new T.Sprite(new T.SpriteMaterial({ map: this._radialTex('#fff7d0', 'rgba(255,240,180,0)'), fog: false, transparent: true }));
      sunSprite.scale.set(70, 70, 1); sunSprite.position.set(180, 150, 120);
      scene.add(sunSprite);

      this._terrain();
      this._grass();
      this._water();
      this._barn();
      this._fence();

      this.obst = [];      // circles you can't walk through: trees, rocks, barn, pond
      this.trees = []; this.rocks = []; this.food = []; this.poops = []; this.critters = [];
      this.flies = []; this.clouds = []; this.bits = []; this.pops = []; this.wisps = [];
      this.stars = []; this.hoops = []; this.chick = null; this.ball = null;

      for (i = 0; i < 30; i++) this._tree(this._spot(14, 96));
      for (i = 0; i < 14; i++) this._rock(this._spot(12, 98));
      for (i = 0; i < 12; i++) this._bush(this._spot(10, 96));
      for (i = 0; i < 38; i++) this._flower(this._spot(6, 100));
      for (i = 0; i < 26; i++) this._grassEat(this._spot(6, 100));
      for (i = 0; i < 5; i++) this._fruit('apple', this._spot(8, 90));
      for (i = 0; i < 4; i++) this._critter('sheep', this._spot(16, 80));
      for (i = 0; i < 4; i++) this._critter('chicken', this._spot(16, 80));
      for (i = 0; i < 10; i++) this._butterfly();
      for (i = 0; i < 9; i++) this._cloud();

      if (this.A.fly) for (i = 0; i < 8; i++) this._dropPoop(this._spot(8, 60), 1);   // dinner is served

      this._beacon();
      this._trail();
      this._player();
      this._init();
    },

    // Throw the whole world away: every geometry, and every material that
    // isn't one of the shared ones we keep for next time.
    _teardown: function () {
      if (!this.scene) return;
      var keep = [];
      for (var k in M) {
        if (Array.isArray(M[k])) keep = keep.concat(M[k]);
        else if (M[k] && M[k].isMaterial) keep.push(M[k]);
      }
      this.scene.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          var ms = Array.isArray(o.material) ? o.material : [o.material];
          ms.forEach(function (mm) {
            if (!mm || keep.indexOf(mm) >= 0) return;
            if (mm.map) mm.map.dispose();
            mm.dispose();
          });
        }
      });
      while (this.scene.children.length) this.scene.remove(this.scene.children[0]);
      this.scene = null; this.player = null; this._pending = null;
    },

    // A random spot in the meadow, clear of the pond and barn.
    _spot: function (rmin, rmax) {
      for (var k = 0; k < 40; k++) {
        var a = rand(0, TAU), r = rand(rmin, rmax), x = Math.cos(a) * r, z = Math.sin(a) * r;
        if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 4) continue;
        if (Math.hypot(x - BARN.x, z - BARN.z) < BARN.r + 3) continue;
        if (Math.hypot(x, z + 30) < 6) continue;              // where you start
        return { x: x, z: z };
      }
      return { x: 0, z: 40 };
    },

    _terrain: function () {
      var T = global.THREE, S = 250, N = 110;
      var g = new T.PlaneGeometry(S, S, N, N);
      g.rotateX(-Math.PI / 2);
      var p = g.attributes.position, col = [];
      var c1 = new T.Color(0x4a8a33), c2 = new T.Color(0x66a846), c3 = new T.Color(0x86b955), c4 = new T.Color(0x9a8a4a);
      for (var i = 0; i < p.count; i++) {
        var x = p.getX(i), z = p.getZ(i), y = groundY(x, z);
        p.setY(i, y);
        var n = hash(Math.round(x * 3), Math.round(z * 3));
        var c = c1.clone().lerp(c2, clamp((y + 1.5) / 4, 0, 1)).lerp(c3, n * 0.35);
        if (n > 0.93) c.lerp(c4, 0.45);
        var dp = Math.hypot(x - POND.x, z - POND.z);
        if (dp < POND.r + 2.5) c.set(0xd8c48c);           // sandy rim
        col.push(c.r, c.g, c.b);
      }
      g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      g.computeVertexNormals();
      var ground = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, map: this._groundTex(), roughness: 1, metalness: 0 }));
      ground.receiveShadow = true;
      this.scene.add(ground);
      this.ground = ground;
    },

    // Thousands of grass blades as two crossed instanced planes — cheap, and the
    // ground reads as a meadow rather than a green sheet.
    _grass: function () {
      var T = global.THREE, N = 5200;
      var geo = new T.PlaneGeometry(0.16, 0.5, 1, 2);
      geo.translate(0, 0.25, 0);
      var pa = geo.attributes.position;                    // a slight lean at the tip
      for (var v = 0; v < pa.count; v++) if (pa.getY(v) > 0.45) pa.setX(v, pa.getX(v) + 0.06);
      var mat = new T.MeshLambertMaterial({ color: 0xffffff, side: T.DoubleSide });
      var a = new T.InstancedMesh(geo, mat, N), b = new T.InstancedMesh(geo, mat, N);
      var mtx = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), pos = new T.Vector3(), up = new T.Vector3(0, 1, 0);
      var c = new T.Color(), base = new T.Color(0x4f9a35), alt = new T.Color(0x7bc04a), dry = new T.Color(0xb8b860);
      for (var i = 0; i < N; i++) {
        var sp = this._spot(2, 104);
        var y = groundY(sp.x, sp.z), yaw = rand(0, TAU), sc = rand(0.7, 1.4);
        pos.set(sp.x, y - 0.02, sp.z); s.set(sc, sc * rand(0.8, 1.4), sc);
        q.setFromAxisAngle(up, yaw); mtx.compose(pos, q, s); a.setMatrixAt(i, mtx);
        q.setFromAxisAngle(up, yaw + Math.PI / 2); mtx.compose(pos, q, s); b.setMatrixAt(i, mtx);
        c.copy(base).lerp(alt, Math.random()); if (Math.random() < 0.08) c.lerp(dry, 0.6);
        a.setColorAt(i, c); b.setColorAt(i, c);
      }
      a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true;
      this.scene.add(a); this.scene.add(b);
      this.grassA = a; this.grassB = b;
    },

    _water: function () {
      var T = global.THREE, m = mats();
      var sand = new T.Mesh(new T.CircleGeometry(POND.r + 2.2, 40), m.sand);
      sand.rotation.x = -Math.PI / 2; sand.position.set(POND.x, -0.55, POND.z); sand.receiveShadow = true;
      var water = new T.Mesh(new T.CircleGeometry(POND.r, 48), m.water);
      water.rotation.x = -Math.PI / 2; water.position.set(POND.x, -0.25, POND.z);
      this.scene.add(sand); this.scene.add(water);
      this.water = water;
      for (var i = 0; i < 5; i++) {
        var lily = new T.Mesh(new T.CircleGeometry(rand(0.7, 1.2), 12, 0.4, TAU - 0.8), m.lily);
        lily.rotation.x = -Math.PI / 2; var a = rand(0, TAU), r = rand(3, POND.r - 2);
        lily.position.set(POND.x + Math.cos(a) * r, -0.22, POND.z + Math.sin(a) * r);
        this.scene.add(lily);
      }
    },

    _barn: function () {
      var T = global.THREE, m = mats(), g = new T.Group();
      var y = groundY(BARN.x, BARN.z);
      var body = new T.Mesh(new T.BoxGeometry(11, 7, 9), m.barn); body.position.y = 3.5; body.castShadow = true; body.receiveShadow = true;
      var roofL = new T.Mesh(new T.BoxGeometry(6.6, 0.5, 10), m.roof), roofR = roofL.clone();
      roofL.position.set(-2.9, 8.2, 0); roofL.rotation.z = 0.62; roofR.position.set(2.9, 8.2, 0); roofR.rotation.z = -0.62;
      roofL.castShadow = roofR.castShadow = true;
      var gable = new T.Mesh(new T.CylinderGeometry(0, 6.2, 3, 3, 1), m.barn); gable.rotation.y = Math.PI / 6; gable.scale.set(1, 1, 0.01); gable.position.set(0, 8.4, 4.5);
      var door = new T.Mesh(new T.BoxGeometry(3.2, 4.2, 0.2), m.door); door.position.set(0, 2.1, 4.55);
      var trim = new T.Mesh(new T.BoxGeometry(3.6, 0.3, 0.3), m.white); trim.position.set(0, 4.4, 4.6);
      g.add(body, roofL, roofR, door, trim);
      g.position.set(BARN.x, y, BARN.z); g.rotation.y = 0.5;
      this.scene.add(g);
      this.barn = g;
    },

    _fence: function () {
      var T = global.THREE, m = mats(), N = 96;
      var posts = new T.InstancedMesh(new T.CylinderGeometry(0.16, 0.2, 2.2, 6), m.fence, N);
      var rails = new T.InstancedMesh(new T.BoxGeometry(0.14, 0.24, 1), m.fence, N * 2);
      var mtx = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(1, 1, 1), p = new T.Vector3(), up = new T.Vector3(0, 1, 0);
      var step = TAU / N, seg = 2 * R * Math.sin(step / 2);
      for (var i = 0; i < N; i++) {
        var a = i * step, x = Math.cos(a) * R, z = Math.sin(a) * R, y = groundY(x, z);
        p.set(x, y + 1.0, z); q.setFromAxisAngle(up, -a); mtx.compose(p, q, s); posts.setMatrixAt(i, mtx);
        var a2 = a + step / 2, mx = Math.cos(a2) * R, mz = Math.sin(a2) * R, my = groundY(mx, mz);
        q.setFromAxisAngle(up, -a2 + Math.PI / 2);
        for (var k = 0; k < 2; k++) { p.set(mx, my + 0.75 + k * 0.7, mz); s.set(1, 1, seg); mtx.compose(p, q, s); rails.setMatrixAt(i * 2 + k, mtx); s.set(1, 1, 1); }
      }
      posts.castShadow = rails.castShadow = true;
      this.scene.add(posts); this.scene.add(rails);
    },

    _tree: function (sp) {
      var T = global.THREE, m = mats(), g = new T.Group(), y = groundY(sp.x, sp.z);
      var h = rand(4.2, 6.5), pine = Math.random() < 0.3;
      var trunk = new T.Mesh(new T.CylinderGeometry(0.28, 0.45, h, 8), m.trunk);
      trunk.position.y = h / 2; trunk.castShadow = true; g.add(trunk);
      var canopy = new T.Group(); canopy.position.y = h;
      if (pine) {
        for (var k = 0; k < 3; k++) {
          var cone = new T.Mesh(new T.ConeGeometry(2.6 - k * 0.6, 3.2, 9), k % 2 ? m.leaf3 : m.leaf);
          cone.position.y = k * 1.7 - 0.4; cone.castShadow = true; canopy.add(cone);
        }
      } else {
        var balls = [[0, 0.8, 0, 2.6], [1.5, 1.6, 0.6, 1.9], [-1.4, 1.5, -0.4, 1.8], [0.3, 2.6, -0.9, 1.7], [-0.4, 1.4, 1.5, 1.6]];
        balls.forEach(function (b, i) {
          var s = new T.Mesh(new T.SphereGeometry(b[3], 12, 9), i % 3 === 0 ? m.leaf : i % 3 === 1 ? m.leaf2 : m.leaf3);
          s.position.set(b[0], b[1], b[2]); s.castShadow = true; canopy.add(s);
        });
      }
      g.add(canopy);
      // fruit hanging in the canopy: shown while the tree still has some
      var hung = [];
      for (var f = 0; f < 3; f++) {
        var ap = new T.Mesh(new T.SphereGeometry(0.3, 10, 8), m.apple);
        var aa = rand(0, TAU), ar = rand(1.2, 2.2);
        ap.position.set(Math.cos(aa) * ar, rand(0.2, 1.8), Math.sin(aa) * ar); canopy.add(ap); hung.push(ap);
      }
      g.position.set(sp.x, y, sp.z); g.rotation.y = rand(0, TAU);
      this.scene.add(g);
      var t = { g: g, canopy: canopy, x: sp.x, z: sp.z, h: h, fruit: 3, hung: hung, shake: 0, regrow: 0, pine: pine };
      this.trees.push(t);
      this.obst.push({ x: sp.x, z: sp.z, r: 0.9, kind: 'tree', ref: t });
    },

    _rock: function (sp) {
      var T = global.THREE, m = mats(), s = rand(0.7, 1.9), y = groundY(sp.x, sp.z);
      var mesh = new T.Mesh(new T.DodecahedronGeometry(1, 0), Math.random() < 0.5 ? m.rock : m.rock2);
      mesh.scale.set(s * rand(0.9, 1.3), s * rand(0.6, 0.9), s * rand(0.9, 1.2));
      mesh.rotation.set(rand(0, 1), rand(0, TAU), rand(0, 1));
      mesh.position.set(sp.x, y + s * 0.45, sp.z); mesh.castShadow = true; mesh.receiveShadow = true;
      this.scene.add(mesh);
      var r = { mesh: mesh, x: sp.x, z: sp.z, s: s, vx: 0, vz: 0, spin: 0 };
      this.rocks.push(r);
      this.obst.push({ x: sp.x, z: sp.z, r: s * 0.9, kind: 'rock', ref: r });
    },

    _bush: function (sp) {
      var T = global.THREE, m = mats(), g = new T.Group(), y = groundY(sp.x, sp.z);
      for (var k = 0; k < 4; k++) {
        var b = new T.Mesh(new T.SphereGeometry(rand(0.7, 1.2), 10, 8), k % 2 ? m.leaf3 : m.leaf);
        b.position.set(rand(-0.8, 0.8), rand(0.3, 0.9), rand(-0.8, 0.8)); b.castShadow = true; g.add(b);
      }
      g.position.set(sp.x, y, sp.z); this.scene.add(g);
      this.obst.push({ x: sp.x, z: sp.z, r: 1.3, kind: 'bush' });
    },

    _flower: function (sp, grow) {
      var T = global.THREE, m = mats(), g = new T.Group(), y = groundY(sp.x, sp.z);
      var stem = new T.Mesh(new T.CylinderGeometry(0.05, 0.07, 0.9, 5), m.stem); stem.position.y = 0.45;
      var head = new T.Mesh(new T.SphereGeometry(0.28, 8, 6), new T.MeshStandardMaterial({ color: pick([0xff5da2, 0xffd84d, 0xff7b3d, 0xc084fc, 0x60d3ff, 0xffffff]), roughness: 0.6 }));
      head.material._own = true; head.position.y = 0.95; head.scale.y = 0.55;
      var mid = new T.Mesh(new T.SphereGeometry(0.11, 6, 5), m.banana); mid.position.y = 1.05;
      g.add(stem, head, mid); g.position.set(sp.x, y, sp.z); this.scene.add(g);
      if (grow) g.scale.setScalar(grow);
      this.food.push({ g: g, kind: 'flower', x: sp.x, z: sp.z, y: y + 0.8, wob: rand(0, TAU), grow: grow || 1 });
    },

    _grassEat: function (sp) {
      var T = global.THREE, m = mats(), g = new T.Group(), y = groundY(sp.x, sp.z);
      for (var k = 0; k < 5; k++) {
        var blade = new T.Mesh(new T.ConeGeometry(0.12, rand(0.7, 1.1), 4), m.grassEat);
        blade.position.set(rand(-0.3, 0.3), 0.4, rand(-0.3, 0.3)); blade.rotation.set(rand(-0.3, 0.3), 0, rand(-0.3, 0.3)); g.add(blade);
      }
      g.position.set(sp.x, y, sp.z); this.scene.add(g);
      this.food.push({ g: g, kind: 'grass', x: sp.x, z: sp.z, y: y + 0.4, r: 1.4, wob: rand(0, TAU) });
    },

    // Fruit on the ground (or falling to it from a tree).
    _fruit: function (kind, sp, fromY) {
      var T = global.THREE, m = mats(), g = new T.Group(), y = groundY(sp.x, sp.z);
      if (kind === 'apple') {
        var a = new T.Mesh(new T.SphereGeometry(0.34, 12, 10), m.apple); a.scale.y = 0.92; a.castShadow = true;
        var st = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.25, 4), m.trunk); st.position.y = 0.4;
        var lf = new T.Mesh(new T.SphereGeometry(0.12, 6, 4), m.leaf2); lf.scale.set(1.6, 0.4, 0.8); lf.position.set(0.12, 0.42, 0);
        g.add(a, st, lf);
      } else {
        var b = new T.Mesh(new T.TorusGeometry(0.42, 0.12, 8, 14, 1.9), m.banana);
        b.rotation.set(0, 0, 0.6); b.castShadow = true; g.add(b);
      }
      var top = fromY == null ? y + 0.36 : fromY;
      g.position.set(sp.x, top, sp.z);
      this.scene.add(g);
      this.food.push({ g: g, kind: kind, x: sp.x, z: sp.z, y: y + 0.36, r: 1.5, wob: rand(0, TAU), vy: fromY == null ? 0 : -1, falling: fromY != null, bounced: false });
    },

    _poopMesh: function (rainbow) {
      var T = global.THREE, m = mats(), g = new T.Group();
      [[0.42, 0], [0.32, 0.28], [0.2, 0.5]].forEach(function (s, i) {
        var b = new T.Mesh(new T.SphereGeometry(s[0], 10, 8), rainbow ? m.rainbow[[5, 4, 0][i]] : m.poop); b.scale.y = 0.65; b.position.y = s[1]; b.castShadow = true; g.add(b);
      });
      return g;
    },

    _cloud: function () {
      var T = global.THREE, m = mats(), g = new T.Group();
      for (var k = 0; k < 5; k++) {
        var s = new T.Mesh(new T.SphereGeometry(rand(3, 6), 10, 8), m.cloud);
        s.position.set(k * rand(3, 5) - 8, rand(-1, 1.5), rand(-2, 2)); s.scale.y = 0.6; g.add(s);
      }
      g.position.set(rand(-160, 160), rand(38, 60), rand(-160, 160));
      this.scene.add(g);
      this.clouds.push({ g: g, v: rand(0.8, 1.6) });
    },

    _butterfly: function () {
      var T = global.THREE, g = new T.Group();
      var mat = new T.MeshStandardMaterial({ color: pick([0xffb703, 0x8ecae6, 0xff6b9d, 0xffffff, 0xc77dff]), side: T.DoubleSide, roughness: 0.6 });
      mat._own = true;
      var wl = new T.Mesh(new T.PlaneGeometry(0.5, 0.4), mat), wr = wl.clone();
      wl.position.x = -0.25; wr.position.x = 0.25; g.add(wl, wr);
      var body = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.4, 4), mats().black); body.rotation.x = Math.PI / 2; g.add(body);
      this.scene.add(g);
      var sp = this._spot(6, 90);
      this.flies.push({ g: g, wl: wl, wr: wr, x: sp.x, z: sp.z, tx: sp.x, tz: sp.z, y: rand(1, 2.5), t: rand(0, 10), ph: rand(0, TAU) });
    },

    _critter: function (kind, sp) {
      var T = global.THREE, m = mats(), g = new T.Group(), legs = [], y = groundY(sp.x, sp.z);
      var body, head;
      if (kind === 'sheep') {
        body = new T.Group();
        [[0, 0, 0, 0.9], [0.5, 0.2, 0.3, 0.55], [-0.5, 0.2, -0.3, 0.55], [0.1, 0.35, -0.5, 0.5], [-0.2, 0.3, 0.5, 0.5]].forEach(function (b) {
          var s = new T.Mesh(new T.SphereGeometry(b[3], 10, 8), m.white); s.position.set(b[0], b[1], b[2]); s.castShadow = true; s.userData.coat = true; body.add(s);
        });
        body.position.y = 1.15; g.add(body);
        head = new T.Mesh(new T.BoxGeometry(0.5, 0.5, 0.65), m.black); head.position.set(0, 1.35, 1.0); head.castShadow = true; g.add(head);
        var e1 = new T.Mesh(new T.SphereGeometry(0.07, 6, 5), m.white), e2 = e1.clone(); e1.position.set(-0.16, 1.45, 1.3); e2.position.set(0.16, 1.45, 1.3); g.add(e1, e2);
        [[-0.35, 0.45], [0.35, 0.45], [-0.35, -0.45], [0.35, -0.45]].forEach(function (l) {
          var lg = new T.Group(); lg.position.set(l[0], 0.75, l[1]);
          var leg = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 0.75, 6), m.black); leg.position.y = -0.37; lg.add(leg); g.add(lg); legs.push(lg);
        });
      } else {
        body = new T.Mesh(new T.SphereGeometry(0.45, 10, 8), Math.random() < 0.5 ? m.white : m.tan); body.scale.set(1, 0.9, 1.25); body.position.y = 0.75; body.castShadow = true; body.userData.coat = true; g.add(body);
        head = new T.Mesh(new T.SphereGeometry(0.24, 8, 6), body.material); head.position.set(0, 1.25, 0.45); head.userData.coat = true; g.add(head);
        var beak = new T.Mesh(new T.ConeGeometry(0.08, 0.25, 5), m.orange); beak.rotation.x = Math.PI / 2; beak.position.set(0, 1.22, 0.75); g.add(beak);
        var comb = new T.Mesh(new T.SphereGeometry(0.1, 6, 5), m.red); comb.position.set(0, 1.5, 0.45); g.add(comb);
        var tail = new T.Mesh(new T.ConeGeometry(0.16, 0.5, 5), m.black); tail.rotation.x = -1.1; tail.position.set(0, 1.0, -0.55); g.add(tail);
        [[-0.15], [0.15]].forEach(function (l) {
          var lg = new T.Group(); lg.position.set(l[0], 0.45, 0);
          var leg = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 0.45, 5), m.orange); leg.position.y = -0.22; lg.add(leg); g.add(lg); legs.push(lg);
        });
      }
      g.position.set(sp.x, y, sp.z);
      this.scene.add(g);
      var c = { kind: kind, g: g, body: body, legs: legs, x: sp.x, z: sp.z, y: 0, vy: 0, yaw: rand(0, TAU), tx: sp.x, tz: sp.z, wait: rand(1, 4),
                speed: kind === 'sheep' ? 2.6 : 3.2, flee: 0, walk: 0, spin: 0, hi: 0, met: -1, painted: false, pooped: rand(20, 60) };
      this.critters.push(c);
    },

    /* ── the player animal ─────────────────────────────────────── */

    _player: function () {
      var T = global.THREE, m = mats(), g = new T.Group(), P = { g: g, legs: [], arms: [], wings: [], tailBits: [] };
      var k = this.kind, s;
      if (k === 'goat') {
        var body = new T.Mesh(new T.CapsuleGeometry(0.72, 1.3, 6, 12), m.cream); body.rotation.x = Math.PI / 2; body.position.y = 1.2; body.castShadow = true; g.add(body); P.body = body;
        var neck = new T.Mesh(new T.CylinderGeometry(0.3, 0.38, 0.9, 8), m.cream); neck.position.set(0, 1.75, 1.05); neck.rotation.x = -0.6; g.add(neck);
        var head = new T.Group(); head.position.set(0, 2.15, 1.35); P.head = head; g.add(head);
        var skull = new T.Mesh(new T.BoxGeometry(0.62, 0.62, 0.8), m.cream); skull.castShadow = true; head.add(skull);
        var snout = new T.Mesh(new T.BoxGeometry(0.42, 0.4, 0.5), m.cream); snout.position.set(0, -0.14, 0.6); head.add(snout);
        var nose = new T.Mesh(new T.SphereGeometry(0.1, 6, 5), m.pink); nose.position.set(0, -0.08, 0.86); head.add(nose);
        var e1 = new T.Mesh(new T.SphereGeometry(0.08, 6, 5), m.eye), e2 = e1.clone(); e1.position.set(-0.26, 0.12, 0.38); e2.position.set(0.26, 0.12, 0.38); head.add(e1, e2);
        [[-0.2, 1], [0.2, -1]].forEach(function (h) {
          var horn = new T.Mesh(new T.ConeGeometry(0.1, 0.7, 6), m.horn); horn.position.set(h[0], 0.5, -0.15); horn.rotation.x = -0.7; horn.rotation.z = h[1] * 0.25; head.add(horn);
          var ear = new T.Mesh(new T.BoxGeometry(0.12, 0.3, 0.45), m.cream); ear.position.set(h[0] * 2.1, 0.15, -0.05); ear.rotation.z = h[1] * 0.9; head.add(ear);
        });
        var beard = new T.Mesh(new T.ConeGeometry(0.12, 0.4, 5), m.cream); beard.rotation.x = Math.PI; beard.position.set(0, -0.5, 0.55); head.add(beard);
        [[-0.4, 0.75], [0.4, 0.75], [-0.4, -0.7], [0.4, -0.7]].forEach(function (l) {
          var lg = new T.Group(); lg.position.set(l[0], 1.0, l[1]);
          var leg = new T.Mesh(new T.CylinderGeometry(0.14, 0.12, 0.95, 7), m.cream); leg.position.y = -0.48; leg.castShadow = true; lg.add(leg);
          var hoof = new T.Mesh(new T.CylinderGeometry(0.13, 0.14, 0.16, 7), m.hoof); hoof.position.y = -0.98; lg.add(hoof);
          g.add(lg); P.legs.push(lg);
        });
        var tail = new T.Mesh(new T.ConeGeometry(0.12, 0.45, 5), m.cream); tail.position.set(0, 1.65, -1.35); tail.rotation.x = -0.9; g.add(tail); P.tail = tail;
        P.h = 0;
      } else if (k === 'unicorn') {
        this._unicorn(g, P);
      } else if (k === 'monkey') {
        var mb = new T.Mesh(new T.SphereGeometry(0.62, 12, 10), m.brown); mb.scale.set(1, 1.15, 0.9); mb.position.y = 1.35; mb.castShadow = true; g.add(mb); P.body = mb;
        var belly = new T.Mesh(new T.SphereGeometry(0.42, 10, 8), m.tan); belly.scale.set(1, 1.1, 0.5); belly.position.set(0, 1.25, 0.42); g.add(belly);
        var mh = new T.Group(); mh.position.set(0, 2.35, 0.15); P.head = mh; g.add(mh);
        var skullM = new T.Mesh(new T.SphereGeometry(0.5, 12, 10), m.brown); skullM.castShadow = true; mh.add(skullM);
        var face = new T.Mesh(new T.SphereGeometry(0.4, 10, 8), m.tan); face.scale.set(1, 0.9, 0.6); face.position.set(0, -0.05, 0.3); mh.add(face);
        var me1 = new T.Mesh(new T.SphereGeometry(0.07, 6, 5), m.eye), me2 = me1.clone(); me1.position.set(-0.15, 0.08, 0.6); me2.position.set(0.15, 0.08, 0.6); mh.add(me1, me2);
        var mouth = new T.Mesh(new T.TorusGeometry(0.12, 0.03, 5, 10, Math.PI), m.black); mouth.rotation.z = Math.PI; mouth.position.set(0, -0.15, 0.62); mh.add(mouth);
        [[-1], [1]].forEach(function (h) { var ear = new T.Mesh(new T.SphereGeometry(0.17, 8, 6), m.tan); ear.position.set(h[0] * 0.5, 0.05, 0); mh.add(ear); });
        [[-0.7, 1], [0.7, -1]].forEach(function (a) {
          var ag = new T.Group(); ag.position.set(a[0], 1.75, 0);
          var arm = new T.Mesh(new T.CylinderGeometry(0.12, 0.1, 1.0, 6), m.brown); arm.position.y = -0.5; arm.castShadow = true; ag.add(arm);
          var hand = new T.Mesh(new T.SphereGeometry(0.15, 6, 5), m.tan); hand.position.y = -1.0; ag.add(hand);
          g.add(ag); P.arms.push(ag);
        });
        [[-0.3], [0.3]].forEach(function (l) {
          var lg = new T.Group(); lg.position.set(l[0], 0.85, 0);
          var leg = new T.Mesh(new T.CylinderGeometry(0.14, 0.12, 0.85, 6), m.brown); leg.position.y = -0.42; leg.castShadow = true; lg.add(leg);
          var foot = new T.Mesh(new T.SphereGeometry(0.16, 6, 5), m.tan); foot.position.set(0, -0.85, 0.08); lg.add(foot);
          g.add(lg); P.legs.push(lg);
        });
        for (var t = 0; t < 8; t++) {
          var tb = new T.Mesh(new T.SphereGeometry(0.11 - t * 0.006, 6, 5), m.brown); g.add(tb); P.tailBits.push(tb);
        }
        P.h = 0;
      } else {
        var fb = new T.Mesh(new T.SphereGeometry(0.34, 12, 10), m.flyBody); fb.castShadow = true; g.add(fb); P.body = fb;
        var ab = new T.Mesh(new T.SphereGeometry(0.42, 12, 10), m.flyBody); ab.scale.set(1, 0.9, 1.3); ab.position.z = -0.6; ab.castShadow = true; g.add(ab);
        var fh = new T.Group(); fh.position.set(0, 0.05, 0.45); P.head = fh; g.add(fh);
        var fs = new T.Mesh(new T.SphereGeometry(0.26, 10, 8), m.flyBody); fh.add(fs);
        var fe1 = new T.Mesh(new T.SphereGeometry(0.19, 10, 8), m.flyEye), fe2 = fe1.clone(); fe1.position.set(-0.17, 0.06, 0.12); fe2.position.set(0.17, 0.06, 0.12); fh.add(fe1, fe2);
        [[-1], [1]].forEach(function (w) {
          var wg = new T.Group(); wg.position.set(w[0] * 0.15, 0.32, -0.05);
          var wing = new T.Mesh(new T.PlaneGeometry(1.0, 0.45), M.wing); wing.position.x = w[0] * 0.55; wing.rotation.x = -Math.PI / 2; wg.add(wing);
          g.add(wg); P.wings.push({ g: wg, dir: w[0] });
        });
        for (var L = 0; L < 6; L++) {
          var leg2 = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.5, 4), m.black);
          leg2.position.set((L % 2 ? 1 : -1) * 0.25, -0.35, 0.25 - Math.floor(L / 2) * 0.3); leg2.rotation.z = (L % 2 ? -1 : 1) * 0.5; g.add(leg2);
        }
        P.h = 3;
      }
      s = this.A.size;
      g.scale.set(s, s, s);
      this.scene.add(g);
      this.player = P;
      this._wear();
    },

    // White, leggy, and rainbow everywhere it can be: mane, tail and the horn
    // that does the magic.
    _unicorn: function (g, P) {
      var T = global.THREE, m = mats(), i;
      function add(to, geo, mat, x, y, z) {
        var o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; to.add(o); return o;
      }
      var body = add(g, new T.CapsuleGeometry(0.66, 1.35, 6, 12), m.uni, 0, 1.55, 0); body.rotation.x = Math.PI / 2; P.body = body;
      var neck = add(g, new T.CylinderGeometry(0.27, 0.42, 1.25, 10), m.uni, 0, 2.2, 1.0); neck.rotation.x = 0.5;
      var head = new T.Group(); head.position.set(0, 2.85, 1.4); P.head = head; g.add(head);
      add(head, new T.SphereGeometry(0.42, 14, 10), m.uni, 0, 0, 0);
      var snout = add(head, new T.CapsuleGeometry(0.24, 0.35, 5, 10), m.uni, 0, -0.16, 0.45); snout.rotation.x = Math.PI / 2 + 0.25;
      add(head, new T.SphereGeometry(0.2, 10, 8), m.pink, 0, -0.24, 0.72).scale.set(1, 0.8, 0.6);
      [-1, 1].forEach(function (d) {
        add(head, new T.SphereGeometry(0.1, 8, 6), m.eye, d * 0.33, 0.06, 0.24);
        add(head, new T.SphereGeometry(0.035, 6, 5), m.white, d * 0.4, 0.1, 0.29);
        var ear = add(head, new T.ConeGeometry(0.12, 0.36, 6), m.uni, d * 0.24, 0.42, -0.08); ear.rotation.z = -d * 0.25;
      });
      var horn = add(head, new T.ConeGeometry(0.11, 0.95, 10), m.gold, 0, 0.75, 0.24); horn.rotation.x = 0.35; P.horn = horn;
      for (i = 0; i < 6; i++) {                    // the mane, one colour to a tuft, down the back of the neck
        add(g, new T.SphereGeometry(0.27 - i * 0.012, 9, 7), m.rainbow[i], 0, 3.15 - i * 0.24, 1.08 - i * 0.14).scale.set(0.7, 1, 1);
      }
      add(head, new T.SphereGeometry(0.17, 8, 6), m.rainbow[4], 0, 0.36, 0.08);
      [[-0.36, 0.8], [0.36, 0.8], [-0.36, -0.75], [0.36, -0.75]].forEach(function (l) {
        var lg = new T.Group(); lg.position.set(l[0], 1.25, l[1]);
        add(lg, new T.CylinderGeometry(0.15, 0.11, 1.15, 8), m.uni, 0, -0.58, 0);
        add(lg, new T.CylinderGeometry(0.13, 0.16, 0.2, 8), m.uniHoof, 0, -1.15, 0);
        g.add(lg); P.legs.push(lg);
      });
      for (i = 0; i < 6; i++) {
        var tb = new T.Mesh(new T.SphereGeometry(0.24 - Math.abs(i - 2) * 0.03, 8, 6), m.rainbow[i]);
        g.add(tb); P.tailBits.push(tb);
      }
      P.h = 0;
    },

    _init: function () {
      this.pos = { x: 0, y: 0, z: -30 };
      this.y = 0; this.vy = 0;
      this.yaw = 0;                          // facing, 0 looks north (+z)
      this.camYaw = 0; this.camPos = null; this.camLook = null;
      this.vf = 0; this.vs = 0; this.vt = 0; // forward, sideways and turning, all eased
      this.belly = 30; this.score = 0; this.newBest = false;
      this.walk = 0; this.chomp = 0; this.pooped = 0; this.butt = 0; this.buttHit = false; this.land = 0;
      this.zoom = 0; this.bloomT = 0; this.inPond = false; this.splashT = 0; this.wedged = 0; this.ghost = 0;
      this._letGo();
      this.time = 0; this.shake = 0; this.guideT = 0; this.target = null;
      this.fullNag = 0;
      this.hover = this.A.fly ? 3 : 0;
      this.set = 0; this.step = 0; this.qn = 0; this.qdone = 0; this.serial = 0; this.rest = 0;
      this._startQuest();
      this._placePlayer();
    },

    /* ── input ─────────────────────────────────────────────────── */

    _letGo: function () {
      this.fingers = {}; this.pad = {}; this.held = {}; this.keys = {}; this.look = null; this.lookId = null;
      this._padUI();
    },

    /* The pad is one touch surface rather than six buttons. A thumb slides off
       a button without noticing, and with separate buttons that means the
       animal stops dead; here it is simply on the next one. Each finger
       presses whatever is under it, a finger on the join between two presses
       both (forward and turn: a curve), and one that has drifted off the edge
       still holds whatever it is nearest. */
    _padAt: function (x, y) {
      var out = [], near = null, nearD = 1e9, cells = this.el.pad ? this.el.pad.querySelectorAll('[data-mv]') : [];
      for (var i = 0; i < cells.length; i++) {
        var r = cells[i].getBoundingClientRect();
        var d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
        if (d < 7) out.push(cells[i].getAttribute('data-mv'));
        if (d < nearD) { nearD = d; near = cells[i].getAttribute('data-mv'); }
      }
      // forward and back share a join too, and pressing both would be nothing
      if (!out.length || (out.indexOf('f') >= 0 && out.indexOf('b') >= 0)) return near ? [near] : [];
      return out;
    },

    _padSync: function () {
      this.pad = {};
      for (var id in this.fingers) for (var i = 0; i < this.fingers[id].length; i++) this.pad[this.fingers[id][i]] = true;
      this._padUI();
    },

    _padUI: function () {
      var cells = this.el && this.el.pad ? this.el.pad.querySelectorAll('[data-mv]') : [];
      for (var i = 0; i < cells.length; i++) cells[i].classList.toggle('is-on', !!(this.pad && this.pad[cells[i].getAttribute('data-mv')]));
    },

    _bind: function () {
      var self = this, pad = this.el.pad;
      this._handlers = [];
      function on(el, type, fn) { if (!el) return; el.addEventListener(type, fn, { passive: false }); self._handlers.push([el, type, fn]); }

      on(pad, 'pointerdown', function (e) {
        e.preventDefault();
        if (self.paused) return;
        self.fingers[e.pointerId] = self._padAt(e.clientX, e.clientY); self._padSync();
        try { pad.setPointerCapture(e.pointerId); } catch (err) {}
      });
      on(pad, 'pointermove', function (e) {
        if (!self.fingers[e.pointerId]) return;
        e.preventDefault();
        self.fingers[e.pointerId] = self._padAt(e.clientX, e.clientY); self._padSync();
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) {
        on(pad, t, function (e) { delete self.fingers[e.pointerId]; self._padSync(); });
      });

      // Dragging the picture turns her too. Sideways only: a camera that can
      // be tipped is a camera that ends up pointing at the sky.
      on(this.canvas, 'pointerdown', function (e) {
        e.preventDefault();
        if (self.paused || self.lookId != null) return;
        self.lookId = e.pointerId; self.look = e.clientX;
        try { self.canvas.setPointerCapture(e.pointerId); } catch (err) {}
      });
      on(this.canvas, 'pointermove', function (e) {
        if (self.lookId !== e.pointerId) return;
        e.preventDefault();
        self.yaw -= (e.clientX - self.look) * 0.008; self.look = e.clientX;
      });
      ['pointerup', 'pointercancel'].forEach(function (t) {
        on(self.canvas, t, function (e) { if (self.lookId === e.pointerId) { self.lookId = null; self.look = null; } });
      });

      // keyboard for a computer
      var KEYS = { ArrowUp: 'f', KeyW: 'f', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'tl', ArrowRight: 'tr', KeyA: 'l', KeyD: 'r', Space: 'act', KeyE: 'poop', KeyQ: 'down' };
      this._key = function (e) {
        var k = KEYS[e.code]; if (!k) return;
        var dn = e.type === 'keydown';
        if (k === 'act' && dn && !e.repeat) self._special();
        if (k === 'act' && self.A.fly) self.held.up = dn;
        if (k === 'poop' && dn && !e.repeat) self.poop();
        if (k === 'down') self.held.down = dn;
        self.keys[k] = dn;
        e.preventDefault();
      };
      on(global, 'keydown', this._key); on(global, 'keyup', this._key);

      // The action buttons: a tap for a trick, a hold for the fly's up and down.
      var b = this.el.buttons || {};
      function tap(el, fn) { on(el, 'pointerdown', function (e) { e.preventDefault(); fn(); }); }
      function hold(el, k) {
        on(el, 'pointerdown', function (e) { e.preventDefault(); if (!self.paused) self.held[k] = true; });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { on(el, t, function () { self.held[k] = false; }); });
      }
      tap(b.poop, function () { self.poop(); });
      tap(b.butt, function () { self.headbutt(); });
      tap(b.jump, function () { self.jump(); });
      tap(b.zoom, function () { self.gallop(); });
      hold(b.up, 'up'); hold(b.down, 'down');
    },

    _unbind: function () {
      (this._handlers || []).forEach(function (h) { h[0].removeEventListener(h[1], h[2]); });
      this._handlers = null; this._key = null;
    },

    _showButtons: function () {
      var b = this.el.buttons || {}, sp = this.A.special;
      if (b.poop) b.poop.hidden = false;
      if (b.butt) b.butt.hidden = sp !== 'butt';
      if (b.jump) b.jump.hidden = sp !== 'jump';
      if (b.zoom) b.zoom.hidden = sp !== 'zoom';
      if (b.up) b.up.hidden = sp !== 'alt';
      if (b.down) b.down.hidden = sp !== 'alt';
    },

    _special: function () {
      var sp = this.A.special;
      if (sp === 'butt') this.headbutt(); else if (sp === 'jump') this.jump(); else if (sp === 'zoom') this.gallop();
    },

    /* ── actions ───────────────────────────────────────────────── */

    poop: function () {
      if (!this.running || this.paused || this.pooped > 0) return;
      if (this.belly < 10) {
        this._pop('🍽️ hungry!', '#ffd24c');
        this._say('aw-hungry');
        try { global.RoarAudio.sfx('spellbad'); } catch (e) {}
        return;
      }
      this.belly = Math.max(0, this.belly - 25); this.pooped = 0.55;
      var bx = this.pos.x - Math.sin(this.yaw) * 1.8 * this.A.size, bz = this.pos.z - Math.cos(this.yaw) * 1.8 * this.A.size;
      this._dropPoop({ x: bx, z: bz }, 1, this.A.fly ? this.pos.y : null, this.kind === 'unicorn');
      this._wisps(bx, groundY(bx, bz) + 0.6, bz);
      this._score(2);
      this._pop('💩!', '#c98b4a');
      try { global.RoarAudio.sfx('puff'); global.RoarAudio.sfx('thud'); } catch (e) {}
      this._quest('poop');
      this._render();
    },

    // One poop, on the ground or falling to it. A unicorn's is a rainbow.
    _dropPoop: function (sp, size, fromY, rainbow) {
      var m = this._poopMesh(rainbow), gy = groundY(sp.x, sp.z);
      m.position.set(sp.x, fromY == null ? gy : fromY, sp.z);
      m.rotation.y = rand(0, TAU); m.scale.setScalar(size);
      this.scene.add(m);
      this.poops.push({ g: m, x: sp.x, z: sp.z, y: gy, r: 1.3, vy: fromY == null ? null : 0, kind: 'poop', fresh: 3 });
      if (this.poops.length > 40) this.scene.remove(this.poops.shift().g);
    },

    /* A trick aims itself. Whatever it would work on that is roughly ahead —
       and the thing the quest wants before anything else — she turns to face
       as she sets off, because lining up a charge is not the fun part. */
    _aim: function (list, far) {
      var best = null, bestS = 1e9, q = this.quest && this.target;
      for (var i = 0; i < list.length; i++) {
        var o = list[i], dx = o.x - this.pos.x, dz = o.z - this.pos.z, d = Math.hypot(dx, dz);
        var off = Math.abs(((Math.atan2(dx, dz) - this.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI);
        if (d > far || off > 0.8) continue;
        var s = d + off * 8 - (q && Math.hypot(q.x - o.x, q.z - o.z) < 1 ? 20 : 0);
        if (s < bestS) { bestS = s; best = o; }
      }
      if (best) this.yaw = Math.atan2(best.x - this.pos.x, best.z - this.pos.z);
      return best;
    },

    headbutt: function () {
      if (!this.running || this.paused || this.A.special !== 'butt' || this.butt > 0) return;
      this._aim(this.trees.concat(this.rocks), 13);
      this.butt = 0.45; this.buttHit = false;
      try { global.RoarAudio.sfx('whoosh'); } catch (e) {}
    },

    /* The unicorn's ZOOM: a gallop that turns into one long floating leap,
       with a rainbow coming off the back of it. Flowers come up where it has
       been, and anyone it brushes past goes rainbow too. */
    gallop: function () {
      if (!this.running || this.paused || this.A.special !== 'zoom' || this.zoom > 0) return;
      this._aim(this.quest && this.quest.key === 'paint' ? this.critters.filter(function (c) { return !c.painted; }) : [], 20);
      this.zoom = 1.35; this.bloomT = 0.1; this.vy = 8.5; this.buttHit = false;
      try { global.RoarAudio.sfx('sparkle'); global.RoarAudio.sfx('whoosh'); } catch (e) {}
    },

    jump: function () {
      if (!this.running || this.paused || this.A.special !== 'jump' || this.y > 0.05) return;
      this.vy = 10.5; this.jumped = true;
      try { global.RoarAudio.sfx('spawn'); } catch (e) {}
    },

    /* ── the loop ──────────────────────────────────────────────── */

    _loop: function (now) {
      var self = this;
      var dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      if (!this.paused) this._step(dt);
      this._draw(dt);
      if (this.running) this.raf = requestAnimationFrame(function (t) { self._loop(t); });
    },

    _step: function (dt) {
      var A = this.A, i, o;
      this.time += dt;

      /* Buttons into movement. Forward and back go the way she is facing, the
         sideways ones step across without turning, and only the turn buttons
         turn. Everything eases in and out, so a tap is a small nudge and a
         press is not a jolt. */
      var k = this.keys, pd = this.pad;
      function dn(a) { return k[a] || pd[a] ? 1 : 0; }
      var go = dn('f') - dn('b'), side = dn('r') - dn('l'), turn = dn('tl') - dn('tr');
      var slow = this.inPond ? 0.6 : 1;
      this.vf = lerp(this.vf, go * (go < 0 ? 0.6 : 1) * A.speed * slow, Math.min(1, (go ? 7 : 11) * dt));
      this.vs = lerp(this.vs, side * 0.7 * A.speed * slow, Math.min(1, (side ? 8 : 11) * dt));
      this.vt = lerp(this.vt, turn * 2.1, Math.min(1, (turn ? 7 : 14) * dt));
      this.yaw += this.vt * dt;
      var vf = this.vf, vs = this.vs;
      if (this.butt > 0) { vf = A.speed * 2.6; vs = 0; this.butt -= dt; }
      if (this.zoom > 0) { vf = A.speed * 1.9; vs *= 0.5; this.zoom -= dt; }
      var speed = Math.hypot(vf, vs);
      this.moving = speed > 0.6;
      this.walk += dt * (speed * 0.9 + (A.fly ? 6 : 0));

      // her right hand is (-cos, sin): the camera looks up +z, so +x is LEFT
      var fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
      var nx = this.pos.x + (fx * vf - fz * vs) * dt, nz = this.pos.z + (fz * vf + fx * vs) * dt;

      // Hold inside the fence, and turn her along it if she keeps pushing, so
      // the edge of the world is a corner to go round and not a dead end.
      var d0 = Math.hypot(nx, nz);
      if (d0 > R - 2) {
        nx *= (R - 2) / d0; nz *= (R - 2) / d0;
        if (vf > 2) {
          var out = ((this.yaw - Math.atan2(nx, nz) + Math.PI) % TAU + TAU) % TAU - Math.PI;
          if (Math.abs(out) < 1.9) this.yaw += (out < 0 ? -1 : 1) * 1.8 * dt;
        }
        if (this.butt > 0 && !this.buttHit) { this.buttHit = true; this.butt = 0.05; this.shake = 0.3; try { global.RoarAudio.sfx('thud'); } catch (e) {} }
      }

      // the ground things you can't walk through (the fly skims over them)
      var low = !A.fly || this.y < 5;
      if (this.ghost > 0) { this.ghost -= dt; low = false; }
      for (i = 0; i < this.obst.length && low; i++) {
        o = this.obst[i];
        if (this.y > 1.6 && o.kind !== 'tree' && !A.fly) continue;            // over the top of it
        var dx = nx - o.x, dz = nz - o.z, dd = Math.hypot(dx, dz), need = o.r + 0.8 * A.size;
        if (dd < need && dd > 0.001) {
          if (this.butt > 0 && !this.buttHit) this._butted(o);
          else if (this.zoom > 0 && !this.buttHit && o.kind === 'tree') { this.buttHit = true; this._shakeTree(o.ref, 'apple'); }
          else if (o.ref && o.ref.ball) this._kick(o.ref, 9);
          nx = o.x + dx / dd * need; nz = o.z + dz / dd * need;
          // dead centre of a tree she would push at it for ever: slip round
          if (vf > 1) {
            var across = dx * fz - dz * fx, s = across < 0 ? -1 : 1;
            nx += fz * s * vf * 0.45 * dt; nz -= fx * s * vf * 0.45 * dt;
          }
        }
      }
      var db = Math.hypot(nx - BARN.x, nz - BARN.z);
      if (db < BARN.r + 0.6 && (!A.fly || this.y < 9)) { nx = BARN.x + (nx - BARN.x) / db * (BARN.r + 0.6); nz = BARN.z + (nz - BARN.z) / db * (BARN.r + 0.6); if (this.butt > 0 && !this.buttHit) { this.buttHit = true; this.butt = 0.05; this.shake = 0.35; try { global.RoarAudio.sfx('thud'); } catch (e) {} } }
      var dp = Math.hypot(nx - POND.x, nz - POND.z), wet = dp < POND.r - 0.5 && (A.fly || this.y < 0.5);
      if (wet) {
        this._quest('splash');
        this.splashT -= dt;
        if (!A.fly && (!this.inPond || (this.moving && this.splashT <= 0))) {
          this.splashT = 0.22; this._puff(nx, -0.1, nz, 0x9fdcff, this.inPond ? 3 : 14);
          if (!this.inPond) { this._pop('💦 SPLASH!', '#bfeaff'); try { global.RoarAudio.sfx('puff'); } catch (e) {} }
        }
      }
      this.inPond = wet && !A.fly;
      // Pushing and not getting anywhere — wedged between a tree and a bush, say.
      // Half a second of that and whatever it is lets her through.
      if (speed > 2 && d0 < R - 3 && Math.hypot(nx - this.pos.x, nz - this.pos.z) < speed * dt * 0.3) {
        this.wedged += dt; if (this.wedged > 0.5) { this.wedged = 0; this.ghost = 0.8; }
      } else this.wedged = 0;
      this.pos.x = nx; this.pos.z = nz;

      // height: the fly flies, the monkey jumps, everyone else stands on the ground
      var gy = groundY(this.pos.x, this.pos.z);
      if (A.fly) {
        if (this.held.up) this.hover += 9 * dt; if (this.held.down) this.hover -= 9 * dt;
        this.hover = clamp(this.hover, 0.9, 34);
        this.y = lerp(this.y, this._glide(dt), Math.min(1, 5 * dt));
        if (this.y > 26) this._quest('high');
      } else {
        this.vy -= (this.zoom > 0 ? 12 : 26) * dt; this.y += this.vy * dt;
        if (this.y <= 0) { if (this.vy < -6) { this.land = 0.25; this._dust(this.pos.x, gy, this.pos.z, 6); try { global.RoarAudio.sfx('step'); } catch (e) {} } this.y = 0; this.vy = 0; this.jumped = false; }
        // a monkey jumping under a tree knocks fruit down
        // (well below the top of the jump: at a low frame rate the very top is
        // stepped over, and asking for it meant some phones never got a banana)
        if (this.jumped && this.y > 1.1) {
          for (i = 0; i < this.trees.length; i++) { var tr = this.trees[i]; if (Math.hypot(tr.x - this.pos.x, tr.z - this.pos.z) < 3.4 && tr.fruit > 0 && tr.shake <= 0) { this._shakeTree(tr, 'banana'); break; } }
        }
      }
      this.pos.y = gy + this.y;
      if (this.zoom > 0) this._zooming(dt);

      if (this.chomp > 0) this.chomp -= dt;
      if (this.pooped > 0) this.pooped -= dt;
      if (this.land > 0) this.land -= dt;
      this.shake = Math.max(0, this.shake - dt * 1.4);
      if (this.belly >= 100 && this.fullNag <= 0) { this.fullNag = 14; this._pop('so full… 💩 POOP!', '#c98b4a'); }
      if (this.fullNag > 0) this.fullNag -= dt;

      this._eat();
      this._things(dt);
      this._critterStep(dt);
      this._questStep(dt);
      this._camera(dt);
    },

    /* Where the fly wants to be. Its height is hers to set, but near something
       worth having it drifts to the right height by itself: judging how far
       above the ground a fly is, on a phone, is beyond most grown-ups. */
    _glide: function (dt) {
      if (this.held.up || this.held.down) return this.hover;
      var i, o, d, gy = groundY(this.pos.x, this.pos.z);
      for (i = 0; i < this.hoops.length; i++) {
        o = this.hoops[i]; d = Math.hypot(o.x - this.pos.x, o.z - this.pos.z);
        if (d < 16) { this.hover = lerp(this.hover, o.y - gy, Math.min(1, 2.5 * dt)); return this.hover; }
      }
      // Something down on the ground to get to: come down for it, from however high.
      o = this.quest; var t = this.target;
      if (t && o && !this.stars.length && this.rest <= 0 && Math.hypot(t.x - this.pos.x, t.z - this.pos.z) < 22) this.hover = lerp(this.hover, Math.min(this.hover, 2.6), Math.min(1, 1.6 * dt));
      if (this.hover > 9 && !this.stars.length) return this.hover;
      for (i = 0; i < this.stars.length; i++) { o = this.stars[i]; if (Math.hypot(o.x - this.pos.x, o.z - this.pos.z) < 8) return o.y - gy; }
      var lists = [this.poops, this.food];
      for (var L = 0; L < 2; L++) for (i = 0; i < lists[L].length; i++) {
        o = lists[L][i];
        if (this.A.eats[o.kind] && !o.falling && Math.hypot(o.x - this.pos.x, o.z - this.pos.z) < 4.5) return 1;
      }
      return this.hover;
    },

    // Mid-gallop: ribbon out of the back, flowers up behind, friends painted.
    _zooming: function (dt) {
      var i, c;
      this._ribbon();
      this.bloomT -= dt;
      if (this.bloomT <= 0) {
        this.bloomT = 0.4;
        var side = rand(-1.6, 1.6), x = this.pos.x - Math.sin(this.yaw) * 2.5 + Math.cos(this.yaw) * side, z = this.pos.z - Math.cos(this.yaw) * 2.5 - Math.sin(this.yaw) * side;
        if (Math.hypot(x, z) < R - 4 && Math.hypot(x - POND.x, z - POND.z) > POND.r + 2 && this.food.length < 120) {
          this._flower({ x: x, z: z }, 0.01);
          this._quest('bloom');
        }
      }
      for (i = 0; i < this.critters.length; i++) {
        c = this.critters[i];
        if (!c.painted && Math.hypot(c.x - this.pos.x, c.z - this.pos.z) < 3.6) this._paint(c);
      }
    },

    _paint: function (c) {
      var m = mats();
      c.painted = true; c.vy = 7; c.spin = 1;
      var n = 0;
      c.g.traverse(function (o) { if (o.isMesh && o.userData.coat) o.material = m.rainbow[n++ % 6]; });
      this._puff(c.x, c.g.position.y + 1.2, c.z, RAINBOW[(Math.random() * 6) | 0], 10);
      this._pop('🌈 WOW!', '#ffd1f5');
      this._score(2);
      try { global.RoarAudio.sfx('sparkle'); } catch (e) {}
      this._quest('paint');
    },

    // The ball goes where it is pushed — except on the quest, when any push at
    // all sends it pondwards. Getting round behind a ball to aim it is a thing
    // you can do at nine and not at five.
    _kick: function (b, v) {
      var x = Math.sin(this.yaw), z = Math.cos(this.yaw);
      if (this.quest && this.quest.key === 'ball') {
        var px = POND.x - b.x, pz = POND.z - b.z, pl = Math.hypot(px, pz) || 1;
        x = x * 0.2 + px / pl * 0.8; z = z * 0.2 + pz / pl * 0.8;
      }
      if (Math.hypot(b.vx, b.vz) < v * 0.7) { try { global.RoarAudio.sfx('step'); } catch (e) {} }
      b.vx = x * v; b.vz = z * v; b.spin = 6;
    },

    // Charging into something.
    _butted: function (o) {
      this.buttHit = true; this.butt = Math.min(this.butt, 0.05);
      var fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
      if (o.ref && o.ref.ball) {
        this._kick(o.ref, 24); this._pop('BOING! 🏐', '#ffd24c');
        try { global.RoarAudio.sfx('grab'); } catch (e) {}
      } else if (o.kind === 'tree') {
        this._shakeTree(o.ref, 'apple');
        this.shake = 0.35;
      } else if (o.kind === 'rock') {
        var r = o.ref; r.vx = fx * 16 / r.s; r.vz = fz * 16 / r.s; r.spin = rand(3, 7);
        this._score(3); this._quest('rock'); this._pop('WHAM! 🪨', '#ffd24c');
        try { global.RoarAudio.sfx('bust'); } catch (e) {}
      } else {
        this.shake = 0.25; try { global.RoarAudio.sfx('thud'); } catch (e) {}
      }
    },

    _shakeTree: function (t, kind) {
      t.shake = 1;
      try { global.RoarAudio.sfx('thud'); } catch (e) {}
      if (t.fruit > 0) {
        t.fruit--; var h = t.hung[t.fruit]; if (h) h.visible = false;
        var a = rand(0, TAU), sp = { x: t.x + Math.cos(a) * 2.2, z: t.z + Math.sin(a) * 2.2 };
        this._fruit(kind, sp, groundY(t.x, t.z) + t.h + 0.6);
        this._pop(kind === 'apple' ? '🍎 an apple!' : '🍌 a banana!', '#fff');
        this._quest('shake');
        this._score(2);
        t.regrow = 18;
      }
    },

    _eat: function () {
      var A = this.A, i, f, lists = [this.food, A.eats.poop ? this.poops : []];
      // A generous mouth, and the last step comes to her: food within reach
      // slides over, so nearly there counts as there.
      for (var L = 0; L < 2; L++) for (i = lists[L].length - 1; i >= 0; i--) {
        f = lists[L][i];
        if (f.falling || !A.eats[f.kind]) continue;
        var dx = this.pos.x - f.x, dz = this.pos.z - f.z, d = Math.hypot(dx, dz);
        if (d > 3.4 || (A.fly && Math.abs(this.pos.y - f.y) > 3) || (!A.fly && this.y > 2.4)) continue;
        if (d < 1.9) { this._munch(f, i, lists[L]); if (L === 0) this._respawnLater(f.kind); }
        else { f.x += dx * 0.12; f.z += dz * 0.12; f.g.position.x = f.x; f.g.position.z = f.z; }
      }
    },

    _munch: function (f, i, list) {
      list.splice(i, 1);
      this.scene.remove(f.g);
      var gain = { grass: 10, flower: 14, apple: 18, banana: 18, poop: 20 }[f.kind] || 10;
      this.belly = Math.min(100, this.belly + gain);
      this.chomp = 0.45;
      this._score(f.kind === 'poop' ? 3 : 1);
      this._puff(f.x, f.y + 0.4, f.z, f.kind === 'poop' ? 0x8a5a2b : f.kind === 'apple' ? 0xff6b6b : f.kind === 'banana' ? 0xffe066 : 0x9be36a, 8);
      this._pop(pick(['yum!', 'nom!', 'mmm!', 'tasty!', '+1']), '#9df08a');
      try { global.RoarAudio.sfx('nom'); } catch (e) {}
      this._quest(f.kind === 'poop' ? 'yuck' : f.kind);
      this._render();
    },

    _respawnLater: function (kind) {
      if (kind === 'banana' || this.food.length > 100) return;   // bananas come out of trees
      this._pending = this._pending || [];
      this._pending.push({ kind: kind, t: rand(6, 12) });
    },

    // Everything in the world that moves or fades.
    _things: function (dt) {
      var i, o, T = global.THREE;
      // falling fruit
      for (i = 0; i < this.food.length; i++) {
        o = this.food[i];
        if (o.falling) {
          o.vy -= 22 * dt; o.g.position.y += o.vy * dt;
          if (o.g.position.y <= o.y) {
            if (!o.bounced && o.vy < -3) { o.bounced = true; o.vy = -o.vy * 0.3; o.g.position.y = o.y; this._dust(o.x, o.y - 0.3, o.z, 3); }
            else { o.g.position.y = o.y; o.falling = false; }
          }
          o.g.rotation.y += dt * 4;
        } else if (o.kind === 'apple' || o.kind === 'banana') {
          o.g.rotation.y += dt * 0.8;                                  // an idle spin says "pick me"
        } else {
          o.g.rotation.z = Math.sin(this.time * 1.8 + o.wob) * 0.08;   // grass and flowers sway
          if (o.grow < 1) { o.grow = Math.min(1, o.grow + dt * 2.5); o.g.scale.setScalar(o.grow * (2 - o.grow)); }
        }
      }
      // fresh poop steams; the fly's poop falls to the ground
      for (i = 0; i < this.poops.length; i++) {
        o = this.poops[i];
        if (o.vy != null && o.g.position.y > o.y) { o.vy -= 22 * dt; o.g.position.y = Math.max(o.y, o.g.position.y + o.vy * dt); }
        if (o.fresh > 0) { o.fresh -= dt; if (Math.random() < 0.08) this._wisps(o.x, o.y + 0.5, o.z, 1); }
      }
      // rocks that got knocked
      for (i = 0; i < this.rocks.length; i++) {
        o = this.rocks[i];
        if (Math.abs(o.vx) + Math.abs(o.vz) > 0.05) {
          o.x += o.vx * dt; o.z += o.vz * dt;
          var d = Math.hypot(o.x, o.z); if (d > R - 2) { o.x *= (R - 2) / d; o.z *= (R - 2) / d; o.vx *= -0.4; o.vz *= -0.4; }
          var drag = Math.pow(o.ball ? 0.32 : 0.12, dt); o.vx *= drag; o.vz *= drag;
          o.mesh.rotation.x += o.spin * dt * (o.vz > 0 ? 1 : -1); o.mesh.rotation.z -= o.spin * dt * (o.vx > 0 ? 1 : -1);
          o.mesh.position.set(o.x, groundY(o.x, o.z) + o.s * (o.ball ? 1 : 0.45), o.z);
          // keep the collider with the rock
          for (var k = 0; k < this.obst.length; k++) if (this.obst[k].ref === o) { this.obst[k].x = o.x; this.obst[k].z = o.z; }
        }
      }
      // trees shaking, and regrowing fruit
      for (i = 0; i < this.trees.length; i++) {
        o = this.trees[i];
        if (o.shake > 0) { o.shake -= dt * 1.6; o.canopy.rotation.z = Math.sin(this.time * 34) * 0.09 * o.shake; o.canopy.rotation.x = Math.cos(this.time * 27) * 0.06 * o.shake; }
        else { o.canopy.rotation.z = Math.sin(this.time * 0.7 + i) * 0.015; o.canopy.rotation.x = 0; }
        if (o.fruit < 3) { o.regrow -= dt; if (o.regrow <= 0) { var h = o.hung[o.fruit]; if (h) h.visible = true; o.fruit++; o.regrow = 18; } }
      }
      // respawning grass and flowers
      if (this._pending) for (i = this._pending.length - 1; i >= 0; i--) {
        this._pending[i].t -= dt;
        if (this._pending[i].t <= 0) { var pk = this._pending[i].kind; this._pending.splice(i, 1); if (pk === 'flower') this._flower(this._spot(6, 100)); else if (pk === 'apple') this._fruit('apple', this._spot(6, 90)); else this._grassEat(this._spot(6, 100)); }
      }
      // clouds drift
      for (i = 0; i < this.clouds.length; i++) { o = this.clouds[i]; o.g.position.x += o.v * dt; if (o.g.position.x > 190) o.g.position.x = -190; }
      // butterflies wander between flowers
      for (i = 0; i < this.flies.length; i++) {
        o = this.flies[i]; o.t -= dt;
        if (o.t <= 0) { var f = pick(this.food) || this._spot(6, 80); o.tx = f.x + rand(-2, 2); o.tz = f.z + rand(-2, 2); o.t = rand(3, 7); }
        var ddx = o.tx - o.x, ddz = o.tz - o.z, dl = Math.hypot(ddx, ddz) || 1;
        o.x += ddx / dl * Math.min(dl, 2.2 * dt); o.z += ddz / dl * Math.min(dl, 2.2 * dt);
        var fl = Math.sin(this.time * 22 + o.ph);
        o.wl.rotation.y = fl * 0.9; o.wr.rotation.y = -fl * 0.9;
        o.g.position.set(o.x, groundY(o.x, o.z) + o.y + Math.sin(this.time * 2 + o.ph) * 0.3, o.z);
        o.g.rotation.y = Math.atan2(ddx, ddz);
      }
      // stink wisps and dust bits
      for (i = this.wisps.length - 1; i >= 0; i--) {
        o = this.wisps[i]; o.life -= dt; o.m.position.y += dt * 0.9; o.m.position.x += Math.sin(this.time * 3 + i) * dt * 0.3;
        o.m.material.opacity = Math.max(0, o.life / 1.6) * 0.35; o.m.scale.setScalar(1 + (1.6 - o.life) * 0.6);
        if (o.life <= 0) { this.scene.remove(o.m); this.wisps.splice(i, 1); }
      }
      for (i = this.bits.length - 1; i >= 0; i--) {
        o = this.bits[i]; o.life -= dt; o.vy -= 14 * dt;
        o.m.position.x += o.vx * dt; o.m.position.y += o.vy * dt; o.m.position.z += o.vz * dt;
        var gyb = groundY(o.m.position.x, o.m.position.z); if (o.m.position.y < gyb + 0.05) { o.m.position.y = gyb + 0.05; o.vy = -o.vy * 0.3; o.vx *= 0.6; o.vz *= 0.6; }
        o.m.scale.setScalar(Math.max(0.01, o.life / o.max) * o.s);
        if (o.life <= 0) { this.scene.remove(o.m); this.bits.splice(i, 1); }
      }
      for (i = this.pops.length - 1; i >= 0; i--) {
        o = this.pops[i]; o.t += dt; o.s.position.set(this.pos.x, this.pos.y + 3.2 * this.A.size + o.up + o.t * 1.6, this.pos.z); o.s.material.opacity = Math.max(0, 1 - o.t / 1.3);
        if (o.t > 1.3) { this.scene.remove(o.s); o.s.material.map.dispose(); o.s.material.dispose(); this.pops.splice(i, 1); }
      }
      void T;
    },

    _critterStep: function (dt) {
      var i, c;
      for (i = 0; i < this.critters.length; i++) {
        c = this.critters[i];
        var toP = Math.hypot(this.pos.x - c.x, this.pos.z - c.z);
        /* A charge or a jump sends them leaping. Just walking up does not:
           they stop, look at her and say hello, so they can be met. */
        if (toP < 9 && (this.butt > 0 || this.jumped) && c.flee <= 0) {
          c.flee = 1.6; c.vy = 7; c.spin = 1;
          c.tx = c.x + (c.x - this.pos.x) / (toP || 1) * 14; c.tz = c.z + (c.z - this.pos.z) / (toP || 1) * 14;
          this._score(2); this._pop(c.kind === 'sheep' ? 'BAAA! 🐑' : 'BAWK! 🐔', '#fff');
          try { global.RoarAudio.sfx(c.kind === 'sheep' ? 'birdaww' : 'tick'); } catch (e) {}
        }
        var close = toP < 7 && c.flee <= 0 && (!this.A.fly || this.y < 7);
        c.hi -= dt;
        if (toP < 4.2 && close && c.hi <= 0 && this.zoom <= 0) {
          c.hi = 7; c.vy = 5;
          this._pop(c.kind === 'sheep' ? '💗 baa!' : '💗 cluck!', '#ffd1e6');
          this._puff(c.x, c.g.position.y + 1.6, c.z, 0xff7ab0, 5);
          try { global.RoarAudio.sfx(c.kind === 'sheep' ? 'birdaww' : 'tick'); } catch (e) {}
          if (c.met !== this.serial) { c.met = this.serial; this._quest('hello'); }
        }
        if (c.flee > 0) c.flee -= dt;
        c.wait -= dt;
        var ddx = c.tx - c.x, ddz = c.tz - c.z, dl = Math.hypot(ddx, ddz);
        if (dl < 0.8 || c.wait <= 0) {
          if (c.wait <= 0 && dl < 0.8) { var sp = this._spot(10, 92); c.tx = sp.x; c.tz = sp.z; c.wait = rand(4, 9); }
          else if (dl < 0.8) c.wait = Math.min(c.wait, rand(1, 3));
        }
        var sp2 = close ? 0 : c.speed * (c.flee > 0 ? 2.6 : 1) * (dl < 0.8 ? 0 : 1);
        if (close) c.yaw = angLerp(c.yaw, Math.atan2(this.pos.x - c.x, this.pos.z - c.z), Math.min(1, 5 * dt));
        if (sp2 > 0) {
          var want = Math.atan2(ddx, ddz); c.yaw = angLerp(c.yaw, want, Math.min(1, 4 * dt));
          var nx = c.x + Math.sin(c.yaw) * sp2 * dt, nz = c.z + Math.cos(c.yaw) * sp2 * dt;
          var d0 = Math.hypot(nx, nz); if (d0 > R - 3) { nx *= (R - 3) / d0; nz *= (R - 3) / d0; c.wait = 0; }
          var dp = Math.hypot(nx - POND.x, nz - POND.z); if (dp < POND.r + 1) { nx = POND.x + (nx - POND.x) / dp * (POND.r + 1); nz = POND.z + (nz - POND.z) / dp * (POND.r + 1); c.wait = 0; }
          var db = Math.hypot(nx - BARN.x, nz - BARN.z); if (db < BARN.r + 1) { nx = BARN.x + (nx - BARN.x) / db * (BARN.r + 1); nz = BARN.z + (nz - BARN.z) / db * (BARN.r + 1); c.wait = 0; }
          for (var k = 0; k < this.obst.length; k++) { var o = this.obst[k], ox = nx - o.x, oz = nz - o.z, od = Math.hypot(ox, oz); if (od < o.r + 0.8 && od > 0.001) { nx = o.x + ox / od * (o.r + 0.8); nz = o.z + oz / od * (o.r + 0.8); } }
          c.x = nx; c.z = nz; c.walk += dt * sp2 * 1.4;
        }
        c.vy -= 24 * dt; c.y = Math.max(0, c.y + c.vy * dt); if (c.y === 0) { c.vy = 0; if (c.spin > 0) c.spin = 0; }
        c.g.position.set(c.x, groundY(c.x, c.z) + c.y, c.z);
        c.g.rotation.y = c.yaw; c.g.rotation.z = c.spin ? Math.sin(this.time * 20) * 0.3 : 0;
        for (var L = 0; L < c.legs.length; L++) c.legs[L].rotation.x = Math.sin(c.walk + (L % 2 ? Math.PI : 0)) * (sp2 > 0 ? 0.6 : 0);
        if (c.body && c.kind === 'sheep') c.body.position.y = 1.15 + Math.abs(Math.sin(c.walk)) * (sp2 > 0 ? 0.08 : 0);
        // critters poop too — the fly's dinner
        c.pooped -= dt;
        if (c.pooped <= 0) {
          c.pooped = rand(30, 70);
          this._dropPoop({ x: c.x, z: c.z }, 0.7);
        }
      }
    },

    // The camera is bolted behind her, looking over her back at what is ahead.
    // It eases, so turning feels like turning, but it never has ideas of its
    // own about which way she ought to be facing.
    _camera: function (dt) {
      var A = this.A, T = global.THREE;
      this.camYaw = angLerp(this.camYaw, this.yaw, Math.min(1, 9 * dt));
      var sx = Math.sin(this.camYaw), sz = Math.cos(this.camYaw), far = A.camDist + (this.zoom > 0 ? 2.5 : 0);
      var tx = this.pos.x - sx * far, tz = this.pos.z - sz * far;
      var ty = Math.max(this.pos.y + A.camH, groundY(tx, tz) + 2);          // never under the hill
      if (!this.camPos) { this.camPos = new T.Vector3(tx, ty, tz); this.camLook = this.pos.y; }
      var k = Math.min(1, 9 * dt);
      this.camPos.x = lerp(this.camPos.x, tx, k); this.camPos.y = lerp(this.camPos.y, ty, k); this.camPos.z = lerp(this.camPos.z, tz, k);
      this.camLook = lerp(this.camLook, this.pos.y, k);
      var sh = this.shake > 0 ? this.shake * 0.35 : 0;
      this.camera.position.set(this.camPos.x + rand(-sh, sh), this.camPos.y + rand(-sh, sh), this.camPos.z + rand(-sh, sh));
      this.camera.lookAt(this.pos.x + sx * 5, this.camLook + 0.6, this.pos.z + sz * 5);
      // the sun (and its shadow box) tracks you so shadows stay crisp nearby
      this.sun.position.set(this.pos.x + 38, 62, this.pos.z + 24);
      this.sun.target.position.set(this.pos.x, this.pos.y, this.pos.z);
      this.sky.position.set(this.camera.position.x, 0, this.camera.position.z);
    },

    /* ── animating the animal ──────────────────────────────────── */

    _placePlayer: function () {
      var P = this.player; if (!P) return;
      P.g.position.set(this.pos.x, this.pos.y, this.pos.z);
      P.g.rotation.y = this.yaw;
    },

    _draw: function (dt) {
      if (!this.scene) return;
      var P = this.player, A = this.A, t = this.time, i;
      var moving = this.moving;
      var w = this.walk, amp = moving ? 0.6 : 0;
      P.g.position.set(this.pos.x, this.pos.y, this.pos.z);
      P.g.rotation.y = this.yaw;
      var squat = this.pooped > 0 ? Math.sin(Math.min(1, this.pooped / 0.55) * Math.PI) * 0.35 : 0;
      var lean = this.butt > 0 ? 0.35 : 0;
      var roll = clamp(this.vs * 0.012 - this.vt * 0.05, -0.2, 0.2);     // leans into a side-step and a turn
      P.g.rotation.x = lean; P.g.rotation.z = roll;
      if (this.kind === 'goat') {
        for (i = 0; i < 4; i++) P.legs[i].rotation.x = Math.sin(w * 2.2 + (i === 0 || i === 3 ? 0 : Math.PI)) * amp;
        P.body.position.y = 1.2 - squat + (moving ? Math.abs(Math.sin(w * 2.2)) * 0.08 : Math.sin(t * 2) * 0.02);
        P.head.rotation.x = (this.chomp > 0 ? 0.7 : 0) + (this.butt > 0 ? 0.9 : Math.sin(t * 1.3) * 0.05) + (moving ? Math.sin(w * 2.2) * 0.06 : 0);
        P.tail.rotation.z = Math.sin(t * 9) * 0.5;
      } else if (this.kind === 'unicorn') {
        var up = this.y > 0.3, zz = this.zoom > 0;
        for (i = 0; i < 4; i++) P.legs[i].rotation.x = up ? (i < 2 ? -0.95 : 0.95) : Math.sin(w * 2 + (i === 0 || i === 3 ? 0 : Math.PI)) * amp * (zz ? 1.5 : 1);
        P.body.position.y = 1.55 - squat + (moving ? Math.abs(Math.sin(w * 2)) * 0.09 : Math.sin(t * 2) * 0.02);
        P.head.rotation.x = (this.chomp > 0 ? 0.75 : 0) + Math.sin(t * 1.2) * 0.05 + (moving ? Math.sin(w * 2) * 0.07 : 0);
        P.g.rotation.x = up ? clamp(-this.vy * 0.035, -0.3, 0.3) : 0;
        P.horn.scale.setScalar(zz ? 1.15 + Math.sin(t * 30) * 0.12 : 1);
        for (i = 0; i < P.tailBits.length; i++) {
          var u = i / 5; P.tailBits[i].position.set(Math.sin(t * 3 + u * 3) * 0.3 * u, 2.0 - u * u * (moving ? 0.5 : 1.2), -1.25 - u * (moving ? 1.1 : 0.55));
        }
      } else if (this.kind === 'monkey') {
        var air = this.y > 0.05;
        for (i = 0; i < 2; i++) { P.legs[i].rotation.x = air ? -0.8 : Math.sin(w * 2.4 + i * Math.PI) * amp; P.arms[i].rotation.x = air ? -2.4 : Math.sin(w * 2.4 + i * Math.PI + Math.PI) * amp; }
        P.body.position.y = 1.35 - squat + (moving ? Math.abs(Math.sin(w * 2.4)) * 0.1 : Math.sin(t * 2) * 0.03);
        P.g.rotation.x = lean + (moving ? 0.18 : 0) + (air ? -0.15 : 0);
        P.head.rotation.x = this.chomp > 0 ? 0.5 : Math.sin(t * 1.1) * 0.05;
        P.head.rotation.y = this.chomp > 0 ? 0 : Math.sin(t * 0.7) * 0.25;
        for (i = 0; i < P.tailBits.length; i++) {
          var k = i / P.tailBits.length, b = P.tailBits[i];
          b.position.set(Math.sin(t * 3 + k * 4) * 0.25 * k, 1.2 + k * 1.3 + Math.sin(k * 3) * 0.2, -0.55 - k * 0.9 + Math.cos(k * 2.6) * 0.3);
        }
      } else {
        for (i = 0; i < 2; i++) P.wings[i].g.rotation.z = P.wings[i].dir * (0.35 + Math.sin(t * 60) * 0.7);
        P.g.rotation.x = (this.held.up ? -0.3 : this.held.down ? 0.3 : 0) + (moving ? 0.25 : 0) + Math.sin(t * 2.5) * 0.05;
        P.g.rotation.z = roll * 2;
        P.body.position.y = Math.sin(t * 6) * 0.06;
      }
      // water shimmer and grass wind: the cheapest things that make it feel alive
      if (this.water) this.water.material.opacity = 0.74 + Math.sin(t * 1.7) * 0.05;
      if (this.grassA) { var gw = Math.sin(t * 1.2) * 0.02; this.grassA.rotation.z = gw; this.grassB.rotation.z = -gw; }

      this.renderer.render(this.scene, this.camera);
      void dt;
    },

    /* ── little effects ────────────────────────────────────────── */

    _puff: function (x, y, z, color, n) {
      var T = global.THREE;
      for (var i = 0; i < n; i++) {
        var m = new T.Mesh(new T.SphereGeometry(0.13, 5, 4), new T.MeshBasicMaterial({ color: color }));
        m.material._own = true;
        m.position.set(x, y, z);
        var a = rand(0, TAU), v = rand(1.5, 4.5);
        this.scene.add(m);
        this.bits.push({ m: m, vx: Math.cos(a) * v, vy: rand(2, 6), vz: Math.sin(a) * v, life: rand(0.5, 0.9), max: 0.9, s: rand(0.8, 1.6) });
      }
    },
    _dust: function (x, y, z, n) { this._puff(x, y + 0.2, z, 0xd9c9a0, n); },
    _wisps: function (x, y, z, n) {
      var T = global.THREE;
      n = n || 3;
      for (var i = 0; i < n; i++) {
        var m = new T.Mesh(new T.SphereGeometry(0.22, 6, 5), M.wisp.clone()); m.material._own = true;
        m.position.set(x + rand(-0.3, 0.3), y, z + rand(-0.3, 0.3)); m.scale.y = 1.6;
        this.scene.add(m); this.wisps.push({ m: m, life: 1.6 });
      }
    },

    // Floating words over the animal ("yum!", "💩!", "+1"), as sprites drawn on a canvas.
    _pop: function (text, color) {
      var T = global.THREE, cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
      var c = cv.getContext('2d');
      c.font = '900 64px system-ui, -apple-system, Segoe UI, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 12; c.strokeStyle = 'rgba(0,0,0,.55)'; c.strokeText(text, 256, 64);
      c.fillStyle = color || '#fff'; c.fillText(text, 256, 64);
      var tex = new T.CanvasTexture(cv);
      var s = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false, fog: false }));
      s.scale.set(6 * this.A.size + 2, 1.5 * this.A.size + 0.5, 1);
      s.position.set(this.pos.x, this.pos.y + 3.2 * this.A.size, this.pos.z);
      this.scene.add(s);
      // they ride along with her, and a second one goes above the first
      var last = this.pops[this.pops.length - 1];
      this.pops.push({ s: s, t: 0, up: last && last.t < 0.7 ? last.up + 1.5 : 0 });
      if (this.pops.length > 5) { var old = this.pops.shift(); this.scene.remove(old.s); old.s.material.map.dispose(); old.s.material.dispose(); }
    },

    // A speckled green tile, repeated over the meadow, so the ground has grain
    // up close instead of reading as one flat colour.
    _groundTex: function () {
      var T = global.THREE, cv = document.createElement('canvas'); cv.width = cv.height = 256;
      var c = cv.getContext('2d');
      c.fillStyle = '#7fb85a'; c.fillRect(0, 0, 256, 256);
      for (var i = 0; i < 9000; i++) {
        var g = 150 + Math.random() * 90, r = 90 + Math.random() * 60;
        c.fillStyle = 'rgba(' + (r | 0) + ',' + (g | 0) + ',' + (50 + Math.random() * 40 | 0) + ',' + (0.35 + Math.random() * 0.5) + ')';
        var x = Math.random() * 256, y = Math.random() * 256;
        c.fillRect(x, y, 1 + Math.random() * 2, 2 + Math.random() * 5);
      }
      var tex = new T.CanvasTexture(cv);
      tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(64, 64);
      if ('colorSpace' in tex) tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = 4;
      return tex;
    },

    _radialTex: function (inner, outer) {
      var T = global.THREE, cv = document.createElement('canvas'); cv.width = cv.height = 128;
      var c = cv.getContext('2d'), g = c.createRadialGradient(64, 64, 4, 64, 64, 64);
      g.addColorStop(0, inner); g.addColorStop(1, outer); c.fillStyle = g; c.fillRect(0, 0, 128, 128);
      return new T.CanvasTexture(cv);
    },

    /* ── score, quests, HUD ────────────────────────────────────── */

    _score: function (n) {
      this.score += n;
      if (this.score > this.best) { this.best = this.score; this.newBest = true; save(SAVED, String(this.best)); }
      this._render();
    },

    /* ── quests ────────────────────────────────────────────────── */

    _say: function (key) { try { global.Say.line(key, LINES[key]); } catch (e) {} },

    // She can ask to hear it again as often as she likes.
    sayQuest: function () { if (this.running && this.quest && this.rest <= 0) this._say('aw-' + this.quest.id); },

    _startQuest: function () {
      var sets = QUESTS[this.kind], set = sets[this.set % sets.length];
      if (this.step >= 3) this.step = 0;
      this.quest = Q[set[this.step]];
      this.qn = 0; this.serial++; this.rest = 0; this.target = null; this.guideT = 0;
      this._props();
      this._say('aw-' + this.quest.id);
      this._render();
    },

    // Put out whatever the quest needs, somewhere she is already looking.
    _props: function () {
      var i, sp, self = this, key = this.quest.key;
      this.stars.concat(this.hoops).forEach(function (o) { self.scene.remove(o.g); });
      this.stars = []; this.hoops = [];
      if (key === 'star') for (i = 0; i < 3; i++) {
        sp = this._ahead(11 + i * 9, 0.5);
        this._star(sp, groundY(sp.x, sp.z) + (this.kind === 'monkey' ? 4.1 : this.A.fly ? 4 + i * 2 : 1.7));
      }
      if (key === 'hoop') for (i = 0; i < 3; i++) {
        sp = this._ahead(15 + i * 14, 0.35);
        this._hoop(sp, groundY(sp.x, sp.z) + (this.A.fly ? 5 + i * 3 : 2.3));
      }
      if (key === 'chick') this._lostChick(this._ahead(20, 1.2));
      if (key === 'ball') this._newBall();
      if (key === 'paint') this.critters.forEach(function (c) { c.painted = false; });
      // Something to eat within a few steps, rather than a trek to find the first.
      var food = { flower: 'flower', apple: 'apple' }[key];
      if (food) for (i = 0; i < 2; i++) { sp = this._ahead(10 + i * 9, 0.4); if (food === 'flower') this._flower(sp, 0.01); else this._fruit('apple', sp); }
      if (key === 'yuck') for (i = 0; i < 2; i++) this._dropPoop(this._ahead(10 + i * 9, 0.4), 1);
    },

    // A clear spot about this far off, as near straight ahead as there is one.
    _ahead: function (dist, spread) {
      for (var k = 0; k < 60; k++) {
        var a = this.yaw + rand(-1, 1) * (spread + k * 0.06), x = this.pos.x + Math.sin(a) * dist, z = this.pos.z + Math.cos(a) * dist, ok = Math.hypot(x, z) < R - 7;
        if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 3 || Math.hypot(x - BARN.x, z - BARN.z) < BARN.r + 4) ok = false;
        for (var i = 0; ok && i < this.obst.length; i++) if (Math.hypot(x - this.obst[i].x, z - this.obst[i].z) < this.obst[i].r + 2.6) ok = false;
        if (ok) return { x: x, z: z };
      }
      return this._spot(6, 60);
    },

    _star: function (sp, y) {
      var T = global.THREE, sh = new T.Shape(), i;
      for (i = 0; i < 10; i++) {
        var a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? 0.42 : 0.95;
        if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      var geo = new T.ExtrudeGeometry(sh, { depth: 0.25, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1 });
      geo.translate(0, 0, -0.125);
      var g = new T.Mesh(geo, mats().gold);
      g.position.set(sp.x, y, sp.z); this.scene.add(g);
      this.stars.push({ g: g, x: sp.x, z: sp.z, y: y });
    },

    _hoop: function (sp, y) {
      var T = global.THREE, m = mats(), g = new T.Group();
      for (var i = 0; i < 4; i++) g.add(new T.Mesh(new T.TorusGeometry(2.9 + i * 0.24, 0.13, 6, 30), m.rainbow[[4, 3, 2, 0][i]]));
      g.position.set(sp.x, y, sp.z);
      g.rotation.y = Math.atan2(sp.x - this.pos.x, sp.z - this.pos.z);      // facing her
      this.scene.add(g);
      this.hoops.push({ g: g, x: sp.x, z: sp.z, y: y });
    },

    _lostChick: function (sp) {
      var T = global.THREE, m = mats(), g = new T.Group();
      if (this.chick) this.scene.remove(this.chick.g);
      function ball(r, mat, x, y, z) { var o = new T.Mesh(new T.SphereGeometry(r, 10, 8), mat); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; }
      ball(0.5, m.banana, 0, 0.55, 0); ball(0.34, m.banana, 0, 1.15, 0.2);
      ball(0.06, m.eye, -0.15, 1.22, 0.49); ball(0.06, m.eye, 0.15, 1.22, 0.49);
      var beak = new T.Mesh(new T.ConeGeometry(0.1, 0.25, 6), m.orange); beak.rotation.x = Math.PI / 2; beak.position.set(0, 1.1, 0.6); g.add(beak);
      this.scene.add(g);
      this.chick = { g: g, x: sp.x, z: sp.z, yaw: 0, following: false, home: false, t: 0 };
    },

    // A big beach ball, near enough to the pond to be got into it.
    _newBall: function () {
      var T = global.THREE, m = mats(), a, x = 0, z = 0, b = this.ball, k, self = this;
      var toward = Math.atan2(this.pos.x - POND.x, this.pos.z - POND.z);
      for (k = 0; k < 40; k++) {
        a = toward + rand(-0.4, 0.4) + rand(-1, 1) * k * 0.05; x = POND.x + Math.sin(a) * 27; z = POND.z + Math.cos(a) * 27;
        if (Math.hypot(x, z) < R - 8 && !self.obst.some(function (o) { return Math.hypot(o.x - x, o.z - z) < o.r + 3; })) break;
      }
      if (!b) {
        var g = new T.Group(), s = 1.25;
        for (k = 0; k < 6; k++) { var w = new T.Mesh(new T.SphereGeometry(s, 6, 14, k * TAU / 6, TAU / 6), k % 2 ? m.white : m.rainbow[k]); w.castShadow = true; g.add(w); }
        this.scene.add(g);
        b = this.ball = { mesh: g, s: s, ball: true };
        this.rocks.push(b);
        this.obst.push({ r: s, kind: 'rock', ref: b });
      }
      b.x = x; b.z = z; b.vx = b.vz = b.spin = 0; b.sunk = 0; b.mesh.visible = true;
      b.mesh.position.set(x, groundY(x, z) + b.s, z);
      for (k = 0; k < this.obst.length; k++) if (this.obst[k].ref === b) { this.obst[k].x = x; this.obst[k].z = z; }
    },

    _questStep: function (dt) {
      var i, o, d, p = this.pos;
      // a breath between one quest and the next, to enjoy having done it
      if (this.rest > 0) { this.rest -= dt; if (this.rest <= 0) this._startQuest(); }

      for (i = this.stars.length - 1; i >= 0; i--) {
        o = this.stars[i];
        o.g.rotation.y += dt * 2.4; o.g.position.y = o.y + Math.sin(this.time * 3 + i) * 0.2;
        if (Math.hypot(o.x - p.x, o.z - p.z) < 2.7 && (this.kind !== 'monkey' || this.y > 0.7) && (!this.A.fly || Math.abs(p.y - o.y) < 3.2)) {
          this.scene.remove(o.g); this.stars.splice(i, 1);
          this._puff(o.x, o.y, o.z, 0xffd24c, 14); this._score(3); this._pop('⭐', '#ffd24c');
          try { global.RoarAudio.sfx('gold'); } catch (e) {}
          this._quest('star');
        }
      }
      for (i = this.hoops.length - 1; i >= 0; i--) {
        o = this.hoops[i];
        o.g.scale.setScalar(1 + Math.sin(this.time * 4 + i) * 0.04);
        if (Math.hypot(o.x - p.x, o.z - p.z) < 2.6 && Math.abs(p.y + 1 - o.y) < 4) {
          this.scene.remove(o.g); this.hoops.splice(i, 1);
          for (d = 0; d < 6; d++) this._puff(o.x, o.y, o.z, RAINBOW[d], 4);
          this._score(3); this._pop('🌈 WHEEE!', '#ffd1f5');
          try { global.RoarAudio.sfx('sparkle'); } catch (e) {}
          this._quest('hoop');
        }
      }
      if (this.chick) this._chickStep(dt);
      o = this.ball;
      if (o && o.mesh.visible) {
        if (!o.sunk && Math.hypot(o.x - POND.x, o.z - POND.z) < POND.r - 1) {
          o.sunk = this.time; this._puff(o.x, 0, o.z, 0x9fdcff, 20); this._pop('💦 GOAL!', '#bfeaff'); this._score(5);
          try { global.RoarAudio.sfx('puff'); global.RoarAudio.sfx('win'); } catch (e) {}
          this._quest('ball');
        }
        if (o.sunk) { o.mesh.position.y = 0.4 + Math.sin(this.time * 2) * 0.12; o.vx *= 0.94; o.vz *= 0.94; }
      }
      this._ribbonStep(dt);
      this._guide(dt);
    },

    // The chick stands and cheeps until she comes, then hops along behind.
    _chickStep: function (dt) {
      var c = this.chick, dx = this.pos.x - c.x, dz = this.pos.z - c.z, d = Math.hypot(dx, dz), hop = 0;
      c.t += dt;
      if (!c.following && !c.home && d < 4) { c.following = true; this._pop('🐥 cheep!', '#ffe14d'); try { global.RoarAudio.sfx('spawn'); } catch (e) {} }
      if (c.following && Math.hypot(this.pos.x - BARN.x, this.pos.z - BARN.z) < BARN.r + 5) {
        c.following = false; c.home = true;
        this._puff(c.x, groundY(c.x, c.z) + 1, c.z, 0xffe14d, 14); this._score(5);
        this._quest('chick');
      }
      if (c.following && d > 2.6) {
        var v = Math.min(d * 2.2, 20) * dt; c.x += dx / d * v; c.z += dz / d * v; hop = 1;
      }
      if (d < 14) c.yaw = angLerp(c.yaw, Math.atan2(dx, dz), Math.min(1, 8 * dt));
      c.g.position.set(c.x, groundY(c.x, c.z) + Math.abs(Math.sin(c.t * (hop ? 13 : 5))) * (hop ? 0.5 : 0.22), c.z);
      c.g.rotation.y = c.yaw;
    },

    /* ── showing her where ─────────────────────────────────────── */

    // The nearest thing that would move the quest on, or null when the answer
    // is a button and not a place.
    _find: function () {
      var q = this.quest, self = this;
      if (!q || this.rest > 0) return null;
      function near(list, ok) {
        var best = null, bd = 1e9;
        for (var i = 0; i < list.length; i++) {
          if (ok && !ok(list[i])) continue;
          var d = Math.hypot(list[i].x - self.pos.x, list[i].z - self.pos.z);
          if (d < bd) { bd = d; best = list[i]; }
        }
        return best;
      }
      function laden(t) { return t.fruit > 0; }
      switch (q.key) {
        case 'flower': return near(this.food, function (f) { return f.kind === 'flower'; });
        case 'apple':  return near(this.food, function (f) { return f.kind === 'apple'; }) || near(this.trees, laden);
        case 'banana': return near(this.food, function (f) { return f.kind === 'banana'; }) || near(this.trees, laden);
        case 'shake':  return near(this.trees, laden);
        case 'rock':   return near(this.rocks, function (r) { return !r.ball && Math.abs(r.vx) + Math.abs(r.vz) < 1; });
        case 'star':   return near(this.stars);
        case 'hoop':   return near(this.hoops);
        case 'yuck':   return near(this.poops);
        case 'hello':  return near(this.critters, function (c) { return c.met !== self.serial; });
        case 'paint':  return near(this.critters, function (c) { return !c.painted; });
        case 'splash': return POND;
        case 'chick':  return this.chick && !this.chick.following ? this.chick : BARN;
        case 'ball':   return this.ball;
      }
      return null;
    },

    _beacon: function () {
      var T = global.THREE, g = new T.Group();
      function glow(o) { return new T.MeshBasicMaterial({ color: 0xffe14d, transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide, fog: false }); }
      var beam = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 60, 18, 1, true), glow(0.2)); beam.position.y = 30;
      var arrow = new T.Mesh(new T.ConeGeometry(0.9, 1.7, 4), new T.MeshBasicMaterial({ color: 0xffd21f, fog: false })); arrow.rotation.x = Math.PI;
      g.add(beam, arrow); g.visible = false;
      this.scene.add(g);
      this.beam = { g: g, beam: beam, arrow: arrow };
    },

    _guide: function (dt) {
      this.guideT -= dt;
      if (this.guideT <= 0) { this.guideT = 0.25; this.target = this._find(); this._hints(); }
      var t = this.target, b = this.beam;
      b.g.visible = !!t;
      if (!t) return;
      var d = Math.hypot(t.x - this.pos.x, t.z - this.pos.z), tall = t.canopy ? 9 : t === BARN ? 13 : t.y != null && this.quest.key !== 'flower' && (this.stars.length || this.hoops.length) ? t.y - groundY(t.x, t.z) + 4 : 4;
      b.g.position.set(t.x, groundY(t.x, t.z), t.z);
      b.beam.material.opacity = 0.16 + Math.sin(this.time * 4) * 0.05;
      b.beam.scale.x = b.beam.scale.z = t.r > 5 ? 3 : 1;
      b.arrow.position.y = tall + Math.sin(this.time * 5) * 0.5; b.arrow.rotation.y = this.time * 2;
      b.arrow.scale.setScalar(clamp(d / 18, 1, 3));                         // as big far off as it is close to
    },

    // Light up the button that would help: the turn that faces her towards it,
    // or the trick, once she is somewhere the trick would work.
    _hints: function () {
      var t = this.target, q = this.quest, b = this.el.buttons || {}, want = null, turn = null, i;
      if (q && this.rest <= 0) {
        if (t) {
          var dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz);
          var off = ((Math.atan2(dx, dz) - this.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
          if (Math.abs(off) > 0.5 && d > 5) turn = off > 0 ? 'tl' : 'tr';
          if (q.do && d < (q.do === 'jump' ? 4.5 : 13) && !turn) want = q.do;
          if (q.key === 'banana' && t.kind === 'banana') want = null;
          if (q.key === 'hoop' && this.A.fly && d < 26) { var up = t.y - this.pos.y; want = up > 2.5 ? 'up' : up < -2.5 ? 'down' : null; }
        } else want = q.do || null;
        if (q.key === 'bloom') want = 'zoom';
      }
      for (var k in b) if (b[k]) b[k].classList.toggle('is-ready', k === want);
      var cells = this.el.pad ? this.el.pad.querySelectorAll('[data-mv]') : [];
      for (i = 0; i < cells.length; i++) cells[i].classList.toggle('is-hint', cells[i].getAttribute('data-mv') === turn);
      this.hint = want || turn;
    },

    /* ── the unicorn's rainbow ─────────────────────────────────── */

    // Forty-eight strips, made once and used over and over. Six colours to a
    // strip painted into the one mesh, so a whole rainbow is 48 things to draw
    // and not 288.
    _trail: function () {
      this.ribbon = []; this.ribbonAt = 0;
      if (this.kind !== 'unicorn') return;
      var T = global.THREE, geo = new T.PlaneGeometry(2.1, 1.3, 6, 1).toNonIndexed(), col = [], i, c = new T.Color();
      geo.rotateX(-Math.PI / 2);
      for (i = 0; i < geo.attributes.position.count; i++) { c.set(RAINBOW[(i / 6) | 0]); col.push(c.r, c.g, c.b); }
      geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      for (i = 0; i < 48; i++) {
        var g = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, side: T.DoubleSide, depthWrite: false }));
        g.visible = false; this.scene.add(g); this.ribbon.push({ g: g, life: 0 });
      }
    },
    _ribbon: function () {
      var r = this.ribbon[this.ribbonAt++ % this.ribbon.length]; if (!r) return;
      r.life = 1; r.g.visible = true;
      r.g.position.set(this.pos.x - Math.sin(this.yaw) * 2, this.pos.y + 1.3, this.pos.z - Math.cos(this.yaw) * 2);
      r.g.rotation.set(clamp(-this.vy * 0.05, -0.5, 0.5), this.yaw, 0);
    },
    _ribbonStep: function (dt) {
      for (var i = 0; i < this.ribbon.length; i++) {
        var r = this.ribbon[i]; if (r.life <= 0) continue;
        r.life -= dt * 0.9;
        if (r.life <= 0) { r.g.visible = false; continue; }
        r.g.scale.x = 0.4 + r.life * 0.6;
        r.g.material.opacity = Math.min(1, r.life * 1.6);
      }
    },

    /* ── hats ──────────────────────────────────────────────────── */

    // Puts the latest prize on. Each animal says where its head and eyes are.
    _wear: function () {
      var won = parseInt(saved(HATKEY, '0'), 10) || 0, P = this.player;
      if (P.hat) { P.head.remove(P.hat); P.hat.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); P.hat = null; }
      if (won <= 0 || !P.head) return;
      var T = global.THREE, m = mats(), id = HATS[(won - 1) % HATS.length].id, g = new T.Group(), i, a;
      function add(geo, mat, x, y, z) { var o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; }
      if (id === 'party') {
        add(new T.ConeGeometry(0.34, 0.9, 14), m.rainbow[5], 0, 0.42, 0);
        for (i = 0; i < 6; i++) { a = i * 2.4; add(new T.SphereGeometry(0.06, 6, 5), m.rainbow[2], Math.cos(a) * (0.29 - i * 0.04), 0.1 + i * 0.12, Math.sin(a) * (0.29 - i * 0.04)); }
        add(new T.SphereGeometry(0.13, 8, 6), m.rainbow[2], 0, 0.9, 0);
      } else if (id === 'shades') {
        for (i = -1; i < 2; i += 2) { add(new T.SphereGeometry(0.2, 12, 8), m.eye, i * 0.23, 0, 0.02).scale.set(1, 0.8, 0.35); add(new T.BoxGeometry(0.04, 0.05, 0.6), m.eye, i * 0.44, 0.03, -0.28); }
        add(new T.BoxGeometry(0.2, 0.05, 0.05), m.gold, 0, 0.05, 0.06);
      } else if (id === 'flowers') {
        add(new T.TorusGeometry(0.4, 0.06, 6, 20), m.leaf2, 0, 0.02, 0).rotation.x = Math.PI / 2;
        for (i = 0; i < 9; i++) { a = i * TAU / 9; add(new T.SphereGeometry(0.13, 8, 6), m.rainbow[i % 6], Math.cos(a) * 0.4, 0.06, Math.sin(a) * 0.4); }
      } else if (id === 'top') {
        add(new T.CylinderGeometry(0.58, 0.58, 0.07, 20), m.black, 0, 0.02, 0); add(new T.CylinderGeometry(0.38, 0.34, 0.75, 18), m.black, 0, 0.42, 0);
        add(new T.CylinderGeometry(0.365, 0.355, 0.14, 18), m.red, 0, 0.15, 0);
      } else {
        add(new T.CylinderGeometry(0.42, 0.38, 0.28, 16, 1, false), m.gold, 0, 0.12, 0);
        for (i = 0; i < 7; i++) { a = i * TAU / 7; add(new T.ConeGeometry(0.11, 0.34, 4), m.gold, Math.cos(a) * 0.36, 0.4, Math.sin(a) * 0.36); add(new T.SphereGeometry(0.065, 6, 5), m.rainbow[i % 6], Math.cos(a) * 0.41, 0.14, Math.sin(a) * 0.41); }
      }
      var at = id === 'shades' ? this.A.eyes : this.A.hat;
      g.position.set(at[0], at[1], at[2]); g.scale.setScalar(at[3]);
      P.head.add(g); P.hat = g;
    },

    /* ── moving the quest on ───────────────────────────────────── */

    _quest: function (key) {
      var q = this.quest;
      if (!q || this.rest > 0 || q.key !== key) return;
      this.qn++; this.guideT = 0;
      if (this.qn >= q.n) {
        this.qdone++; this.step++;
        this._score(10);
        if (this.step >= 3) this._party();
        else {
          this.rest = 2.4;
          this._pop('⭐ YOU DID IT!', '#ffd24c'); this._say('aw-done');
          try { global.RoarAudio.sfx('win'); } catch (e) {}
        }
      } else try { global.RoarAudio.sfx('grab'); } catch (e) {}
      this._render();
    },

    // Three quests: everybody jumps, and there is something new to wear.
    _party: function () {
      var self = this, won = (parseInt(saved(HATKEY, '0'), 10) || 0) + 1, hat = HATS[(won - 1) % HATS.length];
      save(HATKEY, String(won));
      this.rest = 5; this.set++;
      this._wear();
      this._pop(hat.icon + ' PARTY! ' + hat.icon, '#ffd24c');
      this.critters.forEach(function (c) { c.vy = rand(6, 11); c.spin = 1; });
      for (var i = 0; i < 6; i++) this._puff(this.pos.x, this.pos.y + 2.5, this.pos.z, RAINBOW[i], 6);
      try { global.RoarAudio.sfx('spellwin'); } catch (e) {}
      try { global.Say.line(['aw-party', 'aw-hat-' + hat.id], LINES['aw-party'] + ' ' + hat.say); } catch (e) {}
      // Confetti falls until it is told to stop, so tell it.
      this._partying = true;
      try { global.Confetti.start(['#ffd24c', '#9df08a', '#7ec6ff', '#ff7ab0']); } catch (e) {}
      clearTimeout(this._confT);
      this._confT = setTimeout(function () { self._partying = false; try { global.Confetti.stop(); } catch (e) {} }, 4200);
      this.partyHat = hat;
      this.step = 3;                        // all three stars lit while it lasts
    },

    _render: function () {
      var e = this.el, q = this.quest, i, dots = '';
      if (e.score) e.score.textContent = this.score;
      if (e.best) e.best.textContent = '★ ' + this.best;
      if (e.quest && q) {
        var party = this.rest > 0 && this.step >= 3, done = this.rest > 0;
        e.quest.classList.toggle('is-done', done);
        if (e.qIcon) e.qIcon.textContent = party ? this.partyHat.icon : q.icon;
        if (e.qText) e.qText.textContent = party ? 'PARTY!' : done ? 'You did it!' : q.text;
        for (i = 0; i < q.n; i++) dots += '<i class="' + (i < this.qn ? 'is-on' : '') + '"></i>';
        if (e.qDots) e.qDots.innerHTML = party ? '' : dots;
        if (e.qStars) for (i = 0; i < e.qStars.children.length; i++) e.qStars.children[i].classList.toggle('is-on', i < this.step);
      }
      var b = (e.buttons || {}).poop;
      if (b) b.style.setProperty('--full', clamp(this.belly, 0, 100) + '%');
    }
  };


  global.AnimalSim = AnimalSim;
})(window);
