import { createBoardMotion } from './board-motion.js';
import { jewelCrest } from './power-art.js';
const powerNames = {
  row: 'Horizontale lichtsteen', column: 'Verticale lichtsteen', nova: 'Explosiekristal',
  prism: 'Prismatische orb', butterfly: 'Maanvlinder',
};
import { createBoosterFeedback } from './booster-feedback.js';

const engine = Clashgrid;
const $ = id => document.getElementById(id);
const lantern = new URLSearchParams(location.search).get('lantern');
if(window.top===window||!window.frameElement?.routeInventory||!/^([1-5])$/.test(lantern)) {
  location.replace('/clashgrid-lunara-speeltest/lunara-demo/');
  throw new Error('Open een spel vanuit de Lunara-demo.');
}
const routeBoard = lantern && window.parent !== window ? await import('../demo/campaign-board.js') : null;
const campaign = routeBoard && await routeBoard.connectCampaignBoard(Number(lantern)).catch(error => {
  window.parent.postMessage({type: 'lunara-puzzelhof-fout', level: Number(lantern)}, location.origin);
  console.error(error);
  return null;
});
const plan = campaign?.plan;
const feedback = createBoosterFeedback();
const lunaraJewels = [
  ['moon', 'Gouden maansikkel'], ['amethyst', 'Paarse amethist'],
  ['blossom', 'Roze rozenkwartsbloesem'], ['drop', 'Turquoise maandruppel'],
  ['leaf', 'Groen smaragdblad'], ['sapphire', 'Blauwe saffierster'],
];
// The campaign keeps its original symbolic colour numbers. Only the artwork changes.
const jewels=plan?.campaignSymbols?(await import('/clashgrid-lunara-speeltest/lunara-demo/lib/campagne/wereldkoppeling.js')).lunaraSymbols.map(index=>lunaraJewels[index]):lunaraJewels;
const boosters = {
  hammer: { label: 'Hamer', icon: 'hamer', prompt: 'Kies een steen voor de hamer.' },
  bomb: { label: 'Bom', icon: 'bom', prompt: 'Kies het midden van de explosie.' },
  swap: { label: 'Vrije wissel', icon: 'schuif', prompt: 'Wissel twee aangrenzende stenen.' },
  orb: { label: 'Magische orb', icon: 'orb', prompt: 'Kies een kleur om van het bord te halen.' },
};
const rows = plan?.rows ?? ['0123453', '5501203', '2314010', '4123505', '5414320', '2432542', '4352113'];
const playArea = rows.flatMap((row, y) => Array.from(row, (_, x) => y * engine.size + x));
const targetColors = [2, 4, 5];
const allColors = jewels.map((_, color) => color);
const naturalMoves = plan?.moves ?? 26;
const goals = plan?.goals ?? targetColors.map(color => ({kind: 'color', color, target: 24}));
const goalKey = goal => goal.kind === 'color' ? 'color:' + goal.color : goal.kind;
const cells = new Map();
const goalNodes = new Map();
const boosterNodes = new Map();
let level, selected, equipped, finished, gesture, skipClick, messageTimer;
let busy = false;
const bossKit=null;
let boss, action=0, status, guide, damageReadout, damageTimer;
const showBoss=()=>{};
let lesson;
let react = () => {};

function artwork(color) {
  const art=plan?.campaignSymbols?window.frameElement?.worldJewelArt?.[color]:null;
  return '../v2/art/' + (art??jewels[color][0]) + '.webp';
}

function icon(url, alt = '') {
  const picture = new Image();
  picture.src = url;
  picture.alt = alt;
  picture.draggable = false;
  return picture;
}

function newGame(loadout = []) {
  const count = engine.positions.length;
  const board = Array(count).fill(null), block = Array(count).fill('void');
  const ice = engine.positions.map(cell => plan?.ice[cell] ?? 0);
  for (const cell of playArea) {
    board[cell] = Number.isFinite(+rows[engine.row(cell)][engine.col(cell)])?+rows[engine.row(cell)][engine.col(cell)]:null;
    block[cell] = plan?.block?.[cell] ?? null;
  }
  level = {
    board, block, ice, special: engine.positions.map(cell=>plan?.special?.[cell]??null),
    collected: Array(jewels.length).fill(0), moves: naturalMoves, score: 0,
    goals: goals.map(goal => ({...goal})),
    boosters: campaign?.inventory() ?? Object.fromEntries(Object.keys(boosters).map(id => [id, 3])),
    refill: {colors: plan?.colors ?? allColors}, random: engine.seededRandom(plan?.seed ?? 76291),
    ...(plan ? {opening: plan.opening, initialLocks: plan.initialLocks, initialIce: ice.filter(Boolean).length, counters: {matches: 0, lineMade: 0, lineFired: 0}} : {}),
    powerUps: true,
  };
  if(plan) routeBoard.placeStarters(loadout,level,engine);
  selected = equipped = gesture = skipClick = null;
  finished = false;
  if(bossKit){
    boss=bossKit.createBossStage(null);action=0;delete window.frameElement.bossVictory;showBoss();
    clearTimeout(damageTimer);damageReadout.hidden=true;
    guide.firstAttempt();
  }
  const stars = $('stars');
  for (const star of stars.children) star.textContent = '☆';
  stars.setAttribute('aria-label', 'Drie sterren beschikbaar');
  lesson = plan?.opening ?? null;
  announce(plan?.lesson ?? '');
  react('idle');
  render();
}

function announce(text, temporary = false) {
  clearTimeout(messageTimer);
  $('message').textContent = text;
  if (temporary) messageTimer = setTimeout(() => { $('message').textContent = ''; }, 1750);
}

function showPieces({board, special, ice, block}, changed = cells.keys()) {
  for (const cell of changed) {
    const {button, stone, gem, special: marker} = cells.get(cell);
    const color = board[cell];
    gem.classList.toggle('empty', color == null);
    if (color != null && stone.dataset.color !== String(color)) {
      stone.dataset.color = String(color);
      stone.src = artwork(color);
    }
    const type = color != null ? special[cell] : null;
    if (marker.dataset.power !== (type || '')) {
      marker.dataset.power = type || '';
      marker.hidden = !type;
      if (type) marker.style.backgroundImage = 'url("' + jewelCrest(type) + '")';
    }
    const iceLevel = String(ice?.[cell] || '');
    const lockType = block?.[cell] === 'void' ? '' : block?.[cell] || '';
    if (button.dataset.ice !== iceLevel) button.dataset.ice = iceLevel;
    if (button.dataset.lock !== lockType) button.dataset.lock = lockType;
  }
}

function render() {
  showPieces(level);
  $('moves').textContent = level.moves;
  for (const goal of engine.goalDetails(level)) {
    const { chip, counter, name } = goalNodes.get(goalKey(goal));
    counter.textContent = goal.value + '/' + goal.target;
    chip.classList.toggle('complete', goal.value === goal.target);
    chip.setAttribute('aria-label', name + ', ' + goal.value + ' van ' + goal.target);
  }
  for (const [cell, {button}] of cells) {
    const color = level.board[cell];
    button.disabled = finished || Boolean(guide?.open);
    if (plan) button.dataset.lesson = String(lesson?.includes(cell) ?? false);
    button.setAttribute('aria-pressed', String(cell === selected));
    button.setAttribute('aria-label', [jewels[color]?.[1] || 'Leeg', powerNames[level.special[cell]],
      level.ice[cell] && 'ijslaag ' + level.ice[cell], level.block[cell] && 'vergrendeld',
      'rij ' + (engine.row(cell) + 1), 'kolom ' + (engine.col(cell) + 1)].filter(Boolean).join(', '));
  }
  for (const [id, { button, stock }] of boosterNodes) {
    stock.textContent = level.boosters[id];
    button.disabled = finished || Boolean(guide?.open) || level.boosters[id] === 0;
    button.setAttribute('aria-pressed', String(equipped === id));
    button.setAttribute('aria-label', boosters[id].label + ', ' + level.boosters[id] + ' beschikbaar');
  }
}

function finish(won) {
  finished = true;
  let count = 0;
  if (won) {
    feedback.cue('win', 'game');
    const three = plan ? Math.ceil(naturalMoves * .35) : 9;
    const two = plan ? Math.ceil(naturalMoves * .15) : 4;
    count = level.moves >= three ? 3 : level.moves >= two ? 2 : 1;
    [...$('stars').children].forEach((star, i) => { star.textContent = i < count ? '★' : '☆'; });
    $('stars').setAttribute('aria-label', count + ' van drie sterren behaald');
  }
  react(won ? 'win' : 'sad');
  $('result-title').textContent = boss&&won?'Het Maanhert wijkt':won?'Level voltooid':'Je zetten zijn op';
  if(boss&&won&&boss.snapshot().status==='victory')window.frameElement.bossVictory='moon-stag';
  if ($('menu').open) $('menu').close();
  $('result').showModal();
  campaign?.finish(won, count);
}

function settle(frames,origin) {
  const objectivesMet=engine.goalDetails(level).every(goal=>goal.value===goal.target);
  if(boss){
    const events=boss.apply({id:++action,frames,origin,objectivesMet,remainingMoves:level.moves});
    const hit=events.find(event=>event.type==='hit');
    if(hit){
      status.animate([{opacity:.42},{opacity:1}],{duration:280});
      damageReadout.textContent=hit.hpDamage?`−${hit.hpDamage} LP`:`−${hit.shieldDamage} schild`;
      damageReadout.hidden=false;
      clearTimeout(damageTimer);damageTimer=setTimeout(()=>{damageReadout.hidden=true;},1100);
    }
    showBoss();
  }
  const won=boss?boss.snapshot().status==='victory':objectivesMet;
  if (won || level.moves === 0) finish(won);
  else {
    if (frames.length > 1 || frames.some(frame => frame.matchKinds.some(kind => kind !== 'three'))) react('happy');
    if (!engine.hint(level)) engine.shuffle(level);
  }
}

async function playTurn(frames, pair, tool, wind = false) {
  busy = true;
  boardElement.setAttribute('aria-busy', 'true');
  cells.get(selected)?.button.setAttribute('aria-pressed', 'false');
  selected = equipped = gesture = null;
  if (frames && lesson) {
    for (const cell of lesson) cells.get(cell).button.dataset.lesson = 'false';
    lesson = null;
  }
  announce('');
  $('moves').textContent = level.moves;
  try {
    if (wind) await motion.windExchange(...pair, frames[0]?.before ?? level);
    else if (pair) await motion.exchange(...pair, frames === null);
    if (frames) await motion.resolve(frames, tool);
    if (frames && engine.goalDetails(level).some(goal => goal.value === goal.target && !goalNodes.get(goalKey(goal)).chip.classList.contains('complete')))
      feedback.cue('goal', 'game');
  } catch (error) {
    console.error('De bordanimatie kon niet worden afgespeeld:', error);
  } finally {
    if (frames) settle(frames,tool?'booster':'move');
    else announce('Die wissel maakt geen match.', true);
    render();
    delete boardElement.dataset.phase;
    boardElement.removeAttribute('aria-busy');
    busy = false;
  }
}

async function swap(a, b) {
  if (busy || finished || guide?.open || !cells.has(b) || !engine.canSwap(level, a, b)) return;
  feedback.unlock();
  if (equipped === 'swap') {
    if(!await spendInventory('swap'))return;
    swapWithWind(a, b);
    return;
  }
  void playTurn(engine.move(level, a, b), [a, b]);
}

function swapWithWind(a, b) {
  engine.swapGems(level, a, b);
  void playTurn(engine.resolve(level, engine.matchWave(level, [b, a])), [a, b], undefined, true);
}

async function spendInventory(type) {
  if(!campaign){level.boosters[type]--;return true;}
  if(busy)return false;
  busy=true;
  let inventory;
  try {inventory=await campaign.spend(type);} finally {busy=false;}
  if(inventory){level.boosters=inventory;return true;}
  level.boosters=campaign.inventory()??level.boosters;
  equipped=null;render();
  announce('Deze booster is niet meer beschikbaar.',true);
  return false;
}

async function useInventory(type, cell, free = false) {
  if (!free && !level.boosters[type]) return;
  let targets;
  if (type === 'bomb') targets = engine.area(cell, 1).filter(target => cells.has(target));
  else if (type === 'orb') targets = playArea.filter(i => level.board[i] === level.board[cell]);
  else targets = [cell];
  if (!free && !await spendInventory(type)) return;
  void playTurn(engine.resolve(level, {targets: new Set(targets), peelIce: true}), undefined, {type, center: cell, targets});
}

function select(cell) {
  if (busy || finished) return;
  feedback.unlock();
  if (equipped && equipped !== 'swap') {
    useInventory(equipped, cell);
  } else if (selected !== null && engine.adjacent(selected, cell)) {
    swap(selected, cell);
  } else {
    selected = selected === cell ? null : cell;
    render();
  }
}

function swipe(button, cell) {
  button.onpointerdown = event => {
    if (busy || !event.isPrimary || event.button !== 0) return;
    skipClick = null;
    gesture = {x: event.clientX, y: event.clientY, id: event.pointerId};
    button.setPointerCapture(event.pointerId);
  };
  button.onpointercancel = () => { gesture = null; };
  button.onpointerup = event => {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
    gesture = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 13) {
      if (event.pointerType === 'touch') {
        skipClick = cell;
        select(cell);
      }
      return;
    }
    skipClick = cell;
    if (equipped && equipped !== 'swap') return;
    const offset = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * engine.size;
    swap(cell, cell + offset);
  };
}

for (const goal of goals) {
  const chip = document.createElement('span'), counter = document.createElement('span');
  chip.className = 'goal';
  const [name, symbol] = goal.kind === 'color' ? [jewels[goal.color][1]] : routeBoard.goalInfo[goal.kind];
  if (symbol) {
    const mark = document.createElement('span');
    mark.className = 'goal-symbol';
    mark.textContent = symbol;
    mark.setAttribute('aria-hidden', 'true');
    chip.append(mark);
  } else chip.append(icon(artwork(goal.color)));
  chip.append(counter);
  chip.title = name;
  goalNodes.set(goalKey(goal), {chip, counter, name});
  $('goals').append(chip);
}
const boardElement = $('board');
boardElement.style.setProperty('--board-columns', rows[0].length);
for (const cell of playArea) {
  const button = document.createElement('button'), gem = document.createElement('span');
  const stone = new Image(), special = document.createElement('span');
  button.type = 'button';
  button.dataset.cell = cell;
  button.className = 'cell';
  stone.alt = '';
  stone.draggable = false;
  gem.className = 'gem';
  gem.setAttribute('aria-hidden', 'true');
  special.className = 'special';
  special.hidden = true;
  gem.append(stone, special);
  button.append(gem);
  button.onclick = event => {
    if (event.detail && (event.pointerType === 'touch' || skipClick === cell)) { skipClick = null; return; }
    select(cell);
  };
  swipe(button, cell);
  cells.set(cell, {button, gem, stone, special});
  boardElement.append(button);
}
const motion = createBoardMotion(boardElement, cells, engine, showPieces, feedback);
for (const [id, booster] of Object.entries(boosters)) {
  const button = document.createElement('button'), stock = document.createElement('span');
  let touch, touchHandled = false;
  button.type = 'button';
  button.className = 'disc';
  button.dataset.booster = id;
  stock.className = 'stock';
  button.append(icon('./media/' + booster.icon + '.webp'), stock);
  function toggle() {
    if (busy || finished) return;
    feedback.unlock();
    equipped = equipped === id ? null : id;
    selected = null;
    announce(equipped ? booster.prompt : '');
    render();
  }
  button.onpointerdown = event => {
    touchHandled = false;
    if (!busy && event.isPrimary && event.pointerType === 'touch') {
      touch = {id: event.pointerId, x: event.clientX, y: event.clientY};
    }
  };
  button.onpointerup = event => {
    if (event.pointerId !== touch?.id) return;
    const distance = Math.max(Math.abs(event.clientX - touch.x), Math.abs(event.clientY - touch.y));
    touch = null;
    touchHandled = true;
    if (distance < 13) toggle();
  };
  button.onpointercancel = () => { touch = null; };
  button.onclick = event => {
    if (event.detail && (event.pointerType === 'touch' || touchHandled)) return;
    toggle();
  };
  boosterNodes.set(id, {button, stock});
  $('boosters').append(button);
}

const sound = $('booster-sound'), haptics = $('booster-haptics');
sound.checked = feedback.options.sound;
haptics.checked = feedback.options.haptics;
haptics.disabled = typeof navigator.vibrate !== 'function';
sound.onchange = () => feedback.setting('sound', sound.checked);
haptics.onchange = () => feedback.setting('haptics', haptics.checked);
const reducedEffects = $('reduced-effects');
reducedEffects.checked = feedback.options.reduced;
reducedEffects.onchange = () => feedback.setting('reduced', reducedEffects.checked);
for (const name of ['effectsVolume', 'musicVolume']) {
  const control = $(name);
  control.value = feedback.options[name];
  control.oninput = () => feedback.setting(name, Number(control.value));
}
window.addEventListener('pointerdown', feedback.unlock, {passive: true});
window.addEventListener('pointerup', feedback.unlock, {passive: true});
window.addEventListener('keydown', feedback.unlock);
$('settings').onclick = () => { if (!busy) $('menu').showModal(); };
$('restart').onclick = () => { if (!busy) { $('menu').close(); newGame(); } };
$('replay').onclick = () => { $('result').close(); newGame(); };
newGame();
campaign?.onStart(newGame);
const sharedModel = plan && window.frameElement?.dataset.routeModel;
const modelUrl = sharedModel?.startsWith('blob:' + location.origin + '/') ? sharedModel : undefined;
const borrowGraphics = plan && window.frameElement?.borrowPuzzleGraphics;
import('./lunara.js').then(({loadLunara}) => loadLunara($('lunara'), modelUrl, borrowGraphics)).then(animate => {
  react = animate;
  campaign?.ready();
}).catch(error => {
  $('lunara').dataset.status = 'unavailable';
  campaign?.error();
  console.error('Lunara kon niet worden geladen:', error);
});
