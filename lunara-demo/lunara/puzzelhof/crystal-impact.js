import { fractureSprite, randomVfx } from './jewel-fracture.js';
import { animateEffect } from './effects-clock.js';

const tau = Math.PI * 2;
const pools = new WeakMap();
const crystalAtlases = new Map();

function atlasFor(color) {
  if (crystalAtlases.has(color)) return crystalAtlases.get(color);
  const image = document.createElement('canvas');
  image.width = 120; image.height = 40;
  const ctx = image.getContext('2d');
  for (let i = 0; i < 3; i++) {
    ctx.save(); ctx.translate(20 + i * 40, 20); ctx.rotate(i * .83);
    ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(1, -17); ctx.lineTo(11, -4);
    ctx.lineTo(4, 14); ctx.lineTo(-7, 7); ctx.closePath();
    const fill = ctx.createLinearGradient(-7, -13, 9, 12);
    fill.addColorStop(0, '#fff8e9'); fill.addColorStop(.38, color); fill.addColorStop(1, '#2f174c');
    ctx.fillStyle = fill; ctx.fill();
    ctx.strokeStyle = '#fff5dbb8'; ctx.lineWidth = .9; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(4, -2); ctx.lineTo(4, 14);
    ctx.moveTo(4, -2); ctx.lineTo(11, -4); ctx.stroke();
    ctx.restore();
  }
  crystalAtlases.set(color, image);
  return image;
}

function workspace(layer) {
  let state = pools.get(layer);
  if (state) return state;
  const canvas = document.createElement('canvas');
  canvas.className = 'crystal-impact';
  const flash = document.createElement('canvas');
  flash.width = flash.height = 80;
  const brush = flash.getContext('2d');
  const gradient = brush.createRadialGradient(40, 40, 0, 40, 40, 40);
  gradient.addColorStop(0, '#fff9e9'); gradient.addColorStop(.23, '#ffd89caf');
  gradient.addColorStop(.51, '#a158ff62'); gradient.addColorStop(1, '#a158ff00');
  brush.fillStyle = gradient; brush.fillRect(0, 0, 80, 80);
  state = {canvas, flash, particles: Array.from({length: 240}, () => ({}))};
  pools.set(layer, state);
  return state;
}

export function crystalWave(layer, hits, {reduced, combo, style, onBatch, onContact, shake}) {
  const {canvas, flash, particles} = workspace(layer);
  const {width, height} = layer.getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio, 1.4);
  if (canvas.width !== Math.ceil(width * dpr)) canvas.width = Math.ceil(width * dpr);
  if (canvas.height !== Math.ceil(height * dpr)) canvas.height = Math.ceil(height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  layer.append(canvas);
  const random = randomVfx(0x54f4202a + hits.length);
  const strikes = [...hits].sort((a, b) => a.time - b.time);
  const detail = strikes.length > 16 ? 3 : strikes.length > 8 ? 5 : style ? 13 : 10;
  const count = reduced ? 2 : detail;
  let used = 0, processed = 0, raf, release, lastShake = -Infinity;
  const batch = [];
  const cleared = new Promise(resolve => { release = resolve; });
  const last = strikes.at(-1)?.time ?? 0;
  const end = last + (reduced ? 230 : style ? 465 : 520);
  const clock = animateEffect(canvas, [{opacity: 1}, {opacity: 1}], end);
  for (const hit of strikes) {
    if (!hit.breaks) continue;
    const pieces = reduced ? [] : fractureSprite(hit.image, detail);
    const atlas = atlasFor(hit.color);
    for (let i = 0; i < count + (reduced ? 0 : 2) && used < particles.length; i++) {
      const particle = particles[used++];
      const part = pieces[i];
      const angle = part ? Math.atan2(part.y, part.x) + (random() - .5) * .8 : random() * tau;
      const force = (15 + random() * (combo ? 66 : 47)) * (reduced ? .38 : 1) * (style ? Math.min(style.power, 1.45) : 1);
      particle.x = hit.x; particle.y = hit.y;
      particle.dx = Math.cos(angle) * force;
      particle.dy = Math.sin(angle) * force - 3;
      if (hit.axis !== undefined) {
        if (hit.axis) { particle.dy += Math.sign(particle.dy) * force * .47; particle.dx *= .52; }
        else { particle.dx += Math.sign(particle.dx) * force * .47; particle.dy *= .52; }
      }
      particle.spin = (random() - .5) * 11;
      particle.time = hit.time;
      particle.life = (reduced ? 160 : 245) + random() * (reduced ? 60 : 220);
      particle.size = 3 + random() * 7;
      particle.part = part;
      particle.atlas = atlas;
      particle.tile = hit.size * .94;
      particle.variant = i % 3;
    }
  }

  function advance(ms) {
    while (processed < strikes.length && ms >= strikes[processed].time) batch.push(strikes[processed++]);
    if (batch.length) {
      onBatch(batch);
      onContact(batch[0], batch.length);
      if (ms - lastShake >= 115) {
        shake(batch[0].kind, batch.length, processed === batch.length);
        lastShake = ms;
      }
      batch.length = 0;
    }
    if (processed === strikes.length && ms >= last + (reduced ? 48 : style ? 86 : 115)) release();
  }

  function draw() {
    const ms = clock.currentTime ?? 0;
    advance(ms);
    ctx.clearRect(0, 0, width + 1, height + 1);
    ctx.globalCompositeOperation = 'lighter';
    for (const hit of strikes) {
      const age = ms - hit.time;
      if (age < 0 || age > 122) continue;
      const t = age / 122;
      const r = hit.size * (.56 + t * .58) * (reduced ? .67 : 1);
      ctx.globalAlpha = (1 - t) ** 2 * (reduced ? .34 : .88);
      ctx.drawImage(flash, hit.x - r, hit.y - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < used; i++) {
      const p = particles[i], t = (ms - p.time) / p.life;
      if (t < 0 || t >= 1) continue;
      const travel = 1 - (1 - t) ** 2;
      const part = p.part, size = p.tile;
      ctx.save();
      ctx.translate(p.x + p.dx * travel + (part?.x ?? 0) * size,
        p.y + p.dy * travel + t * t * 32 + (part?.y ?? 0) * size);
      ctx.rotate(p.spin * travel);
      ctx.scale(.42 + .58 * Math.abs(Math.cos(travel * p.spin)), 1);
      ctx.globalAlpha = 1 - t ** 1.75;
      if (part) ctx.drawImage(part.image, part.left * size, part.top * size, part.width * size, part.height * size);
      else ctx.drawImage(p.atlas, p.variant * 40, 0, 40, 40, -p.size, -p.size, p.size * 2, p.size * 2);
      ctx.restore();
    }
    raf = requestAnimationFrame(draw);
  }
  draw();
  const finished = clock.finished.finally(() => {
    cancelAnimationFrame(raf);
    advance(end);
    canvas.remove();
    release();
  });
  return {cleared, finished};
}
