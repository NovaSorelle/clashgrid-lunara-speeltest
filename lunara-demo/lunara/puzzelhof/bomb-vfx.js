import { animateEffect } from './effects-clock.js';

const TAU = Math.PI * 2;
const stages = new WeakMap();
const clamp = t => Math.max(0, Math.min(1, t));
const ease = t => 1 - (1 - t) ** 2;

function randomSource() {
  let state = 0x7bc2d3f1;
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function sprite(size, paint) {
  const image = document.createElement('canvas');
  image.width = image.height = size;
  paint(image.getContext('2d'), size / 2);
  return image;
}

function bloom(stops) {
  return sprite(96, (ctx, r) => {
    const color = ctx.createRadialGradient(r, r, 0, r, r, r);
    for (const [at, shade] of stops) color.addColorStop(at, shade);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, r * 2, r * 2);
  });
}

function billow(violet, lit) {
  return sprite(132, (ctx, r) => {
    const random = randomSource();
    const shade = violet ? [182, 91, 246] : [255, 171, 67];
    for (let i = 0; i < 116; i++) {
      const a = random() * TAU, dist = random() ** .65 * r * .78;
      const x = r + Math.cos(a) * dist, y = r + Math.sin(a) * dist * .83;
      const rad = Math.min(r - dist, r * (.08 + random() * .28));
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      if (lit) {
        const heat = random();
        g.addColorStop(0, heat > .80 ? '#fff2bbce' : `rgba(${shade.join(',')}, ${.08 + random() * .29})`);
        g.addColorStop(.52, `rgba(${shade.join(',')},.07)`);
        g.addColorStop(1, `rgba(${shade.join(',')},0)`);
      } else {
        g.addColorStop(0, violet ? '#36174d77' : '#3f253371');
        g.addColorStop(1, '#28133400');
      }
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  });
}

let atlas;
function lights() {
  if (atlas) return atlas;
  const gold = bloom([[0, '#fffbe7'], [.14, '#ffe2a5'], [.37, '#ffb64f9c'], [.68, '#df802031'], [1, '#df802000']]);
  const purple = bloom([[0, '#edc2ffdb'], [.24, '#c981f9a3'], [.52, '#9856df53'], [.79, '#673b9b26'], [1, '#673b9b00']]);
  const ember = bloom([[0, '#fffbed'], [.18, '#ffe3afff'], [.47, '#fca14b69'], [1, '#fca14b00']]);
  const shadow = bloom([[0, '#7b42a2ae'], [.35, '#51286f96'], [.67, '#35144c53'], [1, '#35144c00']]);
  const wave = sprite(192, (ctx, r) => {
    const random = randomSource();
    const gradient = ctx.createRadialGradient(r, r, 0, r, r, r);
    for (const [at, color] of [[0, '#eab9ff00'], [.58, '#eab9ff00'], [.75, '#b580f346'], [.80, '#e6bdf6c9'], [.83, '#ffe4a8f4'], [.86, '#ffd2ae53'], [.96, '#c787f900']]) {
      gradient.addColorStop(at, color);
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, r * 2, r * 2);
    for (let i = 0; i < 21; i++) {
      const start = i * TAU / 21 + random() * .16;
      ctx.beginPath();
      ctx.strokeStyle = i % 3 ? '#ffebbe' : '#f1b3ff';
      ctx.globalAlpha = .23 + random() * .65;
      ctx.lineWidth = .4 + random() * 1.5;
      ctx.arc(r, r, r * (.82 + random() * .042), start, start + .05 + random() * .22);
      ctx.stroke();
    }
  });
  atlas = {gold, purple, ember, shadow, wave, gas: [billow(true, true), billow(false, true)],
    soot: [billow(true, false), billow(false, false)]};
  return atlas;
}

export function bombEffect(layer, origin, tile, reduced, {offset = 0, cue, combo = false, secondary = false} = {}) {
  const {width, height} = layer.getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio, 1.5);
  const parked = stages.get(layer) ?? [];
  stages.set(layer, parked);
  const canvas = parked.pop() ?? document.createElement('canvas');
  if (canvas.width !== Math.ceil(width * dpr)) canvas.width = Math.ceil(width * dpr);
  if (canvas.height !== Math.ceil(height * dpr)) canvas.height = Math.ceil(height * dpr);
  canvas.className = 'bomb-effect';
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  layer.append(canvas);
  const {gold, purple, ember, shadow, wave, gas, soot} = lights();
  const random = randomSource();
  const puffs = reduced ? 8 : secondary ? 9 : 19;
  const cloud = Array.from({length: puffs}, (_, i) => ({
    angle: i * TAU / puffs + random() * .36, reach: .5 + random() * 1.75,
    size: .45 + random() * .63, delay: random() * 63, hue: i % 3 === 1 ? 1 : 0,
  }));
  const sparkCount = reduced ? 10 : secondary ? 22 : 61;
  const sparks = Array.from({length: sparkCount}, (_, i) => ({
    angle: i * TAU / sparkCount + random() * .29, reach: .9 + random() * 2.8,
    life: 220 + random() * 355, delay: random() * 60, size: .65 + random() * 1.3, violet: i % 3 === 1,
  }));
  const charge = reduced ? 115 : 175;
  const tail = reduced ? 390 : 610;
  const spread = reduced ? .7 : 1;
  let raf, ignited = false, chargingPlayed = false;

  function stamp(image, x, y, radius, alpha, squash = 1, angle = 0) {
    if (alpha <= 0 || radius <= 0) return;
    ctx.globalAlpha = Math.min(1, alpha);
    if (angle) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.drawImage(image, -radius, -radius * squash, radius * 2, radius * 2 * squash);
      ctx.restore();
    } else ctx.drawImage(image, x - radius, y - radius * squash, radius * 2, radius * 2 * squash);
  }

  const {x, y} = origin;
  function charging(t) {
    ctx.globalCompositeOperation = 'lighter';
    stamp(purple, x, y, tile * (.19 + t * .46), .32 + t * .36);
    stamp(gold, x, y, tile * (.10 + t * .26), .52 + t * .42);
    stamp(ember, x, y, tile * (.17 + t * .32), t * .67, .18, .66);
    stamp(ember, x, y, tile * (.11 + t * .34), t * .53, .16, 2.23);
    for (let i = 0; i < 14; i++) {
      const elapsed = clamp((t - (i % 5) * .065) * 1.25);
      const angle = i * TAU / 14 + elapsed * 1.5;
      const r = tile * (1.01 - ease(elapsed) * .93) * spread;
      stamp(i % 3 ? gold : purple, x + Math.cos(angle) * r, y + Math.sin(angle) * r,
        2 + i % 4, Math.sin(Math.PI * elapsed) * .92);
    }
    if (!reduced) for (let i = 0; i < 5; i++) {
      const a = i * TAU / 5 + t * 1.8, distance = tile * (.80 - t * .45);
      const dx = Math.cos(a), dy = Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(x + dx * distance, y + dy * distance);
      ctx.lineTo(x + dx * distance * .62 - dy * 4, y + dy * distance * .62 + dx * 4);
      ctx.lineTo(x + dx * distance * .38 + dy * 3, y + dy * distance * .38 - dx * 3);
      ctx.lineTo(x, y);
      ctx.strokeStyle = i % 2 ? '#f0b0ff' : '#ffeaba';
      ctx.lineWidth = 1.1 + t * .45;
      ctx.globalAlpha = t * (.45 + .22 * Math.sin(i + t * 53));
      ctx.stroke();
    }
  }

  function exploding(ms) {
    const flash = Math.max(0, 1 - ms / 135) ** 2;
    ctx.globalCompositeOperation = 'source-over';
    for (const puff of cloud) {
      const t = (ms - puff.delay) / 430;
      if (t <= 0 || t >= 1) continue;
      const distance = tile * (.22 + ease(t) * puff.reach * spread);
      const px = x + Math.cos(puff.angle) * distance, py = y + Math.sin(puff.angle) * distance;
      stamp(shadow, px, py, tile * puff.size * (1 + t * .36), Math.sin(Math.PI * t) * .26, .83, puff.angle);
      stamp(soot[puff.hue], px, py, tile * puff.size * (.69 + ease(t) * 1.05), Math.sin(Math.PI * t) * .62, .83, puff.angle + t);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const puff of cloud) {
      const t = (ms - puff.delay) / 380;
      if (t <= 0 || t >= 1) continue;
      const distance = tile * (.16 + ease(t) * puff.reach * spread);
      stamp(gas[puff.hue], x + Math.cos(puff.angle) * distance, y + Math.sin(puff.angle) * distance,
        tile * puff.size * (.36 + ease(t) * .86), Math.sin(Math.PI * t ** .62) * .49, .68, puff.angle);
    }
    const front = clamp(ms / 395);
    const echo = clamp((ms - 38) / 370);
    stamp(wave, x, y, tile * (.38 + ease(front) * 2.27 * spread), (1 - front) ** 1.25 * .88, .97, .24 + front * .3);
    if (ms > 38) stamp(wave, x, y, tile * (.3 + ease(echo) * 1.94 * spread), (1 - echo) ** 1.6 * .43, .97, -echo * .52);
    if (combo && ms > 91) {
      const tertiary = clamp((ms - 91) / 315);
      stamp(wave, x, y, tile * (.35 + ease(tertiary) * 2.45 * spread), (1 - tertiary) ** 1.7 * .55, .91, tertiary);
    }
    stamp(purple, x, y, tile * 1.57, flash * .7);
    stamp(gold, x, y, tile * 1.03, flash * .96);
    stamp(ember, x, y, tile * 1.43 * spread, flash * .82, .17, -.34);
    stamp(ember, x, y, tile * 1.06 * spread, flash * .71, .14, 1.03);
    for (const spark of sparks) {
      const t = (ms - spark.delay) / spark.life;
      if (t < 0 || t >= 1) continue;
      const v = tile * spark.reach * spread;
      const r = v * (.08 + ease(t) * .92);
      const dx = Math.cos(spark.angle), dy = Math.sin(spark.angle);
      const sx = x + dx * r, sy = y + dy * r + t * t * tile * .41;
      const alpha = (1 - t) ** 1.4 * .88, length = (1 - t) * (3 + spark.size * 3.7);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = spark.violet ? '#e5afff' : '#ffe0a6';
      ctx.lineWidth = spark.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx - dx * length, sy - dy * length);
      ctx.lineTo(sx, sy);
      ctx.stroke();
      if (spark.size > 1.6) stamp(spark.violet ? purple : ember, sx, sy, spark.size * 2.7, alpha);
    }
  }

  // The Web Animation clock stays in sync with the jewel response in the browser.
  const opacity = reduced ? .50 : 1;
  const clock = animateEffect(canvas, [{opacity}, {opacity}], offset + charge + tail);
  function paint() {
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, width + 1, height + 1);
    const ms = (clock.currentTime ?? 0) - offset;
    if (ms >= 0 && !chargingPlayed) {
      chargingPlayed = true;
      cue?.('charge');
    }
    if (ms >= 0 && ms < charge) charging(ms / charge);
    else if (ms >= charge) {
      if (!ignited) {
        ignited = true;
        cue?.('impact');
      }
      exploding(ms - charge);
    }
    raf = requestAnimationFrame(paint);
  }
  paint();
  const finished = clock.finished.finally(() => {
    cancelAnimationFrame(raf);
    canvas.remove();
    parked.push(canvas);
  });
  return finished;
}

