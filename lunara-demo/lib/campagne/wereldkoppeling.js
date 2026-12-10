// Bind one character's published platforms to the shared, one-based campaign.
// The area catalogue may be sparse. Never wrap a later puzzle back to level 1.
export const campaignLength=3840;
export function puzzleId(number){
  if(!Number.isSafeInteger(number)||number<1||number>campaignLength)throw new RangeError('Ongeldig puzzelnummer');
  return 'campagne-'+String(number).padStart(3,'0');
}
export function findPlatform(world,number){
  const area=world.areas.find(area=>number>=area.firstLevel&&number<area.firstLevel+20);
  return area?.slots.find(slot=>slot.released && slot.puzzle===puzzleId(number))??null;
}
// A release can point at an established source without copying its levels.
const blocks = [
  {first:1,last:11,url:'/clashgrid-lunara-speeltest/lunara-demo/lunara/demo/tuinroute/puzzels.json'},
  {first:12,last:20,url:'/clashgrid-lunara-speeltest/lunara-demo/lib/campagne/puzzels-0012-0020.json'},
  {first:21,last:21,url:'/clashgrid-lunara-speeltest/lunara-demo/lib/campagne/puzzels-0021.json'},
  {first:22,last:60,url:'/clashgrid-lunara-speeltest/lunara-demo/lib/campagne/puzzels-0022-0060.json'},
  {first:61,last:99,url:'/clashgrid-lunara-speeltest/lunara-demo/lib/campagne/puzzels-0061-0099.json'},
];
export function puzzleBlock(number){
  const block=blocks.find(b=>number>=b.first&&number<=b.last);
  if(!block)throw new RangeError('Dit puzzelblok is nog niet gepubliceerd.');
  return block.url;
}
export function completionDust(number){
  return [30,40,50,60,100][number-1]??(number%5===0?100:60);
}
export function readProgress(store){
  const ratings=JSON.parse(store.getItem('clashgrid-ratings')??'{}')??{};
  const unlocked=Number(store.getItem('clashgrid-unlocked'))||0;
  return {ratings,unlocked};
}
export function applyProgress(store,slots,stars){
  const progress=readProgress(store);
  const previousUnlocked=progress.unlocked;
  let changed=false;
  for(const [i,slot] of slots.entries()){
    if(!Number.isInteger(stars[i])||stars[i]<1||stars[i]>3)continue;
    const index=Number(slot.puzzle.slice(9))-1;
    if(stars[i]>(progress.ratings[index]??0)){
      progress.ratings[index]=stars[i];changed=true;
    }
    progress.unlocked=Math.max(progress.unlocked,Math.min(index+1,campaignLength-1));
  }
  if(changed)store.setItem('clashgrid-ratings',JSON.stringify(progress.ratings));
  if(progress.unlocked!==previousUnlocked)store.setItem('clashgrid-unlocked',String(progress.unlocked));
}
export function resumePlatform(world,progress){
  // If the current chapter is still being built, keep the exact saved number.
  // The caller can present the available areas separately.
  return findPlatform(world,progress.unlocked+1);
}
export function projectProgress(progress,slots){
  return slots.map(slot=>progress.ratings[Number(slot.puzzle.slice(9))-1]??0);
}
export const lunaraSymbols=Object.freeze([0,5,4,3,1,2]);

const ledgerKey = 'clashgrid-logboek-v1';
function ledger(store) {
  return JSON.parse(store.getItem(ledgerKey) || '{}') ?? {};
}

export function sharedInventory(store, fallback) {
  const {bag = {}} = ledger(store);
  return Object.fromEntries(Object.entries(fallback).map(([id,count]) =>
    [id, Number.isSafeInteger(bag[id]) && bag[id] >= 0 ? bag[id] : count]));
}

export function saveInventory(store, inventory) {
  const record = ledger(store);
  record.bag = {...record.bag, ...inventory};
  store.setItem(ledgerKey, JSON.stringify(record));
}

export function sharedDust(store, fallback) {
  return ledger(store).maanstof ?? fallback;
}

// Called inside the game's existing reward lock. The receipt and balance
// share one storage write, so a replay after interruption is idempotent.
export function grantDust(store, puzzle, amount, fallback) {
  const record = ledger(store);
  const receipts = record.maanstofPerPuzzel ?? {};
  const granted = Object.hasOwn(receipts, puzzle) ? 0 : amount;
  record.maanstof = (record.maanstof ?? fallback) + granted;
  record.maanstofPerPuzzel = {...receipts, [puzzle]: true};
  store.setItem(ledgerKey, JSON.stringify(record));
  return granted;
}
