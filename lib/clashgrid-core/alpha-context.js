// Only the Alpha shell and the frames it creates declare this context.
export function alphaContext() {
  const mode = document.documentElement.dataset.clashgridAlpha ??
    window.frameElement?.dataset.clashgridAlpha;
  return mode === 'speler' || mode === 'eigenaar' ? mode : null;
}

export function alphaOwner() {
  return alphaContext() === 'eigenaar';
}
