import {boardStage, clamp, smooth} from './board-stage.js';

const gold = '#ffd582', violet = '#b775fb';
const petals = ['#f68cc8', '#db9dfb', '#a85ce0', '#ffbcdf'];

export async function enchantedWind(layer, pair, {reduced, animate, cue, onLand}) {
  const {canvas, context: ctx, width, height} = boardStage(layer, 'crystal-impact');
  const duration = reduced ? 355 : 780;
  const span = pair[0].point.size;
  const clock = animate(canvas, [{opacity: 1}, {opacity: 1}], {duration});
  const paths = pair.map(({point, gem}, index) => {
    const end = pair[1 - index].point;
    const dx = end.x - point.x, dy = end.y - point.y;
    const sample = progress => {
      const move = smooth((progress - .22) / .64);
      const arc = Math.sin(Math.PI * move);
      const hover = smooth(progress / .21) * (1 - smooth((progress - .76) / .14));
      const lift = reduced ? 0 : span * .22 * hover;
      const drift = reduced ? 0 : .29 * arc;
      return {x: point.x + dx * move + dy * drift, y: point.y + dy * move - dx * drift - lift,
        scale: 1 + (reduced ? 0 : hover * .12), rotate: reduced ? 0 : (index ? -1 : 1) * (hover * 7 - arc * 16)};
    };
    const animation = animate(gem, Array.from({length: 21}, (_, i) => {
      const {x, y, scale, rotate} = sample(i / 20);
      return {transform: `translate(${x - point.x}px,${y - point.y}px) rotate(${rotate}deg) scale(${scale})`};
    }), {duration, fill: 'both'});
    return {sample, animation};
  });
  let raf, flew = false, landed = false;
  cue('wind', 'gather');

  function ribbon(sample, t, index, line, alpha) {
    const head = sample(t);
    const tail = sample(clamp(t - .35));
    const gradient = ctx.createLinearGradient(tail.x - span * .4, tail.y, head.x + span * .4, head.y);
    gradient.addColorStop(0, '#9651df00');
    gradient.addColorStop(.37, line % 2 ? '#df9df8' : violet);
    gradient.addColorStop(.78, gold);
    gradient.addColorStop(1, '#fff3d300');
    ctx.strokeStyle = gradient;
    ctx.beginPath();
    const direction = index ? -1 : 1;
    for (let j = 0; j <= 17; j++) {
      const u = j / 17, p = sample(clamp(t - .34 * (1 - u)));
      const turn = t * 13 + u * 5 - line * .73;
      const r = span * (.34 + line * .081) * (.54 + u * .46);
      const x = p.x + Math.cos(turn) * r;
      const y = p.y + Math.sin(turn) * r * .60 + direction * r * .14;
      if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.globalAlpha = alpha * .27;
    ctx.lineWidth = 5.2 - line * .69;
    ctx.stroke();
    ctx.globalAlpha = alpha * .73;
    ctx.lineWidth = 1.15 - line * .14;
    ctx.stroke();
  }

  function particles(sample, t, index, alpha) {
    for (let i = 0; i < (reduced ? 5 : 17); i++) {
      const pace = (i * .17 + t * (1.45 + i % 3 * .19)) % 1;
      const phase = i * 2.4 + t * (reduced ? 2 : 8) * (index ? -1 : 1);
      const point = sample(clamp(t - pace * .25));
      const reach = span * (.29 + pace * .53);
      ctx.save();
      ctx.translate(point.x + Math.cos(phase) * reach, point.y + Math.sin(phase) * reach * .68 - pace * 6);
      ctx.rotate(phase * 1.4);
      const size = span * (.047 + (i % 5) * .010);
      ctx.globalAlpha = alpha * Math.sin(pace * Math.PI) * .92;
      ctx.fillStyle = i % 3 ? petals[(i + index) % petals.length] : '#ffecc0';
      ctx.beginPath();
      if (i % 3) {
        ctx.moveTo(-size, 0);
        ctx.quadraticCurveTo(-size * .40, -size, size * 1.35, -size * .30);
        ctx.quadraticCurveTo(size * .87, size, -size, 0);
      } else ctx.ellipse(0, 0, size * .72, size * .26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function draw() {
    const t = (clock.currentTime ?? 0) / duration;
    if (!flew && t >= .22) { flew = true; cue('wind', 'carry'); }
    if (!landed && t >= .90) { landed = true; cue('wind', 'land'); }
    const alpha = smooth(t / .23) * (1 - smooth((t - .77) / .23));
    ctx.clearRect(0, 0, width + 1, height + 1);
    if (alpha > 0) for (const [index, {sample}] of paths.entries()) {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < (reduced ? 1 : 3); i++) ribbon(sample, t, index, i, alpha * (reduced ? .55 : 1));
      ctx.globalCompositeOperation = 'source-over';
      particles(sample, t, index, alpha);
    }
    raf = requestAnimationFrame(draw);
  }
  draw();
  try {
    await Promise.all([clock.finished, ...paths.map(({animation}) => animation.finished)]);
    onLand();
  } finally {
    cancelAnimationFrame(raf);
    canvas.remove();
    for (const {animation} of paths) animation.cancel();
  }
}
