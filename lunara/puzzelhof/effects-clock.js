let playbackRate = 1;

export function effectSpeed(rate) {
  playbackRate = rate === .5 || rate === .25 ? rate : 1;
}

export function animateEffect(element, frames, options) {
  const animation = element.animate(frames, options);
  animation.playbackRate = playbackRate;
  return animation;
}
