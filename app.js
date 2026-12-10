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
const mkArrow = (o) => ({ id: uid(), type: 'arrow', color: '#ffffff', ...o });

const FISH = 'builtin-fish'; // bundled default image, assets/fish.png

const TEMPLATES = {
  'Pass the ___ down': (w, h) => {
    const s = Math.min(w, h);
    return {
      bg: '#35333f',
      layers: [
        mkArrow({ x1: 0.05 * w, y1: 0.05 * h, x2: 0.5 * w, y2: 0.41 * h, thick: 0.034 * s }),
        mkArrow({ x1: 0.48 * w, y1: 0.61 * h, x2: 0.07 * w, y2: 0.97 * h, thick: 0.034 * s }),
        mkImage({ name: 'Face', x: 0.3 * w, y: 0.31 * h, w: 0.3 * s, h: 0.3 * s, mask: 'circle', motion: { dur: 2000 } }),
        mkImage({ name: 'Fish', asset: FISH, x: w - 0.226 * s, y: 0.55 * h, w: 0.452 * s, h: 0.416 * s }),
        mkText({ text: 'Pass the ___\ndown', x: 0.73 * w, y: 0.27 * h, w: 0.46 * s, size: 0.055 * s }),
      ],
    };
  },
  'Pass the ___ up': (w, h) => {
    const s = Math.min(w, h);
    return {
      bg: '#35333f',
      layers: [
        mkArrow({ x1: 0.05 * w, y1: 0.95 * h, x2: 0.5 * w, y2: 0.59 * h, thick: 0.034 * s }),
        mkArrow({ x1: 0.48 * w, y1: 0.39 * h, x2: 0.07 * w, y2: 0.03 * h, thick: 0.034 * s }),
        mkImage({ name: 'Face', x: 0.3 * w, y: 0.69 * h, w: 0.3 * s, h: 0.3 * s, mask: 'circle', motion: { dur: 2000 } }),
        mkImage({ name: 'Fish', asset: FISH, x: w - 0.226 * s, y: 0.45 * h, w: 0.452 * s, h: 0.416 * s }),
        mkText({ text: 'Pass the ___\nup', x: 0.73 * w, y: 0.76 * h, w: 0.46 * s, size: 0.055 * s }),
      ],
    };
  },
  'Top and bottom caption': (w, h) => {
    const s = Math.min(w, h);
    const cap = { font: 'Impact', size: 0.09 * s, w: 0.92 * w, stroke: 0.006 * s };
    return {
      bg: '#000000',
      layers: [
        mkImage({ name: 'Picture', x: w / 2, y: h / 2, w, h }),
        mkText({ ...cap, text: 'TOP TEXT', x: w / 2, y: 0.09 * h }),
        mkText({ ...cap, text: 'BOTTOM TEXT', x: w / 2, y: 0.91 * h }),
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
    if (l.mask !== 'circle') {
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

// Where a "follow the arrows" layer is at a given time: it travels along every
// visible arrow in layer order, starting and ending just out of reach of the
// first and last arrow so it slides in and out.
function motionPos(l, time) {
  const pts = [];
  for (const a of doc.layers) if (a.type === 'arrow' && a.visible !== false) pts.push([a.x1, a.y1], [a.x2, a.y2]);
  if (!pts.length) return l;
  const pad = Math.max(l.w, l.h || 0) * 0.9;
  const ext = (p, q) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1; return [p[0] + ((p[0] - q[0]) / d) * pad, p[1] + ((p[1] - q[1]) / d) * pad]; };
  pts.unshift(ext(pts[0], pts[1]));
  pts.push(ext(pts.at(-1), pts.at(-2)));
  const lens = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  const dur = l.motion.dur || 2000;
  let d = ((time % dur) / dur) * lens.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) {
      const f = lens[i] ? d / lens[i] : 0;
      return { x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, y: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f };
    }
    d -= lens[i];
  }
  return l;
}
const moving = (l) => l.motion && l.type !== 'arrow' && l.visible !== false;
const hasMotion = () => doc.layers.some(moving) && doc.layers.some((l) => l.type === 'arrow' && l.visible !== false);
const livePos = new Map(); // id -> where a moving layer was last drawn in the editor

function drawLayer(c, l, clean, time) {
  // A moving layer holds still at its home position while it is selected.
  const pos = moving(l) && (clean || l.id !== selId) ? motionPos(l, time) : l;
  if (!clean) livePos.set(l.id, pos);
  c.save();
  if (l.type === 'arrow') {
    const dx = l.x2 - l.x1, dy = l.y2 - l.y1, len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len, hl = Math.min(l.thick * 2.6, len), hw = l.thick * 1.6;
    const bx = l.x2 - ux * hl, by = l.y2 - uy * hl;
    c.strokeStyle = c.fillStyle = l.color;
    c.lineWidth = l.thick;
    c.beginPath(); c.moveTo(l.x1, l.y1); c.lineTo(bx + ux, by + uy); c.stroke();
    c.beginPath(); c.moveTo(l.x2, l.y2); c.lineTo(bx - uy * hw, by + ux * hw); c.lineTo(bx + uy * hw, by - ux * hw); c.fill();
  } else if (l.type === 'image') {
    c.translate(pos.x, pos.y); c.rotate(l.rot);
    const a = assets.get(l.asset);
    c.beginPath();
    if (l.mask === 'circle') c.ellipse(0, 0, l.w / 2, l.h / 2, 0, 0, Math.PI * 2);
    else c.rect(-l.w / 2, -l.h / 2, l.w, l.h);
    if (a) {
      c.clip();
      c.globalAlpha = l.opacity;
      const s = Math.max(l.w / aw(a), l.h / ah(a));
      if (l.flip) c.scale(-1, 1);
      c.imageSmoothingQuality = 'high';
      c.drawImage(frameAt(a, time), (-aw(a) * s) / 2, (-ah(a) * s) / 2, aw(a) * s, ah(a) * s);
    } else if (!clean) {
      const u = unit();
      c.fillStyle = 'rgba(255,255,255,.1)'; c.fill();
      c.setLineDash([8 * u, 6 * u]); c.lineWidth = 2 * u; c.strokeStyle = 'rgba(255,255,255,.6)'; c.stroke();
      c.fillStyle = 'rgba(255,255,255,.8)'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `600 ${Math.max(12 * u, Math.min(l.w, l.h) * 0.13)}px ${FONTS.Arial}`;
      c.fillText(l.name || 'Image', 0, 0, l.w * 0.9);
    }
  } else if (l.type === 'text') {
    const lines = textLines(c, l), lh = l.size * 1.2;
    l.h = lines.length * lh;
    c.translate(pos.x, pos.y); c.rotate(l.rot);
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
  if (l.type === 'image') loc.push(['n', 0, -h], ['s', 0, h]);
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
      if (l.type === 'image') l.h = o.h * f; else l.size = o.size * f;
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
  } else {
    rows.push(
      row('Color', field('color', l.color, (v) => (l.color = v))),
      row('Thickness', field('number', r1(l.thick), (v) => (l.thick = Math.max(1, v)), { min: 1, step: 1 })));
  }
  if (l.type !== 'arrow') {
    rows.push(row('Rotation', field('number', Math.round((l.rot * 180) / Math.PI), (v) => (l.rot = (v * Math.PI) / 180), { step: 1 })));
    const follow = field('checkbox', !!l.motion, (v) => { if (v) l.motion = { dur: 2000 }; else delete l.motion; });
    follow.addEventListener('change', buildProps);
    rows.push(row('Follow arrows', follow));
    if (l.motion) {
      rows.push(
        row('Seconds', field('number', l.motion.dur / 1000, (v) => (l.motion.dur = Math.min(10000, Math.max(200, v * 1000))), { min: 0.2, max: 10, step: 0.1 })),
        el('p', { className: 'hint', textContent: 'Travels along the arrows whenever it is not selected. Click the canvas background to watch it.' }));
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
    if (l.type === 'image') l.h *= s; else { l.size *= s; l.stroke *= s; }
  }
  doc.w = w; doc.h = h;
  sizeCanvas(); commit(); refresh();
});
$('#bg').addEventListener('input', (e) => { doc.bg = e.target.value; render(); });
$('#bg').addEventListener('change', commit);
$('#undo').onclick = () => travel(-1);
$('#redo').onclick = () => travel(1);

function exportBlob() {
  const c = el('canvas', { width: doc.w, height: doc.h });
  draw(c.getContext('2d'), true);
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
  const movers = hasMotion() ? doc.layers.filter(moving) : [];
  const total = Math.min(10000, Math.max(...anims.map((a) => a.total), ...movers.map((l) => l.motion.dur || 2000)));
  // A frame wherever any animated image changes, on GIF's 10ms grid, 20ms apart at least.
  // Moving layers need a steady 25 frames a second on top of that.
  const cuts = new Set([0]);
  if (movers.length) for (let t = 0; t < total; t += 40) cuts.add(t);
  for (const a of anims) {
    for (let base = 0; base < total; base += a.total) {
      for (const f of a.frames) { const t = Math.round((base + f.t) / 10) * 10; if (t < total) cuts.add(t); }
    }
  }
  const times = [];
  for (const t of [...cuts].sort((x, y) => x - y)) if (!times.length || t - times.at(-1) >= 20) times.push(t);
  const end = Math.max(Math.round(total / 10) * 10, times.at(-1) + 20);

  const k = Math.min(1, GIF_MAX / Math.max(doc.w, doc.h));
  const W = Math.round(doc.w * k), H = Math.round(doc.h * k);
  const g = el('canvas', { width: W, height: H }).getContext('2d', { willReadFrequently: true });
  g.setTransform(k, 0, 0, k, 0, 0);
  const grab = (t) => { draw(g, true, t + 1); return g.getImageData(0, 0, W, H).data; };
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
$('#addSlot').onclick = () => { const s = Math.min(doc.w, doc.h) * 0.3; addLayer(mkImage({ x: doc.w / 2, y: doc.h / 2, w: s, h: s })); };

$('#templates').append(...Object.keys(TEMPLATES).map((name) => el('button', {
  textContent: name,
  onclick: () => { Object.assign(doc, TEMPLATES[name](doc.w, doc.h)); selId = null; commit(); refresh(); },
})));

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
(async () => {
  try {
    const r = await fetch('assets/fish.png');
    if (r.ok) await registerAsset(FISH, 'Fish', await r.blob(), true);
  } catch {}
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
