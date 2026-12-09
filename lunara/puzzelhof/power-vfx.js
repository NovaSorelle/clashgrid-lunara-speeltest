import { crestCanvas } from './power-art.js';
import { animateEffect } from './effects-clock.js';

const colors = ['#ffd492', '#c581ff', '#ff96c2', '#72f3ff', '#a8ff9a', '#8eb7ff'];
const glowSprites = new Map();
const stages = new WeakMap();
const clamp = t => Math.max(0, Math.min(1, t));
const out = t => 1 - (1 - clamp(t)) ** 2;
const pointAt = (a, b, t) => ({x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t});

export function powerTime(event, events, reduced) {
  const {type, at, converted, pulse} = event;
  const delivery = events.find(other => other.type === 'butterfly' && other.at === at);
  if (type === 'butterfly') return reduced ? 180 : converted ? 458 : 345;
  if (type === 'prism' || type === 'spectrum') return event.inventory ? reduced ? 150 : 248 : reduced ? 92 : 142;
  if (delivery) return powerTime(delivery, events, reduced) + (type === 'nova' ? 85 : 12);
  if (type === 'nova') return (reduced ? 115 : 175) + (converted ? 112 + event.from % 5 * 27 : 0) + (pulse === 2 ? 18 : 0);
  return reduced ? 92 : converted ? 255 + event.from % 5 * 22 : 120;
}

export function powerEffect(layer, events, formations, position, reduced, combo, allEvents = events, cue) {
  const {width, height} = layer.getBoundingClientRect();
  const ratio = Math.min(devicePixelRatio, 1.5);
  const canvas = stages.get(layer) ?? document.createElement('canvas');
  stages.set(layer, canvas);
  canvas.className = 'power-effect';
  if (canvas.width !== Math.ceil(width * ratio)) canvas.width = Math.ceil(width * ratio);
  if (canvas.height !== Math.ceil(height * ratio)) canvas.height = Math.ceil(height * ratio);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  layer.append(canvas);

  const actions = events.map(event => ({...event, source: position(event.from), center: position(event.at),
    hits: event.targets.map(position), launch: powerTime(event, allEvents, reduced)}));
  const forges = formations.map(({anchor, cells, type}) => ({
    center: position(anchor), hits: cells.filter(cell => cell !== anchor).map(position), type,
  }));
  const duration = Math.max(forges.length ? 390 : 0, ...actions.map(action => action.launch + (reduced ? 220 : 365)));
  const opacity = reduced ? .57 : 1;
  const timeline = animateEffect(canvas, [{opacity}, {opacity}], duration);
  let raf, lastFlutter = -Infinity;

  function glow(at, radius, color, alpha) {
    if (alpha <= 0 || radius <= 0) return;
    let sprite = glowSprites.get(color);
    if (!sprite) {
      sprite = document.createElement('canvas');
      sprite.width = sprite.height = 96;
      const tone = sprite.getContext('2d');
      const fill = tone.createRadialGradient(48, 48, 0, 48, 48, 48);
      fill.addColorStop(0, '#fff8ee'); fill.addColorStop(.21, color); fill.addColorStop(1, color + '00');
      tone.fillStyle = fill;
      tone.fillRect(0, 0, 96, 96);
      glowSprites.set(color, sprite);
    }
    ctx.globalAlpha = alpha;
    ctx.drawImage(sprite, at.x - radius, at.y - radius, radius * 2, radius * 2);
  }

  function ray(a, b, tint, alpha, weight, time) {
    if (alpha <= 0) return;
    const dx = b.x - a.x, dy = b.y - a.y, span = Math.hypot(dx, dy) || 1;
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y);
    for (let i = 1; i < 7; i++) {
      const t = i / 7, f = Math.sin(i * 2.9 + time / 25) * Math.sin(t * Math.PI) * weight * .6;
      ctx.lineTo(a.x + dx * t - dy / span * f, a.y + dy * t + dx / span * f);
    }
    ctx.lineTo(b.x, b.y);
    for (const [size, color, opacity] of [[5, tint, .24], [2, tint, .69], [.66, '#fff8de', .94]]) {
      ctx.globalAlpha = alpha * opacity;
      ctx.strokeStyle = color;
      ctx.lineWidth = size * weight;
      ctx.stroke();
    }
  }

  function lineBeams(action, ms) {
    const {type, center, hits, wide, converted} = action;
    const t = (ms - action.launch) / 295;
    if (t <= 0 || t >= 1) return;
    const alpha = (1 - t) ** 1.2;
    const axes = type === 'cross' ? ['row', 'column'] : [type];
    for (const axis of axes) for (const strip of wide ? [-1, 0, 1] : [0]) {
      const flat = axis === 'row', key = flat ? 'y' : 'x';
      const cross = center[key] + strip * (center.size + 1);
      if (cross < 0 || cross > (flat ? height : width)) continue;
      const a = flat ? {x: 0, y: cross} : {x: cross, y: 0};
      const b = flat ? {x: width, y: cross} : {x: cross, y: height};
      const start = {...center, [key]: cross};
      for (const end of [a, b]) {
        const distance = Math.hypot(end.x - start.x, end.y - start.y);
        const front = pointAt(start, end, clamp((ms - action.launch) * center.size / (distance * 31 + 1)));
        ray(start, front, strip ? '#d881f0' : '#ffd185', alpha, wide ? 2.45 : 1.8, ms);
        ray(start, front, '#bb74ff', alpha * .65, .92, ms + 42 + strip * 7);
      }
      for (const hit of hits) {
        if (Math.abs(hit[key] - cross) > center.size * .20) continue;
        const passed = Math.hypot(hit.x - start.x, hit.y - start.y) / (flat ? width : height);
        const pulse = Math.max(0, 1 - Math.abs(t * 3.3 - passed) * 4);
        glow(hit, hit.size * .25, '#ffd6aa', pulse * alpha * .56);
      }
    }
  }

  function butterfly(action, ms) {
    const {source, center, converted} = action;
    const start = converted ? 110 : 0;
    if (!action.flapped && ms >= start) {
      action.flapped = true;
      if (ms - lastFlutter > 90) {
        cue?.('butterfly', 'flight');
        lastFlutter = ms;
      }
    }
    const t = clamp((ms - start) / (action.launch - start));
    if (ms < start || ms > action.launch + 195) return;
    const distance = Math.hypot(center.x - source.x, center.y - source.y);
    const path = progress => {
      const p = pointAt(source, center, progress);
      p.y -= Math.sin(progress * Math.PI) * Math.min(38, distance * .42);
      p.x += Math.sin(progress * Math.PI * 2) * Math.min(10, distance * .14);
      return p;
    };
    if (t < 1) {
      const flight = path(t), sprite = crestCanvas('butterfly'), r = center.size * .52;
      for (let i = 8; i > 0; i--) {
        if (t < i * .027) continue;
        glow(path(t - i * .027), r * (.19 + i * .02), i % 2 ? '#f5b0ff' : '#ffd076', (1 - i / 9) * .78);
      }
      if (!reduced && t > .12) ray(path(Math.max(0, t - .16)), flight, '#f2b4ff', .62, .77, ms);
      const flap = reduced ? .84 : .34 + .66 * Math.abs(Math.cos(ms / 19));
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.translate(flight.x, flight.y);
      ctx.rotate(.27 * Math.sign(center.x - source.x));
      ctx.drawImage(sprite, 0, 0, 70, 140, -r * flap, -r, r * flap, r * 2);
      ctx.drawImage(sprite, 70, 0, 70, 140, 0, -r, r * flap, r * 2);
      ctx.restore();
    } else {
      const pulse = 1 - clamp((ms - action.launch) / 180);
      glow(center, center.size * (1.08 - .46 * pulse), '#ffbbf0', pulse * .83);
      for (let i = 0; i < (reduced ? 4 : 12); i++) {
        const a = i * 2.39996, r = center.size * (1 - pulse) * (i % 3 + 2) * .28;
        const lit = {x: center.x + Math.cos(a) * r, y: center.y + Math.sin(a) * r + r * r / 155};
        glow(lit, (1.2 + i % 4) * pulse, i % 2 ? '#f5b0ff' : '#ffd076', pulse);
      }
    }
  }

  function paint() {
    const ms = timeline.currentTime ?? 0;
    ctx.clearRect(0, 0, width + 1, height + 1);
    ctx.globalCompositeOperation = 'lighter';
    for (const action of actions) {
      if (action.converted && ms < action.launch + 120 && ms > 45) {
        const {source, type} = action;
        ctx.globalAlpha = Math.sin(Math.PI * clamp((ms - 45) / (action.launch + 75))) * .91;
        ctx.drawImage(crestCanvas(type), source.x - source.size / 2, source.y - source.size / 2, source.size, source.size);
      }
      if (action.type === 'butterfly') butterfly(action, ms);
      else if (['row', 'column', 'cross'].includes(action.type)) lineBeams(action, ms);
      else if (action.type === 'prism' || action.type === 'spectrum') {
        const life = clamp(ms / (duration - 30));
        const strength = Math.sin(Math.PI * life ** .65);
        const pulse = reduced ? 1 : .86 + Math.sin(ms / 26) * .14;
        glow(action.source, action.source.size * (combo ? 2.45 : 1.80) * pulse, colors[Math.floor(ms / 44) % colors.length], strength);
        for (const [index, hit] of action.hits.entries()) {
          const progress = clamp((ms - action.launch + 56 - (index % 6) * 13) / 87);
          if (!progress) continue;
          const shade = colors[index % colors.length];
          ray(action.source, pointAt(action.source, hit, progress), shade, strength * .82, action.type === 'spectrum' ? 1.24 : 1.03, ms + index);
          glow(hit, hit.size * .45, shade, progress * strength * .57);
        }
      }
    }
    for (const {center, hits, type} of forges) {
      const t = clamp((ms - 85) / (duration - 100));
      if (!t) continue;
      for (const [i, source] of hits.entries()) {
        const light = pointAt(source, center, out(t));
        const shade = type === 'prism' ? colors[i % colors.length] : i % 2 ? '#f0a3ff' : '#ffd185';
        ray(pointAt(source, light, .46), light, shade, Math.sin(Math.PI * t) * .84, .71, ms + i * 19);
        glow(light, center.size * .22, shade, Math.sin(Math.PI * t) * .87);
      }
      glow(center, center.size * (.30 + t * .83), '#ffd089', Math.sin(Math.PI * t) * .94);
    }
    raf = requestAnimationFrame(paint);
  }
  paint();
  const finished = timeline.finished.finally(() => {
    cancelAnimationFrame(raf);
    canvas.remove();
  });
  return {finished};
}
