// Theme, art and cue callbacks are supplied by each world.
const tau = Math.PI * 2;
const clamp = value => Math.max(0, Math.min(1, value));
const ease = t => 1 - (1 - clamp(t)) ** 3;
const surfaces = new WeakMap();
const halos = new Map(), vapors = new Map();
const originStyles = new Map();

function bitmap(size, paint) {
  const image = document.createElement('canvas');
  image.width = image.height = size;
  paint(image.getContext('2d'), size / 2);
  return image;
}

function halo(color) {
  if (!halos.has(color)) halos.set(color, bitmap(96, (ctx, r) => {
    const fill = ctx.createRadialGradient(r, r, 0, r, r, r);
    for (const [at, shade] of [[0, '#fffbe6'], [.17, color], [.45, color + '76'], [.68, color + '31'], [1, color + '00']])
      fill.addColorStop(at, shade);
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, 96, 96);
  }));
  return halos.get(color);
}

function vapor(color) {
  if (!vapors.has(color)) vapors.set(color, bitmap(144, (ctx, r) => {
    for (let i = 0; i < 118; i++) {
      const a = i * 2.39996, d = Math.sqrt((i * 13 % 117) / 117) * r * .8;
      const x = r + Math.cos(a) * d, y = r + Math.sin(a) * d * .86;
      const size = r * (.13 + (i * 7 % 17) / 56) * (1 - .45 * d / r);
      const fill = ctx.createRadialGradient(x, y, 0, x, y, size);
      fill.addColorStop(0, i % 11 === 0 ? '#fff1c8b8' : color + (i % 3 ? '39' : '90'));
      fill.addColorStop(.58, color + '28');
      fill.addColorStop(1, color + '00');
      ctx.fillStyle = fill;
      ctx.fillRect(x - size, y - size, size * 2, size * 2);
    }
  }));
  return vapors.get(color);
}

function conic(ink, width, resolution = 148) {
  const key = ink.join(',') + '/' + width;
  if (!originStyles.has(key)) originStyles.set(key, bitmap(resolution, (ctx, r) => {
    for (let i = 0; i < 94; i++) {
      const a = i / 94 * tau;
      ctx.strokeStyle = ink[(i * 7 + Math.floor(i / 17)) % ink.length];
      ctx.globalAlpha = i % 2 ? .72 : .36;
      ctx.lineWidth = .55 + i % 4;
      const depth = r * (width + (i * 13 % 20) / 100);
      const length = i % 8 ? .069 : .145;
      ctx.beginPath(); ctx.arc(r, r, depth, a, a + length); ctx.stroke();
    }
  }));
  return originStyles.get(key);
}

function point(a, b, t) { return {x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t}; }

export function renderEarnedScore(layer, plan, marks, hits, adapters) {
  const {animate, position, artwork, crest, theme, bounds, cue} = adapters;
  const {gold, violet, lunar, rainbow} = theme;
  const low = plan.reduced, strong = plan.power;
  const {width, height} = layer.getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio, low ? 1 : 1.4);
  const canvas = surfaces.get(layer) ?? document.createElement('canvas');
  surfaces.set(layer, canvas);
  canvas.className = 'earned-power-effect';
  canvas.dataset.choreography = plan.key;
  if (canvas.width !== Math.ceil(width * dpr)) canvas.width = Math.ceil(width * dpr);
  if (canvas.height !== Math.ceil(height * dpr)) canvas.height = Math.ceil(height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  layer.append(canvas);
  const duration = Math.max(plan.tail, (hits.at(-1)?.time ?? 0) + (low ? 130 : 224));
  const animation = animate(canvas, [{opacity: low ? .65 : 1}, {opacity: low ? .65 : 1}], duration);
  const focal = position(plan.origin), size = focal.size;
  const centerCache = plan.sources.map(position);
  const arcAtlas = conic([violet, lunar, gold, gold], .69);
  const rainbowAtlas = conic(rainbow, .68);
  const actions = plan.actions.map(action => ({...action, source: position(action.event.from),
    center: position(action.event.at), targets: marks.get(action) ?? [], sprite: artwork(action.event.from)}));
  let raf, beat = -Infinity, launched = false, detonationCount = -1;
  const firstLaunch = Math.min(...actions.map(action => action.launch));
  const warmup = actions.some(action => action.event.type === 'spectrum') ? [...rainbow] :
    actions.some(action => action.event.type === 'nova' || action.event.wide) ? [gold, violet, '#392050', '#2c183d'] : [];

  function stamp(image, x, y, radius, alpha, squash = 1, angle = 0) {
    if (!image || !(alpha > .012) || radius <= 0) return;
    ctx.globalAlpha = Math.min(1, alpha);
    if (angle) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
      ctx.drawImage(image, -radius, -radius * squash, radius * 2, radius * 2 * squash); ctx.restore();
    } else ctx.drawImage(image, x - radius, y - radius * squash, radius * 2, radius * 2 * squash);
  }
  function bloom(x, y, r, color, a, squash = 1) { stamp(halo(color), x, y, r, a, squash); }

  function bolt(a, b, color, core, weight, energy, ms, strands = 1) {
    if (energy < .025) return;
    const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy);
    if (length < 2) return;
    const steps = Math.max(3, Math.min(15, Math.ceil(length / 16)));
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (let s = 0; s < strands; s++) {
      ctx.beginPath(); ctx.moveTo(a.x, a.y);
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const swing = low ? 0 : (Math.sin(t * 19.7 + s * 3.2 + ms * .055) * .68 +
          Math.sin(i * 3.91 - ms * .11) * .32) * weight * (s ? 1.35 : .72) * Math.sin(Math.PI * t);
        ctx.lineTo(a.x + dx * t - dy / length * swing, a.y + dy * t + dx / length * swing);
      }
      ctx.lineTo(b.x, b.y);
      ctx.globalAlpha = energy * (s ? .30 : .12); ctx.strokeStyle = s ? violet : color; ctx.lineWidth = weight * (s ? .7 : 6.4); ctx.stroke();
      if (s) continue;
      ctx.globalAlpha = energy * .29; ctx.strokeStyle = color; ctx.lineWidth = weight * 2.6; ctx.stroke();
      ctx.globalAlpha = energy * .82; ctx.strokeStyle = color; ctx.lineWidth = weight * .92; ctx.stroke();
      ctx.globalAlpha = energy * .92; ctx.strokeStyle = core; ctx.lineWidth = Math.max(.7, weight * .49); ctx.stroke();
    }
  }

  function sparks(at, t, count, multiplier, palette, angle = 0) {
    if (t <= 0 || t >= 1) return;
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996 + angle, ds = size * multiplier * (.35 + (i * 13 % 19) / 22);
      const r = ease(t) * ds, x = at.x + Math.cos(a) * r, y = at.y + Math.sin(a) * r + t * t * size * .29;
      const alpha = (1 - t) ** 1.25, l = (1 - t) * (3 + i % 7);
      ctx.globalAlpha = alpha; ctx.strokeStyle = palette[i % palette.length]; ctx.lineWidth = i % 4 ? .8 : 1.55;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(a) * l, y - Math.sin(a) * l); ctx.stroke();
      if (i % 5 === 0) bloom(x, y, 4 + i % 3, palette[i % palette.length], alpha * .52);
    }
  }

  function iris(at, radius, rotation, alpha, spectral = false) {
    stamp(spectral ? rainbowAtlas : arcAtlas, at.x, at.y, radius, alpha, .88, rotation);
    if (!low) stamp(spectral ? rainbowAtlas : arcAtlas, at.x, at.y, radius * .85, alpha * .57, .92, -rotation + .23);
  }

  function charged(x, y, sprite, t, r, color, spin, fracture = false) {
    const pulse = .9 + .1 * Math.sin(spin * 2.9);
    bloom(x, y, r * (1.25 + t * .9) * pulse, color, .21 + t * .54);
    if (sprite) stamp(sprite, x, y, r * (.69 + t * .36), t * .87);
    if (fracture) {
      for (let branch = 0; branch < 5; branch++) {
        const a = branch * tau / 5 + .31, dx = Math.cos(a), dy = Math.sin(a);
        ctx.beginPath(); ctx.moveTo(x, y);
        ctx.lineTo(x + dx * r * .29, y + dy * r * .29);
        ctx.lineTo(x + dx * r * .48 + dy * 2.3, y + dy * r * .48 - dx * 2.3);
        ctx.lineTo(x + dx * r * (.35 + t * .37), y + dy * r * (.35 + t * .37));
        ctx.globalAlpha = t * .67; ctx.strokeStyle = color; ctx.lineWidth = 3.25; ctx.stroke();
        ctx.strokeStyle = '#fff8e9'; ctx.lineWidth = .82; ctx.stroke();
      }
    } else if (!low) iris({x,y}, r * (.85 + .48 * t), spin, t * .61, color === rainbow[0]);
  }

  function beam(axis, strip, center, offset, ms, power) {
    const age = ms - offset;
    if (age < 0 || age > 336 * plan.durationScale) return;
    const flat = axis === 0, hot = flat ? gold : lunar, side = strip * size * 1.015;
    const root = flat ? {x:center.x, y:center.y + side} : {x:center.x + side, y:center.y};
    if ((flat ? root.y < bounds.top || root.y > bounds.bottom : root.x < bounds.left || root.x > bounds.right)) return;
    const alpha = (1 - clamp((age - 115 * plan.durationScale) / (219 * plan.durationScale))) ** 1.34;
    const length = age * size / (34 * plan.durationScale);
    const color = strip ? violet : hot;
    for (const sign of [-1, 1]) {
      const x = flat ? Math.min(bounds.right, Math.max(bounds.left, root.x + sign * length)) : root.x;
      const y = flat ? root.y : Math.min(bounds.bottom, Math.max(bounds.top, root.y + sign * length));
      const glow = (low ? 4.1 : 6.1) * power * (strip ? .72 : 1);
      bolt(root, {x,y}, color, '#fffad8', glow, alpha, ms, low ? 1 : flat ? 3 : 2);
      bloom(x, y, size * .70, hot, alpha * .76, flat ? .60 : 1.37);
      const spread = low ? 2 : 8;
      for (let i = 0; i < spread; i++) {
        const t = i / spread, flicker = Math.sin(ms / 18 + i * 7 + sign);
        const along = point(root, {x,y}, t);
        const drift = flicker * glow * (1.4 + i % 4 * .42);
        const tail = Math.abs(flicker) * (5 + i % 5);
        const sx = along.x + (flat ? 0 : drift), sy = along.y + (flat ? drift : 0);
        ctx.globalAlpha = alpha * .8; ctx.strokeStyle = i % 3 ? color : '#fffad8'; ctx.lineWidth = 1.15;
        ctx.beginPath(); ctx.moveTo(sx,sy); ctx.lineTo(sx - (flat ? sign * tail : drift * .55), sy - (flat ? drift * .55 : sign * tail)); ctx.stroke();
      }
    }
  }

  function detonate(at, age, power, pulse = false, secondary = false, spectral = false) {
    const life = (pulse ? 298 : 402) * plan.durationScale;
    if (age < 0 || age >= life) return;
    const t = age / life, flash = (1 - clamp(t * 3.5)) ** 2;
    const radius = size * power * (pulse ? 2.68 : 2.22);
    const count = low ? 4 : secondary ? 6 : 13;
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < count; i++) {
      const a = i * tau / count + (pulse ? .68 : .17);
      const rd = radius * (.15 + ease(t) * (.44 + (i * 5 % 7) * .052));
      const x = at.x + Math.cos(a) * rd, y = at.y + Math.sin(a) * rd;
      const r = radius * (.26 + t * .40) * (1 + i % 3 * .13);
      stamp(vapor(i % 3 === 0 ? '#392050' : '#2c183d'), x, y, r * 1.15, Math.sin(Math.PI * t) * .73, .71, a + t);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < count; i++) {
      const a = i * tau / count + (pulse ? .68 : .17);
      const rd = radius * (.12 + ease(t) * (.42 + i * 5 % 7 * .049));
      const shade = spectral ? rainbow[i % rainbow.length] : (i % (pulse ? 3 : 2) ? violet : gold);
      const x = at.x + Math.cos(a) * rd, y = at.y + Math.sin(a) * rd;
      stamp(vapor(shade), x, y, radius * (.28 + t * .35) * (1 + i % 4 * .08),
        Math.sin(Math.PI * t ** .62) * .94, .59, a + t * .66);
    }
    bloom(at.x, at.y, radius * (pulse ? 1 : .8), pulse ? lunar : gold, flash);
    iris(at, radius * (.26 + ease(t) * 1.34), (pulse ? -1 : 1) * t * 1.17, (1 - t) ** 1.36 * .97, spectral);
    if (t > .14) iris(at, radius * (.17 + ease(t - .14) * .94), -t * .82, (1 - t) * .57, spectral);
    sparks(at, t, low ? 7 : secondary ? 13 : 34, power * 2.28, spectral ? rainbow : [gold, violet, lunar]);
  }

  function flight(action, ms) {
    const {source, center, launch, index} = action;
    const lead = (plan.signature === 'swarm' ? 234 : 375) * plan.durationScale;
    const start = Math.max(0, launch - lead);
    const t = clamp((ms - start) / Math.max(1, launch - start));
    if (ms < start || ms > launch + 175 * plan.durationScale) return;
    if (t === 1) {
      const u = (ms - launch) / (170 * plan.durationScale);
      iris(center, size * (1 + ease(u) * 1.66), u * 1.24, (1 - u) * .96);
      bloom(center.x, center.y, size * (1.65 + ease(u)), index % 2 ? violet : gold, (1 - u) ** 2 * .88);
      sparks(center, u, low ? 5 : 17, 1.75, [gold, violet, lunar], index);
      return;
    }
    const dx = center.x - source.x, dy = center.y - source.y, length = Math.hypot(dx, dy);
    const curve = progress => {
      const t0 = Math.pow(clamp(progress), 1.65), swing = Math.sin(t0 * Math.PI);
      const p = point(source, center, t0);
      p.x += swing * (index % 2 ? -1 : 1) * (11 + length * .047) * Math.cos(t0 * 3);
      p.y -= swing * Math.min(size * 1.55, 24 + length * .28);
      return p;
    };
    const p = curve(t);
    if (t < .38) {
      const spiral = ease(t / .38);
      iris(source, size * (.40 + spiral * 1.10), t * 7 + index, (1 - spiral) * .91);
      for (let i = 0; i < (low ? 3 : 9); i++) {
        const a = i * tau / 9 + t * 14, r = size * (.70 - spiral * .53);
        bloom(source.x + Math.cos(a) * r, source.y + Math.sin(a) * r * .51 - spiral * 15, 5 + i % 4,
          i % 2 ? gold : violet, (1 - t * 2) * .75);
      }
    }
    const trail = low ? 4 : 12;
    for (let i = trail; i > 0; i--) {
      const q = curve(t - i * .027), fade = 1 - i / (trail + 1);
      bloom(q.x, q.y + Math.sin(i + ms / 24) * (i % 5), size * (.27 + fade * .33), i % 3 ? violet : gold, fade * .56);
      if (i % 3 === 0) bloom(q.x + i % 4 * 3, q.y - 7, 5.2, gold, fade * .89);
    }
    const art = crest('butterfly');
    const r = size * (low ? .71 : 1.03), flap = low ? .76 : .27 + .73 * Math.abs(Math.cos(ms / 27 + index));
    const next = curve(t + .04);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(clamp((next.y-p.y) / (Math.abs(next.x-p.x)+.05) + .5) * .7 - .35);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.drawImage(art, 0, 0, art.width / 2, art.height, -r * flap, -r, r * flap, r * 2);
    ctx.drawImage(art, art.width / 2, 0, art.width / 2, art.height, 0, -r, r * flap, r * 2);
    ctx.restore(); ctx.globalCompositeOperation = 'lighter';
    const payload = plan.signature === 'courier' ? actions.find(other => other.event.type !== 'butterfly') : null;
    if (payload) {
      const cargo = payload.event.type;
      bloom(p.x, p.y + r * .52, r * .57, cargo === 'nova' ? violet : cargo === 'column' ? lunar : gold, .86);
      stamp(crest(cargo), p.x, p.y + r * .52, r * .50, .98);
    } else if (plan.signature === 'swarm') bloom(p.x, p.y + 7, r * .63, rainbow[index % rainbow.length], .58);
  }

  function spectral(action, ms) {
    const {source, launch, targets, event} = action, age = ms - launch;
    const full = event.type === 'spectrum', elapsed = clamp(ms / launch);
    if (age < 0) {
      charged(source.x, source.y, crest('prism'), elapsed, size * 1.18, rainbow[0], ms * .008);
      for (let i = 0; i < rainbow.length; i++) {
        const a = ms * .018 + i * tau / rainbow.length, r = size * (.64 + elapsed * .63);
        const p = {x: source.x + Math.cos(a) * r, y: source.y + Math.sin(a) * r * .64};
        const q = {x: source.x + Math.cos(a - .75) * r, y: source.y + Math.sin(a - .75) * r * .64};
        bolt(q, p, rainbow[i], '#fff0f8', 2.2, .58 * elapsed, ms + i, 1);
        bloom(p.x, p.y, size * .40, rainbow[i], elapsed * .54);
      }
      return;
    }
    const t = age / (plan.durationScale * (full ? 421 : 302));
    if (t >= 1) return;
    const intensity = (1 - t) ** 1.4;
    if (full) {
      const r = size * (.60 + ease(t) * 5.85);
      iris(source, r, t * 1.3, intensity, true);
      for (let i = 0; i < rainbow.length; i++) {
        const a = i / rainbow.length * tau + t * .42;
        const x = source.x + Math.cos(a) * r * .54, y = source.y + Math.sin(a) * r * .50;
        stamp(vapor(rainbow[i]), x, y, r * .63, intensity * .83, .67, a);
      }
      sparks(source,t,low ? 7 : 37,4.2,rainbow);
    }
    bloom(source.x, source.y, size * (full ? 2.95 : 2.13), gold, intensity);
    for (const [i, mark] of targets.entries()) {
      const color = mark.color;
      const arc = rainbow[(i * 5 + (low ? 0 : Math.floor(age / 91))) % rainbow.length];
      const travel = clamp((ms - launch) / Math.max(1, mark.time - launch));
      if (ms > mark.time + 118 * plan.durationScale) continue;
      const p = point(source, mark, travel);
      const alpha = intensity * (1 - clamp((ms - mark.time) / (118 * plan.durationScale)));
      bolt(source, p, arc, '#fff3f9', (full ? 3.15 : 3.85) * strong * (low ? .67 : 1), alpha, ms + i * 7, low || full ? 1 : 2);
      bloom(p.x, p.y, size * .44, travel < 1 ? arc : color, alpha * .85);
    }
  }

  function overture(ms) {
    if (centerCache.length < 2 || ms > firstLaunch + 165 * plan.durationScale) return;
    const t = clamp(ms / firstLaunch);
    if (ms <= firstLaunch) {
      for (const [i,p] of centerCache.entries()) {
        const toward = point(p,focal,ease(t));
        const color = i % 2 ? violet : gold;
        iris(p, size * (.56 + t * .49), ms * .006 * (i ? -1 : 1), t * .8);
        bolt(p, toward, color, '#fff5db', 2.8 + t * 2.6, t * .9, ms + i * 44, low ? 1 : 2);
      }
      if (plan.signature === 'cross') {
        const wing = size * (1.42 + t * 1.24), lane = size * (1.08 - ease(t) * .80);
        for (const sign of [-1,1]) {
          const flat = plan.key === 'row-row', vertical = plan.key === 'column-column';
          if (flat || vertical) {
            const dx = flat ? wing : lane * sign, dy = flat ? lane * sign : wing;
            const a = {x:focal.x - dx, y:focal.y - dy}, b = {x:focal.x + (flat ? dx : -dx), y:focal.y + (flat ? -dy : dy)};
            bolt(a,b,flat ? gold : lunar,'#fff5db',3.3 + t * 2.2,t * .81,ms + sign * 11,low ? 1 : 2);
          } else {
            const angle = (sign > 0 ? Math.PI / 2 : 0) + (1 - ease(t)) * .78;
            const dx = Math.cos(angle) * wing, dy = Math.sin(angle) * wing;
            bolt({x:focal.x-dx,y:focal.y-dy},{x:focal.x+dx,y:focal.y+dy},sign > 0 ? violet : gold,
              '#fff8e4', 3.1 + t * 2.6, t * .92, ms + sign * 21, low ? 1 : 2);
          }
        }
      }
      if (plan.signature === 'flock') iris(focal,size * (1.05 + t * 1.12),ms * .009,t * .87);
      return;
    }
    const life = clamp((ms-firstLaunch)/(165*plan.durationScale));
    if (plan.signature !== 'spectrum') iris(focal,size * (1.15 + ease(life)*1.58),life * 1.05,(1-life) * .77);
  }

  function paint() {
    const ms = animation.currentTime ?? 0;
    if (ms < firstLaunch && warmup.length) vapor(warmup.shift());
    ctx.clearRect(0, 0, width + 1, height + 1);
    ctx.globalCompositeOperation = 'lighter';
    overture(ms);
    let activeDetonations = 0;
    for (const action of actions) {
      const {event, center, launch, sprite, index} = action, age = ms - launch;
      if (index && age < 0 && ['relay','firework','swarm'].includes(plan.signature)) {
        const relay = clamp((age + 119 * plan.durationScale) / (119 * plan.durationScale));
        if (relay > 0) {
          const color = plan.signature === 'firework' ? violet : rainbow[(index + plan.axis * 2) % rainbow.length];
          const head = point(focal,center,ease(relay));
          bolt(focal,head,color,'#fff4df',2.2 + relay * 1.2, Math.sin(Math.PI * relay) * .85,ms + index * 6);
          iris(center,size * (.44 + relay * .58),ms * .009,.68 * relay,true);
        }
      }
      if (!action.fired && age >= 0) {
        action.fired = true;
        if (!launched) { launched = true; cue('launch'); }
        else if (ms - beat > 93 && ['relay','courier','firework','swarm','flock'].includes(plan.signature)) cue('relay');
        beat = ms;
      }
      if (event.type === 'butterfly') { flight(action,ms); continue; }
      if (event.type === 'prism' || event.type === 'spectrum') { spectral(action,ms); continue; }
      if (event.type === 'nova') {
        const t = clamp((ms - Math.max(0, launch - 203 * plan.durationScale)) / (203 * plan.durationScale));
        if (age < 0 && t > 0) {
          charged(center.x, center.y, sprite, t, size * (plan.echo ? 1.41 : 1.09), plan.echo ? lunar : violet, ms * .008, true);
          iris(center, size * (2.03 - 1.15 * t), t * 3.9, t * .91);
        } else if (index < (low ? 3 : 5) && age >= 0 && age < (plan.echo ? 298 : 402) * plan.durationScale) {
          activeDetonations++;
          detonate(center, age, strong * (event.radius > 1 ? 1.30 : 1), plan.echo, index > 0);
        }
        continue;
      }
      const launchLead = 192 * plan.durationScale, t = clamp((age + launchLead) / launchLead);
      if (age < 0 && t > 0) {
        const vertical = event.type === 'column' || event.type === 'cross' && plan.axis;
        charged(center.x, center.y, sprite, t, size * .97, vertical ? lunar : gold, ms * .009);
        for (const sign of [-1,1]) {
          const reach = size * (.38 + t * 1.31) * sign;
          const tip = {x:center.x + (vertical ? 0 : reach),y:center.y + (vertical ? reach : 0)};
          bolt(tip, center, vertical ? lunar : gold, '#fff8df', 2.4 + t * 1.6, .86 * t, ms, low ? 1 : 2);
        }
      }
      if (event.type === 'cross') {
        if (event.wide && index === 0) detonate(center, age, strong * 1.06, false, true);
        for (const ax of [plan.axis, 1 - plan.axis]) {
          for (const strip of event.wide ? [-1,0,1] : [0]) beam(ax, strip, center,
            launch + (ax === plan.axis ? 0 : action.secondAxis), ms, strong);
        }
      } else beam(event.type === 'row' ? 0 : 1, 0, center, launch, ms, strong);
    }
    if (activeDetonations !== detonationCount) {
      canvas.dataset.detonations = activeDetonations;
      detonationCount = activeDetonations;
    }
    for (const hit of hits) {
      const t = clamp((ms - hit.time + 104 * plan.durationScale) / (104 * plan.durationScale));
      if (t <= 0 || ms >= hit.time) continue;
      const scale = hit.size * (.45 + t * .10);
      const image = hit.image;
      ctx.globalCompositeOperation = 'lighter';
      bloom(hit.x, hit.y, scale * 1.40, hit.color, t * .78);
      if (image?.complete && image.naturalWidth) stamp(image, hit.x, hit.y, scale, t * .68);
    }
    raf = requestAnimationFrame(paint);
  }
  cue('charge');
  paint();
  return animation.finished.finally(() => {
    cancelAnimationFrame(raf);
    canvas.remove();
  });
}
