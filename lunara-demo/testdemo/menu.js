const hall = document.querySelector('#hall');
const game = document.querySelector('#game');
const play = document.querySelector('#play-demo');
const select = document.querySelector('#select-lunara');
const retry = document.querySelector('#retry');
const status = document.querySelector('#load-status');
const stars = [...document.querySelectorAll('.stars li')];
const panels = [...hall.querySelectorAll('.view')];
const worldUrl = '/clashgrid-lunara-speeltest/lunara-demo/lunara/demo/tuinpoort-terrassen.html';
const turntable = document.querySelector('#turntable');
const portraitStatus = document.querySelector('#portrait-status');
const turnHint = document.querySelector('#turn-hint');
const loadingGarden = document.querySelector('#loading-demo .garden');
const messages = [
  'Lunara wordt voorbereid…',
  'De eerste route wordt geladen…',
  'De bediening wordt klaargezet…',
  'De Maantuinen zijn klaar.',
];

let frame;
let limit;
let timing;
let turntableRequest;

function prepareGarden(garden) {
  if (!garden.getAttribute('src')) garden.src = garden.dataset.src;
}

function stopTurntable() {
  turntableRequest?.abort();
  turntableRequest = undefined;
  turnHint.hidden = true;
}

function prepareTurntable() {
  if (turntableRequest) return;
  const request = new AbortController();
  turntableRequest = request;
  portraitStatus.textContent = 'Lunara wordt klaargezet…';
  portraitStatus.hidden = false;
  prepareGarden(loadingGarden);
  void import('./turntable.js').then(({makeTurntable})=>{
    if (!request.signal.aborted) return makeTurntable(turntable,request.signal);
  }).then(()=>{
    if (request.signal.aborted) return;
    portraitStatus.hidden = true;
    turnHint.hidden = false;
  }).catch(error=>{
    if (request.signal.aborted) return;
    console.error(error);
    portraitStatus.textContent = 'De 3D-weergave kon niet laden.';
  });
}

function show(view, focus) {
  hall.dataset.view = view === 'loading-demo' ? 'loading' : view;
  for (const panel of panels) panel.hidden = panel.id !== view;
  hall.hidden = false;
  const garden = document.getElementById(view)?.querySelector('.garden[data-src]');
  if (garden) prepareGarden(garden);
  if (view === 'choose') prepareTurntable();
  else stopTurntable();
  focus?.focus({preventScroll: true});
}

function setPhase(phase) {
  const previous = Number(hall.dataset.phase);
  if (phase > 0 && phase <= previous) return;
  hall.dataset.phase = String(phase);
  status.textContent = messages[phase];
  for (const [index, star] of stars.entries()) star.classList.toggle('complete', index < phase);
}

function stopFrame() {
  clearTimeout(limit);
  frame?.remove();
  frame = undefined;
}

function failed() {
  stopFrame();
  status.textContent = 'De Maantuinen konden niet laden. Je voortgang is bewaard.';
  retry.hidden = false;
  retry.focus({preventScroll: true});
}

function launch() {
  if (frame) return;
  show('loading-demo');
  retry.hidden = true;
  setPhase(0);
  const current = document.createElement('iframe');
  current.title = 'CLASHGRID · Lunara’s Maantuinen';
  current.inert = true;
  current.setAttribute('aria-hidden', 'true');
  current.addEventListener('load', () => {
    if (frame !== current) return;
    const meta = current.contentDocument?.querySelector('[name=clashgrid-build]');
    if (meta?.content !== document.querySelector('[name=clashgrid-build]').content) failed();
  });
  current.src = worldUrl;
  frame = current;
  timing = performance.now();
  limit = setTimeout(failed, 90000);
  game.append(current);
}

function showMenu(view) {
  stopFrame();
  show(view, view === 'choose' ? select : play);
}

function change(view) {
  history.pushState({lunaraDemo: view}, '', '/clashgrid-lunara-speeltest/lunara-demo/');
  if (view === 'game') launch();
  else showMenu(view);
}

window.addEventListener('message', ({origin, source, data}) => {
  if (!frame || origin !== location.origin || source !== frame.contentWindow || data?.type !== 'lunara-testdemo') return;
  if (data.phase === 'error') {
    failed();
    return;
  }
  if (!Number.isInteger(data.phase) || data.phase < 0 || data.phase > 3) return;
  if (data.phase === 0 && hall.hidden) {
    timing = performance.now();
    frame.inert = true;
    frame.setAttribute('aria-hidden', 'true');
    retry.hidden = true;
    show('loading-demo');
    limit = setTimeout(failed, 90000);
  }
  setPhase(data.phase);
  if (data.phase !== 3) return;
  clearTimeout(limit);
  const readyFrame = frame;
  // Show the real third stage for a paint before uncovering the rendered world.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (frame !== readyFrame || hall.hidden) return;
    hall.hidden = true;
    frame.inert = false;
    frame.removeAttribute('aria-hidden');
    frame.focus({preventScroll: true});
    performance.measure('wereld-bedienbaar', {start: timing});
  }));
});

play.addEventListener('click', () => change('choose'));
document.querySelector('#go-back').addEventListener('click', () => history.back());
select.addEventListener('click', () => { if (!frame) change('game'); });
retry.addEventListener('click', launch);
window.addEventListener('popstate', () => {
  const view = history.state?.lunaraDemo;
  if (view === 'game') launch();
  else showMenu(view === 'choose' ? 'choose' : 'start');
});

const restored = history.state?.lunaraDemo;
history.replaceState({lunaraDemo: restored ?? 'start'}, '', '/clashgrid-lunara-speeltest/lunara-demo/');
if (restored === 'game') launch();
else if (restored === 'choose') show('choose');
window.addEventListener('pagehide',stopTurntable);
window.addEventListener('pageshow',()=>{
  if (hall.dataset.view === 'choose') prepareTurntable();
});
performance.mark('demo-instap-bedienbaar');
