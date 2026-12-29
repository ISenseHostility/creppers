/*
 * Creppers: a tiny pixel-art engine shared by every branding page (the same one Pingot, Improved Slimes and Sleep in
 * Darkness use, with its own palette and sprites).
 *
 * Art is drawn on small canvases (1 canvas pixel = 1 art pixel) and scaled up
 * with nearest-neighbour sampling, so every output image stays crisp.
 * Everything is deterministic: random scenery uses a seeded generator.
 */
(function (global) {
  'use strict';

  // ---------------------------------------------------------------- palette
  const C = {
    ink: '#0f2417',        // outlines

    // A sunny day, from high up to the horizon.
    k0: '#2a6fb0',
    k1: '#3b8bcb',
    k2: '#5aa9e0',
    k3: '#86c8ee',
    k4: '#b8e4f6',
    k5: '#e2f6f8',
    kDark: '#1f5688',

    white: '#ffffff',
    cream: '#f7ffe9',
    creamDim: '#cfe8c4',
    creamDark: '#8fb08a',

    // Crepper green, from the texture.
    g0: '#17451d',
    g1: '#226b27',
    g2: '#2f9130',
    g3: '#45b83b',
    g4: '#68d855',
    g5: '#98ea84',
    g6: '#d2f7c4',

    // The meadow.
    grass: '#6cbf45',
    grassLight: '#9fe06a',
    grassDark: '#4b9a3a',
    grassDeep: '#34783a',
    dirt: '#8f6340',
    dirtDark: '#6e4a32',
    dirtLight: '#a97b52',
    hillFar: '#7fc3b8',
    hillFarLight: '#9ad6c4',
    hill: '#58a86a',
    hillLight: '#76c077',

    // TNT, and what happens to it.
    red: '#e2482f',
    redLight: '#ff8264',
    redDark: '#a82d25',
    redDeep: '#6f1b1d',
    flame: '#ff8a2b',
    flameHot: '#ffcb4d',
    flameCore: '#fff4c8',
    ember: '#e24a2e',

    gold: '#ffd24a',
    goldLight: '#fff0a8',
    goldDark: '#d9962a',
    pink: '#ff9ec4',
    pinkDark: '#d9669a',

    s3: '#5c6670',
    s4: '#7d8992',
    s5: '#a4b0b8',
    s6: '#d3dde2',
    wood: '#9a6a40',
    woodLight: '#c4925c',
    woodDark: '#65432e',
  };

  // ----------------------------------------------------------------- random
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------------------------------------------------------------- canvas
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return c;
  }

  function px(ctx, x, y, color) {
    if (!color) return;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 1, 1);
  }

  function rect(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  /** Nearest-neighbour upscale of an art canvas into a new canvas. */
  function scaled(src, s) {
    const c = canvas(src.width * s, src.height * s);
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(src, 0, 0, c.width, c.height);
    return c;
  }

  /** Shades a hex colour by factor `f` (below 1 darkens, above 1 lightens). */
  function shade(hex, f) {
    return '#' + [0, 2, 4].map((i) => Math.max(0, Math.min(255,
      Math.round(parseInt(hex.slice(1 + i, 3 + i), 16) * f))).toString(16).padStart(2, '0')).join('');
  }

  /** Mixes two hex colours: 0 gives `a`, 1 gives `b`. */
  function mix(a, b, t) {
    return '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)
      .toString(16).padStart(2, '0')).join('');
  }

  // ------------------------------------------------------------- dithering
  const BAYER4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];

  /** Picks between two colours using an ordered dither (t in 0..1). */
  function dither(x, y, t, a, b) {
    return (BAYER4[y & 3][x & 3] + 0.5) / 16 < t ? b : a;
  }

  /** Vertical gradient through `stops` (array of colours) with ordered dithering. */
  function vGradient(ctx, x0, y0, w, h, stops) {
    const n = stops.length - 1;
    for (let y = 0; y < h; y++) {
      const f = (y / Math.max(1, h - 1)) * n;
      const i = Math.min(n - 1, Math.floor(f));
      const t = f - i;
      for (let x = 0; x < w; x++) {
        px(ctx, x0 + x, y0 + y, dither(x0 + x, y0 + y, t, stops[i], stops[i + 1]));
      }
    }
  }

  /** Soft circular glow made of dithered rings, drawn only where `mask` allows. */
  function glow(ctx, cx, cy, radius, colors, mask, squash = 1) {
    const n = colors.length;
    for (let y = Math.floor(cy - radius); y <= cy + radius; y++) {
      for (let x = Math.floor(cx - radius); x <= cx + radius; x++) {
        if (mask && !mask(x, y)) continue;
        const d = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) / squash) / radius;
        if (d >= 1) continue;
        const f = (1 - d) * n; // 0 at the rim, n at the centre
        const i = Math.floor(f);
        const t = f - i;
        if (i === 0) {
          if ((BAYER4[y & 3][x & 3] + 0.5) / 16 < t) px(ctx, x, y, colors[0]);
        } else {
          px(ctx, x, y, dither(x, y, t, colors[i - 1], colors[Math.min(i, n - 1)]));
        }
      }
    }
  }

  // ---------------------------------------------------------------- sprites
  /**
   * A sprite from an ASCII map. `.` and space are transparent; every other
   * character is looked up in `pal`.
   */
  function sprite(rows, pal) {
    const w = rows[0].length;
    rows.forEach((r, i) => {
      if (r.length !== w) throw new Error(`sprite row ${i} is ${r.length} wide, expected ${w}`);
      [...r].forEach((ch) => {
        if (ch !== '.' && ch !== ' ' && !(ch in pal)) throw new Error(`no colour for '${ch}'`);
      });
    });
    const data = rows.map((r) => [...r].map((ch) => (ch === '.' || ch === ' ' ? null : pal[ch])));
    return { w, h: rows.length, data };
  }

  /**
   * A shaded sprite from an inside-test: pixels touching the outside on the top
   * or left get the light shade, on the bottom or right the dark shade, and a
   * one-pixel outline is added around the shape (so the sprite grows by 2).
   */
  function bevel(w, h, inside, col) {
    const ins = (x, y) => x >= 0 && y >= 0 && x < w && y < h && inside(x, y);
    const data = [];
    for (let y = -1; y <= h; y++) {
      const row = [];
      for (let x = -1; x <= w; x++) {
        let c = null;
        if (ins(x, y)) {
          if (!ins(x, y - 1) || !ins(x - 1, y)) c = col.light || col.fill;
          else if (!ins(x, y + 1) || !ins(x + 1, y)) c = col.dark || col.fill;
          else c = col.fill;
          if (col.paint) c = col.paint(x, y, c) || c;
        } else if (col.outline && (ins(x - 1, y) || ins(x + 1, y) || ins(x, y - 1) || ins(x, y + 1))) {
          c = col.outline;
        }
        row.push(c);
      }
      data.push(row);
    }
    return { w: w + 2, h: h + 2, data };
  }

  /** Shaded sprite from a mask drawn with `#` (inside) and `.` (outside). */
  function mask(rows, col) {
    const w = rows[0].length;
    return bevel(w, rows.length, (x, y) => rows[y][x] === '#', col);
  }

  function draw(ctx, spr, x, y, opts = {}) {
    for (let j = 0; j < spr.h; j++) {
      for (let i = 0; i < spr.w; i++) {
        const c = spr.data[j][opts.flip ? spr.w - 1 - i : i];
        if (c) px(ctx, x + i, y + j, opts.tint || c);
      }
    }
  }

  /** Stacks sprites into one: each part is [sprite, x, y]; later parts sit on top. */
  function compose(w, h, parts) {
    const data = Array.from({ length: h }, () => Array(w).fill(null));
    parts.forEach(([spr, ox, oy]) => spr.data.forEach((row, j) => row.forEach((c, i) => {
      const X = ox + i, Y = oy + j;
      if (c && X >= 0 && Y >= 0 && X < w && Y < h) data[Y][X] = c;
    })));
    return { w, h, data };
  }

  /** Adds a one-pixel outline around every opaque pixel (the sprite grows by 2). */
  function outline(spr, color = C.ink) {
    const at = (x, y) => (x >= 0 && y >= 0 && x < spr.w && y < spr.h ? spr.data[y][x] : null);
    const data = [];
    for (let y = -1; y <= spr.h; y++) {
      const row = [];
      for (let x = -1; x <= spr.w; x++) {
        const c = at(x, y);
        row.push(c || (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1) ? color : null));
      }
      data.push(row);
    }
    return { w: spr.w + 2, h: spr.h + 2, data };
  }

  /** Draws a sprite onto its own canvas, scaled by `s`. */
  function spriteCanvas(spr, s) {
    const c = canvas(spr.w, spr.h);
    draw(c.getContext('2d'), spr, 0, 0);
    return scaled(c, s);
  }

  // ------------------------------------------------------------- textures
  /** The pack's own textures, relative to the pages in branding/src. */
  const TEX = '../../pack/assets/minecraft/textures/';

  /**
   * Loads one of the pack's textures (e.g. 'entity/creeper/creeper') as a sprite.
   * Needs Chromium started with --allow-file-access-from-files (render.js does).
   */
  function texture(name) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const c = canvas(img.width, img.height);
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const d = ctx.getImageData(0, 0, img.width, img.height).data;
        const data = [];
        for (let y = 0; y < img.height; y++) {
          const row = [];
          for (let x = 0; x < img.width; x++) {
            const i = (y * img.width + x) * 4;
            row.push(d[i + 3] < 128 ? null : '#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join(''));
          }
          data.push(row);
        }
        resolve({ w: img.width, h: img.height, data });
      };
      img.onerror = () => reject(new Error('missing texture ' + name));
      img.src = TEX + name + '.png';
    });
  }

  // ---------------------------------------------------------- the Crepper
  const S = {};
  let skin = null, egg = null;

  /** Loads the Crepper and its spawn egg out of the pack. Everything below that draws one needs it. */
  function load() {
    return Promise.all(['entity/creeper/creeper', 'item/creeper_spawn_egg'].map(texture)).then((list) => { [skin, egg] = list; });
  }

  // What the face looks like on top of the texture, in texture pixels from the top left of the face.
  const EYES = [[1, 3], [6, 3]];
  const GRUMPY = [
    [C.g0, [[1, 2], [2, 2], [5, 2], [6, 2], [1, 3], [6, 3], [3, 4], [4, 4], [2, 5], [5, 5], [2, 7], [5, 7]]],
    ['#000000', [[2, 3], [5, 3], [3, 5], [4, 5], [2, 6], [3, 6], [4, 6], [5, 6]]],
  ];

  /** One pixel of the face of the Crepper: a smile, a `grumpy` look from before the pack, a `blink` or a `wink`. */
  function faceAt(u, v, look) {
    if (look.grumpy) for (const [color, list] of GRUMPY) if (list.some(([x, y]) => x === u && y === v)) return color;
    if (!look.grumpy && EYES.some(([x, y], i) => x === u && y === v && (look.blink || (look.wink && i === 1)))) return C.g1;
    return skin.data[8 + v][8 + u];
  }

  /**
   * Boxes in the shape of Minecraft's own creeper model, seen from the front left and a little from above.
   * `s` is how many pixels wide a pixel of the texture is.
   */
  function boxes(parts, s, look) {
    const cells = new Map();
    const put = (x, y, color) => { if (color) cells.set(x + ',' + y, [x, y, look.flash ? mix(color, '#ffffff', look.flash) : color]); };
    parts.forEach(({ x, y, z, w, h, d, u, v, face, dx = 0, dy = 0, shadow = 0 }) => {
      const X = Math.round(x * s + z * s / 2) + dx, Y = Math.round(y * s - z * s / 4) + dy, side = Math.round(d * s / 2);
      const at = (a, b) => skin.data[b][a];
      // The top, lit by the sun. Every row up is two pixels further back.
      for (let j = 0; j < side / 2; j++) for (let i = 0; i < w * s; i++) {
        const color = at(u + d + Math.floor(i / s), v + d - 1 - Math.min(d - 1, Math.floor((2 * j + 1) * 2 / s)));
        for (const k of [1, 2]) if (2 * j + k <= side) put(X + i + 2 * j + k - 1, Y - 1 - j, color && mix(color, '#ffffff', 0.3));
      }
      // The side, in the shade.
      for (let i = 0; i < side; i++) for (let j = 0; j < h * s; j++) {
        const color = at(u + d + w + Math.min(d - 1, Math.floor(i * 2 / s)), v + d + Math.floor(j / s));
        put(X + w * s + i, Y + j - Math.floor((i + 1) / 2), color && mix(color, C.g0, 0.42));
      }
      // The front.
      for (let i = 0; i < w * s; i++) for (let j = 0; j < h * s; j++) {
        const a = Math.floor(i / s), b = Math.floor(j / s);
        const color = face ? faceAt(a, b, look) : at(u + d + a, v + d + b);
        put(X + i, Y + j, color && (j < shadow * s ? mix(color, C.g0, 0.5) : color));
      }
    });
    const all = [...cells.values()], xs = all.map((c) => c[0]), ys = all.map((c) => c[1]);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 + 1, h = Math.max(...ys) - y0 + 1;
    const data = Array.from({ length: h }, () => Array(w).fill(null));
    all.forEach(([x, y, color]) => { data[y - y0][x - x0] = color; });
    return outline({ w, h, data });
  }

  const HEAD = { x: 0, y: 0, z: -4, w: 8, h: 8, d: 8, u: 0, v: 0, face: true };
  const BODY = { x: 0, y: 8, z: -2, w: 8, h: 12, d: 4, u: 16, v: 16, shadow: 1 };
  const leg = (x, z, dy = 0) => ({ x, y: 20, z, w: 4, h: 6, d: 4, u: 0, v: 16, dy });

  /** The head on its own. */
  S.head = (look = {}) => boxes([HEAD], look.s || 1, look);

  /** Head and shoulders, for a big one behind something. `rows` is how much of the body shows. */
  S.bust = (look = {}) => boxes([{ ...BODY, h: look.rows || 4 }, { ...HEAD, dy: look.nod || 0 }], look.s || 1, look);

  /** A whole Crepper. `step` (-1, 0 or 1) lifts one pair of feet and then the other. */
  S.crepper = (look = {}) => {
    const a = look.step > 0 ? -1 : 0, b = look.step < 0 ? -1 : 0;
    return boxes([leg(0, 2, b), leg(4, 2, a), BODY, leg(0, -6, a), leg(4, -6, b), { ...HEAD, dy: look.nod || 0 }], look.s || 1, look);
  };

  /** Only the face, flat, `s` pixels per pixel of the texture, with the edges bevelled like a block. */
  S.face = (look = {}) => {
    const s = look.s || 1, n = 8 * s;
    const data = Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => {
      const u = Math.floor(x / s), v = Math.floor(y / s), color = faceAt(u, v, look);
      const eye = EYES.some(([a, b]) => a === u && b === v);
      if (eye && look.glint && !look.blink && !look.grumpy && !(look.wink && u === 6)) return x % s === 0 && y % s === 0 ? C.white : color;
      if (color === '#000000') return color;
      if (y === 0 || x === 0) return mix(color, '#ffffff', 0.45);
      if (y === n - 1 || x === n - 1) return mix(color, C.g0, 0.5);
      return color;
    }));
    return outline({ w: n, h: n, data });
  };

  // -------------------------------------------------------- sprite library

  /**
   * A sprite from an ASCII map of materials: each character names a material
   * ({ fill, light, dark }). Pixels on the top or left edge of the shape get the
   * light shade, on the bottom or right edge the dark shade, and the shape gets
   * a one-pixel outline (so the sprite grows by 2). `flat` lists characters that
   * keep their fill colour wherever they are (for hand-placed details).
   */
  function shaded(rows, mats, opts = {}) {
    const h = rows.length, w = rows[0].length;
    rows.forEach((r, i) => { if (r.length !== w) throw new Error(`row ${i} is ${r.length} wide, expected ${w}`); });
    const at = (x, y) => (x >= 0 && y >= 0 && x < w && y < h && rows[y][x] !== '.' ? rows[y][x] : null);
    const flat = opts.flat || '';
    const data = [];
    for (let y = -1; y <= h; y++) {
      const row = [];
      for (let x = -1; x <= w; x++) {
        const ch = at(x, y);
        let c = null;
        if (ch) {
          const m = mats[ch];
          if (!m) throw new Error(`no material for '${ch}'`);
          if (flat.includes(ch)) c = m.fill;
          else if (!at(x, y - 1) || !at(x - 1, y)) c = m.light || m.fill;
          else if (!at(x, y + 1) || !at(x + 1, y)) c = m.dark || m.fill;
          else c = m.fill;
        } else if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) {
          c = opts.outline === undefined ? C.ink : opts.outline;
        }
        row.push(c);
      }
      data.push(row);
    }
    return { w: w + 2, h: h + 2, data };
  }

  S.star = () => mask([
    '....#....',
    '....#....',
    '...###...',
    '..#####..',
    '#########',
    '..#####..',
    '...###...',
    '....#....',
    '....#....',
  ], { fill: C.gold, light: C.goldLight, dark: C.goldDark, outline: C.ink });

  S.sparkle = (color = C.goldLight, core = C.white) => sprite([
    '..b..',
    '..b..',
    'bbcbb',
    '..b..',
    '..b..',
  ], { b: color, c: core });

  S.arrow = () => mask([
    '..#####..',
    '..#####..',
    '..#####..',
    '..#####..',
    '#########',
    '.#######.',
    '..#####..',
    '...###...',
    '....#....',
  ], { fill: C.g4, light: C.g6, dark: C.g2, outline: C.ink });

  S.tray = () => mask([
    '#.........#',
    '#.........#',
    '###########',
  ], { fill: C.cream, light: C.white, dark: C.creamDark, outline: C.ink });

  /** A right-pointing arrow for the before and after. */
  S.next = () => mask([
    '......#.....',
    '......##....',
    '......###...',
    '##########..',
    '###########.',
    '############',
    '###########.',
    '##########..',
    '......###...',
    '......##....',
    '......#.....',
  ], { fill: C.gold, light: C.goldLight, dark: C.goldDark, outline: C.ink });

  /** A calendar page with a tick. `ticked` is how many columns of the tick are drawn. */
  S.calendar = (ticked = 8) => sprite([
    '..oo....oo...',
    '.oooooooooooo',
    'oprrrrrrrrrdo',
    'orrrrrrrrrrdo',
    'oooooooooooo.',
    'owwwwwwwwwco.',
    'owwwwwwwgwco.',
    'owwwwwwggwco.',
    'owgwwwggwwco.',
    'owggwggwwwco.',
    'owwgggwwwwco.',
    'owwwgwwwwwco.',
    'occcccccccco.',
    '.oooooooooo..',
  ].map((r) => [...r].map((ch, x) => (ch === 'g' && x - 2 >= ticked ? 'w' : ch)).join('')),
  { o: C.ink, p: C.redLight, r: C.red, d: C.redDark, w: C.cream, c: C.creamDim, g: C.g2 });

  S.question = () => mask([
    '.#####.',
    '###.###',
    '##...##',
    '....###',
    '...###.',
    '..###..',
    '..##...',
    '.......',
    '..##...',
    '..##...',
  ], { fill: C.cream, light: C.white, dark: C.creamDark, outline: C.ink });

  /** A speech bubble with dots, or with something else in it: a list of [x, y]. */
  S.bubble = (typed = 3, text) => {
    const inside = (x, y) => {
      const X = x + 0.5, Y = y + 0.5;
      const inRect = (X >= 1 && X <= 14 && Y >= 0 && Y <= 9) && !(
        (X < 2 && Y < 1) || (X > 13 && Y < 1) || (X < 2 && Y > 8) || (X > 13 && Y > 8));
      const tail = Y > 9 && Y <= 12 && X >= 3 && X <= 3 + (12 - Y) * 1.4 + 0.5;
      return inRect || tail;
    };
    const dots = text || [[4, 4], [5, 4], [4, 5], [5, 5], [7, 4], [8, 4], [7, 5], [8, 5], [10, 4], [11, 4], [10, 5], [11, 5]].slice(0, typed * 4);
    return bevel(15, 12, inside, {
      fill: C.cream, light: C.white, dark: C.creamDark, outline: C.ink,
      paint: (x, y) => (dots.some(([a, b]) => a === x && b === y) ? C.g0 : null),
    });
  };

  /** "sss", up to `count` letters of it, for in a speech bubble. */
  S.hiss = (count = 3) => ['.##', '#..', '.#.', '..#', '##.'].flatMap((row, y) => [...row].flatMap((ch, x) => (
    ch === '#' ? Array.from({ length: count }, (_, i) => [2 + x + i * 4, 2 + y]) : [])));

  S.hammer = () => {
    const head = mask([
      '.##########.',
      '############',
      '############',
      '.##########.',
    ], { fill: C.s5, light: C.s6, dark: C.s3, outline: C.ink });
    const handle = mask(['##', '##', '##', '##', '##', '##', '##', '##'],
      { fill: C.wood, light: C.woodLight, dark: C.woodDark, outline: C.ink });
    return compose(head.w, head.h + handle.h - 1, [[handle, 5, head.h - 1], [head, 0, 0]]);
  };

  /** A name tag, on a string. */
  S.nameTag = () => shaded([
    '.ss...........',
    's..s.########.',
    's...##########',
    '.s.###########',
    '..skk#lllllll#',
    '..#kk#########',
    '...###lllll###',
    '....##########',
    '.....########.',
  ], {
    '#': { fill: '#e8cf9a', light: '#fff0c8', dark: '#b8935a' }, s: { fill: C.cream }, k: { fill: '#6e5230' }, l: { fill: '#a8824c' },
  }, { flat: 'skl' });

  /** A block of TNT, seen from the front. */
  S.tnt = () => {
    const letters = ['###.#.#.###', '.#..###..#.', '.#..###..#.', '.#..#.#..#.'];
    return bevel(15, 15, () => true, {
      fill: C.red, light: C.redLight, dark: C.redDark, outline: C.ink,
      paint: (x, y) => {
        if (y >= 5 && y <= 10) return y > 5 && y < 10 && letters[y - 6][x - 2] === '#' ? C.ink : y === 10 ? C.creamDim : C.cream;
        return x % 4 === 3 ? C.redDark : null;
      },
    });
  };

  S.heart = () => mask(['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
    { fill: C.pink, light: '#ffd3e4', dark: C.pinkDark, outline: C.ink });

  /** The spawn egg from the pack. */
  S.egg = () => outline(egg);

  /** A banner with a Crepper Charge on it. `wave` (-1, 0 or 1) moves its lower end. */
  S.banner = (wave = 0) => {
    const parts = [];
    const cloth = bevel(12, 16, (x, y) => y < 15 || x % 4 !== 3, { fill: C.cream, light: C.white, dark: C.creamDim, outline: C.ink,
      paint: (x, y) => {
        const face = ['##....##', '##....##', '...##...', '..####..', '..####..', '..#..#..'];
        return y >= 4 && y < 10 && x >= 2 && x < 10 && face[y - 4][x - 2] === '#' ? C.g2 : null;
      } });
    const rod = bevel(16, 1, () => true, { fill: C.woodLight, outline: C.ink });
    // Row by row, so the cloth can swing
    cloth.data.forEach((row, y) => parts.push([{ w: cloth.w, h: 1, data: [row] }, 3 + (y > 11 ? wave : 0), 1 + y]));
    parts.push([rod, 1, 0]);
    return compose(20, 20, parts);
  };

  /** A firework star shaped like a Crepper's face, going off at night: `t` is how far (0..1) it is. */
  S.firework = (t = 0.45) => {
    const face = ['##....##', '##....##', '...##...', '..####..', '..####..', '..#..#..'];
    const w = 25, h = 18, data = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => dither(x, y, y / h * 0.8, '#101d3a', '#1d3158')));
    [[2, 3], [22, 2], [20, 14], [4, 13], [12, 1]].forEach(([x, y]) => { data[y][x] = '#9fb4dc'; });
    const put = (x, y, color) => { if (x >= 0 && y >= 0 && x < w && y < h) data[y][x] = color; };
    if (t < 0.18) for (let y = Math.round(h - t * 55); y < h - t * 30 + 4; y++) put(12, y, y % 2 ? C.goldLight : C.flameHot);
    else face.forEach((row, v) => [...row].forEach((ch, u) => {
      const k = (u * 5 + v * 3) % 7, spread = Math.min(1, (t - 0.16) * 6);
      if (ch !== '#' || (t > 0.72 && k < (t - 0.72) * 30)) return;
      const fall = t > 0.72 ? Math.round((t - 0.72) * (6 + k)) : 0;
      const X = Math.round(11.5 + (u - 3.5) * 2 * spread), Y = Math.round(8 + (v - 2.5) * 2 * spread) + fall;
      const color = t < 0.26 ? C.white : t < 0.72 ? (k % 3 ? C.g4 : C.g6) : k % 2 ? C.g3 : C.g5;
      for (const [a, b] of t > 0.72 ? [[0, 0]] : [[0, 0], [1, 0], [0, 1], [1, 1]]) put(X + a, Y + b, color);
    }));
    return outline({ w, h, data });
  };

  const PETALS = { red: ['#ff6b5c', '#c93a36'], yellow: [C.gold, C.goldDark], pink: [C.pink, C.pinkDark], white: [C.white, '#c9d8d0'] };

  /** A little flower, planted at (x, ground). */
  function flower(ctx, x, ground, kind = 'red', lean = 0, mask = () => true) {
    const [light, dark] = PETALS[kind], top = x + lean;
    const put = (a, b, color) => { if (mask(a, b)) px(ctx, a, b, color); };
    put(x, ground - 1, C.grassDeep);
    put(x, ground - 2, C.grassDeep);
    [[-1, 0], [1, 0], [0, -1]].forEach(([i, j]) => put(top + i, ground - 4 + j, light));
    put(top, ground - 3, dark);
    put(top, ground - 4, kind === 'yellow' ? '#a8642a' : C.goldLight);
  }

  /** A blocky cloud, `w` wide. */
  function cloud(ctx, x, y, w, mask = () => true) {
    [[3, w - 9], [0, w - 2], [1, w]].forEach(([from, to], j) => {
      for (let i = from; i < to; i++) if (mask(x + i, y + j)) px(ctx, x + i, y + j, j === 2 ? C.k5 : C.white);
    });
  }

  /** Grass with a lit edge, a few tufts, and dirt from `dirt` rows down. */
  function meadow(ctx, x0, x1, ground, h, mask = () => true, opts = {}) {
    const rand = rng(opts.seed || 3), dirt = opts.dirt || 99;
    for (let x = x0; x < x1; x++) {
      const deep = dirt + Math.floor(rand() * 2), tuft = rand() < 0.16;
      if (tuft && mask(x, ground - 1)) px(ctx, x, ground - 1, C.grassLight);
      for (let y = ground; y < h; y++) {
        const r = rand(), j = y - ground;
        if (!mask(x, y)) continue;
        px(ctx, x, y, j >= deep ? (r < 0.18 ? C.dirtDark : r > 0.86 ? C.dirtLight : C.dirt)
          : j === 0 ? C.grassLight : j === 1 ? C.grass : r < 0.2 ? C.grassDark : r > 0.92 ? C.grassLight : j > 4 ? C.grassDark : C.grass);
      }
    }
  }

  /** What flies around after a bang: `t` is how far (0..1) it is, from (x, y). */
  function confetti(ctx, x, y, t, reach, mask = () => true, seed = 4) {
    if (t <= 0 || t >= 1) return;
    const rand = rng(seed), colors = [C.gold, C.pink, C.white, C.g5, C.redLight, C.goldLight];
    for (let i = 0; i < 40; i++) {
      const way = -Math.PI * rand(), speed = reach * (0.45 + 0.55 * rand()), out = 1 - (1 - t) ** 2;
      const X = Math.round(x + Math.cos(way) * speed * out), Y = Math.round(y + Math.sin(way) * speed * out + 26 * t * t);
      if (!mask(X, Y) || (t > 0.75 && i % 2)) continue;
      px(ctx, X, Y, colors[i % colors.length]);
      if (i % 3 !== 1 && t < 0.6 && mask(X + 1, Y)) px(ctx, X + 1, Y, colors[i % colors.length]);
    }
  }

  // ------------------------------------------------------------- movement
  /** Where the loop is: frame `at` of `frames`. `show` sets it and everything that moves reads it. A PNG is frame 0. */
  const clock = { at: 0, frames: 24 };

  /** A sine wave from -1 to 1 that fits `times` whole periods into 24 frames. It is 0 on the first frame. */
  function sway(times = 1) {
    return Math.sin(2 * Math.PI * clock.at * times / 24);
  }

  /** How far (0..1) something is on its way that starts over `times` times per loop. It is `phase` on the first frame. */
  function loop(times = 1, phase = 0) {
    return ((clock.at * times / clock.frames + phase) % 1 + 1) % 1;
  }

  /** How far (0..1) something is that happens once per loop, from `start` and for `length` (both parts of the loop). */
  function during(start, length) {
    return Math.max(0, Math.min(1, (loop() - start) / length));
  }

  /** A flame that breathes: -1 low, 0 as on the PNG, 1 high. */
  function flicker() {
    return Math.round(0.9 * sway() + 0.9 * sway(3));
  }

  /** A shine that sweeps over a sprite once per loop, from the top left. `t` is how far it is. */
  function glint(spr, t = loop(), color = '#ffffff', keep = C.ink) {
    const at = Math.round(t * (spr.w + spr.h + 6)) - 3;
    return { w: spr.w, h: spr.h, data: spr.data.map((row, y) => row.map((c, x) => (
      c && c !== keep && at > 0 && x + y >= at && x + y < at + 3 ? mix(c, color, x + y === at + 1 ? 0.6 : 0.3) : c))) };
  }

  /**
   * Sparks above a fire, one per [x, y, colour] on the first frame. They rise from `base` to `top`, where they burn
   * out, `times` times per loop.
   */
  function sparks(ctx, list, base, top, times = 1, mask = () => true) {
    list.forEach(([x, y, color], i) => {
      const t = loop(times, (base - y) / (base - top)), Y = base - Math.round(t * (base - top));
      const X = x + Math.round(1.2 * (Math.sin(2 * Math.PI * loop(2) + i) - Math.sin(i)));
      if (mask(X, Y)) px(ctx, X, Y, clock.at > 0 && t > 0.85 ? C.ember : color);
    });
  }

  /** Paints the art `scale` times as big into `into`, and lets the renderer ask for every other frame of the loop. */
  function show(w, h, scale, paint, frames = 1, into = document.getElementById('art')) {
    const big = canvas(w * scale, h * scale), out = big.getContext('2d');
    out.imageSmoothingEnabled = false;
    into.prepend(big);
    global.FRAMES = frames;
    global.renderFrame = (at) => {
      clock.at = at;
      clock.frames = frames;
      const art = canvas(w, h);
      paint(art.getContext('2d', { willReadFrequently: true }));
      out.clearRect(0, 0, big.width, big.height);
      out.drawImage(art, 0, 0, big.width, big.height);
    };
    global.renderFrame(0);
    ready();
  }

  // ------------------------------------------------------------- scenery
  /** Blocky heightmap: steps of random width, flat across `flats` ([x0, x1, y]). */
  function heights(w, seed, base, spread, step, flats = []) {
    const rand = rng(seed), h = [];
    let cur = base, run = 0;
    for (let x = 0; x < w; x++) {
      const flat = flats.find(([a, b]) => x >= a && x <= b);
      if (flat) { cur = flat[2]; run = 0; } else if (run-- <= 0) {
        cur = Math.max(base - spread, Math.min(base + spread, cur + Math.round((rand() - 0.5) * 2 * step)));
        run = 2 + Math.floor(rand() * 6);
      }
      h.push(cur);
    }
    return h;
  }

  /**
   * A tree: a trunk under a lumpy crown made of three overlapping blobs, lit
   * from the top left. `wind` moves the crown that many pixels to the right.
   */
  function tree(ctx, x, ground, h, col, seed = 1, wind = 0) {
    const rand = rng(seed);
    const r = Math.max(3, Math.round(h * 0.6));
    const cy = ground - h - r + 2;
    for (let j = 0; j < h; j++) px(ctx, x, ground - j - 1, col.trunk);
    if (h > 5) for (let j = 0; j < h - 2; j++) px(ctx, x + 1, ground - j - 1, col.trunkDark || col.trunk);
    const blobs = [[0, -r * 0.25, r], [-r * 0.65, r * 0.25, r * 0.72], [r * 0.7, r * 0.2, r * 0.75]];
    const inCrown = (i, j) => blobs.some(([bx, by, br]) => Math.hypot(i + 0.5 - bx, j + 0.5 - by) <= br);
    for (let j = -r * 1.4; j <= r * 1.2; j++) {
      for (let i = -r * 1.6; i <= r * 1.6; i++) {
        const I = Math.round(i), J = Math.round(j);
        if (!inCrown(I, J)) continue;
        const edge = !inCrown(I, J - 1) || !inCrown(I - 1, J) || !inCrown(I + 1, J) || !inCrown(I, J + 1);
        if (edge && rand() < 0.25) continue;
        let c = col.leaf;
        if (col.leafLight && (!inCrown(I, J - 1) || !inCrown(I - 1, J)) && I < r * 0.5) c = col.leafLight;
        else if (col.leafDark && (!inCrown(I, J + 1) || !inCrown(I + 1, J) || J > r * 0.55)) c = col.leafDark;
        px(ctx, x + I + wind, cy + J, c);
      }
    }
  }


  /** Rounded-rectangle frame: clears the corners and draws a 1px outline. */
  function frame(ctx, w, h, r, outlineColor, inner) {
    const inside = (x, y) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return false;
      const cx = x < r ? r : x >= w - r ? w - r : x + 0.5;
      const cy = y < r ? r : y >= h - r ? h - r : y + 0.5;
      return Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!inside(x, y)) ctx.clearRect(x, y, 1, 1);
        else if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) px(ctx, x, y, outlineColor);
        else if (inner && (!inside(x, y - 2) || !inside(x - 2, y) || !inside(x + 2, y))) px(ctx, x, y, inner);
      }
    }
    return inside;
  }

  /** The icon moves in icon.gif: this many frames, then it starts over. The first frame is icon.png. */
  const ICON_FRAMES = 24;

  /** A sparkle that shrinks to its core and grows back. It is full on the first frame. */
  function twinkle(ctx, spr, x, y, f, times = 1) {
    const reach = Math.round(1 + 1.4 * Math.cos(2 * Math.PI * f * times / ICON_FRAMES));
    const m = (spr.w - 1) / 2;
    for (let j = 0; j < spr.h; j++) for (let i = 0; i < spr.w; i++) {
      if (Math.hypot(i - m, j - m) <= reach) px(ctx, x + i, y + j, spr.data[j][i]);
    }
  }

  /** The 32×32 icon: a big smiling face with a lit fuse, on a sunny day. */
  function icon(f = 0) {
    const W = 32, H = 32, t = 2 * Math.PI * f / ICON_FRAMES;
    const art = canvas(W, H);
    const c = art.getContext('2d', { willReadFrequently: true });
    rect(c, 0, 0, W, H, C.k2);
    const inside = frame(c, W, H, 3, C.ink, null);
    const inner = (x, y) => inside(x, y) && x > 0 && y > 0 && x < W - 1 && y < H - 1;
    vGradient(c, 1, 1, W - 2, H - 2, [C.k1, C.k2, C.k3, C.k4]);
    glow(c, 21, 4, 11 + Math.sin(t), [C.k3, C.k4, C.goldLight], inner);
    const drift = Math.round(1.4 * Math.sin(t));
    cloud(c, -4 + drift, 8, 13, inner);
    cloud(c, 24 - drift, 13, 14, inner);
    // It bounces a little, and gives you a wink.
    const hop = Math.round(0.9 * Math.abs(Math.sin(t)));
    const face = S.face({ s: 3, glint: true, wink: f > 13 && f < 18 });
    // The fuse, and the spark that never gets anywhere.
    [[16, 6], [16, 5], [17, 4], [18, 3], [19, 3]].forEach(([x, y], i) => {
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => px(c, x + a, y + b - hop, C.ink));
      if (i) px(c, x, y - hop, '#c9b48a');
    });
    [[16, 6], [16, 5], [17, 4], [18, 3]].forEach(([x, y], i) => px(c, x, y - hop, i % 2 ? '#e8dcb8' : '#a8906a'));
    const big = Math.floor(f / 2) % 2 === 0;
    [[0, -1], [0, 1], [-1, 0], [1, 0], ...(big ? [[2, 0], [0, 2]] : [[1, 1], [1, -1]])].forEach(([a, b]) => {
      if (inner(21 + a, 3 + b - hop)) px(c, 21 + a, 3 + b - hop, a && b ? C.flame : Math.abs(a) + Math.abs(b) > 1 ? C.flame : C.flameHot);
    });
    px(c, 21, 3 - hop, C.white);
    [[24, 5, 0.3], [23, 2, 0.6], [26, 4, 0.85]].forEach(([x, y, start]) => {
      const k = (f / ICON_FRAMES * 2 + start) % 1;
      const X = x + Math.round(3 * (k - start)), Y = y + Math.round(5 * (k * k - start * start));
      if (inner(X, Y)) px(c, X, Y, k > 0.8 ? C.ember : k > 0.45 ? C.flame : C.flameHot);
    });
    draw(c, face, 3, 6 - hop);
    // The grass it stands in.
    meadow(c, 1, W - 1, 29, H, inner, { seed: 9 });
    flower(c, 4, 30, 'yellow', Math.round(0.7 * Math.sin(t)), inner);
    flower(c, 28, 30, 'pink', Math.round(0.7 * Math.sin(t)), inner);
    frame(c, W, H, 3, C.ink, null);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!inner(x, y)) continue;
      const tl = !inner(x - 1, y) || !inner(x, y - 1), br = !inner(x + 1, y) || !inner(x, y + 1);
      if (tl && !br) px(c, x, y, C.k5);
      else if (br && !tl) px(c, x, y, C.grassDeep);
    }
    return art;
  }

  /** Marks the page as finished once fonts are loaded (the renderer waits on this). */
  function ready() {
    document.fonts.ready.then(() => requestAnimationFrame(() => { document.body.dataset.ready = '1'; }));
  }

  function param(name, fallback) {
    const v = new URLSearchParams(location.search).get(name);
    return v === null ? fallback : v;
  }

  global.PX = {
    C, rng, canvas, px, rect, scaled, shade, mix, dither, vGradient, glow, sprite, bevel, mask, draw, compose,
    outline, shaded, spriteCanvas, texture, load, S, flower, cloud, meadow, confetti, heights, tree, frame, icon, twinkle,
    clock, sway, loop, during, flicker, glint, sparks, show, ready, param,
  };
})(window);
