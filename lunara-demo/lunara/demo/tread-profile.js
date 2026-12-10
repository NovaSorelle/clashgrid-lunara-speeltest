// [Radius, elevation] in the level platform's local coordinates.
export const LEVEL_ONE_PROFILE = [
  [1.71,-.044],[1.71,.060],[1.703,.068],
  [1.373,.068],[1.373,.126],[1.366,.134],
  [1.045,.134],[1.045,.184],[1.038,.192],[0,.192],
];
export const LEVEL_ONE_RADIUS=LEVEL_ONE_PROFILE[0][0];
export const LEVEL_ONE_DECK=.015;
export const LEVEL_ONE_ENAMEL=.201;
export const LEVEL_ONE_ENAMEL_RADIUS=.84;

export function stepSurface(radius) {
  if(radius<LEVEL_ONE_ENAMEL_RADIUS)return LEVEL_ONE_ENAMEL;
  for(let i=LEVEL_ONE_PROFILE.length-1;i>0;i--){
    const [inner,low]=LEVEL_ONE_PROFILE[i], [outer,high]=LEVEL_ONE_PROFILE[i-1];
    if(radius>=inner&&radius<outer)return low+(high-low)*(radius-inner)/(outer-inner);
  }
  return LEVEL_ONE_DECK;
}
