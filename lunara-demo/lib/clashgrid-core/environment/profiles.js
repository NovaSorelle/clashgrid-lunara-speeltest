export const times = {
  'zonsopkomst': ['#748dc1','#ffbe98','#f9d5b2','#ffcf9c',.16,1.30,.63,.94],
  'vroege-ochtend': ['#398bcb','#ffc99f','#f3e5d6','#ffe2b7',.23,1.30,.61,.90],
  'ochtend': ['#4c9bdc','#b9e2f0','#c7e9ef','#ffe9bd',.46,1.31,.72,.92],
  'middag': ['#338ad3','#b3def4','#c3e3ed','#fff1d2',.90,1.39,.76,.98],
  'namiddag': ['#529cda','#f4e1b4','#ebddc2','#ffe0ac',.50,1.31,.72,.93],
  'golden-hour': ['#697db4','#ffc18c','#f4cba3','#ffbc78',.23,1.25,.68,.94],
  'zonsondergang': ['#686393','#ed9895','#e7b0b3','#ffc090',.08,1.12,.62,.91],
  'schemering': ['#32356a','#b48cad','#b6a1c8','#f0b5b4',-.15,.86,.54,.79],
  'nacht': ['#151c4a','#5f6b9b','#9299be','#b1c6f2',-.48,.74,.43,.70],
  'sterrennacht': ['#101333','#3d507f','#687b9d','#a7b9ff',-.72,.52,.33,.62],
};

export const seasons = ['lente','zomer','herfst','winter'];
// Cloud coverage, near weather haze, wind, falling particles, sky optics.
export const weather = {
  helder:[.20,0,.19,'none','none'], bewolkt:[.84,.14,.35,'none','none'],
  regen:[.77,.18,.52,'rain','none'], 'zware-regen':[.94,.37,.9,'rain-heavy','none'],
  sneeuw:[.66,.25,.23,'snow','none'], wind:[.33,0,1.3,'leaves','none'],
  mist:[.53,.81,.19,'none','none'], onweer:[.96,.29,.88,'rain-heavy','storm'],
  regenboog:[.48,.06,.22,'rain','rainbow'], ijskristallen:[.24,.15,.25,'ice','none'],
  'magische-neerslag':[.39,.15,.39,'magic','none'], 'maanbries':[.32,.08,.51,'magical-petal','none'],
};
export const skies = ['helder','wolken','dageraad','avondrood','sterren','maanfasen','noorderlicht','kosmisch','lichtstralen'];
export const crystals = {
  amethist:'#a36bea',saffier:'#4f86f1',smaragd:'#2dc192',robijn:'#e24760',aquamarijn:'#71e2dd',
  opaal:'#9ad2ff',diamant:'#dceaff',rozenkwarts:'#f4a8ba',parelmoer:'#ead4e4',goud:'#f8d879',fantasie:'#9b88ee',
};
export const crystalFinish={amethist:[.12,.18,.17],saffier:[.13,.27,.11],smaragd:[.16,.19,.09],
  robijn:[.20,.17,.15],aquamarijn:[.16,.12,.19],opaal:[.24,.14,.82],diamant:[.075,.28,.25],
  rozenkwarts:[.26,.08,.28],parelmoer:[.24,.18,.68],goud:[.20,.73,.11],fantasie:[.18,.18,.58]};
// Base pigment, tonal variation, roughness, contact timbre.
export const surfaces = {
  marmer:['#e8dbc1','#aba196',.33,'marble'], natuursteen:['#a7a093','#746e65',.86,'stone'],
  gras:['#78865f','#3c5a36',.96,'grass'], mos:['#788652','#38492a',.91,'grass'],
  zand:['#d4b992','#af8d65',.93,'earth'], aarde:['#927b5e','#514232',.95,'earth'],
  sneeuw:['#eef6fc','#adbfcd',.78,'snow'], ijs:['#95c1d8','#669ba9',.18,'ice'],
  kristal:['#a0b7df','#5a8baf',.19,'crystal'], hout:['#b69577','#63432f',.68,'wood'],
  goud:['#e9c78e','#927444',.32,'marble'], fantasie:['#b991d5','#684d97',.46,'crystal'],
};
export const soundscapes={
  tuin:['leaves','garden'], 'water-ochtend':['water','birds'], wind:['wind','leaves'],
  'regen-bos':['rain','leaves'], 'winter-oever':['ice','wind'], 'maanmist':['water','bells'],
};

const required=['season','time','weather','sky','colors','architecture','ground','trees','plants','flowers','crystals',
  'water','light','animations','wildlife','ambience','music','footsteps','platform','path','transition','finish'];

export function environmentProfiles(world) {
  const settings=world.environment;
  if(!settings)return null;
  const duration=settings.blendSeconds??2.45;
  if(!Number.isFinite(duration)||duration<.4||duration>12)throw new Error('Ongeldige omgevingsduur');
  const profiles=new Map();
  for(const area of world.areas){
    const design=settings.themes?.[area.id];
    if(!design)continue;
    const missing=required.filter(key=>design[key]===undefined||design[key]===null);
    if(missing.length)throw new Error(area.id+': ontbrekende omgevingseigenschappen '+missing.join(', '));
    if(!seasons.includes(design.season)||!Object.hasOwn(times,design.time)||!Object.hasOwn(weather,design.weather)||
      !skies.includes(design.sky)||!Object.hasOwn(surfaces,design.ground)||!Object.hasOwn(crystals,design.crystals)||
      !Object.hasOwn(soundscapes,design.ambience))throw new Error(area.id+': onbekend omgevingsprofiel');
    if(design.clock&&(!Object.hasOwn(times,design.clock.to)||!Number.isFinite(design.clock.seconds)||design.clock.seconds<10))
      throw new Error(area.id+': ongeldige dynamische dagcyclus');
    if(design.light.sun&&!design.light.sun.every(Number.isFinite)||design.light.moon&&!design.light.moon.every(Number.isFinite))
      throw new Error(area.id+': ongeldige lichtpositie');
    profiles.set(area.id,Object.freeze({...design,character:world.character,world:world.world,area:area.id,
      levels:[area.first,area.last]}));
  }
  if(profiles.size===0)throw new Error('Geen Core-omgevingsprofielen gevonden');
  return {profiles,duration};
}
