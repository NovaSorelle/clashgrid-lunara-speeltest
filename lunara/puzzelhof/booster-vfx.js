import { hammerSprite } from './hammer-art.js';
import { fractureSprite, randomVfx } from './jewel-fracture.js';
import { animateEffect } from './effects-clock.js';

const tau = Math.PI * 2;
const clamp = t => Math.max(0, Math.min(1, t));
const out = t => 1 - (1 - clamp(t)) ** 2;
const stages = new WeakMap();

function halo(color) {
  const image = document.createElement('canvas');
  image.width = image.height = 96;
  const ctx = image.getContext('2d'), glow = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  glow.addColorStop(0, '#fffbec');
  glow.addColorStop(.17, color);
  glow.addColorStop(.48, color + '81');
  glow.addColorStop(1, color + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 96, 96);
  return image;
}

let lights;
function lightAtlas() {
  return lights ??= {gold: halo('#ffc16f'), violet: halo('#c56aff'), ice: halo('#9eeffb')};
}

export function playBoosterEffect(layer, type, origin, hits, {reduced, cue, onHit}) {
  const rect = layer.getBoundingClientRect(), ratio = Math.min(devicePixelRatio, 1.65);
  const canvas = stages.get(layer) ?? document.createElement('canvas');
  stages.set(layer, canvas);
  canvas.className = 'booster-effect';
  canvas.dataset.boosterEffect = type;
  if (canvas.width !== Math.ceil(rect.width * ratio)) canvas.width = Math.ceil(rect.width * ratio);
  if (canvas.height !== Math.ceil(rect.height * ratio)) canvas.height = Math.ceil(rect.height * ratio);
  layer.append(canvas);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const {gold, violet, ice} = lightAtlas();
  const hammer = type === 'hammer', horizontal = type === 'row';
  const swingSide = origin.x > rect.width * .64 ? -1 : 1;
  const axis = horizontal ? 'x' : 'y', tile = origin.size;
  const windup = reduced ? (hammer ? 205 : 100) : hammer ? 327 : 157;
  const pace = tile / (reduced ? 29 : 48);
  const random = randomVfx(0x8cdf154d + hits.length);
  const stops = hits.map(hit => {
    const distance = Math.abs(hit[axis] - origin[axis]);
    const shatter = hit.breaks ? fractureSprite(hit.image, hammer ? (reduced ? 10 : 24) : (reduced ? 5 : 12)) : [];
    const direction = hit[axis] < origin[axis] ? -1 : 1;
    const chips = hammer && !reduced && shatter.length ? Array.from({length: 21}, (_, i) => shatter[i % shatter.length]) : [];
    const pieces = [...shatter, ...chips].map((part, i) => {
      const a = Math.atan2(part.y, part.x) + (random() - .5) * 1.22;
      const force = (hammer ? 28 : 15) + random() * (hammer ? 101 : 38);
      const push = hammer ? 0 : direction * (5 + random() * 8);
      return {...part, dx: Math.cos(a) * force + (horizontal ? push : 0), dy: Math.sin(a) * force + (type === 'column' ? push : 0),
        spin: (random() - .5) * 15, life: 245 + random() * (hammer ? 330 : 185), scale: i < shatter.length ? 1 : .40};
    });
    const sparks = Array.from({length: hammer ? 29 : 9}, (_, i) => ({
      angle: i * tau / (hammer ? 29 : 9) + random() * .42,
      reach: (hammer ? 14 : 9) + random() * (hammer ? 69 : 37),
      size: .7 + random() * 1.35, life: 190 + random() * (hammer ? 270 : 220),
    }));
    return {...hit, time: windup + (hammer ? 0 : distance / pace), pieces, sparks};
  }).sort((a, b) => a.time - b.time);
  const farEdge = horizontal ? Math.max(origin.x, rect.width - origin.x) : Math.max(origin.y, rect.height - origin.y);
  const last = stops.at(-1)?.time ?? windup;
  const freeze = hammer && !reduced ? 42 : 0;
  const duration = hammer ? (reduced ? 590 : 925) : Math.max(last, windup + farEdge / pace) + (reduced ? 275 : 397);
  const opacity = reduced ? .59 : 1;
  const timeline = animateEffect(canvas, [{opacity}, {opacity}], duration);
  let index = 0, raf, launched = false, swinging = false, release;
  const cleared = new Promise(resolve => { release = resolve; });
  cue(type, 'charge');

  function stamp(image, x, y, radius, alpha, squash = 1) {
    if (alpha <= 0 || radius <= 0) return;
    ctx.globalAlpha = Math.min(alpha, 1);
    ctx.drawImage(image, x - radius, y - radius * squash, radius * 2, radius * 2 * squash);
  }

  function swing(ms) {
    const launch = clamp(ms / windup);
    const after = ms - windup;
    let angle, x, lift, alpha;
    if (after <= 0) {
      const pull = out(launch / .63), slam = clamp((launch - .63) / .37) ** 2.12;
      x = tile * (.65 + pull * .45) * (1 - slam);
      lift = tile * (1.13 + pull * 1.02) * (1 - slam);
      angle = (-.33 - pull * .59) * (1 - slam);
      alpha = clamp(ms / 94);
    } else {
      const bounce = out(after / 155), dismiss = clamp((after - 153) / 176);
      x = tile * (.36 * bounce + .58 * dismiss);
      lift = tile * (.24 * bounce + .6 * dismiss);
      angle = .33 * Math.sin(bounce * Math.PI * .83) + dismiss * .46;
      alpha = 1 - dismiss ** 1.5;
    }
    if (!alpha) return;
    const sprite = hammerSprite(), scale = tile / (reduced ? 61 : 46);
    const surface = origin.y - tile * .19;
    const accent = after < 0 ? Math.sin(launch * Math.PI) : 0;
    ctx.globalCompositeOperation = 'lighter';
    if (!reduced && launch > .65 && after <= 0) {
      ctx.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(origin.x + (x + tile * .49) * swingSide, surface - lift - tile * (1.25 - i * .12));
        ctx.quadraticCurveTo(origin.x + x * swingSide, surface - lift - tile * .49,
          origin.x + (x - tile * i * .09) * swingSide, surface - lift + tile * .18);
        ctx.strokeStyle = i % 2 ? '#f5bcff' : '#ffe4a0';
        ctx.lineWidth = 1.15 + i * .58;
        ctx.globalAlpha = Math.sin((launch - .65) / .35 * Math.PI) * (.48 - i * .052);
        ctx.stroke();
      }
    }
    stamp(violet, origin.x + x * swingSide, surface - lift - tile * .3, tile * .76, .2 + accent * .24);
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = alpha;
    ctx.translate(origin.x + x * swingSide, surface - lift);
    ctx.rotate(angle * swingSide * (reduced ? .42 : 1));
    ctx.scale(scale * swingSide, scale);
    ctx.drawImage(sprite, -66, -75, 176, 164);
    ctx.restore();
  }

  function beam(direction, ms) {
    const moving = ms - windup;
    const edge = direction < 0 ? origin[axis] : (horizontal ? rect.width : rect.height) - origin[axis];
    const progress = Math.min(edge, moving * pace), tail = Math.max(0, moving - edge / pace);
    const length = Math.min(progress, tile * 2.6);
    const persistence = Math.max(0, 1 - tail / 265);
    const front = origin[axis] + direction * progress;
    if (progress <= 0 || persistence <= 0) return;
    const glow = ctx.createLinearGradient(horizontal ? front - direction * Math.max(length, 1) : origin.x,
      horizontal ? origin.y : front - direction * Math.max(length, 1), horizontal ? front : origin.x, horizontal ? origin.y : front);
    glow.addColorStop(0, '#a35bef00');
    glow.addColorStop(.43, horizontal ? '#b54cefaa' : '#9a72ffcf');
    glow.addColorStop(.86, '#f2c4f4');
    glow.addColorStop(1, '#ffd077');
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const cross = horizontal ? origin.y : origin.x;
    for (const [index, width] of [tile * .65, tile * .34, tile * .16, 2.8].entries()) {
      const start = index > 1 ? origin[axis] : front - direction * length;
      ctx.globalAlpha = persistence * [.24, .38, .61, .8][index];
      ctx.strokeStyle = index === 3 ? '#fff1cb' : glow;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) {
        const t = i / 14, along = start + (front - start) * t;
        const quiver = index === 3 || reduced ? 0 : Math.sin(t * 18 - moving / 29 + index) * (1 - t) * (3.3 - index * .56);
        const [x, y] = horizontal ? [along, cross + quiver] : [cross + quiver, along];
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    const x = horizontal ? front : cross, y = horizontal ? cross : front;
    stamp(violet, x, y, tile * .67, persistence * .64);
    stamp(gold, x, y, tile * .56, persistence * .91, horizontal ? .47 : 1.24);
  }

  function energy(ms) {
    const rising = clamp(ms / windup);
    const alpha = ms < windup ? rising : Math.max(0, 1 - (ms - windup) / 320);
    ctx.globalCompositeOperation = 'lighter';
    stamp(violet, origin.x, origin.y, tile * (.3 + rising * .69), alpha * .90);
    stamp(gold, origin.x, origin.y, tile * (.23 + rising * .38), alpha * .86);
    for (let i = 0; i < 10; i++) {
      const a = i * tau / 10 + ms / 81;
      const r = tile * (.93 - rising * .72);
      stamp(i % 3 ? gold : violet, origin.x + Math.cos(a) * r, origin.y + Math.sin(a) * r,
        1.6 + i % 4, alpha * Math.sin(rising * Math.PI) * .9);
    }
    if (ms > windup) for (const direction of [-1, 1]) beam(direction, ms);
  }

  function impact(hit, age) {
    if (age < 0) return;
    const r = hammer ? 1.36 : .82, color = hit.breaks ? violet : ice;
    ctx.globalCompositeOperation = 'lighter';
    const flash = Math.max(0, 1 - age / (hammer ? 128 : 92)) ** 2;
    stamp(gold, hit.x, hit.y, tile * r * .8, flash);
    stamp(color, hit.x, hit.y, tile * r * 1.32, flash * .5);
    const t = clamp(age / (hammer ? 300 : 180));
    if (t < 1) {
      const wave = tile * r * (.19 + out(t) * 1.3);
      for (const [index, tint] of ['#f0a8ff', '#ffd69a'].entries()) {
        ctx.beginPath();
        ctx.globalAlpha = (1 - t) ** 2 * (index ? .81 : .51);
        ctx.lineWidth = index ? 1.25 : 4;
        ctx.strokeStyle = tint;
        ctx.arc(hit.x, hit.y, wave, 0, tau);
        ctx.stroke();
      }
    }
    const spread = reduced ? .46 : 1;
    ctx.globalCompositeOperation = 'source-over';
    for (const part of hit.pieces) {
      const p = age / part.life;
      if (p < 0 || p >= 1) continue;
      const q = out(p), falls = p * p * (hammer ? 24 : 15);
      ctx.save();
      ctx.translate(hit.spriteX + part.x * hit.width + part.dx * q * spread,
        hit.spriteY + part.y * hit.height + (part.dy * q + falls) * spread);
      ctx.rotate(part.spin * q * spread);
      ctx.scale(part.scale * (.51 + .49 * Math.abs(Math.cos(part.spin * q))), part.scale);
      ctx.globalAlpha = 1 - p ** 1.65;
      ctx.drawImage(part.image, part.left * hit.width, part.top * hit.height, part.width * hit.width, part.height * hit.height);
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const [index, spark] of hit.sparks.entries()) {
      const p = age / spark.life;
      if (p < 0 || p >= 1) continue;
      const dx = Math.cos(spark.angle), dy = Math.sin(spark.angle);
      const distance = out(p) * spark.reach * spread, x = hit.x + dx * distance, y = hit.y + dy * distance + p * p * 19;
      const alpha = (1 - p) ** 1.85, length = (1 - p) * (hammer ? 10 : 6);
      if (index % 4 === 3) {
        stamp(hit.breaks ? color : ice, x, y, 4 + 5 * p, alpha * .48);
      } else {
        ctx.globalAlpha = alpha * .86;
        ctx.strokeStyle = hit.breaks ? '#ffe0a6' : '#d2fbff';
        ctx.lineWidth = spark.size;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - dx * length, y - dy * length); ctx.stroke();
      }
    }
  }

  function advance(ms) {
    if (hammer && !swinging && ms >= windup * .64) {
      swinging = true;
      cue(type, 'swing');
    }
    if (!launched && ms >= windup) {
      launched = true;
      cue(type, 'launch');
    }
    while (index < stops.length && ms >= stops[index].time) {
      onHit(stops[index].cell);
      cue(type, 'contact');
      index++;
    }
    if (ms >= last + (hammer ? 115 + freeze : 66)) release();
  }

  function draw() {
    const ms = timeline.currentTime ?? 0;
    const contacting = hammer && !launched && ms >= windup;
    ctx.clearRect(0, 0, rect.width + 1, rect.height + 1);
    if (!hammer) energy(ms);
    advance(ms);
    for (const hit of stops) {
      const age = ms - hit.time;
      impact(hit, contacting ? 0 : age < 0 ? age : Math.max(0, age - freeze));
    }
    if (hammer) swing(contacting ? windup : ms <= windup ? ms : Math.max(windup, ms - freeze));
    raf = requestAnimationFrame(draw);
  }
  draw();
  const finished = timeline.finished.finally(() => {
    cancelAnimationFrame(raf);
    advance(duration);
    canvas.remove();
    release();
  });
  return {cleared, finished};
}
