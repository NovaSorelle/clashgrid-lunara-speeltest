import { createBoardMotion } from './board-motion.js';
import { jewelCrest } from './power-art.js';
const powerNames = {
  row: 'Horizontale lichtsteen', column: 'Verticale lichtsteen', nova: 'Explosiekristal',
  prism: 'Prismatische orb', butterfly: 'Maanvlinder',
};
import { createBoosterFeedback } from './booster-feedback.js';
import { createBossStage, waterfallGuardian, candidateBossGoals } from '/clashgrid-lunara-speeltest/25d/boss/guardian.mjs';
import { applyAssistance, assistanceRules, difficultyProfile } from '/clashgrid-lunara-speeltest/25d/boss/difficulty.mjs';
import { lossPriority, strategicHint } from '/clashgrid-lunara-speeltest/25d/boss/adaptive06.mjs';
import { mountBossGuide } from '/clashgrid-lunara-speeltest/25d/boss/onboarding.mjs';

const engine = Clashgrid;
const $ = id => document.getElementById(id);
const lantern = new URLSearchParams(location.search).get('lantern');
const playingLevel = Number(lantern);
if (window.parent === window || !Number.isInteger(playingLevel) || playingLevel < 21 || playingLevel > 39) {
  location.replace('/clashgrid-lunara-speeltest/');
  throw new Error('Open een puzzel vanuit de speeltest.');
}

const routeBoard = lantern && window.parent !== window ? await import('../demo/campaign-board.js') : null;
const campaign = routeBoard && await routeBoard.connectCampaignBoard(Number(lantern)).catch(error => {
  window.parent.postMessage({type: 'lunara-puzzelhof-fout', level: Number(lantern)}, location.origin);
  console.error(error);
  return null;
});
const plan = campaign?.plan;
const incomingRun = window.frameElement?.bossRun;
const run = plan && incomingRun?.level === Number(lantern) && [21,40].includes(incomingRun?.level) ? incomingRun : null;
const bossDefinition = null;
let assistanceEnabled = run?.assistanceEnabled !== false;
let boss, presentation, support, ability, guide, skillTargeting, attempt, firstIntro = true;
const hintPowers = run && ClashgridPowerUps(engine);

const feedback = createBoosterFeedback();
function combatCue(cue) {
  if (cue !== 'roar') {
    const sound = {hit:'column', power:'nova', combo:'combo', attack:'bomb', shield:'prism', break:'nova'}[cue];
    if (sound) feedback.cue(sound, 'impact', {hit:.19, power:.42, combo:.69, attack:.54, shield:.24, break:.48}[cue]);
    return;
  }
  const graph = feedback.audioGraph();
  if (graph?.audio.state !== 'running' || document.hidden) return;
  const {audio, effectsBus} = graph;
  const now = audio.currentTime;
  const level = audio.createGain();
  const throat = audio.createBiquadFilter();
  throat.type = 'lowpass';
  throat.frequency.setValueAtTime(165, now);
  throat.frequency.exponentialRampToValueAtTime(570, now + .18);
  throat.frequency.exponentialRampToValueAtTime(112, now + .57);
  throat.Q.value = 2.2;
  level.gain.setValueAtTime(.001, now);
  level.gain.exponentialRampToValueAtTime(.17, now + .078);
  level.gain.exponentialRampToValueAtTime(.001, now + .58);
  throat.connect(level).connect(effectsBus);
  for (const [voice, start] of ['triangle','sawtooth'].entries()) {
    const oscillator = audio.createOscillator();
    oscillator.type = start;
    oscillator.frequency.setValueAtTime(52 + voice * 8, now);
    oscillator.frequency.exponentialRampToValueAtTime(96 + voice * 13, now + .21);
    oscillator.frequency.exponentialRampToValueAtTime(36 + voice * 6, now + .56);
    oscillator.connect(throat);
    oscillator.start(now);
    oscillator.stop(now + .60);
    if (voice === 1) oscillator.onended = () => { throat.disconnect(); level.disconnect(); };
  }
}
const lunaraJewels = [
  ['moon', 'Gouden maansikkel'], ['amethyst', 'Paarse amethist'],
  ['blossom', 'Roze rozenkwartsbloesem'], ['drop', 'Turquoise maandruppel'],
  ['leaf', 'Groen smaragdblad'], ['sapphire', 'Blauwe saffierster'],
];
// The campaign keeps its original symbolic colour numbers. Only the artwork changes.
const jewels=plan?.campaignSymbols?(await import('/clashgrid-lunara-speeltest/lib/campagne/wereldkoppeling.js')).lunaraSymbols.map(index=>lunaraJewels[index]):lunaraJewels;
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
const goals = bossDefinition ? candidateBossGoals(plan.goals, bossDefinition) : plan?.goals ?? targetColors.map(color => ({kind: 'color', color, target: 24}));
const goalKey = goal => goal.kind === 'color' ? 'color:' + goal.color : goal.kind;
const cells = new Map();
const goalNodes = new Map();
const boosterNodes = new Map();
let level, selected, equipped, finished, gesture, skipClick, messageTimer;
let busy = false;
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
  boss = bossDefinition ? createBossStage(bossDefinition) : null;
  if (run) {
    if (window.frameElement) delete window.frameElement.bossVictory;
    const randomBytes = crypto.getRandomValues(new Uint32Array(2));
    const id = Array.from(randomBytes, n => n.toString(16).padStart(8, '0')).join('');
    const failures = run.failures ?? 0;
    // Keep the canonical opening. Use a seed based on recorded losses for retry variety.
    level.random = engine.seededRandom(((plan.seed ?? 76291) + Math.imul(failures, 2654435761)) >>> 0);
    attempt = {id, action:0, turns:0, powers:0, combos:0, energy:0, failures,
      support:applyAssistance(level, failures, assistanceEnabled),
      difficulty:difficultyProfile(run.level).profile};
    skillTargeting = false;
    renderBoss([], firstIntro);
    firstIntro = false;
  }
  if(plan) routeBoard.placeStarters(loadout,level,engine);
  selected = equipped = gesture = skipClick = null;
  finished = false;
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

function renderBoss(events, intro = false, impact = {}) {
  if (!boss) return;
  const state = { ...boss.snapshot(), support:attempt.support, intro };
  Object.assign(document.body.dataset, {
    bossHp:String(state.hp), bossShield:String(state.shield),
    bossPhase:String(state.phase), bossStatus:state.status,
  });
  try {
    presentation.render(state, events, impact);
  } catch (error) {
    console.warn('Boss-effect overgeslagen.', error);
  }
}

function render() {
  if (support) {
    support.hidden = !attempt?.support;
    if (!support.hidden) support.textContent = 'Hint · ' + assistanceRules.tiers[attempt.support];
  }
  if (ability) {
    ability.disabled = finished || busy || (attempt?.energy ?? 0) < 70;
    ability.textContent = skillTargeting ? 'Kies steen' : 'Maanenergie ' + (attempt?.energy ?? 0) + '/70';
    ability.setAttribute('aria-pressed', String(skillTargeting));
  }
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
    button.disabled = finished;
    if (plan) button.dataset.lesson = String(lesson?.includes(cell) ?? false);
    button.setAttribute('aria-pressed', String(cell === selected));
    button.setAttribute('aria-label', [jewels[color]?.[1] || 'Leeg', powerNames[level.special[cell]],
      level.ice[cell] && 'ijslaag ' + level.ice[cell], level.block[cell] && 'vergrendeld',
      'rij ' + (engine.row(cell) + 1), 'kolom ' + (engine.col(cell) + 1)].filter(Boolean).join(', '));
  }
  for (const [id, { button, stock }] of boosterNodes) {
    stock.textContent = level.boosters[id];
    button.disabled = finished || level.boosters[id] === 0;
    button.setAttribute('aria-pressed', String(equipped === id));
    button.setAttribute('aria-label', boosters[id].label + ', ' + level.boosters[id] + ' beschikbaar');
  }
}

function finish(won) {
  if(finished) return;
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
  $('result-title').textContent = boss ? (won ? 'De Bewaker erkent Lunara' : 'Het zegel houdt stand')
    : won ? 'Level voltooid' : 'Je zetten zijn op';
  $('result').classList.toggle('boss-victory', Boolean(boss && won));
  if (run && attempt) {
    const state = boss?.snapshot();
    const outcome = won ? 'won' : 'lost';
    if (!run.owner) run.failures = won ? 0 : attempt.failures + 1;
    const detail = {type:'lunara-puzzelhof-poging', level:run.level, outcome, attemptId:attempt.id,
      failures:run.failures ?? 0, turns:attempt.turns, powers:attempt.powers, combos:attempt.combos,
      remainingMoves:level.moves, hp:state?.hp, shield:state?.shield, support:attempt.support, tier:attempt.support, difficulty:attempt.difficulty,
      goals:engine.goalDetails(level).map(g=>({kind:g.kind,target:g.target,value:g.value}))};
    if (!run.owner) run.lossDetail = won ? null : {hp:detail.hp,shield:detail.shield,goals:detail.goals};
    window.parent.postMessage(detail, location.origin);
    if(won && state?.status === 'victory') window.frameElement.bossVictory = bossDefinition.id;
  }
  if ($('menu').open) $('menu').close();
  $('result').showModal();
  campaign?.finish(won, count);
}

function settle(frames) {
  const status = boss?.snapshot().status;
  const won = boss ? status === 'victory' : engine.goalDetails(level).every(goal => goal.value === goal.target);
  if (won || status === 'failed' || level.moves === 0) finish(won);
  else {
    if (frames.length > 1 || frames.some(frame => frame.matchKinds.some(kind => kind !== 'three'))) react('happy');
    if (!engine.hint(level)) engine.shuffle(level);
  }
}

async function playTurn(frames, pair, tool, wind = false, character = false) {
  let bossEvents = [];
  let impact;
  if (attempt && frames?.length) {
    const origin = character ? 'character' : tool || wind ? 'booster' : 'move';
    attempt.action++;
    if (origin === 'move') attempt.turns++;
    attempt.powers += frames.filter(f=>f.powerEvents?.length || f.triggered?.length || f.combined?.size).length;
    attempt.combos += frames.filter(f=>Boolean(f.combo)).length;
    if (boss) {
      attempt.energy = Math.min(70, attempt.energy + engine.moveEnergy(frames, origin === 'move' ? 'player' : origin));
      bossEvents = boss.apply({id:attempt.action, frames, origin, remainingMoves:level.moves,
        objectivesMet:engine.goalDetails(level).every(goal=>goal.value===goal.target)});
      const sourceCell = pair?.[1] ?? tool?.center ?? frames[0]?.triggered?.[0] ?? [...(frames[0]?.removed ?? [])][0];
      const bounds = cells.get(sourceCell)?.button.getBoundingClientRect();
      impact = {action:attempt.id + ':' + attempt.action,
        source:bounds && {x:bounds.left + bounds.width / 2, y:bounds.top + bounds.height / 2}};
    }
  }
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
    if (frames) {
      // Skill pulses commit the real hits but may lack a snapshot before refill.
      // Keep all engine events and let these pulses use the normal clear animation.
      const boardFrames = character ? frames.map(frame => frame.cleared ? frame :
        {...frame, powerEvents:[]}) : frames;
      await motion.resolve(boardFrames, tool);
    }
    if (frames && engine.goalDetails(level).some(goal => goal.value === goal.target && !goalNodes.get(goalKey(goal)).chip.classList.contains('complete')))
      feedback.cue('goal', 'game');
  } catch (error) {
    console.error('De bordanimatie kon niet worden afgespeeld:', error);
  } finally {
    if (boss && bossEvents.length) renderBoss(bossEvents, false, impact);
    if (frames) settle(frames);
    else announce('Die wissel maakt geen match.', true);
    busy = false;
    render();
    delete boardElement.dataset.phase;
    boardElement.removeAttribute('aria-busy');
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
  if (busy || finished || guide?.open) return;
  feedback.unlock();
  if (skillTargeting && boss) {
    const skill = engine.skillPlan(level,'line',[cell]);
    if (skill.incomplete || !skill.targets.length) return announce('Kies een steen op een rij.', true);
    attempt.energy = 0;
    skillTargeting = false;
    void playTurn(engine.skillResolve(level, skill), undefined, undefined, false, true);
    return;
  }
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
    skillTargeting = false;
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

if(run){
  const help = document.createElement('label');
  const toggle = document.createElement('input');
  toggle.type = 'checkbox';
  toggle.checked = assistanceEnabled;
  toggle.addEventListener('change', ()=>{
    assistanceEnabled=toggle.checked;
    run.setAssistance?.(assistanceEnabled);
    announce('Deze instelling geldt bij de volgende poging.', true);
  });
  help.append(toggle, ' Adaptieve ondersteuning');
  document.querySelector('.feedback-settings').append(help);
  const controls = document.createElement('div');
  controls.className='boss-play-controls';
  const style = document.createElement('link');
  style.rel='stylesheet';
  style.href='/clashgrid-lunara-speeltest/25d/boss/controls.css';
  document.head.append(style);
  $('boosters').before(controls);
  if (bossDefinition) {
    ability=document.createElement('button');
    ability.type='button';
    ability.className='plate';
    ability.onclick=()=>{
      if (busy || finished || !boss || attempt.energy<70)return;
      skillTargeting=!skillTargeting;
      equipped=selected=null;
      announce(skillTargeting?'Kies een steen. Maanenergie raakt de hele rij.':'',true);
      render();
    };
    controls.append(ability);
  }
  support=document.createElement('button');
  support.type='button';
  support.className='plate';
  support.hidden=true;
  support.onclick=()=>{
    if(busy||finished||!attempt?.support)return;
    const tip = strategicHint(engine,hintPowers,level,{boss:boss?.snapshot(),
      priority:lossPriority(run.lossDetail,bossDefinition),rules:bossDefinition?.damage});
    if (!tip) return;
    for (const cell of tip.pair) {
      const button=cells.get(cell)?.button;
      if(button) {
        button.classList.add('support-hint');
        setTimeout(()=>button.classList.remove('support-hint'),2200);
      }
    }
    announce(tip.text,true);
  };
  controls.append(support);
  if (run.owner && bossDefinition) {
    const samples=document.createElement('select');
    samples.setAttribute('aria-label','Drakenanimatie bekijken');
    for(const [value,text] of [['','Animaties bekijken'],['idle','Rust'],['attack','Wateraanval'],
      ['hit','Treffer'],['shield','Schild'],['break','Schildbreuk'],['phase','Nieuwe fase'],['defeat','Buiging']]){
      samples.add(new Option(text,value));
    }
    samples.onchange=()=>{
      if(samples.value) presentation.preview?.(samples.value);
      samples.value='';
    };
    controls.append(samples);
  }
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
if (bossDefinition) {
  guide = mountBossGuide(document,{definition:bossDefinition,moveLimit:naturalMoves,goals,frameRun:run,
    canOpen:() => !busy && !finished && !$('menu').open});
}
newGame();
campaign?.onStart(loadout=>{
  if(run) firstIntro=true;
  newGame(loadout);
  guide?.firstAttempt();
});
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
