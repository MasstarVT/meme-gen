'use strict';

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};
const uid = () => Math.random().toString(36).slice(2, 10);

const canvas = $('#stage');
const ctx = canvas.getContext('2d');

const FONTS = {
  Arial: 'Arial, Helvetica, sans-serif',
  Impact: 'Impact, "Arial Narrow Bold", sans-serif',
  'Comic Sans': '"Comic Sans MS", "Comic Sans", cursive',
  Georgia: 'Georgia, serif',
  Courier: '"Courier New", monospace',
};
const SIZES = {
  '1000x1000': 'Square 1:1',
  '1200x675': 'Wide 16:9',
  '1080x1350': 'Portrait 4:5',
  '1080x1920': 'Story 9:16',
};

/* ---------- layer factories ---------- */

const mkImage = (o) => ({ id: uid(), type: 'image', name: 'Image slot', rot: 0, asset: null, mask: 'none', opacity: 1, flip: false, ...o });
const mkText = (o) => ({ id: uid(), type: 'text', rot: 0, text: 'Text', font: 'Arial', color: '#ffffff', bold: false, align: 'center', stroke: 0, strokeColor: '#000000', ...o });
const mkRect = (o) => ({ id: uid(), type: 'rect', rot: 0, color: '#ffffff', ...o });
const mkArrow = (o) => ({ id: uid(), type: 'arrow', color: '#ffffff', ...o });

const FISH = 'builtin-fish'; // bundled default image, assets/fish.png
const PASS_MS = 4030; // loop length of the original pass animation

const INK = '#111111';
const ANIMATED = new Set(['Pass the ___ down', 'Pass the ___ up', 'Intensifies', 'Spinning', 'Deal with it', 'Dramatic zoom', 'Vibing', 'Orbit', 'Parade', 'Bouncing logo', 'News ticker']);
// An image slot that keeps its box and crops the picture to fill it.
const slot = (name, x, y, w, h, o = {}) => mkImage({ name, x, y, w, h, cover: true, ...o });

// Layout measured from the original meme. dir 1 passes down, -1 mirrors it to pass up.
function passTemplate(w, h, dir) {
  const s = Math.min(w, h), y = (v) => (dir > 0 ? v : 1 - v) * h;
  const arrow = { thick: 0.0255 * s, hl: 3.7, hw: 3.05 };
  return {
    bg: '#35343f',
    layers: [
      mkArrow({ ...arrow, x1: 0.0578 * w, y1: y(0.0556), x2: 0.5061 * w, y2: y(0.4175) }),
      mkArrow({ ...arrow, x1: 0.482 * w, y1: y(0.6028), x2: 0.0715 * w, y2: y(1.0157) }),
      mkImage({ name: 'Fish', asset: FISH, x: w - 0.227 * s, y: y(0.546), w: 0.454 * s, h: 0.418 * s }),
      mkImage({ name: 'Face', x: 0.533 * w, y: y(0.484), w: 0.357 * s, h: 0.357 * s, mask: 'circle', motion: { dur: PASS_MS, dir, bx: -0.085 * w, by: y(0.992) } }),
      mkText({ text: dir > 0 ? 'Pass the ___\ndown' : 'Pass the ___\nup', x: 0.735 * w, y: y(0.265), w: 0.46 * s, size: 0.052 * s, lh: 1.615 }),
    ],
  };
}

const TEMPLATES = {
  'Pass the ___ down': (w, h) => passTemplate(w, h, 1),
  'Pass the ___ up': (w, h) => passTemplate(w, h, -1),
  'Top and bottom caption': (w, h) => {
    const s = Math.min(w, h);
    const cap = { font: 'Impact', size: 0.09 * s, w: 0.92 * w, stroke: 0.006 * s };
    return {
      bg: '#000000',
      layers: [
        slot('Picture', w / 2, h / 2, w, h),
        mkText({ ...cap, text: 'TOP TEXT', x: w / 2, y: 0.09 * h }),
        mkText({ ...cap, text: 'BOTTOM TEXT', x: w / 2, y: 0.91 * h }),
      ],
    };
  },
  'Caption above': (w, h) => {
    const s = Math.min(w, h), bar = 0.2 * h;
    return {
      bg: '#ffffff',
      layers: [
        slot('Picture', w / 2, bar + (h - bar) / 2, w, h - bar),
        mkText({ text: 'When you finally add the caption', color: INK, x: w / 2, y: bar / 2, w: 0.92 * w, size: 0.055 * s }),
      ],
    };
  },
  'Yes / no': (w, h) => {
    const s = Math.min(w, h), t = { color: INK, w: 0.44 * w, size: 0.06 * s, x: 0.75 * w };
    return {
      bg: '#ffffff',
      layers: [
        slot('No', w / 4, h / 4, w / 2, h / 2),
        slot('Yes', w / 4, 0.75 * h, w / 2, h / 2),
        mkText({ ...t, text: 'The thing you reject', y: h / 4 }),
        mkText({ ...t, text: 'The thing you prefer', y: 0.75 * h }),
        mkRect({ color: INK, x: w / 2, y: h / 2, w, h: 0.006 * s }),
        mkRect({ color: INK, x: w / 2, y: h / 2, w: 0.006 * s, h }),
      ],
    };
  },
  'Four levels': (w, h) => {
    const s = Math.min(w, h), words = ['Normal', 'Better', 'Advanced', 'Galaxy brain'], layers = [];
    words.forEach((text, i) => {
      const y = ((i + 0.5) * h) / 4;
      layers.push(slot(`Level ${i + 1}`, 0.75 * w, y, w / 2, h / 4), mkText({ text, color: INK, x: w / 4, y, w: 0.44 * w, size: 0.055 * s }));
      if (i) layers.push(mkRect({ color: INK, x: w / 2, y: (i * h) / 4, w, h: 0.005 * s }));
    });
    layers.push(mkRect({ color: INK, x: w / 2, y: h / 2, w: 0.005 * s, h }));
    return { bg: '#ffffff', layers };
  },
  'Me / also me': (w, h) => {
    const s = Math.min(w, h), bar = 0.1 * h, ph = h / 2 - bar, t = { color: INK, align: 'left', bold: true, x: w / 2, w: 0.94 * w, size: 0.05 * s };
    return {
      bg: '#ffffff',
      layers: [
        mkText({ ...t, text: 'Me: I should go to sleep early', y: bar / 2 }),
        slot('Me', w / 2, bar + ph / 2, w, ph),
        mkText({ ...t, text: 'Also me:', y: h / 2 + bar / 2 }),
        slot('Also me', w / 2, h / 2 + bar + ph / 2, w, ph),
      ],
    };
  },
  'Before / after': (w, h) => {
    const s = Math.min(w, h), bar = 0.12 * h, g = 0.01 * s, t = { bold: true, w: 0.46 * w, size: 0.06 * s, y: bar / 2 };
    return {
      bg: '#111111',
      layers: [
        slot('Before', w / 4 - g / 4, bar + (h - bar) / 2, w / 2 - g / 2, h - bar),
        slot('After', 0.75 * w + g / 4, bar + (h - bar) / 2, w / 2 - g / 2, h - bar),
        mkText({ ...t, text: 'Before', x: w / 4 }),
        mkText({ ...t, text: 'After', x: 0.75 * w }),
      ],
    };
  },
  'Who would win': (w, h) => {
    const s = Math.min(w, h), side = Math.min(0.4 * w, 0.48 * h), t = { w: 0.42 * w, size: 0.045 * s, y: 0.5 * h + side / 2 + 0.07 * h };
    return {
      bg: '#1d1b26',
      layers: [
        mkText({ text: 'WHO WOULD WIN?', font: 'Impact', x: w / 2, y: 0.1 * h, w: 0.94 * w, size: 0.1 * s }),
        slot('Left', 0.25 * w, 0.5 * h, side, side),
        slot('Right', 0.75 * w, 0.5 * h, side, side),
        mkText({ text: 'VS', font: 'Impact', color: '#e0532f', x: w / 2, y: 0.5 * h, w: 0.12 * w, size: 0.08 * s }),
        mkText({ ...t, text: 'One trained professional', x: 0.25 * w }),
        mkText({ ...t, text: 'One small annoying thing', x: 0.75 * w }),
      ],
    };
  },
  'Four panels': (w, h) => {
    const s = Math.min(w, h), g = 0.012 * s, pw = (w - g) / 2, ph = (h - g) / 2, layers = [];
    for (let i = 0; i < 4; i++) {
      const x = i % 2 ? w - pw / 2 : pw / 2, y = i > 1 ? h - ph / 2 : ph / 2;
      layers.push(slot(`Panel ${i + 1}`, x, y, pw, ph));
    }
    for (let i = 0; i < 4; i++) {
      const x = i % 2 ? w - pw / 2 : pw / 2, y = (i > 1 ? h : ph) - 0.06 * h;
      layers.push(mkText({ text: `CAPTION ${i + 1}`, font: 'Impact', x, y, w: 0.94 * pw, size: 0.055 * s, stroke: 0.004 * s }));
    }
    return { bg: '#ffffff', layers };
  },
  'Starter pack': (w, h) => {
    const s = Math.min(w, h), top = 0.16 * h, g = 0.03 * s, pw = (w - 3 * g) / 2, ph = (h - top - 2 * g) / 2, layers = [
      mkText({ text: 'The "___" starter pack', color: INK, bold: true, x: w / 2, y: top / 2, w: 0.94 * w, size: 0.065 * s }),
    ];
    for (let i = 0; i < 4; i++) {
      layers.push(slot(`Item ${i + 1}`, g + pw / 2 + (i % 2) * (pw + g), top + ph / 2 + (i > 1 ? ph + g : 0), pw, ph));
    }
    return { bg: '#ffffff', layers };
  },
  'Labelled picture': (w, h) => {
    const s = Math.min(w, h), t = { bold: true, w: 0.3 * w, size: 0.045 * s, stroke: 0.004 * s }, a = { thick: 0.014 * s };
    return {
      bg: '#35333f',
      layers: [
        slot('Picture', w / 2, h / 2, w, h),
        mkArrow({ ...a, x1: 0.24 * w, y1: 0.2 * h, x2: 0.4 * w, y2: 0.36 * h }),
        mkArrow({ ...a, x1: 0.78 * w, y1: 0.3 * h, x2: 0.62 * w, y2: 0.44 * h }),
        mkArrow({ ...a, x1: 0.3 * w, y1: 0.82 * h, x2: 0.45 * w, y2: 0.66 * h }),
        mkText({ ...t, text: 'Me', x: 0.2 * w, y: 0.14 * h }),
        mkText({ ...t, text: 'My plans', x: 0.8 * w, y: 0.24 * h }),
        mkText({ ...t, text: 'One small problem', x: 0.26 * w, y: 0.88 * h }),
      ],
    };
  },
  Poster: (w, h) => {
    const s = Math.min(w, h), fw = 0.78 * w, fh = 0.56 * h, b = 0.008 * s;
    return {
      bg: '#000000',
      layers: [
        mkRect({ x: w / 2, y: 0.38 * h, w: fw + 4 * b, h: fh + 4 * b }),
        mkRect({ color: '#000000', x: w / 2, y: 0.38 * h, w: fw + 2 * b, h: fh + 2 * b }),
        slot('Picture', w / 2, 0.38 * h, fw, fh),
        mkText({ text: 'TEAMWORK', font: 'Georgia', x: w / 2, y: 0.78 * h, w: 0.9 * w, size: 0.1 * s }),
        mkText({ text: 'Because none of us wanted to do it alone.', font: 'Georgia', x: w / 2, y: 0.89 * h, w: 0.8 * w, size: 0.035 * s }),
      ],
    };
  },
  'Quote card': (w, h) => {
    const s = Math.min(w, h);
    return {
      bg: '#1d1b26',
      layers: [
        slot('Face', 0.24 * w, 0.5 * h, 0.34 * s, 0.34 * s, { mask: 'circle' }),
        mkRect({ color: '#e0532f', x: 0.47 * w, y: 0.5 * h, w: 0.008 * s, h: 0.4 * h }),
        mkText({ text: '“I never said that.”', font: 'Georgia', align: 'left', x: 0.73 * w, y: 0.45 * h, w: 0.44 * w, size: 0.06 * s }),
        mkText({ text: '— Someone, probably', color: '#9c98ab', align: 'left', x: 0.73 * w, y: 0.62 * h, w: 0.44 * w, size: 0.035 * s }),
      ],
    };
  },
  'Breaking news': (w, h) => {
    const s = Math.min(w, h);
    return {
      bg: '#101018',
      layers: [
        slot('Picture', w / 2, h / 2, w, h),
        mkRect({ color: '#c4161c', x: 0.19 * w, y: 0.715 * h, w: 0.38 * w, h: 0.07 * h }),
        mkText({ text: 'BREAKING NEWS', bold: true, x: 0.19 * w, y: 0.715 * h, w: 0.36 * w, size: 0.04 * s }),
        mkRect({ x: w / 2, y: 0.82 * h, w, h: 0.14 * h }),
        mkText({ text: 'LOCAL PERSON MAKES MEME', color: INK, bold: true, align: 'left', x: w / 2, y: 0.82 * h, w: 0.94 * w, size: 0.06 * s }),
        mkRect({ color: '#16161f', x: w / 2, y: 0.945 * h, w, h: 0.11 * h }),
        mkText({ text: 'More on this story as it develops', align: 'left', x: w / 2, y: 0.945 * h, w: 0.94 * w, size: 0.035 * s }),
      ],
    };
  },
  'Tier list': (w, h) => {
    const s = Math.min(w, h), tiers = [['S', '#ff7f7f'], ['A', '#ffbf7f'], ['B', '#ffff7f'], ['C', '#7fff7f'], ['D', '#7fbfff']];
    const rh = h / tiers.length, lw = 0.16 * w, g = 0.012 * s, side = Math.min(rh - 2 * g, (w - lw - 5 * g) / 4), layers = [];
    tiers.forEach(([name, color], r) => {
      const y = (r + 0.5) * rh;
      layers.push(mkRect({ color, x: lw / 2, y, w: lw, h: rh - g / 2 }), mkText({ text: name, color: INK, bold: true, x: lw / 2, y, w: lw, size: 0.08 * s }));
      for (let i = 0; i < 4; i++) layers.push(slot(`${name}${i + 1}`, lw + g + side / 2 + i * (side + g), y, side, side));
      if (r) layers.push(mkRect({ color: '#000000', x: w / 2, y: r * rh, w, h: g / 2 }));
    });
    return { bg: '#1a1a1e', layers };
  },
  'Intensifies': (w, h) => {
    const s = Math.min(w, h);
    return {
      bg: '#000000',
      layers: [
        slot('Picture', w / 2, h / 2, 1.08 * w, 1.08 * h, { motion: { kind: 'shake', dur: 400 } }),
        mkText({ text: '[ ___ INTENSIFIES ]', font: 'Impact', x: w / 2, y: 0.9 * h, w: 0.94 * w, size: 0.085 * s, stroke: 0.006 * s, motion: { kind: 'shake', dur: 400, amt: 0.5, phase: 0.5 } }),
      ],
    };
  },
  'Spinning': (w, h) => {
    const s = Math.min(w, h);
    return {
      bg: '#35333f',
      layers: [
        slot('Spinner', w / 2, 0.52 * h, 0.56 * s, 0.56 * s, { mask: 'circle', motion: { kind: 'spin', dur: 1500 } }),
        mkText({ text: '___ spinning', bold: true, x: w / 2, y: 0.1 * h, w: 0.94 * w, size: 0.075 * s }),
        mkText({ text: 'and it will not stop', x: w / 2, y: 0.93 * h, w: 0.94 * w, size: 0.045 * s }),
      ],
    };
  },
  'Deal with it': (w, h) => {
    const s = Math.min(w, h);
    return {
      bg: '#101018',
      layers: [
        slot('Picture', w / 2, h / 2, w, h),
        mkText({ text: '\u{1F576}️', x: w / 2, y: 0.38 * h, w: 0.5 * w, size: 0.3 * s, motion: { kind: 'drop', dur: 3000 } }),
        mkText({ text: 'DEAL WITH IT', font: 'Impact', x: w / 2, y: 0.88 * h, w: 0.94 * w, size: 0.11 * s, stroke: 0.006 * s, motion: { kind: 'appear', dur: 3000 } }),
      ],
    };
  },
  'Dramatic zoom': (w, h) => {
    const s = Math.min(w, h);
    return {
      bg: '#000000',
      layers: [
        slot('Picture', w / 2, h / 2, w, h, { motion: { kind: 'zoom', dur: 3000 } }),
        mkText({ text: 'wait a minute...', font: 'Impact', x: w / 2, y: 0.88 * h, w: 0.94 * w, size: 0.08 * s, stroke: 0.006 * s, motion: { kind: 'appear', dur: 3000, at: 0.6 } }),
      ],
    };
  },
  'Vibing': (w, h) => {
    const s = Math.min(w, h), note = { color: '#ffd166', w: 0.14 * w, size: 0.11 * s };
    return {
      bg: '#2b1d4a',
      layers: [
        slot('Viber', w / 2, 0.52 * h, 0.5 * s, 0.5 * s, { mask: 'circle', motion: { kind: 'vibe', dur: 1200 } }),
        mkText({ ...note, text: '♫', x: 0.14 * w, y: 0.42 * h, motion: { kind: 'bounce', dur: 600 } }),
        mkText({ ...note, text: '♪', x: 0.86 * w, y: 0.5 * h, motion: { kind: 'bounce', dur: 600, phase: 0.5 } }),
        mkText({ text: 'me when the song is good', bold: true, x: w / 2, y: 0.1 * h, w: 0.94 * w, size: 0.06 * s }),
      ],
    };
  },
  'Orbit': (w, h) => {
    const s = Math.min(w, h), o = (i) => ({ mask: 'circle', motion: { kind: 'orbit', dur: 3000, phase: i / 3, r: 0.31 * s } });
    return {
      bg: '#10131f',
      layers: [
        slot('Thing 1', w / 2, 0.54 * h, 0.16 * s, 0.16 * s, o(0)),
        slot('Thing 2', w / 2, 0.54 * h, 0.16 * s, 0.16 * s, o(1)),
        slot('Thing 3', w / 2, 0.54 * h, 0.16 * s, 0.16 * s, o(2)),
        slot('Me', w / 2, 0.54 * h, 0.26 * s, 0.26 * s, { mask: 'circle' }),
        mkText({ text: 'me, surrounded by my problems', bold: true, x: w / 2, y: 0.08 * h, w: 0.94 * w, size: 0.055 * s }),
      ],
    };
  },
  'Parade': (w, h) => {
    const s = Math.min(w, h), layers = [mkText({ text: 'the squad pulling up', bold: true, x: w / 2, y: 0.2 * h, w: 0.94 * w, size: 0.075 * s })];
    for (let i = 0; i < 4; i++) {
      layers.push(slot(`Member ${i + 1}`, w + 0.11 * s, 0.62 * h, 0.22 * s, 0.22 * s, { mask: 'circle', motion: { kind: 'marquee', dur: 4000, phase: i / 4 } }));
    }
    layers.push(mkRect({ color: '#e0532f', x: w / 2, y: 0.75 * h, w, h: 0.012 * s }));
    return { bg: '#1d1b26', layers };
  },
  'Bouncing logo': (w, h) => {
    const s = Math.min(w, h);
    return {
      bg: '#000000',
      layers: [
        mkText({ text: 'will it hit the corner?', color: '#55536a', x: w / 2, y: h / 2, w: 0.9 * w, size: 0.045 * s }),
        slot('Logo', w / 2, h / 2, 0.24 * s, 0.24 * s, { motion: { kind: 'dvd', dur: 6000 } }),
      ],
    };
  },
  'News ticker': (w, h) => {
    const s = Math.min(w, h);
    return {
      bg: '#101018',
      layers: [
        slot('Picture', w / 2, h / 2, w, h),
        mkRect({ color: '#c4161c', x: 0.19 * w, y: 0.715 * h, w: 0.38 * w, h: 0.07 * h }),
        mkText({ text: 'BREAKING NEWS', bold: true, x: 0.19 * w, y: 0.715 * h, w: 0.36 * w, size: 0.04 * s, motion: { kind: 'blink', dur: 1000 } }),
        mkRect({ x: w / 2, y: 0.82 * h, w, h: 0.14 * h }),
        mkText({ text: 'LOCAL PERSON MAKES MEME', color: INK, bold: true, align: 'left', x: w / 2, y: 0.82 * h, w: 0.94 * w, size: 0.06 * s }),
        mkRect({ color: '#16161f', x: w / 2, y: 0.945 * h, w, h: 0.11 * h }),
        mkText({ text: 'More on this story as it develops  •  Experts say it is pretty funny  •', align: 'left', x: 1.7 * w, y: 0.945 * h, w: 1.4 * w, size: 0.035 * s, motion: { kind: 'marquee', dur: 6000 } }),
      ],
    };
  },
  Blank: () => ({ bg: '#35333f', layers: [] }),
};

/* ---------- state ---------- */

function loadDoc() {
  try {
    const d = JSON.parse(localStorage.getItem('memegen.doc'));
    if (d && Array.isArray(d.layers) && d.w > 0 && d.h > 0) return d;
  } catch {}
  return null;
}
let doc = loadDoc() || { w: 1000, h: 1000, ...TEMPLATES['Pass the ___ down'](1000, 1000) };
let selId = null;
const assets = new Map(); // id -> { id, name, url, img }
const hist = [JSON.stringify(doc)];
let hi = 0;

const selected = () => doc.layers.find((l) => l.id === selId) || null;

function commit() {
  const s = JSON.stringify(doc);
  if (s !== hist[hi]) {
    hist.splice(++hi);
    hist.push(s);
    if (hist.length > 100) { hist.shift(); hi--; }
    try { localStorage.setItem('memegen.doc', s); } catch {}
  }
  renderLayers();
  syncBar();
}
function travel(d) {
  if (hi + d < 0 || hi + d >= hist.length) return;
  hi += d;
  doc = JSON.parse(hist[hi]);
  try { localStorage.setItem('memegen.doc', hist[hi]); } catch {}
  if (!selected()) selId = null;
  sizeCanvas();
  refresh();
}
function refresh() { render(); renderLayers(); buildProps(); syncBar(); }
function select(id) { selId = id; refresh(); }

/* ---------- asset storage (IndexedDB) ---------- */

const dbp = new Promise((res, rej) => {
  const r = indexedDB.open('memegen', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('assets', { keyPath: 'id' });
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
async function store(mode, fn) {
  try {
    const db = await dbp;
    return await new Promise((res, rej) => {
      const tx = db.transaction('assets', mode);
      const rq = fn(tx.objectStore('assets'));
      tx.oncomplete = () => res(rq.result);
      tx.onerror = () => rej(tx.error);
    });
  } catch (e) {
    console.warn('Image storage unavailable; images will not persist.', e);
  }
}
// Animated GIF / WebP / APNG: decode every frame so the preview and GIF export
// can play them. Returns null for still images or where ImageDecoder is missing.
async function decodeFrames(blob) {
  if (!('ImageDecoder' in window) || !/gif|webp|png|avif/.test(blob.type)) return null;
  try {
    const dec = new ImageDecoder({ data: await blob.arrayBuffer(), type: blob.type });
    await dec.tracks.ready;
    const track = dec.tracks.selectedTrack;
    if (!track.animated) { dec.close(); return null; }
    await dec.completed;
    const n = Math.min(track.frameCount, 240), frames = [];
    let t = 0;
    for (let i = 0; i < n; i++) {
      const { image } = await dec.decode({ frameIndex: i });
      const dur = Math.max(20, (image.duration || 100000) / 1000);
      frames.push({ bmp: await createImageBitmap(image), t, dur });
      t += dur;
      image.close();
    }
    dec.close();
    return n > 1 ? { frames, total: t } : null;
  } catch (e) {
    console.warn('Could not decode animation frames', e);
    return null;
  }
}
async function registerAsset(id, name, blob, builtin = false) {
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.src = url;
  try { await img.decode(); } catch { URL.revokeObjectURL(url); return null; }
  const a = { id, name, url, img, builtin, ...(await decodeFrames(blob)) };
  assets.set(id, a);
  return a;
}
function frameAt(a, t) {
  if (!a.frames) return a.img;
  t %= a.total;
  return (a.frames.find((f) => t < f.t + f.dur) || a.frames[0]).bmp;
}
// Animated assets currently visible on the canvas.
function animated() {
  const s = new Set();
  for (const l of doc.layers) {
    const a = l.type === 'image' && l.visible !== false && assets.get(l.asset);
    if (a && a.frames) s.add(a);
  }
  return [...s];
}
async function addFiles(files, at) {
  let n = 0;
  for (const f of files) {
    if (!f.type.startsWith('image/')) continue;
    const id = uid();
    const a = await registerAsset(id, f.name || 'pasted image', f);
    if (!a) { toast(`Couldn't read ${f.name || 'that image'}`); continue; }
    store('readwrite', (s) => s.put({ id, name: a.name, blob: f }));
    n++;
    if (at) useAsset(id, at === true ? null : at);
  }
  renderAssets();
  if (n) render();
}
function removeAsset(id) {
  const a = assets.get(id);
  if (!a) return;
  const used = doc.layers.some((l) => l.asset === id);
  if (used && !confirm(`"${a.name}" is used on the canvas. Remove it anyway?`)) return;
  for (const l of doc.layers) if (l.asset === id) l.asset = null;
  URL.revokeObjectURL(a.url);
  assets.delete(id);
  store('readwrite', (s) => s.delete(id));
  renderAssets();
  commit();
  refresh();
}
const aw = (a) => (a.frames ? a.frames[0].bmp.width : a.img.naturalWidth) || 300;
const ah = (a) => (a.frames ? a.frames[0].bmp.height : a.img.naturalHeight) || 300;

// Place an asset: fill an empty slot (under the point, the selected one, or the
// first empty one), otherwise add a new image layer.
function useAsset(id, p) {
  const a = assets.get(id);
  if (!a) return;
  const empty = (l) => l.type === 'image' && !assets.has(l.asset) && l.visible !== false;
  let l;
  if (p) l = [...doc.layers].reverse().find((x) => empty(x) && hitLayer(x, p));
  else l = (selected() && empty(selected()) && selected()) || doc.layers.find(empty);
  if (l) {
    l.asset = id;
    if (l.mask !== 'circle' && !l.cover) {
      const s = Math.min(l.w / aw(a), l.h / ah(a));
      l.w = aw(a) * s; l.h = ah(a) * s;
    }
  } else {
    const s = Math.min((doc.w * 0.45) / aw(a), (doc.h * 0.45) / ah(a));
    l = mkImage({ name: 'Image', asset: id, x: p ? p.x : doc.w / 2, y: p ? p.y : doc.h / 2, w: aw(a) * s, h: ah(a) * s });
    doc.layers.push(l);
  }
  selId = l.id;
  commit();
  refresh();
}

/* ---------- drawing ---------- */

function fontOf(l) { return `${l.bold ? 700 : 400} ${l.size}px ${FONTS[l.font] || FONTS.Arial}`; }
function textLines(c, l) {
  c.font = fontOf(l);
  const out = [];
  for (const para of l.text.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const t = line ? line + ' ' + word : word;
      if (line && c.measureText(t).width > l.w) { out.push(line); line = word; } else line = t;
    }
    out.push(line);
  }
  return out;
}

// The "pass" animation, measured frame by frame from the original meme GIF.
// PASS_Q is how far along the route the layer is at each PASS_T millisecond of a
// 4030ms loop: 0 = resting at its home spot, 1 = resting off the edge at the
// exit point, 2 = home again one canvas-height further on. The layer is drawn
// twice, one canvas-height apart, so stacked copies of the GIF hand it along.
const PASS_T = [1000,1070,1100,1130,1170,1200,1230,1270,1300,1330,1370,1400,1430,1470,1500,1530,1570,1600,1630,1670,1700,1730,1770,1800,1830,1870,1900,1930,1970,2000,2030,2060,2100,2130,2160,2200,2230,2260,2300,2330,2360,2400,2430,2460,2500,2530,2560,2600,2630,2660,2860,2900,3030,3100,3130,3160,3200,3230,3260,3300,3330,3360,3400,3430,3460,3500,3530,3560,3600,3630,3660,3700,3730,3760,3800,3830,3860,3900,3930,3960,4000,4030,4060,4100,4130,4160,4200,4230,4260,4300,4330,4360,4400,4430,4460,4500,4530,4560,4600,4630,4660,4700,4730,4760,5030];
const PASS_Q = [0.009,0.013,0.017,0.027,0.038,0.045,0.054,0.061,0.068,0.08,0.098,0.112,0.132,0.156,0.177,0.218,0.254,0.275,0.291,0.312,0.335,0.367,0.404,0.436,0.49,0.533,0.559,0.587,0.623,0.639,0.655,0.685,0.72,0.766,0.795,0.821,0.844,0.866,0.886,0.902,0.908,0.918,0.934,0.947,0.96,0.977,0.983,0.99,0.993,0.996,1.007,1.01,1.014,1.014,1.017,1.03,1.04,1.046,1.056,1.072,1.082,1.095,1.114,1.124,1.134,1.156,1.179,1.218,1.257,1.276,1.306,1.341,1.367,1.397,1.438,1.465,1.495,1.535,1.562,1.593,1.631,1.659,1.688,1.724,1.748,1.775,1.808,1.826,1.848,1.875,1.891,1.908,1.926,1.941,1.952,1.966,1.974,1.983,1.99,1.996,1.999,2.003,2.005,2.006,2.01];
// The measured curve has frame-to-frame jitter, so it is resampled every 10ms
// and blurred a little (around a looping timeline) for an even glide.
const PASS_SMOOTH = (() => {
  const n = PASS_MS / 10, raw = [];
  for (let k = 0, i = 0; k < n; k++) {
    let u = k * 10;
    if (u < PASS_T[0]) u += PASS_MS;
    if (u < PASS_T[i]) i = 0;
    while (i < PASS_T.length - 2 && PASS_T[i + 1] <= u) i++;
    const q = PASS_Q[i] + ((PASS_Q[i + 1] - PASS_Q[i]) * (u - PASS_T[i])) / (PASS_T[i + 1] - PASS_T[i]);
    raw.push(k * 10 < PASS_T[0] ? q : q + 2); // keep it rising through the loop point
  }
  const at = (k) => raw[((k % n) + n) % n] + 2 * Math.floor(k / n);
  const R = 18, S = 7, out = [];
  for (let k = 0; k <= n; k++) {
    let sum = 0, wt = 0;
    for (let j = -R; j <= R; j++) { const w = Math.exp((-j * j) / (2 * S * S)); sum += at(k + j) * w; wt += w; }
    out.push(sum / wt);
  }
  return out;
})();
function passQ(time, dur) {
  const u = ((((time % dur) + dur) % dur) * (PASS_SMOOTH.length - 1)) / dur, i = Math.floor(u);
  const q = PASS_SMOOTH[i] + (PASS_SMOOTH[Math.min(i + 1, PASS_SMOOTH.length - 1)] - PASS_SMOOTH[i]) * (u - i);
  return ((q % 2) + 2) % 2;
}
const passDefaults = (dir = 1) => ({ dur: PASS_MS, dir, bx: -0.085 * doc.w, by: (dir > 0 ? 0.992 : 0.008) * doc.h });
function motionPos(l, time) {
  const m = { ...passDefaults(l.motion.dir || 1), ...l.motion };
  const q = passQ(time, m.dur), wrap = doc.h * m.dir;
  const f = q < 1 ? q : q - 1;
  const from = q < 1 ? [l.x, l.y] : [m.bx, m.by], to = q < 1 ? [m.bx, m.by] : [l.x, l.y + wrap];
  return { x: from[0] + (to[0] - from[0]) * f, y: from[1] + (to[1] - from[1]) * f, wrap };
}
const moving = (l) => l.motion && l.type !== 'arrow' && l.visible !== false;
const hasMotion = () => doc.layers.some(moving);
const livePos = new Map(); // id -> where a moving layer was last drawn in the editor

// Animations a layer can have. "pass" is the measured one; the rest are simple loops.
const ANIMS = {
  pass: 'Pass it down', spin: 'Spin', shake: 'Shake', bounce: 'Bounce', pulse: 'Pulse', wobble: 'Wobble', vibe: 'Vibe',
  zoom: 'Zoom in', orbit: 'Orbit', marquee: 'Scroll across', dvd: 'Bounce around', drop: 'Drop in', appear: 'Appear late', blink: 'Blink',
};
const ANIM_MS = { pass: PASS_MS, spin: 1500, shake: 400, bounce: 1000, pulse: 800, wobble: 1200, vibe: 1200, zoom: 3000, orbit: 3000, marquee: 6000, dvd: 6000, drop: 3000, appear: 3000, blink: 1000 };
const HAS_STRENGTH = new Set(['shake', 'bounce', 'pulse', 'wobble', 'vibe', 'zoom', 'orbit']);
const kindOf = (l) => l.motion.kind || 'pass';
const motionDur = (l) => l.motion.dur || ANIM_MS[kindOf(l)] || 2000;
const noise = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const tri = (u) => 1 - Math.abs((((u % 1) + 1) % 1) * 2 - 1);

// Where and how a moving layer is drawn at a given time. `twins` are extra
// copies (offsets from x, y) that make wrap-around motion seamless.
function animState(l, time) {
  const m = l.motion, kind = kindOf(l);
  if (kind === 'pass') { const q = motionPos(l, time); return { x: q.x, y: q.y, twins: [[0, -q.wrap]] }; }
  const dur = motionDur(l), p = (((time / dur + (m.phase || 0)) % 1) + 1) % 1, a = p * Math.PI * 2;
  const amt = m.amt ?? 1, s = Math.min(doc.w, doc.h), st = { x: l.x, y: l.y };
  switch (kind) {
    case 'spin': st.rot = a; break;
    case 'shake': { const k = Math.floor((p * dur) / 40) + (m.phase || 0) * 1000; st.x += (noise(k) - 0.5) * 0.04 * s * amt; st.y += (noise(k + 57) - 0.5) * 0.04 * s * amt; break; }
    case 'bounce': st.y -= Math.abs(Math.sin(a / 2)) * 0.12 * s * amt; break;
    case 'pulse': st.sc = 1 + 0.08 * amt * Math.sin(a); break;
    case 'wobble': st.rot = Math.sin(a) * 0.2 * amt; break;
    case 'vibe': st.rot = Math.sin(a) * 0.16 * amt; st.y -= Math.abs(Math.sin(a)) * 0.03 * s * amt; break;
    case 'zoom': { const e = Math.min(1, p / 0.7); st.sc = 1 + 0.6 * amt * e * e * (3 - 2 * e); break; }
    case 'orbit': { const r = (m.r ?? 0.3 * s) * amt; st.x += Math.cos(a) * r; st.y += Math.sin(a) * r; break; }
    case 'marquee': { const span = doc.w + l.w; st.x -= p * span; st.twins = [[span, 0]]; break; }
    case 'dvd': {
      const hw = l.w / 2, hh = (l.h || 0) / 2;
      st.x = hw + Math.max(0, doc.w - l.w) * tri(p * 2 + 0.1); st.y = hh + Math.max(0, doc.h - (l.h || 0)) * tri(p * 3 + 0.35);
      break;
    }
    case 'drop': st.y += (1 - Math.min(1, p / 0.5)) * (m.from ?? -0.6 * doc.h); break;
    case 'appear': st.alpha = p >= (m.at ?? 0.55) ? 1 : 0; break;
    case 'blink': st.alpha = p < 0.5 ? 1 : 0; break;
  }
  return st;
}

function drawLayer(c, l, clean, time) {
  // A moving layer holds still at its home position while it is selected, and
  // in still exports (time === null).
  if (!moving(l) || time === null || (!clean && l.id === selId)) {
    const home = { x: l.x, y: l.y };
    if (!clean) livePos.set(l.id, home);
    drawAt(c, l, clean, time, home);
    return;
  }
  const st = animState(l, time);
  const all = [st, ...(st.twins || []).map(([dx, dy]) => ({ ...st, x: st.x + dx, y: st.y + dy }))];
  if (!clean) livePos.set(l.id, all.find((q) => q.x >= 0 && q.x <= doc.w && q.y >= 0 && q.y <= doc.h) || st);
  for (const q of all) drawAt(c, l, clean, time, q);
}
function place(c, l, pos) {
  c.translate(pos.x, pos.y);
  c.rotate(l.rot + (pos.rot || 0));
  if (pos.sc) c.scale(pos.sc, pos.sc);
  if (pos.alpha != null) c.globalAlpha = pos.alpha;
}
function drawAt(c, l, clean, time, pos) {
  c.save();
  if (l.type === 'arrow') {
    const dx = l.x2 - l.x1, dy = l.y2 - l.y1, len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len, hl = Math.min(l.thick * (l.hl || 2.6), len), hw = l.thick * (l.hw || 1.6);
    const bx = l.x2 - ux * hl, by = l.y2 - uy * hl;
    c.strokeStyle = c.fillStyle = l.color;
    c.lineWidth = l.thick;
    c.beginPath(); c.moveTo(l.x1, l.y1); c.lineTo(bx + ux, by + uy); c.stroke();
    c.beginPath(); c.moveTo(l.x2, l.y2); c.lineTo(bx - uy * hw, by + ux * hw); c.lineTo(bx + uy * hw, by - ux * hw); c.fill();
  } else if (l.type === 'image') {
    place(c, l, pos);
    const a = assets.get(l.asset);
    c.beginPath();
    if (l.mask === 'circle') c.ellipse(0, 0, l.w / 2, l.h / 2, 0, 0, Math.PI * 2);
    else c.rect(-l.w / 2, -l.h / 2, l.w, l.h);
    if (a) {
      c.clip();
      c.globalAlpha *= l.opacity;
      const s = Math.max(l.w / aw(a), l.h / ah(a));
      if (l.flip) c.scale(-1, 1);
      c.imageSmoothingQuality = 'high';
      c.drawImage(frameAt(a, time), (-aw(a) * s) / 2, (-ah(a) * s) / 2, aw(a) * s, ah(a) * s);
    } else if (!clean) {
      const u = unit();
      c.fillStyle = 'rgba(128,128,128,.3)'; c.fill();
      c.setLineDash([8 * u, 6 * u]); c.lineWidth = 2 * u; c.strokeStyle = 'rgba(150,150,150,.95)'; c.stroke();
      c.fillStyle = 'rgba(150,150,150,1)'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `600 ${Math.max(12 * u, Math.min(l.w, l.h) * 0.13)}px ${FONTS.Arial}`;
      c.fillText(l.name || 'Image', 0, 0, l.w * 0.9);
    }
  } else if (l.type === 'rect') {
    place(c, l, pos);
    c.fillStyle = l.color;
    c.fillRect(-l.w / 2, -l.h / 2, l.w, l.h);
  } else if (l.type === 'text') {
    const lines = textLines(c, l), lh = l.size * (l.lh || 1.2);
    l.h = lines.length * lh;
    place(c, l, pos);
    c.textAlign = l.align; c.textBaseline = 'middle'; c.fillStyle = l.color;
    const x = l.align === 'left' ? -l.w / 2 : l.align === 'right' ? l.w / 2 : 0;
    lines.forEach((t, i) => {
      const y = -l.h / 2 + (i + 0.5) * lh;
      if (l.stroke > 0) { c.lineJoin = 'round'; c.lineWidth = l.stroke * 2; c.strokeStyle = l.strokeColor; c.strokeText(t, x, y); }
      c.fillText(t, x, y);
    });
  }
  c.restore();
}

function draw(c, clean, time = 0) {
  c.fillStyle = doc.bg;
  c.fillRect(0, 0, doc.w, doc.h);
  for (const l of doc.layers) if (l.visible !== false) drawLayer(c, l, clean, time);
}

function render() {
  draw(ctx, false, performance.now());
  const u = unit();
  if (!doc.layers.length) {
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `${20 * u}px ${FONTS.Arial}`;
    ctx.fillText('Upload an image or pick a template to start', doc.w / 2, doc.h / 2, doc.w * 0.9);
  }
  const l = selected();
  if (!l) return;
  ctx.save();
  ctx.strokeStyle = '#4cc2ff'; ctx.lineWidth = 1.5 * u;
  if (l.type !== 'arrow') {
    ctx.translate(l.x, l.y); ctx.rotate(l.rot);
    ctx.strokeRect(-l.w / 2, -l.h / 2, l.w, l.h);
    ctx.beginPath(); ctx.moveTo(0, -l.h / 2); ctx.lineTo(0, -l.h / 2 - 28 * u); ctx.stroke();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  ctx.fillStyle = '#fff';
  for (const h of handles(l)) {
    ctx.beginPath(); ctx.arc(h.x, h.y, 6 * u, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function sizeCanvas() {
  canvas.width = doc.w; canvas.height = doc.h;
}

/* ---------- geometry / hit testing ---------- */

const unit = () => doc.w / (canvas.getBoundingClientRect().width || doc.w);
function pt(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) * doc.w) / r.width, y: ((e.clientY - r.top) * doc.h) / r.height };
}
function toLocal(l, p) {
  const dx = p.x - l.x, dy = p.y - l.y, c = Math.cos(-l.rot), s = Math.sin(-l.rot);
  return { x: dx * c - dy * s, y: dx * s + dy * c };
}
function hitLayer(l, p) {
  if (l.type === 'arrow') {
    const dx = l.x2 - l.x1, dy = l.y2 - l.y1, len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((p.x - l.x1) * dx + (p.y - l.y1) * dy) / len2));
    return Math.hypot(p.x - l.x1 - t * dx, p.y - l.y1 - t * dy) <= Math.max(l.thick * 1.6, 8 * unit());
  }
  const live = moving(l) && l.id !== selId && livePos.get(l.id);
  const q = toLocal(live ? { ...l, x: live.x, y: live.y } : l, p);
  return Math.abs(q.x) <= l.w / 2 && Math.abs(q.y) <= (l.h || 0) / 2;
}
function handles(l) {
  if (l.type === 'arrow') return [{ k: 'p1', x: l.x1, y: l.y1 }, { k: 'p2', x: l.x2, y: l.y2 }];
  const w = l.w / 2, h = (l.h || 0) / 2;
  const loc = [['nw', -w, -h], ['ne', w, -h], ['se', w, h], ['sw', -w, h], ['e', w, 0], ['w', -w, 0], ['rot', 0, -h - 28 * unit()]];
  if (l.type !== 'text') loc.push(['n', 0, -h], ['s', 0, h]);
  const c = Math.cos(l.rot), s = Math.sin(l.rot);
  return loc.map(([k, x, y]) => ({ k, x: l.x + x * c - y * s, y: l.y + x * s + y * c }));
}

/* ---------- pointer interaction ---------- */

let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  if (e.button) return;
  const p = pt(e), u = unit();
  let l = selected(), mode = null;
  if (l) mode = handles(l).find((h) => Math.hypot(h.x - p.x, h.y - p.y) < 12 * u)?.k || null;
  if (!mode) {
    l = [...doc.layers].reverse().find((x) => x.visible !== false && hitLayer(x, p)) || null;
    if ((l ? l.id : null) !== selId) select(l ? l.id : null);
    if (l) mode = 'move';
  }
  if (!mode) return;
  canvas.setPointerCapture(e.pointerId);
  drag = { mode, p, o: structuredClone(l), moved: false };
});
canvas.addEventListener('pointermove', (e) => {
  const p = pt(e);
  if (!drag) {
    const l = selected();
    const onHandle = l && handles(l).some((h) => Math.hypot(h.x - p.x, h.y - p.y) < 12 * unit());
    canvas.style.cursor = onHandle ? 'crosshair' : doc.layers.some((x) => x.visible !== false && hitLayer(x, p)) ? 'move' : 'default';
    return;
  }
  const l = selected(), o = drag.o, dx = p.x - drag.p.x, dy = p.y - drag.p.y;
  if (!l) return;
  drag.moved = true;
  switch (drag.mode) {
    case 'move':
      if (l.type === 'arrow') { l.x1 = o.x1 + dx; l.y1 = o.y1 + dy; l.x2 = o.x2 + dx; l.y2 = o.y2 + dy; }
      else { l.x = o.x + dx; l.y = o.y + dy; }
      break;
    case 'p1': l.x1 = p.x; l.y1 = p.y; break;
    case 'p2': l.x2 = p.x; l.y2 = p.y; break;
    case 'rot': {
      let a = Math.atan2(p.y - o.y, p.x - o.x) + Math.PI / 2;
      if (e.shiftKey) a = Math.round(a / (Math.PI / 12)) * (Math.PI / 12);
      l.rot = a;
      break;
    }
    case 'e': case 'w': l.w = Math.max(20, 2 * Math.abs(toLocal(o, p).x)); break;
    case 'n': case 's': l.h = Math.max(20, 2 * Math.abs(toLocal(o, p).y)); break;
    default: {
      const q = toLocal(o, p);
      const f = Math.max(0.05, Math.hypot(q.x, q.y) / (Math.hypot(o.w / 2, o.h / 2) || 1));
      l.w = o.w * f;
      if (l.type === 'text') l.size = o.size * f; else l.h = o.h * f;
    }
  }
  render();
});
const endDrag = () => {
  if (!drag) return;
  if (drag.moved) { commit(); buildProps(); }
  drag = null;
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('dblclick', () => {
  if (selected()?.type === 'text') { const t = $('#props textarea'); t.focus(); t.select(); }
});

/* ---------- layer operations ---------- */

function addLayer(l) { doc.layers.push(l); selId = l.id; commit(); refresh(); }
function removeLayer(id) {
  doc.layers = doc.layers.filter((l) => l.id !== id);
  if (selId === id) selId = null;
  commit(); refresh();
}
function duplicate(l) {
  const c = { ...structuredClone(l), id: uid() }, d = doc.w * 0.03;
  if (c.type === 'arrow') { c.x1 += d; c.x2 += d; c.y1 += d; c.y2 += d; } else { c.x += d; c.y += d; }
  doc.layers.splice(doc.layers.indexOf(l) + 1, 0, c);
  selId = c.id; commit(); refresh();
}
function reorder(l, d) {
  const i = doc.layers.indexOf(l), j = i + d;
  if (j < 0 || j >= doc.layers.length) return;
  doc.layers.splice(i, 1); doc.layers.splice(j, 0, l);
  commit(); refresh();
}
function layerLabel(l) {
  if (l.type === 'text') return l.text.split('\n')[0] || 'Text';
  if (l.type === 'arrow') return 'Arrow';
  if (l.type === 'rect') return 'Box';
  const a = assets.get(l.asset);
  return a ? a.name : `${l.name || 'Image'} (empty)`;
}

/* ---------- side panels ---------- */

function renderAssets() {
  $('#assets').replaceChildren(...[...assets.values()].map((a) => {
    const add = el('button', { title: `Place ${a.name}`, onclick: () => useAsset(a.id) }, el('img', { src: a.url, alt: a.name }));
    if (a.builtin) return el('div', { className: 'thumb' }, add);
    const del = el('button', { className: 'x', title: `Remove ${a.name}`, textContent: '×', onclick: () => removeAsset(a.id) });
    del.setAttribute('aria-label', `Remove ${a.name}`);
    return el('div', { className: 'thumb' }, add, del);
  }));
}

function renderLayers() {
  $('#layers').replaceChildren(...[...doc.layers].reverse().map((l) => {
    const i = doc.layers.indexOf(l);
    const mini = (text, title, fn, disabled) => el('button', { className: 'mini', textContent: text, title, disabled: !!disabled, onclick: fn });
    return el('li', { className: (l.id === selId ? 'sel ' : '') + (l.visible === false ? 'off' : '') },
      el('button', { className: 'name', textContent: layerLabel(l), onclick: () => select(l.id) }),
      mini(l.visible === false ? '○' : '●', l.visible === false ? 'Show' : 'Hide', () => { l.visible = l.visible === false; commit(); refresh(); }),
      mini('↑', 'Bring forward', () => reorder(l, 1), i === doc.layers.length - 1),
      mini('↓', 'Send backward', () => reorder(l, -1), i === 0),
      mini('×', 'Delete', () => removeLayer(l.id)));
  }));
}

function row(label, control) { return el('label', { className: 'row' }, el('span', { textContent: label }), control); }
function field(type, value, on, attrs = {}) {
  const i = el('input', { type, ...attrs });
  if (type === 'checkbox') i.checked = value; else i.value = value;
  i.addEventListener('input', () => {
    if (type === 'number' && i.value === '') return;
    on(type === 'checkbox' ? i.checked : type === 'number' || type === 'range' ? +i.value : i.value);
    render();
  });
  i.addEventListener('change', commit);
  return i;
}
function dropdown(options, value, on) {
  const s = el('select', {}, ...options.map((o) => el('option', { value: o, textContent: o })));
  s.value = value;
  s.addEventListener('change', () => { on(s.value); render(); commit(); });
  return s;
}

function buildProps() {
  const l = selected(), box = $('#props');
  if (!l) { box.replaceChildren(el('p', { className: 'empty', textContent: 'Click something on the canvas to edit it.' })); return; }
  const rows = [];
  const r1 = (n) => Math.round(n * 10) / 10;
  if (l.type === 'text') {
    const ta = el('textarea', { value: l.text, rows: 3 });
    ta.setAttribute('aria-label', 'Text');
    ta.addEventListener('input', () => { l.text = ta.value; render(); });
    ta.addEventListener('change', commit);
    rows.push(ta,
      row('Font', dropdown(Object.keys(FONTS), l.font, (v) => (l.font = v))),
      row('Size', field('number', r1(l.size), (v) => (l.size = Math.max(4, v)), { min: 4, step: 1 })),
      row('Color', field('color', l.color, (v) => (l.color = v))),
      row('Bold', field('checkbox', l.bold, (v) => (l.bold = v))),
      row('Align', dropdown(['left', 'center', 'right'], l.align, (v) => (l.align = v))),
      row('Outline', field('number', r1(l.stroke), (v) => (l.stroke = Math.max(0, v)), { min: 0, step: 1 })),
      row('Outline color', field('color', l.strokeColor, (v) => (l.strokeColor = v))));
  } else if (l.type === 'image') {
    rows.push(
      row('Shape', dropdown(['rectangle', 'circle'], l.mask === 'circle' ? 'circle' : 'rectangle', (v) => {
        l.mask = v === 'circle' ? 'circle' : 'none';
        if (l.mask === 'circle') l.w = l.h = Math.min(l.w, l.h);
      })),
      row('Opacity', field('range', l.opacity, (v) => (l.opacity = v), { min: 0.05, max: 1, step: 0.05 })),
      row('Flip', field('checkbox', l.flip, (v) => (l.flip = v))));
  } else if (l.type === 'rect') {
    rows.push(row('Color', field('color', l.color, (v) => (l.color = v))));
  } else {
    rows.push(
      row('Color', field('color', l.color, (v) => (l.color = v))),
      row('Thickness', field('number', r1(l.thick), (v) => (l.thick = Math.max(1, v)), { min: 1, step: 1 })));
  }
  if (l.type !== 'arrow') {
    rows.push(row('Rotation', field('number', Math.round((l.rot * 180) / Math.PI), (v) => (l.rot = (v * Math.PI) / 180), { step: 1 })));
    const names = ['None', ...Object.values(ANIMS)];
    const pick = dropdown(names, l.motion ? ANIMS[kindOf(l)] : 'None', (v) => {
      const kind = Object.keys(ANIMS).find((k) => ANIMS[k] === v);
      if (!kind) delete l.motion;
      else l.motion = kind === 'pass' ? passDefaults() : { kind, dur: ANIM_MS[kind] };
    });
    pick.addEventListener('change', () => { buildProps(); syncBar(); });
    rows.push(row('Animation', pick));
    if (l.motion) {
      rows.push(row('Loop seconds', field('number', Math.round(motionDur(l) / 10) / 100, (v) => (l.motion.dur = Math.min(10000, Math.max(200, v * 1000))), { min: 0.2, max: 10, step: 0.05 })));
      if (HAS_STRENGTH.has(kindOf(l))) rows.push(row('Strength', field('number', l.motion.amt ?? 1, (v) => (l.motion.amt = v), { min: 0, max: 5, step: 0.1 })));
      rows.push(el('p', { className: 'hint', textContent: 'It plays whenever it is not selected: click the background to watch. Download GIF keeps the animation.' }));
    }
  }
  const acts = el('div', { className: 'btns' },
    el('button', { textContent: 'Duplicate', onclick: () => duplicate(l) }),
    el('button', { textContent: 'Delete', onclick: () => removeLayer(l.id) }));
  if (l.type === 'image' && assets.has(l.asset)) {
    acts.prepend(el('button', { textContent: 'Swap image', title: 'Empty this slot, then click another image', onclick: () => { l.asset = null; commit(); refresh(); } }));
  }
  rows.push(acts);
  if (l.type === 'image' && !assets.has(l.asset)) rows.push(el('p', { className: 'hint', textContent: 'Empty slot: click one of your images to fill it.' }));
  box.replaceChildren(...rows);
}

function syncBar() {
  $('#undo').disabled = hi === 0;
  $('#redo').disabled = hi === hist.length - 1;
  $('#bg').value = doc.bg;
  $('#size').value = `${doc.w}x${doc.h}`;
  $('#gif').hidden = !animated().length && !hasMotion();
}

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ---------- toolbar ---------- */

$('#size').append(...Object.entries(SIZES).map(([v, n]) => el('option', { value: v, textContent: `${n} (${v.replace('x', '×')})` })));
$('#size').addEventListener('change', (e) => {
  const [w, h] = e.target.value.split('x').map(Number);
  const sx = w / doc.w, sy = h / doc.h, s = Math.min(sx, sy);
  for (const l of doc.layers) {
    if (l.type === 'arrow') { l.x1 *= sx; l.x2 *= sx; l.y1 *= sy; l.y2 *= sy; l.thick *= s; continue; }
    l.x *= sx; l.y *= sy; l.w *= s;
    if (l.motion && l.motion.bx != null) { l.motion.bx *= sx; l.motion.by *= sy; }
    if (l.motion && l.motion.r) l.motion.r *= s;
    if (l.type === 'text') { l.size *= s; l.stroke *= s; } else l.h *= s;
  }
  doc.w = w; doc.h = h;
  sizeCanvas(); commit(); refresh(); renderTemplates();
});
$('#bg').addEventListener('input', (e) => { doc.bg = e.target.value; render(); });
$('#bg').addEventListener('change', commit);
$('#undo').onclick = () => travel(-1);
$('#redo').onclick = () => travel(1);

function exportBlob() {
  const c = el('canvas', { width: doc.w, height: doc.h });
  draw(c.getContext('2d'), true, null);
  return new Promise((res) => c.toBlob(res, 'image/png'));
}
$('#download').onclick = async () => {
  const url = URL.createObjectURL(await exportBlob());
  el('a', { href: url, download: 'meme.png' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};
/* ---------- animated GIF export ---------- */

const GIF_MAX = 640; // longest side of an exported GIF, to keep files a sane size
const pause = () => new Promise((r) => setTimeout(r));

function lzw(px) {
  const CLEAR = 256, EOI = 257, out = [];
  let next = EOI + 1, size = 9, cur = 0, bits = 0;
  const emit = (code) => {
    cur |= code << bits; bits += size;
    while (bits >= 8) { out.push(cur & 255); cur >>>= 8; bits -= 8; }
  };
  const table = new Map();
  emit(CLEAR);
  let prefix = px[0];
  for (let i = 1; i < px.length; i++) {
    const k = px[i], key = (prefix << 8) | k, hit = table.get(key);
    if (hit !== undefined) { prefix = hit; continue; }
    emit(prefix);
    if (next === 4096) { emit(CLEAR); table.clear(); next = EOI + 1; size = 9; }
    else { if (next >= 1 << size) size++; table.set(key, next++); }
    prefix = k;
  }
  emit(prefix); emit(EOI);
  if (bits > 0) out.push(cur & 255);
  return Uint8Array.from(out);
}

// Median cut over a 15-bit colour histogram. Returns the 256-colour palette and
// a lookup from 15-bit colour to palette index.
function buildPalette(cnt, sr, sg, sb) {
  const comp = [(k) => k >> 10, (k) => (k >> 5) & 31, (k) => k & 31];
  const first = [];
  for (let k = 0; k < 32768; k++) if (cnt[k]) first.push(k);
  const boxes = [first];
  while (boxes.length < 256) {
    let best = -1, bi = -1, bax = 0;
    boxes.forEach((b, i) => {
      if (b.length < 2) return;
      const lo = [31, 31, 31], hi = [0, 0, 0];
      let n = 0;
      for (const k of b) {
        n += cnt[k];
        for (let a = 0; a < 3; a++) { const v = comp[a](k); if (v < lo[a]) lo[a] = v; if (v > hi[a]) hi[a] = v; }
      }
      const r = hi.map((v, a) => v - lo[a]), ax = r.indexOf(Math.max(...r));
      const score = (r[ax] + 1) * Math.sqrt(n);
      if (score > best) { best = score; bi = i; bax = ax; }
    });
    if (bi < 0) break;
    const b = boxes[bi], f = comp[bax];
    b.sort((x, y) => f(x) - f(y));
    let n = 0, acc = 0, cut = 1;
    for (const k of b) n += cnt[k];
    for (let i = 0; i < b.length - 1; i++) { acc += cnt[b[i]]; cut = i + 1; if (acc >= n / 2) break; }
    boxes.splice(bi, 1, b.slice(0, cut), b.slice(cut));
  }
  const palette = new Uint8Array(768), lut = new Uint8Array(32768);
  boxes.forEach((b, i) => {
    let n = 0, r = 0, g = 0, bl = 0;
    for (const k of b) { n += cnt[k]; r += sr[k]; g += sg[k]; bl += sb[k]; lut[k] = i; }
    palette.set([Math.round(r / n), Math.round(g / n), Math.round(bl / n)], i * 3);
  });
  return { palette, lut };
}

async function exportGif(progress) {
  const anims = animated();
  const movers = doc.layers.filter(moving);
  const total = Math.min(10000, Math.max(...anims.map((a) => a.total), ...movers.map(motionDur)));
  // A frame wherever any animated image changes, on GIF's 10ms grid, 20ms apart at least.
  // Moving layers add steady frames: 50 a second for the pass animation, 25 for the rest.
  const cuts = new Set([0]);
  const step = movers.some((l) => kindOf(l) === 'pass') ? 20 : 40;
  if (movers.length) for (let t = 0; t <= total - step; t += step) cuts.add(t);
  const times = [];
  for (const t of [...cuts].sort((x, y) => x - y)) if (!times.length || t - times.at(-1) >= 20) times.push(t);
  const end = Math.max(Math.round(total / 10) * 10, times.at(-1) + 20);

  const k = Math.min(1, GIF_MAX / Math.max(doc.w, doc.h));
  const W = Math.round(doc.w * k), H = Math.round(doc.h * k);
  const g = el('canvas', { width: W, height: H }).getContext('2d', { willReadFrequently: true });
  g.setTransform(k, 0, 0, k, 0, 0);
  const grab = (t) => { draw(g, true, t + 0.01); return g.getImageData(0, 0, W, H).data; };
  const key = (d, i) => ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3);

  const cnt = new Uint32Array(32768), sr = new Float64Array(32768), sg = new Float64Array(32768), sb = new Float64Array(32768);
  for (let f = 0; f < times.length; f++) {
    const d = grab(times[f]);
    for (let i = 0; i < d.length; i += 4) { const c = key(d, i); cnt[c]++; sr[c] += d[i]; sg[c] += d[i + 1]; sb[c] += d[i + 2]; }
    progress(`Reading frames ${f + 1}/${times.length}`);
    await pause();
  }
  const { palette, lut } = buildPalette(cnt, sr, sg, sb);

  const le = (n) => [n & 255, n >> 8];
  const out = [
    new Uint8Array([71, 73, 70, 56, 57, 97, ...le(W), ...le(H), 0xf7, 0, 0]), palette,
    new Uint8Array([0x21, 0xff, 11, ...[...'NETSCAPE2.0'].map((c) => c.charCodeAt(0)), 3, 1, 0, 0, 0]),
  ];
  let prev = null;
  for (let f = 0; f < times.length; f++) {
    const d = grab(times[f]), idx = new Uint8Array(W * H);
    for (let p = 0, i = 0; p < idx.length; p++, i += 4) idx[p] = lut[key(d, i)];
    // Only encode the rectangle that changed since the previous frame.
    let x0 = 0, y0 = 0, x1 = W - 1, y1 = H - 1;
    if (prev) {
      x0 = W; y0 = H; x1 = -1; y1 = -1;
      for (let y = 0, p = 0; y < H; y++) for (let x = 0; x < W; x++, p++) {
        if (idx[p] !== prev[p]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      if (x1 < 0) x0 = y0 = x1 = y1 = 0;
    }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, px = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) px.set(idx.subarray((y0 + y) * W + x0, (y0 + y) * W + x0 + w), y * w);
    const delay = Math.round(((times[f + 1] ?? end) - times[f]) / 10);
    out.push(new Uint8Array([0x21, 0xf9, 4, 4, ...le(delay), 0, 0, 0x2c, ...le(x0), ...le(y0), ...le(w), ...le(h), 0, 8]));
    const data = lzw(px);
    for (let i = 0; i < data.length; i += 255) {
      const n = Math.min(255, data.length - i);
      out.push(new Uint8Array([n]), data.subarray(i, i + n));
    }
    out.push(new Uint8Array([0]));
    prev = idx;
    progress(`Encoding GIF ${f + 1}/${times.length}`);
    await pause();
  }
  out.push(new Uint8Array([0x3b]));
  return new Blob(out, { type: 'image/gif' });
}
$('#gif').onclick = async () => {
  const btn = $('#gif');
  btn.disabled = true;
  try {
    const blob = await exportGif(toast);
    const url = URL.createObjectURL(blob);
    el('a', { href: url, download: 'meme.gif' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast(`GIF saved (${(blob.size / 1048576).toFixed(1)} MB)`);
  } catch (e) {
    console.error(e);
    toast("Couldn't make the GIF");
  }
  btn.disabled = false;
};

$('#copy').onclick = async () => {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': exportBlob() })]);
    toast('Copied to clipboard');
  } catch {
    toast("Couldn't copy here. Use Download instead.");
  }
};

$('#addText').onclick = () => addLayer(mkText({ x: doc.w / 2, y: doc.h / 2, w: doc.w * 0.5, size: Math.min(doc.w, doc.h) * 0.06 }));
$('#addArrow').onclick = () => addLayer(mkArrow({ x1: doc.w * 0.3, y1: doc.h * 0.3, x2: doc.w * 0.6, y2: doc.h * 0.6, thick: Math.min(doc.w, doc.h) * 0.034 }));
$('#addBox').onclick = () => { const s = Math.min(doc.w, doc.h); addLayer(mkRect({ x: doc.w / 2, y: doc.h / 2, w: s * 0.4, h: s * 0.15 })); };
$('#addSlot').onclick = () => { const s = Math.min(doc.w, doc.h) * 0.3; addLayer(mkImage({ x: doc.w / 2, y: doc.h / 2, w: s, h: s })); };

// Template buttons, each with a small preview drawn by the real renderer.
function renderTemplates() {
  const live = doc, W = 220, H = Math.round((W * live.h) / live.w);
  const buttons = Object.keys(TEMPLATES).map((name) => {
    const cv = el('canvas', { width: W, height: H });
    const g = cv.getContext('2d');
    g.setTransform(W / live.w, 0, 0, W / live.w, 0, 0);
    try {
      doc = { w: live.w, h: live.h, ...TEMPLATES[name](live.w, live.h) };
      draw(g, false, 1900);
    } finally { doc = live; }
    return el('button', {
      title: name,
      onclick: () => { Object.assign(doc, TEMPLATES[name](doc.w, doc.h)); selId = null; commit(); refresh(); },
    }, cv, el('span', { textContent: ANIMATED.has(name) ? `${name} (GIF)` : name }));
  });
  livePos.clear();
  $('#templates').replaceChildren(...buttons);
}

/* ---------- upload, drop, paste, keyboard ---------- */

$('#file').addEventListener('change', (e) => { addFiles([...e.target.files]); e.target.value = ''; });
addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('dragging'); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('dragging'); });
addEventListener('drop', (e) => {
  e.preventDefault();
  document.body.classList.remove('dragging');
  addFiles([...e.dataTransfer.files], e.target === canvas ? pt(e) : null);
});
addEventListener('paste', (e) => {
  const files = [...e.clipboardData.files];
  if (files.some((f) => f.type.startsWith('image/'))) { e.preventDefault(); addFiles(files, true); }
});
addEventListener('keydown', (e) => {
  if (e.target.matches('input, textarea, select')) return;
  const l = selected(), mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (mod && k === 'z') { e.preventDefault(); travel(e.shiftKey ? 1 : -1); return; }
  if (mod && k === 'y') { e.preventDefault(); travel(1); return; }
  if (!l) return;
  if (k === 'delete' || k === 'backspace') { e.preventDefault(); removeLayer(l.id); }
  else if (k === 'escape') select(null);
  else if (mod && k === 'd') { e.preventDefault(); duplicate(l); }
  else if (k.startsWith('arrow')) {
    e.preventDefault();
    const d = e.shiftKey ? 10 : 1, dx = k === 'arrowleft' ? -d : k === 'arrowright' ? d : 0, dy = k === 'arrowup' ? -d : k === 'arrowdown' ? d : 0;
    if (l.type === 'arrow') { l.x1 += dx; l.x2 += dx; l.y1 += dy; l.y2 += dy; } else { l.x += dx; l.y += dy; }
    render(); commit();
  }
});
addEventListener('resize', render);

/* ---------- boot ---------- */

sizeCanvas();
refresh();
renderTemplates();
(async () => {
  try {
    const r = await fetch('assets/fish.png');
    if (r.ok) await registerAsset(FISH, 'Fish', await r.blob(), true);
  } catch {}
  renderTemplates();
  renderAssets();
  refresh();
  const rows = (await store('readonly', (s) => s.getAll())) || [];
  for (const r of rows) await registerAsset(r.id, r.name, r.blob);
  renderAssets();
  refresh();
})();
// Keep animated images playing in the editor.
(function tick() {
  if (!drag && (animated().length || hasMotion())) render();
  requestAnimationFrame(tick);
})();
