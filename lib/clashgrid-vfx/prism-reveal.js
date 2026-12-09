import {boardStage, clamp, smooth} from './board-stage.js';

export function revealPrism(layer, origin, targets, others, {launch, reduced, animate}) {
  if (!targets.length) return Promise.resolve();
  const start = launch * .23;
  const last = Math.max(...targets.map(hit => hit.time));
  const end = last + (reduced ? 44 : 80);
  const fade = 1 - (reduced ? .11 : .26);
  const {canvas, context: ctx, width, height} = boardStage(layer, 'crystal-impact');
  const clock = animate(canvas, [{opacity: 1}, {opacity: 1}], end);
  const set = (node, frames, options) => animate(node, frames, {...options, fill: 'both'});
  const dimming = others.map(gem => set(gem, [
    {opacity: 1}, {opacity: fade, offset: (start + 64) / end},
    {opacity: fade, offset: last / end}, {opacity: 1},
  ], {duration: end}));
  const details = targets.map(hit => {
    const {gem, image, color, time} = hit;
    const facet = document.createElement('span');
    facet.className = 'jewel-light';
    facet.style.setProperty('--facet-color', color);
    facet.style.setProperty('--jewel-alpha', `url("${image.src}")`);
    gem.append(facet);
    gem.classList.add('in-motion', 'prism-target');
    const duration = Math.max(time - start, 1);
    const lift = reduced ? 0 : Math.min(5, hit.size * .13);
    const glow = (light, saturation, radius) => `brightness(${light}) saturate(${saturation}) drop-shadow(0 2px 2px #180e22a8) drop-shadow(0 0 ${radius}px ${color})`;
    const frames = [
      {filter: glow(1, 1, 0)}, {filter: glow(reduced ? 1.29 : 1.59, 1.19, reduced ? 2 : 5), offset: .36},
      {filter: glow(reduced ? 1.27 : 1.43, 1.18, reduced ? 2 : 4), offset: .75},
      {filter: glow(reduced ? 1.32 : 1.67, 1.23, reduced ? 2 : 6)},
    ];
    const timing = {delay: start, duration};
    const active = [
      set(image, frames, timing),
      set(facet, [{opacity: 0}, {opacity: .9, offset: .41}, {opacity: .48, offset: .72}, {opacity: .87}], timing),
    ];
    if (!reduced) active.push(set(gem, [
      {transform: 'none'},
      {transform: `translateY(${-lift}px) scale(1.13)`, offset: .37},
      {transform: `translateY(${-lift * .8}px) scale(1.11)`, offset: .73},
      {transform: `translateY(${-lift}px) scale(1.15)`},
    ], timing));
    return {...hit, lift, facet, active};
  });
  let raf;
  const release = ({gem, facet, active}) => {
    for (const effect of active) effect.cancel();
    facet.remove();
    gem.classList.remove('prism-target', 'in-motion');
  };

  function draw() {
    const ms = clock.currentTime ?? 0;
    ctx.clearRect(0, 0, width + 1, height + 1);
    ctx.globalCompositeOperation = 'lighter';
    for (const [i, hit] of details.entries()) {
      if (ms >= hit.time) {
        if (hit.facet.isConnected) release(hit);
        continue;
      }
      if (hit.x === origin.x && hit.y === origin.y) continue;
      const progress = smooth((ms - start) / Math.max(1, launch * .38));
      if (progress === 0) continue;
      const dx = hit.x - origin.x, dy = hit.y - hit.lift - origin.y;
      const length = Math.hypot(dx, dy), bend = Math.min(12, length * .09);
      if (!length) continue;
      const wave = reduced ? .7 : Math.sin(ms * .016 + i * 1.6);
      const control = {x: origin.x + dx * .51 - dy / length * bend * wave,
        y: origin.y + dy * .51 + dx / length * bend * wave};
      const destination = {x: origin.x + dx * progress, y: origin.y + dy * progress};
      const light = ctx.createLinearGradient(origin.x, origin.y, destination.x, destination.y);
      light.addColorStop(0, '#fff0b3');
      light.addColorStop(.38, '#c289ff');
      light.addColorStop(1, hit.color);
      ctx.strokeStyle = light;
      ctx.beginPath();
      ctx.moveTo(origin.x, origin.y);
      ctx.quadraticCurveTo(control.x, control.y, destination.x, destination.y);
      ctx.globalAlpha = progress * (reduced ? .20 : .24);
      ctx.lineWidth = reduced ? 2.4 : 4.2;
      ctx.stroke();
      ctx.globalAlpha = progress * .66;
      ctx.lineWidth = reduced ? .72 : 1.15;
      ctx.stroke();
      if (reduced || progress < 1) continue;
      const p = clamp((ms * .0036 + i * .29) % 1), q = 1 - p;
      const x = q * q * origin.x + 2 * q * p * control.x + p * p * destination.x;
      const y = q * q * origin.y + 2 * q * p * control.y + p * p * destination.y;
      ctx.fillStyle = '#fff4da';
      ctx.globalAlpha = .85;
      ctx.beginPath();
      ctx.ellipse(x, y, 1.8, .91, Math.atan2(dy, dx), 0, Math.PI * 2);
      ctx.fill();
    }
    raf = requestAnimationFrame(draw);
  }
  draw();
  return clock.finished.finally(() => {
    cancelAnimationFrame(raf);
    for (const hit of details) if (hit.facet.isConnected) release(hit);
    for (const effect of dimming) effect.cancel();
    canvas.remove();
  });
}
