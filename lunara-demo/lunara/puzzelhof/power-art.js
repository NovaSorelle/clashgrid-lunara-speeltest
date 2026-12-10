const crests = new Map();
const urls = new Map();
const metal = [[0, '#fff3c8'], [.19, '#ffc86b'], [.41, '#98501e'], [.56, '#f4a84e'], [.81, '#fff0ab'], [1, '#a35b29']];

function gradient(ctx, x, y, x2, y2, colors) {
  const fill = ctx.createLinearGradient(x, y, x2, y2);
  for (const [at, color] of colors) fill.addColorStop(at, color);
  return fill;
}

function gild(ctx, outline, x, y, x2, y2) {
  const path = new Path2D(outline);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#351536';
  ctx.lineWidth = 4;
  ctx.stroke(path);
  ctx.fillStyle = gradient(ctx, x, y, x2, y2, metal);
  ctx.fill(path);
  ctx.strokeStyle = '#ffe4a8';
  ctx.lineWidth = 1.15;
  ctx.stroke(path);
}

function polygon(ctx, points, fill) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function amethyst(ctx, x, y, w, h) {
  const left = [x - w, y], top = [x, y - h], right = [x + w, y], bottom = [x, y + h];
  gild(ctx, 'M' + left.join(' ') + 'L' + top.join(' ') + 'L' + right.join(' ') + 'L' + bottom.join(' ') + 'Z', x - w, y - h, x + w, y + h);
  const tip = [x - 1, y - h * .22];
  const corners = [[x - w * .77, y], [x, y - h * .79], [x + w * .77, y], [x, y + h * .79]];
  ['#8d43cf', '#efb0ff', '#7723ba', '#351264'].forEach((color, i) => polygon(ctx, [corners[i], corners[(i + 1) % 4], tip], color));
  polygon(ctx, [tip, [x + 2, y - h * .37], [x + w * .29, y], [x, y + h * .21]], '#f6caff');
}

function line(ctx) {
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(50, 50);
    ctx.scale(side, 1);
    gild(ctx, 'M44 -2 Q34 -13 25 -19 Q27 -10 18 -6 L12 0 L19 5 Q28 7 28 17 Q38 10 44 2 L49 0Z', 23, -14, 30, 12);
    polygon(ctx, [[19, 0], [33, -5], [45, 0], [33, 5]], '#9944d3');
    polygon(ctx, [[20, 0], [33, -3], [45, 0], [33, 1]], '#f6bef6');
    ctx.restore();
  }
}

function nova(ctx) {
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(50, 50);
    ctx.rotate(Math.PI * (.25 + i / 2));
    gild(ctx, 'M-14 -29 Q-6 -30 0 -48 Q6 -30 14 -29 Q8 -18 0 -21 Q-8 -18 -14 -29Z', -13, -38, 13, -22);
    amethyst(ctx, 0, -31, 8, 12);
    ctx.restore();
  }
}

function butterfly(ctx) {
  for (const sign of [-1, 1]) {
    ctx.save();
    ctx.translate(50, 50);
    ctx.scale(sign, 1);
    gild(ctx, 'M3 9 Q10 -7 16 -11 Q24 -35 42 -37 L47 -40 Q48 -19 40 -8 Q35 1 24 6 Q41 9 38 20 Q37 34 22 42 Q21 35 13 29 Q6 27 3 9Z', 10, -27, 38, 30);
    const upper = new Path2D('M8 5 Q18 -23 43 -34 Q43 -7 24 3Z');
    ctx.fillStyle = gradient(ctx, 14, 7, 42, -27, [[0, '#46206e'], [.45, '#a956dc'], [.64, '#723199'], [1, '#f6d5f7']]);
    ctx.fill(upper);
    const lower = new Path2D('M9 10 Q28 6 34 16 Q32 27 23 35 Q18 28 12 23Z');
    ctx.fillStyle = gradient(ctx, 10, 10, 30, 32, [[0, '#f2b0ef'], [.32, '#ad4bdc'], [.69, '#61177e'], [1, '#4a206d']]);
    ctx.fill(lower);
    const filigree = new Path2D('M9 9Q22 -11 43 -34 M20 -6Q32 -8 39 -19 M8 10Q19 11 31 16 M12 14Q23 19 24 32');
    ctx.strokeStyle = '#ffdb91';
    ctx.lineWidth = 1.1;
    ctx.stroke(filigree);
    amethyst(ctx, 29, -15, 3.2, 5);
    ctx.restore();
  }
  gild(ctx, 'M46 63Q44 55 47 45L48 39L52 39L53 45Q56 55 54 63L50 71Z', 45, 48, 55, 59);
}

function prism(ctx) {
  const x = 70, y = 31, radius = 23;
  ctx.beginPath();
  ctx.arc(x, y, radius + 1, 0, Math.PI * 2);
  ctx.fillStyle = gradient(ctx, 53, 10, 92, 48, metal);
  ctx.shadowColor = '#351536';
  ctx.shadowBlur = 4;
  ctx.fill();
  ctx.shadowBlur = 0;
  const colors = ['#e687f4', '#9753ea', '#539aff', '#67e6ec', '#b0ee8c', '#ffc878', '#f798ac', '#d963ba'];
  const edges = colors.map((_, i) => [x + Math.sin(i * Math.PI / 4) * radius * .9, y - Math.cos(i * Math.PI / 4) * radius * .9]);
  edges.forEach((point, i) => {
    const next = edges[(i + 1) % edges.length];
    const core = [x - 3, y - 4];
    polygon(ctx, [point, next, core], gradient(ctx, ...point, ...core, [[0, '#fff3f4'], [.22, colors[i]], [1, '#2e1559']]));
  });
  polygon(ctx, [[61, 31], [66, 29], [69, 20], [71, 29], [79, 32], [72, 34], [70, 42], [67, 34]], '#fff7dd');
  ctx.beginPath();
  ctx.strokeStyle = '#fff5cb';
  ctx.lineWidth = 1.5;
  ctx.arc(x, y, radius, Math.PI * 1.03, Math.PI * 1.67);
  ctx.stroke();
}

export function crestCanvas(type) {
  if (crests.has(type)) return crests.get(type);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 140;
  const ctx = canvas.getContext('2d');
  ctx.scale(1.4, 1.4);
  if (type === 'row' || type === 'column') {
    if (type === 'column') {
      ctx.translate(100, 0);
      ctx.rotate(Math.PI / 2);
    }
    line(ctx);
  } else if (type === 'nova') nova(ctx);
  else if (type === 'prism') prism(ctx);
  else if (type === 'butterfly') butterfly(ctx);
  crests.set(type, canvas);
  return canvas;
}

export function jewelCrest(type) {
  if (!urls.has(type)) urls.set(type, crestCanvas(type).toDataURL());
  return urls.get(type);
}
