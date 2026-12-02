// 2D Overlay: Hanging Cardboard Rule Cards & Hinglish Captions
// Strictly kept inside Instagram 9:16 safe zone: x 60..900, y 160..1560 (at 1080x1920)
import { back, seg, ss } from './lib/lib.js';
import { INK } from './lib/paper.js';

export const CAPTIONS = [
  { t0: 0.00, t1: 2.40, text: 'Is kitaab ke 3 niyam hain.' },
  { t0: 15.95, t1: 17.80, text: 'Aapne page palta?' }
];

export const RULES = [
  { t0: 2.70, t1: 6.70, tag: 'NIYAM 1', text: '1. Raat ko page mat palatna.', sketch: false },
  { t0: 7.75, t1: 11.25, tag: 'NIYAM 2', text: '2. Darwaza khule, toh aankhein band.', sketch: false },
  { t0: 12.05, t1: 15.75, tag: 'NIYAM 3', text: '3. Jo page pe nahi bana, use mat dekhna.', sketch: true }
];

function wrapLines(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const nxt = cur ? cur + ' ' + w : w;
    if (ctx.measureText(nxt).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = nxt;
  }
  if (cur) lines.push(cur);
  return lines;
}

export function drawRuleCards(ctx, t, s) {
  for (const r of RULES) {
    if (t < r.t0 || t > r.t1 + .45) continue;
    const kin = seg(t, r.t0, r.t0 + .55);
    const kout = seg(t, r.t1, r.t1 + .38);
    const drop = (1 - back(kin, 1.35)) * -360 - ss(kout) * 440;
    const dt = Math.max(0, t - r.t0);
    const swing = Math.sin(dt * 4.2) * Math.exp(-dt * 1.4) * .045 * (1 - kout);

    ctx.save();
    // Center horizontally in safe zone x 60..900 -> center = 480
    ctx.translate(480 * s, (275 + drop) * s);
    ctx.rotate(swing);

    const cardW = 730 * s;
    ctx.font = `${Math.round(42 * s)}px "Lilita One"`;
    const lines = wrapLines(ctx, r.text, cardW - 84 * s);
    const lineH = 52 * s;
    const cardH = (86 + lines.length * 52) * s;
    const left = -cardW / 2, top = -cardH / 2;

    // Hanging strings extending off top edge
    ctx.strokeStyle = '#6b5a4a';
    ctx.lineWidth = 3.5 * s;
    ctx.beginPath();
    ctx.moveTo(-240 * s, top + 14 * s);
    ctx.lineTo(-240 * s, -520 * s);
    ctx.moveTo(240 * s, top + 14 * s);
    ctx.lineTo(240 * s, -520 * s);
    ctx.stroke();

    // Soft drop shadow
    ctx.fillStyle = 'rgba(12, 8, 6, 0.36)';
    ctx.beginPath();
    ctx.roundRect(left + 10 * s, top + 14 * s, cardW, cardH, 22 * s);
    ctx.fill();

    // Off-white cut-paper border
    ctx.fillStyle = '#fffdf7';
    ctx.beginPath();
    ctx.roundRect(left - 10 * s, top - 10 * s, cardW + 20 * s, cardH + 20 * s, 28 * s);
    ctx.fill();

    // Inner cardboard face (sketch spread uses pale cream + graphite stroke)
    ctx.fillStyle = r.sketch ? '#f5eedc' : '#ebd9b9';
    ctx.beginPath();
    ctx.roundRect(left, top, cardW, cardH, 20 * s);
    ctx.fill();
    ctx.lineWidth = 5 * s;
    ctx.strokeStyle = r.sketch ? '#4a4c57' : INK;
    ctx.stroke();

    // Crimson ribbon tag on top
    const rw = 210 * s, rh = 44 * s;
    ctx.fillStyle = r.sketch ? '#8a232b' : '#b82934';
    ctx.beginPath();
    ctx.moveTo(-rw / 2, top - 20 * s);
    ctx.lineTo(rw / 2, top - 20 * s);
    ctx.lineTo(rw / 2 - 14 * s, top + 2 * s);
    ctx.lineTo(rw / 2, top + 24 * s);
    ctx.lineTo(-rw / 2, top + 24 * s);
    ctx.lineTo(-rw / 2 + 14 * s, top + 2 * s);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 4 * s;
    ctx.strokeStyle = INK;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${Math.round(28 * s)}px "Lilita One"`;
    ctx.fillStyle = '#fff7e8';
    ctx.fillText(r.tag, 0, top + 3 * s);

    // Rule text in chunky Lilita One
    ctx.font = `${Math.round(42 * s)}px "Lilita One"`;
    ctx.lineJoin = 'round';
    const startY = top + 72 * s;
    for (let i = 0; i < lines.length; i++) {
      const yy = startY + i * lineH;
      ctx.lineWidth = 8 * s;
      ctx.strokeStyle = r.sketch ? 'rgba(58,42,36,0.16)' : 'rgba(58,42,36,0.18)';
      ctx.strokeText(lines[i], 0, yy);
      ctx.fillStyle = r.sketch ? '#3c3e49' : '#2f201a';
      ctx.fillText(lines[i], 0, yy);
    }

    ctx.restore();
  }
}

export function drawCaptions(ctx, t, s) {
  for (const c of CAPTIONS) {
    const fin = c.t0 === 0 ? 1 : seg(t, c.t0, c.t0 + .14);
    const fout = 1 - seg(t, c.t1 - .14, c.t1);
    const a = Math.min(fin, fout);
    if (a <= 0 || t < c.t0 || t > c.t1) continue;

    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = `600 ${Math.round(46 * s)}px Fredoka`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const lines = wrapLines(ctx, c.text, 760 * s);
    const lh = 58 * s;
    const baseY = 1410 * s - ((lines.length - 1) * lh) / 2;

    for (let i = 0; i < lines.length; i++) {
      const yy = baseY + i * lh;
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 14 * s;
      ctx.lineWidth = 11 * s;
      ctx.strokeStyle = '#2d1e18';
      ctx.strokeText(lines[i], 480 * s, yy);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fffaf0';
      ctx.fillText(lines[i], 480 * s, yy);
    }
    ctx.restore();
  }
}
