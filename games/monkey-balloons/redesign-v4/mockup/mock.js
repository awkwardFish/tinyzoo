// Monkey balloons redesign v4 (Phase 1) moving mockup. Deterministic: window.setup(), window.step() -> jpeg frame.
// Round 2 (after Erez t147u/t149u). Prototype art: bananas, ice ledges, clouds, rope (flagged). Scenes/animals/monkey parts are approved art v1 or main.
'use strict';
const W = 390, H = 844, FPS = 30;
let DPR = 2, cv, ctx;
const IMG = {};
const ART = ['beach.webp','night.webp','snow.webp','candy.webp','jungle-old.webp','river-sky-portrait.webp','river-far.webp','river-mid.webp','river-fg-left.webp',
 'friend-turtle.png','friend-panda.png','friend-hippo.png','friend-penguin.png','friend-lion.png','friend-giraffe.png','friend-elephant.png','jungle-sky-portrait.webp','jungle-far.webp','jungle-mid.webp','jungle-fg-left.webp',
 'finale-trunk-tile.webp','finale-trunk-base.webp','finale-trunk-top.webp','finale-branch.webp','finale-leaves-tip.webp','finale-leaves-cluster-a.webp','finale-leaves-cluster-b.webp',
 'monkey_sit_hold.png','monkey_sit_cheer.png','monkey_sit_oh.png','monkey_hang.png','monkey_hang_cheer.png','monkey_sit_munch.png','monkey_sit_rest.png','monkey_sit_rest_oh.png',
 'proto-bananas.png','proto-basket.png','proto-bird.webp','proto-gift.png'];
const COL = { red:'#ff4b5c', blue:'#3aa0ff', yellow:'#ffd23a', green:'#3dce5a', orange:'#ff8a2a', purple:'#b06bff', pink:'#ff8ab8' };
const FONT = '"Baloo 2", Nunito, sans-serif';
// ---------- helpers ----------
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, u) => a + (b - a) * u;
const ease = u => { u = clamp(u); return u * u * (3 - 2 * u); };
const easeOut = u => { u = clamp(u); return 1 - Math.pow(1 - u, 3); };
const spring = u => { u = clamp(u); return 1 - Math.exp(-6 * u) * Math.cos(9 * u); };
function rnd(seed) { let s = seed * 9301 + 49297; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
function shade(hex, f) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const m = v => Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f)); return `rgb(${m(r)},${m(g)},${m(b)})`; }
// ---------- balloons ----------
function shapePath(c, shape) { // in a 100 x 132 box, body 6..110
  c.beginPath();
  if (shape === 'star') { const cx = 50, cy = 60; for (let i = 0; i < 10; i++) { const r = i % 2 ? 22 : 50, a = -Math.PI / 2 + i * Math.PI / 5; const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 1.0;
      i ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath(); }
  else if (shape === 'moon') { c.arc(50, 58, 46, 0.25 * Math.PI, 1.75 * Math.PI, false); c.bezierCurveTo(70, 20, 56, 40, 58, 58); c.bezierCurveTo(56, 78, 70, 96, 82.5, 90.5); c.closePath(); }
  else if (shape === 'heart') { c.moveTo(50, 108); c.bezierCurveTo(10, 80, 2, 52, 14, 32); c.bezierCurveTo(26, 12, 46, 16, 50, 34); c.bezierCurveTo(54, 16, 74, 12, 86, 32); c.bezierCurveTo(98, 52, 90, 80, 50, 108); c.closePath(); }
  else { c.moveTo(50, 6); c.bezierCurveTo(76, 6, 92, 30, 92, 54); c.bezierCurveTo(92, 84, 72, 102, 50, 110); c.bezierCurveTo(28, 102, 8, 84, 8, 54); c.bezierCurveTo(8, 30, 24, 6, 50, 6); c.closePath(); }
}
// draws a balloon whose body centre is (x,y), body width w. returns knot point.
function balloon(x, y, w, color, o = {}) {
  const k = w / 100, shape = o.shape || 'circle', hex = COL[color] || color;
  ctx.save(); ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot); const sx = o.sx || 1, sy = o.sy || 1; ctx.scale(sx * k, sy * k); ctx.translate(-50, -58);
  ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
  if (o.ghost) {
    shapePath(ctx, shape); ctx.fillStyle = 'rgba(255,250,242,0.55)'; ctx.fill(); ctx.setLineDash([9, 7]); ctx.lineWidth = 5; ctx.strokeStyle = o.ghostColor || '#6a4632'; ctx.stroke(); ctx.setLineDash([]);
    ctx.restore(); return { x, y: y + 60 * k * sy };
  }
  if (o.glow) { ctx.shadowColor = o.glowColor || hex; ctx.shadowBlur = 40 * (o.glow); }
  shapePath(ctx, shape);
  const g = ctx.createRadialGradient(36, 34, 4, 50, 60, 70); g.addColorStop(0, shade(hex, 0.35)); g.addColorStop(0.55, hex); g.addColorStop(1, shade(hex, -0.28));
  ctx.fillStyle = g; ctx.fill(); ctx.shadowBlur = 0;
  ctx.lineWidth = 3; ctx.strokeStyle = shade(hex, -0.35); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(36, 36, 9, 14, -0.35, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(43, 109); ctx.lineTo(57, 109); ctx.lineTo(50, 118); ctx.closePath(); ctx.fillStyle = shade(hex, -0.3); ctx.fill();
  ctx.restore();
  return { x: x + Math.sin(o.rot || 0) * 60 * k, y: y + 60 * k * sy * Math.cos(o.rot || 0) };
}
function string(a, b, sway = 0, color = '#6b4a35') { ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo((a.x + b.x) / 2 + sway, (a.y + b.y) / 2, b.x, b.y); ctx.stroke(); ctx.restore(); }
// ---------- monkey ----------
const MS = 0.1637; // 157.6 css body box / 963 canvas px (finale layout boxHeightCss)
const GRIP = [905, 470], SEAT = 985;
function monkey(pose, cx, seatY, o = {}) { // cx = body centre x, seatY = seat line y
  const s = MS * (o.scale || 1), im = IMG['monkey_' + pose + '.png'];
  const ox = cx - 460 * s, oy = seatY - SEAT * s;
  ctx.save(); if (o.rot) { ctx.translate(cx, seatY); ctx.rotate(o.rot); ctx.translate(-cx, -seatY); }
  if (o.shadow !== false && !pose.startsWith('hang')) { ctx.fillStyle = 'rgba(40,25,10,0.22)'; ctx.beginPath(); ctx.ellipse(cx, seatY + 4, 62 * s / MS, 9, 0, 0, 7); ctx.fill(); }
  ctx.drawImage(im, ox, oy, im.width * s, im.height * s); ctx.restore();
  return { x: ox + GRIP[0] * s, y: oy + GRIP[1] * s };
}
// ---------- scenes ----------
function cover(im, yOff = 0) { const s = Math.max(W / im.width, H / im.height); const w = im.width * s, h = im.height * s; ctx.drawImage(im, (W - w) / 2, (H - h) / 2 + yOff, w, h); }
const GROUND = { beach: 792, night: 796, snow: 800, jungle: 801, candy: 800, 'jungle-old': 800, river: 806 };
function scene(name, cam = 0) {
  if (name === 'river') { cover(IMG['river-sky-portrait.webp']); const far = IMG['river-far.webp'], mid = IMG['river-mid.webp'], s = 1 / 3;
    ctx.drawImage(far, (W - far.width * s) / 2, H - 518 / 3 - far.height * s, far.width * s, far.height * s);
    ctx.drawImage(mid, (W - mid.width * s) / 2, H - mid.height * s, mid.width * s, mid.height * s); return () => {}; }
  if (name === 'jungle') {
    cover(IMG['jungle-sky-portrait.webp'], cam * 0.15);
    const far = IMG['jungle-far.webp'], mid = IMG['jungle-mid.webp'];
    const s = 1 / 3; ctx.drawImage(far, (W - far.width * s) / 2, H - 259 / 3 - far.height * s * 1 + cam * 0.6 - 0.45 * 0, far.width * s, far.height * s);
    return () => { ctx.drawImage(mid, (W - mid.width * s) / 2, H - mid.height * s + cam, mid.width * s, mid.height * s); };
  }
  cover(IMG[name + '.webp']); return () => {};
}
function fgJungle(cam = 0) { const fg = IMG['jungle-fg-left.webp']; const h = 0.24 * H, s = Math.min(h / fg.height, 0.40 * W / fg.width);
  ctx.drawImage(fg, 0, H - fg.height * s + cam, fg.width * s, fg.height * s);
  ctx.save(); ctx.translate(W, 0); ctx.scale(-1, 1); ctx.drawImage(fg, 0, H - fg.height * s + cam, fg.width * s, fg.height * s); ctx.restore(); }
// ---------- props (prototype) ----------
function img(name, cx, cy, w, o = {}) { const im = IMG[name]; const h = w * im.height / im.width; ctx.save(); ctx.globalAlpha = o.alpha == null ? 1 : o.alpha; ctx.translate(cx, cy); if (o.rot) ctx.rotate(o.rot); ctx.scale(o.flip ? -1 : 1, o.sy || 1);
  ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore(); return h; }
function frond(x, y, len, ang) { // prototype palm frond (code-drawn)
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); const g = ctx.createLinearGradient(0, -20, 0, 20); g.addColorStop(0, '#7fd35a'); g.addColorStop(1, '#3f9a3a'); ctx.fillStyle = g;
  for (let i = 0; i < 9; i++) { const px = (i + 1) * len / 10; ctx.beginPath(); ctx.ellipse(px, 10, 9, 26 - i * 1.5, 0.5, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(px, -10, 9, 24 - i * 1.5, -0.5, 0, 7); ctx.fill(); }
  ctx.strokeStyle = '#5a8a2a'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len / 2, -10, len, 6); ctx.stroke(); ctx.restore(); }
function vine(x, y0, y1) { ctx.save(); ctx.strokeStyle = '#4c8a32'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y0); ctx.quadraticCurveTo(x + 10, (y0 + y1) / 2, x, y1); ctx.stroke();
  ctx.fillStyle = '#6cc04a'; for (let yy = y0 + 20; yy < y1 - 10; yy += 34) { ctx.beginPath(); ctx.ellipse(x + 10, yy, 12, 6, 0.6, 0, 7); ctx.fill(); } ctx.restore(); }
function bird(x, y, t, o = {}) { const flap = Math.sin(t * 16); img('proto-bird.webp', x, y, (o.w || 74), { flip: o.left, sy: 0.85 + 0.15 * flap, rot: o.rot || 0, alpha: o.alpha }); }
function birdSlot(x, y, filled, pulse = 0) { const im = IMG['proto-bird.webp'], w = 46, h = w * im.height / im.width;
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, 27, 0, 7); ctx.fillStyle = 'rgba(255,250,242,0.75)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#6a4632'; ctx.setLineDash(filled ? [] : [6, 5]); ctx.stroke(); ctx.setLineDash([]);
  if (filled) { const s = 1 + 0.25 * Math.sin(Math.PI * clamp(pulse)); ctx.drawImage(im, x - w * s / 2, y - h * s / 2, w * s, h * s); }
  else { ctx.globalAlpha = 0.28; ctx.filter = 'brightness(0)'; ctx.drawImage(im, x - w / 2, y - h / 2, w, h); ctx.filter = 'none'; }
  ctx.restore(); }
function dotSpot(x, y, lit, pulse = 0) { const r = 13 * (1 + 0.3 * Math.sin(Math.PI * clamp(pulse))); ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = lit ? '#ffd23a' : 'rgba(255,250,242,0.85)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#6a4632'; ctx.setLineDash(lit ? [] : [5, 4]); ctx.stroke(); ctx.restore(); }
function basket(cx, groundY, w, dots, lit, o = {}) { // prototype basket + code-drawn lid + dot spots
  const h = img('proto-basket.png', cx, groundY - w * 0.35, w);
  const top = groundY - w * 0.35 - h / 2;
  if (o.lid != null && o.lid > 0) { const ly = lerp(top - 80, top + 6, ease(o.lid)); ctx.save(); ctx.globalAlpha = clamp(o.lid * 3); ctx.beginPath(); ctx.ellipse(cx, ly, w * 0.5, w * 0.13, 0, 0, 7); const g = ctx.createLinearGradient(0, ly - 14, 0, ly + 14); g.addColorStop(0, '#f2b860'); g.addColorStop(1, '#b97a35'); ctx.fillStyle = g; ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx, ly - 8, 12, 7, 0, 0, 7); ctx.fillStyle = '#c98a40'; ctx.fill(); ctx.restore(); }
  const sp = 34; for (let i = 0; i < dots; i++) dotSpot(cx - (dots - 1) * sp / 2 + i * sp, groundY + 18 > H - 20 ? top - 26 : top - 26, i < lit, o.pulse && i === lit - 1 ? o.pulse : 0);
  return { x: cx, y: top + 14 };
}
// ---------- fx ----------
function confetti(x, y, color, t, seed = 1, n = 18, big = 1) { if (t < 0 || t > 1.2) return; const r = rnd(seed); const cols = Array.isArray(color) ? color : [color];
  for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, v = (90 + r() * 160) * big; const px = x + Math.cos(a) * v * t, py = y + Math.sin(a) * v * t + 260 * t * t;
    ctx.save(); ctx.globalAlpha = clamp(1.3 - t); ctx.translate(px, py); ctx.rotate(r() * 6 + t * 8); ctx.fillStyle = COL[cols[i % cols.length]] || cols[i % cols.length]; ctx.fillRect(-4, -2.5, 8, 5); ctx.restore(); } }
function touch(x, y, t, hold = 0) { // mockup-only marker of the child's finger
  if (hold > 0) { ctx.save(); ctx.beginPath(); ctx.arc(x, y, 24 + 3 * Math.sin(hold * 10), 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.stroke(); ctx.restore(); return; }
  if (t < 0 || t > 0.45) return; const u = t / 0.45; ctx.save(); ctx.beginPath(); ctx.arc(x, y, 12 + 26 * u, 0, 7); ctx.lineWidth = 4 * (1 - u) + 1; ctx.strokeStyle = `rgba(255,255,255,${1 - u})`; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); ctx.fillStyle = `rgba(255,255,255,${0.5 * (1 - u)})`; ctx.fill(); ctx.restore(); }
function hintRing(x, y, r, t) { const u = (t % 1.2) / 1.2; ctx.save(); ctx.beginPath(); ctx.arc(x, y, r * (1 + 0.25 * u), 0, 7); ctx.lineWidth = 5; ctx.strokeStyle = `rgba(255,248,200,${0.8 * (1 - u)})`; ctx.stroke(); ctx.restore(); }
// ---------- HUD + annotations ----------
function roundBtn(x, y, icon) { ctx.save(); ctx.beginPath(); ctx.arc(x, y, 26, 0, 7); ctx.fillStyle = 'rgba(255,250,242,0.92)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#6a4632'; ctx.stroke();
  ctx.strokeStyle = '#6a4632'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
  if (icon === 'home') { ctx.moveTo(x - 11, y + 2); ctx.lineTo(x, y - 10); ctx.lineTo(x + 11, y + 2); ctx.moveTo(x - 7, y); ctx.lineTo(x - 7, y + 11); ctx.lineTo(x + 7, y + 11); ctx.lineTo(x + 7, y); }
  else { for (let i = -1; i <= 1; i++) { ctx.moveTo(x - 9, y + i * 7); ctx.lineTo(x + 9, y + i * 7); } }
  ctx.stroke(); ctx.restore(); }
function hud() { roundBtn(40, 75, 'home'); roundBtn(W - 40, 75, 'map'); }
function pill(text, x, y, o = {}) { ctx.save(); ctx.font = `${o.weight || 700} ${o.size || 15}px ${FONT}`; const tw = ctx.measureText(text).width, pad = 12, h = (o.size || 15) + 14, w = tw + pad * 2 + (o.speaker ? 26 : 0);
  const x0 = o.align === 'left' ? x : x - w / 2; ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
  ctx.beginPath(); ctx.roundRect(x0, y - h / 2, w, h, h / 2); ctx.fillStyle = o.bg || 'rgba(255,250,242,0.95)'; ctx.fill(); if (o.border !== false) { ctx.lineWidth = 2; ctx.strokeStyle = o.stroke || '#6a4632'; ctx.stroke(); }
  let tx = x0 + pad; if (o.speaker) { speaker(tx + 9, y); tx += 26; }
  ctx.fillStyle = o.color || '#4a2f1f'; ctx.textBaseline = 'middle'; ctx.fillText(text, tx, y + 1); ctx.restore(); }
function speaker(x, y) { ctx.save(); ctx.fillStyle = '#6a4632'; ctx.beginPath(); ctx.moveTo(x - 8, y - 4); ctx.lineTo(x - 3, y - 4); ctx.lineTo(x + 3, y - 9); ctx.lineTo(x + 3, y + 9); ctx.lineTo(x - 3, y + 4); ctx.lineTo(x - 8, y + 4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#6a4632'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + 4, y, 6, -0.8, 0.8); ctx.stroke(); ctx.beginPath(); ctx.arc(x + 4, y, 10, -0.8, 0.8); ctx.stroke(); ctx.restore(); }
let CUES = []; // [{t, text, dur}]
function cues(t) { for (const c of CUES) { const u = t - c.t; if (u >= 0 && u < (c.dur || 2.4)) pill(c.text, W / 2, 184, { speaker: true, alpha: clamp(Math.min(u * 5, ((c.dur || 2.4) - u) * 4)) }); } }
function label(lv, name, isNew) { pill(`L${lv} · ${name}${isNew ? '  ★ new' : ''}`, W / 2, H - 22, { size: 13, bg: 'rgba(40,28,20,0.72)', color: '#fff', border: false }); }
// ---------- rising balloons ----------
// spawn: {t0, x, color, shape, cross, tap, match, w}
function riseY(b, t) { const v = 1.3 * H / (b.cross || 13); let el = t - b.t0; if (b.tap != null && !b.match && t > b.tap) el -= Math.min(t - b.tap, 0.7); return H * 1.16 - el * v; }
function risePos(b, t) { return { x: b.x + Math.sin((t - b.t0) * 1.3 + b.x) * 0.035 * 100, y: riseY(b, t) }; }
function drawRiser(b, t, o = {}) {
  if (t < b.t0) return null; const p = risePos(b, t); if (p.y < -80) return null; const w = b.w || 70;
  let sx = 1, sy = 1, rot = Math.sin((t - b.t0) * 1.5) * 0.08;
  if (b.tap != null && t > b.tap) { const u = t - b.tap; if (b.match) return { gone: true, p0: risePos(b, b.tap), u };
    if (u < 0.7) { const q = Math.sin(u * 30) * Math.exp(-u * 5); sx = 1 + q * 0.12; sy = 1 - q * 0.12; rot += q * 0.2; } }
  const knot = balloon(p.x, p.y, w, b.color, { shape: b.shape, rot, sx, sy, glow: o.glow ? 0.7 : (b.guide && t < (b.tap || 1e9) ? 0.5 : 0), glowColor: o.glow ? COL[b.color] : '#fff6c0' });
  string(knot, { x: knot.x + Math.sin(t * 2 + b.x) * 6, y: knot.y + 46 }, 6); return { p };
}
function stream(list, t, o) { for (const b of list) drawRiser(b, t, o); for (const b of list) if (b.tap != null) touch(...xy(risePos(b, b.tap)), t - b.tap); }
const xy = p => [p.x, p.y];
function flyArc(p0, p1, u, lift = 70) { u = ease(u); return { x: lerp(p0.x, p1.x, u), y: lerp(p0.y, p1.y, u) - Math.sin(Math.PI * u) * lift }; }
// bunch geometry from the fist
function bunchSlots(fist, n, len = 92, spread = 20, sway = 0, stagger = 0) { const out = []; for (let i = 0; i < n; i++) { const a = (n === 1 ? 0 : lerp(-spread, spread, i / (n - 1))) * Math.PI / 180 + sway;
  const l = len * (stagger && i % 2 ? 1 + stagger : 1); out.push({ x: fist.x + Math.sin(a) * l, y: fist.y - Math.cos(a) * l, a }); } return out; }
function drawBunch(fist, items, t, o = {}) { // items: [{color, shape, state:'ghost'|'full', fill:u, lift}]
  const n = items.length, slots = bunchSlots(fist, n, o.len || 92, o.spread || (n > 3 ? 28 : 20), Math.sin(t * 1.2) * 0.03, n > 3 ? (o.stagger || 0.5) : 0);
  const order = items.map((_, i) => i).sort((a, b) => (b % 2) - (a % 2));
  for (const i of order) { const it = items[i], s = slots[i]; const w = o.w || 50; const y = s.y - (it.lift || 0), x = s.x + (it.dx || 0);
    if (it.state === 'ghost') { const k = balloon(x, y - w * 0.55, w, it.color, { shape: it.shape, ghost: true, rot: s.a * 0.6 }); string(fist, k, 0, 'rgba(106,70,50,0.45)'); }
    else if (it.state === 'full') { const sc = it.pop ? 1 + 0.25 * Math.sin(Math.PI * clamp(it.pop)) : 1; const k = balloon(x, y - w * 0.55, w * sc, it.color, { shape: it.shape, rot: s.a * 0.6, glow: o.glow ? 0.6 : 0 }); string(fist, k, 4); } }
  return slots.map(s => ({ x: s.x, y: s.y - (o.w || 50) * 0.55 }));
}
// =================== LEVELS (round 2) ===================
const L = {};
const PAL = ['red', 'yellow', 'blue', 'green', 'orange', 'purple', 'pink'];
function friend(name, cx, bottom, h, o = {}) { const im = IMG['friend-' + name + '.png']; const w = h * im.width / im.height; ctx.save(); ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
  ctx.translate(cx, bottom); if (o.rot) ctx.rotate(o.rot); const sq = o.squash || 0; ctx.scale((o.flip ? -1 : 1) * (1 + sq), 1 - sq); ctx.drawImage(im, -w / 2, -h, w, h); ctx.restore(); return { x: cx, y: bottom - h, w }; }
function seg(t, a, b) { return clamp((t - a) / (b - a)); }
function fingerDrag(p0, p1, t, t0, t1) { const u = ease(seg(t, t0, t1)); return { x: lerp(p0.x, p1.x, u), y: lerp(p0.y, p1.y, u) - Math.sin(Math.PI * u) * 30 }; }
function ledge(x, y, w) { ctx.save(); ctx.beginPath(); ctx.roundRect(x - w / 2, y, w, 30, 15); const g = ctx.createLinearGradient(0, y, 0, y + 30); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#b9d6ec'); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(90,130,170,0.5)'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); }
function cloud(x, y, s, a = 1, tint = '#ffffff') { ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = tint; for (const [dx, dy, r] of [[-40, 6, 26], [-12, -10, 34], [24, -4, 30], [50, 8, 22], [6, 12, 30]]) { ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, 7); ctx.fill(); } ctx.restore(); }
function bananaAt(x, y, w = 40, rot = 0) { img('proto-bananas.png', x, y, w, { rot }); }
function sparkle(x, y, t) { if (t < 0 || t > 0.6) return; ctx.save(); ctx.strokeStyle = `rgba(255,240,150,${1 - t / 0.6})`; ctx.lineWidth = 3; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, r0 = 10 + t * 50, r1 = 22 + t * 60; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); ctx.stroke(); } ctx.restore(); }
function rope(a, b, glow = 1) { ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,236,140,0.55)'; ctx.lineWidth = 10 * glow; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo((a.x + b.x) / 2, Math.max(a.y, b.y) + 24, b.x, b.y); ctx.stroke();
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3.5; ctx.stroke(); ctx.restore(); }

// ---- L1 / L2: TODAY's v3 pop mechanic, as-is (v3 L1 colour on the beach, v3 L4 shapes in the jungle) ----
function slotOutline(x, y, w, filled, color, shape, bounce) { const k = w / 100; ctx.save(); ctx.translate(x, y); const sc = 1 + 0.2 * Math.sin(Math.PI * clamp(bounce || 0)); ctx.scale(k * sc, k * sc); ctx.translate(-50, -58);
  shapePath(ctx, filled ? shape : 'circle'); ctx.fillStyle = filled ? COL[color] : '#fffaf2'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#6a4632'; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(36, 38, 10, 14, -0.3, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill(); ctx.restore(); }
function popLevel(lv, t, c) { const front = scene(c.scene); front(); const G = GROUND[c.scene];
  const hits = lv.s.filter(b => b.match && b.tap != null); const filled = hits.filter(b => t > b.tap + 0.7).length;
  const n = c.slots, sw = Math.min(40, (W - 140) / n - 4), x0 = W / 2 - (n - 1) * (sw + 4) / 2;
  for (let i = 0; i < n; i++) { const pre = i < (c.pre || 0); const hb = hits[i - (c.pre || 0)]; slotOutline(x0 + i * (sw + 4), 128, sw, pre || (hb && t > hb.tap + 0.7), c.color, c.shape, hb ? (t - hb.tap - 0.7) / 0.35 : 0); }
  let pose = 'sit_hold'; const last = lv.s.filter(b => b.tap != null && t > b.tap).pop(); if (last && t - last.tap < 1) pose = last.match ? 'sit_cheer' : 'sit_oh';
  const done = (c.pre || 0) + filled >= n; if (done) pose = 'sit_cheer';
  const fist = monkey(pose, 96, G); const k = balloon(fist.x + 6, fist.y - 96, 66, c.color, { shape: c.shape, rot: Math.sin(t * 1.4) * 0.05 }); string(fist, k, 3);
  for (const b of lv.s) { if (b.tap != null && b.match && t > b.tap) continue; drawRiser(b, t); }
  hits.forEach((b, i) => { const p0 = risePos(b, b.tap), u = (t - b.tap) / 0.7; confetti(p0.x, p0.y, c.color, t - b.tap, 90 + i, 20);
    if (u > 0 && u < 0.25) { ctx.save(); ctx.strokeStyle = COL[c.color]; ctx.lineWidth = 4; for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4, r = 30 + u * 160; ctx.beginPath(); ctx.moveTo(p0.x + Math.cos(a) * r * 0.6, p0.y + Math.sin(a) * r * 0.6); ctx.lineTo(p0.x + Math.cos(a) * r, p0.y + Math.sin(a) * r); ctx.stroke(); } ctx.restore(); }
    if (u > 0 && u < 1) { const slot = { x: x0 + (i + (c.pre || 0)) * (sw + 4), y: 128 }; const p = flyArc(p0, slot, u, 60); balloon(p.x, p.y, lerp(40, sw, u), c.color, { shape: c.shape }); } });
  lv.s.forEach(b => { if (b.tap != null) touch(...xy(risePos(b, b.tap)), t - b.tap); });
  const hint = c.hint; if (hint && t > hint[0] && t < hint[1]) { const hb = lv.s.find(b => b.match && b.tap > hint[0]); if (hb) { const p = risePos(hb, t); hintRing(p.x, p.y, 48, t - hint[0]); } }
  if (done) { const dt = t - hits[hits.length - 1].tap - 0.8; confetti(W / 2, 360, [c.color, 'yellow', 'green', 'pink'], dt, 21, 46, 1.6); } }
L[1] = { name: 'Pop the colour', verb: "tap to pop · today's v3 L1", isNew: false, dur: 8,
  cues: [{ t: 0.3, text: 'Pop the red balloons!' }, { t: 4.3, text: 'Try the red ones!', dur: 1.4 }],
  setup() { const cr = 13; this.s = [{ t0: -6.2, x: 240, color: 'red', cross: cr, tap: 1.0, match: 1, guide: 1 }, { t0: -5.0, x: 332, color: 'blue', cross: cr },
    { t0: -4.0, x: 240, color: 'red', cross: cr, tap: 2.2, match: 1, guide: 1 }, { t0: -3.0, x: 332, color: 'yellow', cross: cr, tap: 4.2 }, { t0: -2.0, x: 240, color: 'red', cross: cr, tap: 3.4, match: 1 },
    { t0: -0.4, x: 332, color: 'red', cross: cr, tap: 5.0, match: 1 }, { t0: 0.6, x: 240, color: 'red', cross: cr, tap: 5.9, match: 1 }, { t0: 1.8, x: 332, color: 'red', cross: cr, tap: 6.6, match: 1 }, { t0: 2.6, x: 240, color: 'blue', cross: cr }]; },
  draw(t) { popLevel(this, t, { scene: 'beach', color: 'red', shape: 'circle', slots: 6 }); } };
L[2] = { name: 'Pop the shape', verb: "tap to pop · today's v3 L4", isNew: false, dur: 8,
  cues: [{ t: 0.3, text: 'Pop the stars!' }, { t: 3.7, text: 'Hmm, find this one!', dur: 1.5 }],
  setup() { const cr = 13, ink = 'blue'; this.s = [{ t0: -6.0, x: 240, color: ink, shape: 'star', cross: cr, tap: 1.2, match: 1 }, { t0: -5.0, x: 332, color: ink, shape: 'heart', cross: cr, tap: 3.6 },
    { t0: -3.8, x: 240, color: ink, shape: 'star', cross: cr, tap: 2.6, match: 1 }, { t0: -2.6, x: 332, color: ink, shape: 'moon', cross: cr }, { t0: -1.6, x: 240, color: ink, shape: 'star', cross: cr, tap: 4.8, match: 1 },
    { t0: -0.2, x: 332, color: ink, shape: 'star', cross: cr, tap: 6.0, match: 1 }, { t0: 1.0, x: 240, color: ink, shape: 'heart', cross: cr }, { t0: 2.2, x: 332, color: ink, shape: 'star', cross: cr }]; },
  draw(t) { popLevel(this, t, { scene: 'jungle-old', color: 'blue', shape: 'star', slots: 8, pre: 0, hint: null }); } };
// ---- L4 Where's the banana? (candy): WATCH & TRACK the balloon hiding the banana ----
L[4] = { name: "Where's the banana?", verb: 'watch & track', isNew: true, dur: 14,
  cues: [{ t: 0.3, text: 'Watch the banana!' }, { t: 2.8, text: "Where's the banana?", dur: 1.6 }, { t: 5.1, text: 'Watch the banana!' }, { t: 8.9, text: "Where's the banana?", dur: 1.5 }, { t: 9.7, text: 'Not here!', dur: 1 }],
  setup() { this.R = [{ t0: 0, n: 2, ban: 0, fill: [1.0, 1.5], swaps: [[0, 1, 1.8]], taps: [[3.4, 'ok']], end: 5.0 }, { t0: 5.0, n: 3, ban: 1, fill: [6.0, 6.5], swaps: [[1, 2, 6.8], [0, 1, 7.9]], taps: [[9.6, 'no'], [10.8, 'ok']], end: 14 }]; },
  slotX(n, i) { return n === 2 ? [150, 270][i] : [110, 200, 290][i]; },
  draw(t) { const front = scene('candy'); front(); const G = GROUND.candy; const r = [...this.R].reverse().find(r => t >= r.t0); const lt = t - 0;
    // where each balloon is: apply swaps
    const pos = []; for (let b = 0; b < r.n; b++) { let slot = b, x = this.slotX(r.n, b), y = 400; for (const [a, c, st] of r.swaps) { if (t < st) break; const u = ease(seg(t, st, st + 0.8)); const from = slot; let to = slot; if (slot === a) to = c; else if (slot === c) to = a; if (to !== from) { x = lerp(this.slotX(r.n, from), this.slotX(r.n, to), u); y = 400 + Math.sin(Math.PI * u) * (from < to ? -70 : 70); if (u >= 1) slot = to; } else { x = this.slotX(r.n, slot); } }
      pos.push({ x, y, slot }); }
    const ok = r.taps.find(tp => tp[1] === 'ok'); const popped = t > ok[0];
    let pose = 'sit_rest'; if (popped) pose = t - ok[0] < 0.9 ? 'sit_cheer' : 'sit_munch'; const wr = r.taps.find(tp => tp[1] === 'no' && t > tp[0] && t < tp[0] + 1); if (wr) pose = 'sit_rest_oh'; monkey(pose, 84, G);
    for (let b = 0; b < r.n; b++) { const p = pos[b]; const isBan = b === r.ban; const fillU = seg(t, r.fill[0], r.fill[1]); let clear = 1 - fillU; const peek = r.taps.find(tp => tp[1] === 'no' && t > tp[0] && t < tp[0] + 1.0 && this.tapTarget(r, tp[0], pos) === b); if (peek) clear = Math.sin(Math.PI * seg(t, peek[0], peek[0] + 1.0));
      if (isBan && popped) continue; const bob = Math.sin(t * 2 + b) * 4; const k = balloon(p.x, p.y + bob, 80, 'red', { alpha: 1 - clear * 0.65, rot: Math.sin(t * 1.5 + b) * 0.05 }); string(k, { x: k.x, y: k.y + 60 }, 4);
      if (isBan && clear > 0.05) { ctx.save(); ctx.globalAlpha = clear; bananaAt(p.x, p.y + bob + 4, 46, 0.2); ctx.restore(); } }
    r.taps.forEach(([tt, kind]) => { const b = this.tapTarget(r, tt, pos); const p = { x: this.slotX(r.n, kind === 'ok' ? this.slotOf(r, r.ban, tt) : this.slotOf(r, b, tt)), y: 400 }; touch(p.x, p.y, t - tt); });
    if (popped) { const sx = this.slotX(r.n, this.slotOf(r, r.ban, ok[0])); confetti(sx, 400, ['red', 'pink', 'yellow'], t - ok[0], 70, 26, 1.2); const u = seg(t, ok[0] + 0.15, ok[0] + 0.9); if (u < 1) { const pp = flyArc({ x: sx, y: 404 }, { x: 110, y: 700 }, u, 80); bananaAt(pp.x, pp.y, lerp(46, 34, u), u * 4); } else bananaAt(116, 716, 30, -0.5); } },
  slotOf(r, b, t) { let slot = b; for (const [a, c, st] of r.swaps) { if (t < st + 0.8) break; if (slot === a) slot = c; else if (slot === c) slot = a; } return slot; },
  tapTarget(r, t, pos) { // the wrong tap goes to the balloon in the slot right of the banana's slot
    const bs = this.slotOf(r, r.ban, t); const ws = bs === 0 ? 1 : 0; for (let b = 0; b < r.n; b++) if (this.slotOf(r, b, t) === ws) return b; return 0; } };

// ---- L5 Twin pairs (river): DRAG a rope from a balloon to its twin ----
L[3] = { name: 'Find the twins', verb: 'match & connect (drag a rope)', isNew: true, dur: 14,
  cues: [{ t: 0.3, text: 'Find the twins!' }, { t: 5.9, text: 'Find the same one!', dur: 1.6 }],
  setup() { this.Lc = [{ c: 'red', s: 'heart' }, { c: 'blue', s: 'star' }, { c: 'yellow', s: 'circle' }]; this.Rc = [{ c: 'yellow', s: 'circle' }, { c: 'red', s: 'heart' }, { c: 'blue', s: 'star' }];
    this.D = [{ a: 0, b: 1, t0: 1.5, t1: 2.6, ok: 1 }, { a: 1, b: 0, t0: 4.8, t1: 5.8, ok: 0 }, { a: 1, b: 2, t0: 7.0, t1: 8.0, ok: 1 }, { a: 2, b: 0, t0: 10.2, t1: 11.0, ok: 1 }]; },
  P(side, i) { return { x: side ? 290 : 130, y: 250 + i * 128 }; },
  draw(t) { const front = scene('snow'); front(); const G = GROUND.snow;
    const doneOK = this.D.filter(d => d.ok && t > d.t1); let pose = 'sit_rest'; const ld = this.D.filter(d => t > d.t1).pop(); if (ld && t - ld.t1 < 1) pose = ld.ok ? 'sit_cheer' : 'sit_rest_oh'; monkey(pose, 80, G);
    const drawB = (side, i, dx = 0, dy = 0, shake = 0) => { const p = this.P(side, i), c = (side ? this.Rc : this.Lc)[i]; const k = balloon(p.x + dx + shake + Math.sin(t * 1.6 + i + side) * 3, p.y + dy + Math.sin(t * 2 + i * 2 + side) * 4, 72, c.c, { shape: c.s }); string(k, { x: k.x + 2, y: k.y + 34 }, 3); return { x: k.x, y: k.y }; };
    for (let side = 0; side < 2; side++) for (let i = 0; i < 3; i++) { const pair = this.D.find(d => d.ok && t > d.t1 && (side ? d.b === i : d.a === i)); if (pair) continue;
      const wrong = this.D.find(d => !d.ok && t > d.t1 && t < d.t1 + 0.8 && (side ? d.b === i : d.a === i)); drawB(side, i, 0, 0, wrong ? Math.sin((t - wrong.t1) * 30) * 6 * (1 - (t - wrong.t1) / 0.8) : 0); }
    // floating tied pairs
    for (const d of doneOK) { const u = t - d.t1; const pa = this.P(0, d.a), pb = this.P(1, d.b); const mid = (pa.x + pb.x) / 2; const pull = ease(clamp(u / 0.6)); const up = u > 0.5 ? (u - 0.5) * (u - 0.5) * 160 + (u - 0.5) * 60 : 0;
      const ax = lerp(pa.x, mid - 30, pull), bx = lerp(pb.x, mid + 30, pull), ay = lerp(pa.y, (pa.y + pb.y) / 2, pull) - up, by = lerp(pb.y, (pa.y + pb.y) / 2, pull) - up; if (ay < -120) continue;
      const c = this.Lc[d.a]; const ka = balloon(ax, ay, 72, c.c, { shape: c.s, rot: -0.12 }), kb = balloon(bx, by, 72, c.c, { shape: c.s, rot: 0.12 }); const knot = { x: (ka.x + kb.x) / 2, y: Math.max(ka.y, kb.y) + 26 }; string(ka, knot, 0, '#d9a93a'); string(kb, knot, 0, '#d9a93a');
      ctx.save(); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(knot.x, knot.y, 5, 0, 7); ctx.fill(); ctx.restore(); confetti(knot.x, knot.y - 20, [c.c, 'yellow'], u, 80 + d.a, 22); }
    // active rope drag
    for (const d of this.D) { const pa = this.P(0, d.a), pb = this.P(1, d.b); const ka = { x: pa.x, y: pa.y + 40 }; if (t >= d.t0 && t < d.t1) { const f = fingerDrag({ x: pa.x + 20, y: pa.y + 10 }, { x: pb.x - 10, y: pb.y + 10 }, t, d.t0, d.t1 - 0.15); rope(ka, f); touch(f.x, f.y, 0, t - d.t0); }
      if (!d.ok && t >= d.t1 && t < d.t1 + 0.4) { const u = ease((t - d.t1) / 0.4); rope(ka, { x: lerp(pb.x - 10, ka.x, u), y: lerp(pb.y + 10, ka.y, u) }, 1 - u); } }
    const end = this.D[3].t1 + 1.2; if (t > end) confetti(W / 2, 300, ['red', 'blue', 'yellow'], t - end, 11, 46, 1.6); } };

// ---- L6 What comes next? (night): CHOOSE the balloon that continues the pattern ----
L[5] = { name: 'What comes next?', verb: 'pattern: choose what comes next', isNew: true, dur: 11,
  cues: [{ t: 0.3, text: 'What comes next?' }, { t: 4.5, text: 'What comes next?', dur: 1.4 }],
  setup() { this.seq = ['red', 'blue', 'red', 'blue', 'red', 'blue', 'red', 'blue', 'red', 'blue'];
    this.T = [{ t: 2.0, c: 'red', x: 240, ok: 1 }, { t: 4.4, c: 'red', x: 330, ok: 0 }, { t: 5.8, c: 'blue', x: 240, ok: 1 }, { t: 8.0, c: 'red', x: 330, ok: 1 }]; },
  draw(t) { const front = scene('night'); front(); const G = GROUND.night; const fills = this.T.filter(x => x.ok); const nF = fills.filter(b => t > b.t + 0.6).length; const doneT = fills[2].t + 0.9, r = t - doneT;
    const gy = 236, sp = 64, x0 = 52; let slide = 0; const lastF = fills.filter(b => t > b.t + 0.6).pop(); if (lastF) slide = 1 - ease((t - lastF.t - 0.6) / 0.6);
    ctx.save(); ctx.strokeStyle = '#d9c7a0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-10, gy - 14); ctx.quadraticCurveTo(W / 2, gy + 18, W + 10, gy - 14); ctx.stroke(); ctx.restore();
    for (let i = -1; i < 5; i++) { const idx = nF + i; if (idx < 0) continue; const x = x0 + (i + slide) * sp; const yy = gy + 4 + Math.sin((x / W) * Math.PI) * 10;
      if (i === 4 && r < 0) { const wrong = this.T.find(b => !b.ok && t > b.t && t - b.t < 1); balloon(x, yy + 40, 46, 'red', { ghost: true, ghostColor: '#fff6c0', sx: wrong ? 1.12 : 1 }); hintRing(x, yy + 40, 34, t); continue; }
      ctx.save(); ctx.strokeStyle = '#d9c7a0'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x, yy + 10); ctx.stroke(); ctx.restore();
      const tw = r > 0 && r * 3 - i * 0.5 > 0 && r * 3 - i * 0.5 < 1 ? 1 + 0.15 * Math.sin((r * 3 - i * 0.5) * Math.PI) : 1; balloon(x, yy + 40, 46, this.seq[idx], { glow: 0.6, rot: Math.sin(t * 1.3 + i) * 0.06, sx: tw, sy: tw }); }
    let pose = 'sit_rest'; const lt = this.T.filter(b => t > b.t).pop(); if (lt && t - lt.t < 1) pose = lt.ok ? 'sit_cheer' : 'sit_rest_oh'; if (r > 0) pose = 'sit_cheer'; monkey(pose, 92, G);
    // two choices hover near the monkey (still, not flying by)
    const gapX = x0 + 4 * sp, gapY = gy + 44; const roundIdx = nF; const pending = this.T.filter(b => b.ok).length > roundIdx; if (r < 0) {
      const order = roundIdx === 1 ? ['blue', 'red'] : ['red', 'blue']; [240, 330].forEach((x, j) => { const c = order[j]; const tp = this.T.find(b => b.x === x && b.c === c && t >= b.t && t < b.t + 0.7 && (b.ok ? nF === this.T.filter(q => q.ok).indexOf(b) : true));
        const born = fills[roundIdx - 1] ? fills[roundIdx - 1].t + 0.6 : -1; const sc = easeOut(seg(t, born, born + 0.35)); let px = x, py = 600 + Math.sin(t * 2 + j) * 5;
        if (tp) { const u = (t - tp.t) / 0.7; if (tp.ok) { const p = flyArc({ x, y: 600 }, { x: gapX, y: gapY }, Math.min(1, u / 0.85), 40); px = p.x; py = p.y; } else { const k = Math.sin(Math.PI * u) * 0.35; px = lerp(x, gapX, k); py = lerp(600, gapY, k); } }
        const k = balloon(px, py, 74 * sc, c, { glow: 0.7 }); string(k, { x: k.x + 3, y: k.y + 40 }, 4); }); }
    this.T.forEach(b => touch(b.x, 600, t - b.t));
    if (r > 0) confetti(W / 2, 380, ['red', 'blue', 'yellow'], r - 0.6, 9, 46, 1.6); } };

// ---- L7 Fly up! (rising sky): STEER left/right past branches ----
L[6] = { name: 'Fly up!', verb: 'steer left / right', isNew: true, dur: 17,
  cues: [{ t: 0.3, text: 'Fly up! Miss the branches!' }, { t: 11.3, text: 'Boing!', dur: 1 }],
  setup() { this.speed = 92; this.MY = 560; this.B = [[330, 'L', 210], [590, 'R', 210], [820, 'L', 225], [1015, 'R', 240], [1170, 'L', 240], [1320, 'R', 245]];
    this.Ban = [[470, 285], [700, 120], [900, 290], [1090, 115], [1250, 300]];
    this.fk = [[0, 195], [1.6, 195], [2.6, 300], [5.0, 300], [6.0, 110], [7.4, 110], [8.4, 295], [9.9, 295], [10.6, 205], [11.6, 110], [12.2, 110], [12.7, 305], [14.0, 305], [14.6, 105], [17, 105]];
    // simulate the monkey's x at 60 Hz (follows the finger, bumps push him sideways)
    this.sim = []; let x = 195, push = 0, v = 0; this.bumps = []; this.got = []; const dt = 1 / 60;
    for (let i = 0; i <= this.dur * 60; i++) { const tt = i * dt, a = tt * this.speed; let fx = this.fx(tt); x += (fx - x) * Math.min(1, dt * 7); x += push * dt; push *= Math.pow(0.02, dt);
      for (const b of this.B) { const sy = this.MY - (b[0] - a); if (sy > this.MY - 70 && sy < this.MY + 10) { const reach = b[2] - 18; if (b[1] === 'L' && x - 42 < reach) { if (!this.bumps.find(q => q.b === b)) this.bumps.push({ b, t: tt }); x = reach + 42; push = 160; } if (b[1] === 'R' && x + 42 > W - reach) { if (!this.bumps.find(q => q.b === b)) this.bumps.push({ b, t: tt }); x = W - reach - 42; push = -160; } } }
      for (const bn of this.Ban) { const sy = this.MY - 60 - (bn[0] - a); if (!this.got.find(g => g.bn === bn) && Math.abs(sy - (this.MY - 60)) < 30 && Math.abs(bn[1] - x) < 60) this.got.push({ bn, t: tt }); }
      this.sim.push(x); } },
  fx(t) { const k = this.fk; for (let i = 1; i < k.length; i++) if (t <= k[i][0]) return lerp(k[i - 1][1], k[i][1], ease((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]))); return k[k.length - 1][1]; },
  draw(t) { const a = t * this.speed; const MY = this.MY;
    // sky gets higher: jungle green-blue -> blue -> sunset
    const u = clamp(a / 1500); const top = u < 0.5 ? [lerp(120, 70, u * 2), lerp(200, 150, u * 2), lerp(240, 235, u * 2)] : [lerp(70, 250, (u - 0.5) * 2), lerp(150, 160, (u - 0.5) * 2), lerp(235, 170, (u - 0.5) * 2)];
    const bot = u < 0.5 ? [lerp(200, 150, u * 2), lerp(235, 205, u * 2), lerp(210, 245, u * 2)] : [lerp(150, 255, (u - 0.5) * 2), lerp(205, 205, (u - 0.5) * 2), lerp(245, 150, (u - 0.5) * 2)];
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `rgb(${top.map(Math.round)})`); g.addColorStop(1, `rgb(${bot.map(Math.round)})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (a < 900) { const far = IMG['jungle-far.webp'], mid = IMG['jungle-mid.webp'], s = 1 / 3; ctx.drawImage(far, (W - far.width * s) / 2, H - 86 - far.height * s + a * 0.5, far.width * s, far.height * s); ctx.drawImage(mid, (W - mid.width * s) / 2, H - mid.height * s + a, mid.width * s, mid.height * s); fgJungle(a * 1.1); }
    const rc = rnd(3); for (let i = 0; i < 14; i++) { const cy = (rc() * 2400 - 300); const sy = MY - (cy - a * 0.55) ; const cx = rc() * W; if (sy > -60 && sy < H + 60) cloud(cx, sy, 0.8 + rc() * 0.7, 0.85, u > 0.6 ? '#ffe9ee' : '#ffffff'); }
    // branches from the sides (approved finale branch art)
    const br = IMG['finale-branch.webp'], lt = IMG['finale-leaves-tip.webp'];
    for (const b of this.B) { const sy = MY - (b[0] - a); if (sy < -120 || sy > H + 80) continue; const w = b[2] + 30, h = w * 0.4; const bump = this.bumps.find(q => q.b === b); const sh = bump && t > bump.t && t < bump.t + 0.6 ? Math.sin((t - bump.t) * 30) * 4 * (1 - (t - bump.t) / 0.6) : 0;
      ctx.save(); if (b[1] === 'R') { ctx.translate(W, 0); ctx.scale(-1, 1); } ctx.translate(-30, sy - h * 0.45 + sh); ctx.drawImage(br, 0, 0, w, h); const s = w / 1600; ctx.drawImage(lt, 1566 * s - 220 * s * 1.0, 243 * s - 529 * s, lt.width * s, lt.height * s); ctx.restore(); }
    for (const bn of this.Ban) { const sy = MY - 60 - (bn[0] - a); const g2 = this.got.find(q => q.bn === bn); if (g2 && t > g2.t) { sparkle(bn[1], MY - 60, t - g2.t); continue; } if (sy > -50 && sy < H + 50) bananaAt(bn[1], sy, 42, Math.sin(t * 2 + bn[0]) * 0.2); }
    const x = this.sim[Math.min(this.sim.length - 1, Math.round(t * 60))]; const bumpNow = this.bumps.find(q => t > q.t && t < q.t + 0.7); const gotNow = this.got.find(q => t > q.t && t < q.t + 0.7);
    const fist = monkey(gotNow || bumpNow ? 'hang_cheer' : 'hang', x, MY + 40, { rot: bumpNow ? Math.sin((t - bumpNow.t) * 20) * 0.12 : (this.sim[Math.round(t * 60) + 3] - x || 0) * -0.01 });
    drawBunch(fist, [{ color: 'red', state: 'full' }, { color: 'yellow', state: 'full' }, { color: 'blue', state: 'full' }, { color: 'green', state: 'full' }, { color: 'orange', state: 'full' }], t, { w: 46, len: 90, spread: 22, stagger: 0.3 });
    if (bumpNow) { ctx.save(); ctx.font = `800 22px ${FONT}`; ctx.fillStyle = '#fff'; ctx.strokeStyle = '#6a4632'; ctx.lineWidth = 4; ctx.textAlign = 'center'; ctx.restore(); }
    touch(this.fx(t), 770, 0, t);
    if (a > 1450) { const u2 = seg(a, 1450, 1560); cloud(W / 2, lerp(-80, MY + 70, ease(u2)), 2.2, 1, '#fff4f6'); if (u2 > 0.6) bananaAt(W / 2 + 60, lerp(-80, MY + 70, ease(u2)) - 30, 56); } } };

// ---- L8 The big climb (finale tree): CATCH balloons, one equal step up each (today's climb) ----
const TREE = { s: 0.125, trunkCx: 48.2, branchX: 30.1, branchY: 384.9, landX: 132.6, seatTop: 407.4, logSeat: 801, riseX: 250 };
function tree(cam, layer) { const s = TREE.s; const tile = IMG['finale-trunk-tile.webp'], base = IMG['finale-trunk-base.webp'];
  if (layer === 'back') { const baseTop = 715 + cam; ctx.drawImage(base, TREE.trunkCx - 664 * s, baseTop, base.width * s, base.height * s);
    let y = baseTop; const th = tile.height * s; while (y > -th) { y -= th; ctx.drawImage(tile, TREE.trunkCx - 376 * s, y + 1, tile.width * s, th + 1); }
    const la = IMG['finale-leaves-cluster-a.webp']; ctx.drawImage(la, 60 - 394 * s, 300 + cam - 743 * s, la.width * s, la.height * s); return; }
  const lb = IMG['finale-leaves-cluster-b.webp']; ctx.drawImage(lb, 196 - 191 * s, 446 + cam - 404 * s, lb.width * s, lb.height * s);
  const br = IMG['finale-branch.webp']; ctx.drawImage(br, TREE.branchX, TREE.branchY + cam, br.width * s, br.height * s);
  const lt = IMG['finale-leaves-tip.webp']; ctx.drawImage(lt, TREE.branchX + 1566 * s - 220 * s, TREE.branchY + cam + 243.4 * s - 529 * s, lt.width * s, lt.height * s); }
L[7] = { name: 'The big climb (finale)', verb: 'catch balloons to climb (today\'s finale)', isNew: false, dur: 18,
  cues: [{ t: 0.3, text: 'Fly up to the bananas!' }],
  setup() { const cr = 10, X = 352; const taps = [1.2, 2.6, 4.0, 5.4, 6.8, 8.2, 9.6, 11.0]; this.s = [];
    taps.forEach((tp, i) => { this.s.push({ t0: tp - 4.6, x: X, color: 'red', cross: cr, tap: tp, match: 1, w: 56, guide: i < 2 }); if (i % 3 === 1) this.s.push({ t0: tp - 3.6, x: X, color: 'green', cross: cr, w: 56 }); }); },
  draw(t) { const N = 8, step = (TREE.logSeat - TREE.seatTop) / N; const M = this.s.filter(b => b.match); const caught = M.filter(b => t > b.tap + 0.6);
    let seat = TREE.logSeat; for (const b of M) { const u = (t - b.tap - 0.6) / 0.85; if (u > 0) seat -= step * spring(u); }
    const lt0 = M[N - 1].tap + 0.6; let x = 236; const lift0 = M[0].tap + 0.6; if (t > lift0) x = lerp(236, TREE.riseX, ease((t - lift0) / 1.0));
    let landed = false; const drift = (t - lt0 - 0.7) / 1.3; if (drift > 0) { x = lerp(TREE.riseX, TREE.landX, ease(drift)); seat = TREE.seatTop - 2.4 + (drift > 1 ? Math.min(1, (drift - 1) * 4) * 2.4 : 0); landed = drift > 1; }
    const front = scene('jungle', 0); tree(0, 'back'); const bananasT = t - (lt0 + 2.3);
    if (bananasT < 0.6) img('proto-bananas.png', 84 + clamp(bananasT / 0.6) * 30, 334 + clamp(bananasT / 0.6) * 40, 60, { rot: 0.08 + Math.sin(t * 1.4) * 0.05 });
    front(); tree(0, 'branch');
    let pose = t < lift0 ? 'sit_hold' : 'hang'; const lastTap = M.filter(b => t > b.tap).pop(); if (t > lift0 && lastTap && t - lastTap.tap < 0.9) pose = 'hang_cheer'; if (landed) pose = bananasT > 0.6 ? 'sit_munch' : 'sit_cheer';
    const fist = monkey(pose, x, seat, { shadow: t < lift0 || landed });
    const items = [{ color: 'red', state: 'full' }]; for (let i = 0; i < caught.length; i++) items.push({ color: 'red', state: 'full', pop: (t - caught[i].tap - 0.6) / 0.4 });
    const slots = drawBunch(fist, items, t, { spread: Math.min(22, 6 + items.length * 2), len: 92, w: 46, stagger: 0.35 });
    if (landed && bananasT > 0.6) img('proto-bananas.png', x + 10, seat - 60, 44, { rot: -0.3 });
    stream(this.s, t);
    M.forEach((b, i) => { const u = (t - b.tap) / 0.6; if (u > 0 && u < 1) { const p = flyArc(risePos(b, b.tap), slots[Math.min(i + 1, slots.length - 1)] || fist, u, 30); balloon(p.x, p.y, lerp(56, 46, u), 'red'); } confetti(risePos(b, b.tap).x, risePos(b, b.tap).y, 'red', t - b.tap, 50 + i); });
    if (landed) { const r = t - (lt0 + 2.0); confetti(W / 2, 300, ['red', 'yellow', 'green', 'blue', 'pink'], r, 88, 60, 1.8); confetti(W / 2, 300, ['yellow', 'orange'], r - 0.5, 89, 40, 1.4); }
    fgJungle(0); } };
// =================== runner ===================
let PLAN = [], fi = 0, segs = [];
function loadAll() { return Promise.all(ART.map(n => new Promise((res, rej) => { const i = new Image(); i.onload = () => { IMG[n] = i; res(); }; i.onerror = () => rej(n); i.src = 'art/' + n; }))); }
function frame(lv, t, o = {}) { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, H); CUES = lv.cues || []; lv.draw(t); hud(); if (!o.noCue) cues(t); if (!o.noLabel) label(lv.id, lv.name + " · " + lv.verb, false); }
function card(lines, sub) { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.fillStyle = '#2f6b4a'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#fffaf2'; ctx.textAlign = 'center';
  lines.forEach((l, i) => { ctx.font = `${i ? 600 : 800} ${i ? 17 : 27}px ${FONT}`; ctx.fillText(l, W / 2, 300 + i * (i ? 30 : 46)); });
  if (sub) { ctx.font = `600 13px ${FONT}`; ctx.fillStyle = '#d8eadc'; sub.forEach((s, i) => ctx.fillText(s, W / 2, 640 + i * 20)); } ctx.textAlign = 'left'; }
window.setup = async (dpr, plan) => { DPR = dpr; cv = document.getElementById('c'); cv.width = W * DPR; cv.height = H * DPR; ctx = cv.getContext('2d'); await document.fonts.load(`700 16px "Baloo 2"`).catch(() => {}); await loadAll();
  for (const k in L) { L[k].id = +k; L[k].setup && L[k].setup(); } PLAN = plan || []; fi = 0; segs = []; let t = 0; for (const p of PLAN) { const d = p.card ? p.dur : (p.dur || L[p.lv].dur); segs.push({ ...p, start: t, d }); t += d; } window.TOTAL = t; return t; };
window.step = () => { const T = fi / FPS; fi++; const sg = segs.find(s => T >= s.start && T < s.start + s.d); if (!sg) return { done: true, url: cv.toDataURL('image/jpeg', 0.9) };
  if (sg.card) card(sg.card, sg.sub); else frame(L[sg.lv], T - sg.start + (sg.from || 0));
  const fade = Math.min(T - sg.start, sg.start + sg.d - T); if (fade < 0.25) { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.fillStyle = `rgba(0,0,0,${1 - fade / 0.25})`; ctx.fillRect(0, 0, W, H); }
  return { done: false, url: cv.toDataURL('image/jpeg', 0.9) }; };
window.still = (lv, t, o) => { frame(L[lv], t, o || {}); return cv.toDataURL('image/png'); };
