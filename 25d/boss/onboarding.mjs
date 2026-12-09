export function guideSteps(definition, moveLimit, goals) {
  const opening = definition.phases[0];
  const finalPhase = definition.phases.at(-1);
  const locks = goals.find(goal => goal.kind === 'locks')?.target;
  const objectives = locks ? ' en open ' + locks + ' sloten' : '';
  return [
    {title:'Raak de Bewaker',text:'Maak matches voor schade. Activeer of combineer power-ups voor een krachtigere aanval.'},
    {title:'Doorbreek het waterschild',text:'Vloedslag roept na ' + opening.interval + ' zetten een schild op. Schade raakt eerst het schild.'},
    {title:'Verbreek het zegel',text:'Breng het leven naar nul' + objectives + ' binnen ' + moveLimit + ' zetten. Maanenergie raakt een hele rij.',
      extra: definition.phases.length > 1 ? 'Bij ' + Math.floor(finalPhase.entersAt * definition.maxHp) + ' leven wordt het schild sterker.' : ''},
  ];
}

const node = (document, tag, className, text) => {
  const item = document.createElement(tag);
  item.className = className;
  if (text) item.textContent = text;
  return item;
};

export function mountBossGuide(document, {definition, moveLimit, goals, frameRun, canOpen = () => true}) {
  const steps = guideSteps(definition, moveLimit, goals);
  const modal = node(document, 'dialog', 'boss-guide');
  modal.setAttribute('aria-labelledby', 'boss-guide-title');
  modal.setAttribute('aria-describedby', 'boss-guide-detail');
  const label = node(document, 'p', 'boss-guide-kicker', 'Boss stage');
  const name = node(document, 'h2', 'boss-guide-name', definition.name);
  name.id = 'boss-guide-title';
  const position = node(document, 'p', 'boss-guide-page');
  const section = node(document, 'h3', 'boss-guide-step');
  const detail = node(document, 'p', 'boss-guide-detail');
  detail.id = 'boss-guide-detail';
  const extra = node(document, 'p', 'boss-guide-extra');
  const actions = node(document, 'div', 'boss-guide-actions');
  const previous = node(document, 'button', 'boss-guide-secondary', 'Vorige');
  const next = node(document, 'button', 'boss-guide-secondary', 'Volgende');
  const start = node(document, 'button', 'boss-guide-start', 'Speel');
  start.id = 'boss-guide-start';
  const help = node(document, 'button', 'boss-guide-open', 'Uitleg');
  help.id = 'boss-guide-open';
  help.setAttribute('aria-haspopup','dialog');
  for (const button of [previous, next, start, help]) button.type='button';
  actions.append(previous, next, start);
  modal.append(label, name, position, section, detail, extra, actions);
  (document.querySelector('.boss-readout') || document.querySelector('.hud')).append(help);
  document.body.append(modal);
  let page = 0;
  let seen = Boolean(frameRun.guideSeen);

  function showPage(index) {
    page = index;
    position.textContent = 'Spelregels · ' + (page + 1) + ' van ' + steps.length;
    section.textContent = steps[page].title;
    detail.textContent = steps[page].text;
    extra.textContent = steps[page].extra || '';
    extra.hidden = !steps[page].extra;
    previous.hidden = page === 0;
    next.hidden = page === steps.length - 1;
  }
  function show() {
    if (modal.open || !canOpen()) return;
    showPage(0);
    modal.showModal();
  }
  modal.addEventListener('close', () => {
    if (seen) return;
    seen = true;
    frameRun.markGuideSeen?.();
  });
  start.addEventListener('click', () => modal.close());
  previous.addEventListener('click', () => showPage(page - 1));
  next.addEventListener('click', () => showPage(page + 1));
  help.addEventListener('click', show);
  return {firstAttempt:() => {if (!seen) show();}, get open() {return modal.open;}};
}
