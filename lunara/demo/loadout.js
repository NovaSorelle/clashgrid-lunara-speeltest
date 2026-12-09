// Existing demo stock backs both kinds of spending. Starters become board
// pieces; the four inventory actions remain separate controls in the puzzle.
export const initialStock = Object.freeze({hammer: 3, bomb: 3, swap: 3, orb: 3});
export const starters = Object.freeze({
  nova: {stock: 'bomb', art: 'bom', name: 'Explosiekristal', description: 'Begin met een explosiekristal op het bord.'},
  prism: {stock: 'orb', art: 'orb', name: 'Prismatische orb', description: 'Begin met een prismatische orb op het bord.'},
});
export const jewelArt = ['moon','amethyst','blossom','drop','leaf','sapphire'];
export const jewelNames = ['Maansikkel','Amethist','Rozenkwartsbloesem','Maandruppel','Smaragdblad','Saffierster'];
export const goalInfo = {
  ice: ['Breek ijs', '✧'],
  locks: ['Bevrijd stenen', '◇'],
  lineMade: ['Maak lichtstenen', '✦'],
  lineFired: ['Activeer lichtstenen', '✴'],
  score: ['Behaal punten', '✷'],
};

export function normalizeStock(stored) {
  return Object.fromEntries(Object.entries(initialStock).map(([id, count]) => [
    id, Number.isInteger(stored?.[id]) && stored[id] >= 0 ? stored[id] : count,
  ]));
}

export function redeemStarters(selection, stock) {
  const items = [];
  for (const id of new Set(selection)) {
    if (!Object.hasOwn(starters,id)) continue;
    const source = starters[id].stock;
    if (stock[source] > 0) { stock[source]--; items.push(id); }
  }
  return items;
}

export function placeStarters(items, level, engine) {
  const protectedCells = new Set(level.opening ?? []);
  const sites = [44, 53, 45, 54, ...engine.positions].filter(cell =>
    level.board[cell] != null && !level.ice[cell] && !level.block[cell] && !protectedCells.has(cell));
  for (const [i,id] of items.entries()) if (sites[i] !== undefined) level.special[sites[i]] = id;
}
