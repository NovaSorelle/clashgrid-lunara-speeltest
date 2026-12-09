let atlas;

export function hammerSprite() {
  if (atlas) return atlas;
  const image = document.createElement('canvas');
  image.width = 352;
  image.height = 328;
  const ctx = image.getContext('2d');
  ctx.scale(2, 2);
  ctx.translate(66, 75);

  const gold = [[0, '#fff0b0'], [.23, '#eab95f'], [.47, '#9b541f'], [.68, '#f3bb64'], [.9, '#ffe2a1'], [1, '#9f5128']];
  const enamel = [[0, '#c280b5'], [.37, '#55254d'], [.74, '#2b183d'], [1, '#54285e']];
  function draw(d, fill, bevel = '#623536', line = 1.3) {
    const shape = new Path2D(d);
    ctx.fillStyle = fill;
    ctx.fill(shape);
    if (bevel) {
      ctx.strokeStyle = bevel;
      ctx.lineWidth = line;
      ctx.lineJoin = 'round';
      ctx.stroke(shape);
    }
  }
  function metal(x, y, x1, y1, stops = gold) {
    const fill = ctx.createLinearGradient(x, y, x1, y1);
    for (const [at, shade] of stops) fill.addColorStop(at, shade);
    return fill;
  }
  function engrave(d, shade, width = 1.3) {
    ctx.strokeStyle = shade;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.stroke(new Path2D(d));
  }
  function gem(x, y, r) {
    ctx.save(); ctx.translate(x, y); ctx.scale(r / 18, r / 18);
    draw('M0 -21 19 -3 13 13 0 20 -14 12 -19 -3Z', metal(-12, -16, 11, 16), '#412647', 2);
    draw('M0 -17 15 -2 9 10 0 15 -10 9 -15 -3Z', '#5b137e', '#f4ccfc', 1);
    draw('M0 -17 -15 -3 -5 -1 0 -7Z', '#bd58ec', null);
    draw('M0 -17 15 -2 7 0 0 -7Z', '#f8adff', null);
    draw('M-15 -3 -10 9 0 15 -5 -1Z', '#8720b9', null);
    draw('M15 -2 9 10 0 15 7 0Z', '#422279', null);
    draw('M0 -7 -5 -1 0 15 7 0Z', metal(-2, -4, 4, 11, [[0, '#fff0ff'], [.42, '#cd68ff'], [1, '#5e1ca0']]), null);
    ctx.restore();
  }

  draw('M20 -28Q27 -25 32 -17L104 50Q112 59 103 68L96 73Q89 76 81 67L14 0Q8 -7 10 -16Z',
    metal(30, 2, 46, -15), '#44213c', 2.4);
  draw('M33 -13L94 44Q98 46 94 52L86 59Q82 60 79 56L23 2Q18 -2 22 -6Z', metal(31, -3, 37, -11, enamel), '#e3b46e');
  for (let i = 0; i < 7; i++) {
    const x = 35 + i * 7.7, y = -3 + i * 7.4;
    engrave('M' + (x - 3) + ' ' + (y + 6) + 'q9 -5 10 -11', '#e3ad737d', .9);
  }
  draw('M89 47 102 49 109 58 105 68 96 75 84 70 81 61Z', metal(83, 49, 103, 70), '#4a2736', 1.8);
  gem(99, 60, 7);
  draw('M14 -29 30 -28 40 -17 34 -5 24 4 11 -3 7 -14Z', metal(16, -24, 32, -7), '#633235', 1.7);

  ctx.shadowColor = '#201023b8';
  ctx.shadowBlur = 9;
  draw('M-61 -46 -46 -63 33 -61 51 -43 49 -20 36 -3 20 1 -42 1 -60 -13Z',
    metal(-40, -60, 31, 1), '#3a2433', 2.5);
  ctx.shadowBlur = 0;
  draw('M-61 -46 -46 -63 33 -61 51 -43 32 -37 -39 -37Z', metal(-45, -61, -41, -38), '#a26c41');
  draw('M-61 -46 -39 -37 -40 -6 -60 -13Z', metal(-62, -37, -38, -14), '#6b4439');
  draw('M32 -37 51 -43 49 -20 36 -3 28 -6Z', metal(42, -43, 41, -6), '#714031');
  draw('M-40 -41 34 -41 40 -32 34 -12 23 -6 -34 -7 -45 -16 -46 -32Z',
    metal(-5, -40, -1, -8, enamel), '#ffcd80', 1.75);
  draw('M-42 -10 30 -10 37 -4 20 1 -42 1 -51 -5Z', metal(-40, -8, 24, 0), '#5f3434');
  draw('M-43 1 21 1 32 -2 28 4 17 7 -40 7 -49 3Z', metal(-5, 0, -6, 8), '#865234');
  engrave('M-48 -55Q-27 -57 -6 -55T31 -56M-37 -45H29M-37 0H19', '#fff2b3', 1.6);
  engrave('M-38 -19Q-30 -30 -18 -27Q-22 -15 -13 -14M-34 -25Q-26 -21 -24 -15M29 -19Q23 -30 11 -27Q15 -15 5 -14M26 -25Q20 -21 18 -15', '#f0be74');
  engrave('M-47 -50V-24M43 -34V-23', '#ffe1a0', 2.1);
  gem(-4, -25, 16);
  gem(25, -51, 6);
  gem(-31, -52, 5);
  atlas = image;
  return atlas;
}
