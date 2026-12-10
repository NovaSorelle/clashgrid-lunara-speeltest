// Layered synthesis routed through the game's effects bus and compressor.
export function gardenAccent(stage, {tone, grit, chord}) {
  if(stage==='contact'){
    tone(349.23,352,.52,.057,'sine',0,undefined,.012);
    chord(698.46,[0,7,12],.047,.62,.074);
    grit(1700,4180,.24,.028,.04,1.3,.069);
  }else if(stage==='arrive'){
    tone(177,96,.31,.16,'sine');
    chord(293.66,[0,7,12],.06,.42,.049);
  }else if(stage==='open'){
    grit(550,2620,.24,.085,0,1.3,.049);
    chord(392,[0,4,7,14],.065,.42,.044);
  }else if(stage==='equip'){
    chord(523.25,[0,7,12],.06,.26,.033);
  }else if(stage==='unequip'||stage==='close'){
    tone(stage==='close'?523:659,stage==='close'?293:440,.22,.077,'sine');
    grit(1870,750,.13,.035);
  }else if(stage==='start'){
    grit(830,3100,.32,.11,0,1.17,.064);
    chord(349.23,[0,7,12,16,24],.095,.56,.052);
  }
}

export function hammerAccent(stage, {tone, grit, glass}) {
  if (stage === 'swing') {
    grit(360, 1780, .155, .25, 0, .72, .038);
    grit(2900, 660, .105, .094, .046, 1.15, .023);
    tone(222, 61, .15, .15, 'triangle', 0, undefined, .025);
  } else if (stage === 'launch') {
    // The attack starts on the same animation frame as hammer contact.
    tone(124, 54, .31, .75, 'sine', 0, undefined, .0014);
    tone(256, 91, .21, .29, 'triangle', 0, undefined, .001);
    grit(1040, 217, .146, .63, 0, .72, .0014);
    tone(549, 272, .123, .17, 'triangle', .002, undefined, .001);
    grit(6250, 2700, .115, .34, .028, .95, .0017);
    grit(8870, 4940, .071, .19, .053, 1.45, .0012);
    glass(1.43, .91, .060, 5);
    for (const [pitch, time, length, gain] of [
      [2230, .132, .25, .079], [3575, .180, .31, .078], [2860, .237, .42, .067], [4890, .278, .34, .049],
      [739, .196, .56, .055], [1108, .238, .62, .043], [1480, .283, .56, .032],
    ]) tone(pitch, pitch * .991, length, gain, 'sine', time, undefined, .004);
  }
}

export function windAccent(stage, {tone, grit, chord}) {
  if (stage === 'gather') {
    grit(380, 1400, .21, .14, 0, .61, .108);
    tone(293, 523, .19, .052, 'sine', .02, undefined, .064);
  } else if (stage === 'carry') {
    grit(630, 2420, .24, .24, 0, .75, .052);
    grit(2440, 550, .29, .17, .116, .71, .021);
    chord(654, [0, 7, 14, 19], .058, .31, .063);
  } else if (stage === 'land') {
    tone(214, 93, .12, .148, 'triangle', 0, undefined, .003);
    grit(1360, 530, .097, .082, 0, .96, .004);
    chord(583, [0, 7, 12], .048, .27, .036);
  }
}
