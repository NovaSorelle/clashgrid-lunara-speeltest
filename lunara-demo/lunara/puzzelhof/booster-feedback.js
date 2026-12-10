import { powerAccent } from '../../lib/clashgrid-vfx/earned-score.js';
import { gardenAccent, hammerAccent, windAccent } from '../../lib/clashgrid-vfx/booster-audio.js';
import {alphaOwner} from '/clashgrid-lunara-speeltest/lunara-demo/lib/clashgrid-core/alpha-context.js';

// Original synthesized audio. No external recordings or samples.
const storageKey = () => (alphaOwner()?'alpha01-owner/':'')+'clashgrid:puzzelhof:feedback';
const pentatonic = [0, 3, 5, 7, 10, 12, 15, 17];

export function createBoosterFeedback({interfaceOnly=false,unlockOnSetting=true,sharedAudio}={}) {
  const options = {sound: true, haptics: false, reduced: false, effectsVolume: .72, musicVolume: 0};
  const storage = () => alphaOwner()?sessionStorage:window.lunaraDemoStorage;
  try { Object.assign(options, JSON.parse(storage().getItem(storageKey()) || '{}')); } catch {}
  let audio, noise, effectsBus, musicBus, limiter;
  let variation = 0, musicTimer, nextMusic, musicStep = 0, lastCrack = -1;
  let previewSound;
  const soundOn = () => previewSound ?? options.sound;

  function volume(value) { return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0; }
  function refreshSettings(){
    try { Object.assign(options,JSON.parse(storage().getItem(storageKey())||'{}')); } catch {}
    if(effectsBus){
      effectsBus.gain.setTargetAtTime(soundOn()?volume(options.effectsVolume):0,audio.currentTime,.02);
      musicBus.gain.setTargetAtTime(volume(options.musicVolume),audio.currentTime,.10);
    }
  }

  function setting(name, value) {
    options[name] = value;
    try { storage().setItem(storageKey(), JSON.stringify(options)); } catch {}
    if (effectsBus) {
      effectsBus.gain.setTargetAtTime(soundOn() ? volume(options.effectsVolume) : 0, audio.currentTime, .02);
      musicBus.gain.setTargetAtTime(volume(options.musicVolume), audio.currentTime, .10);
    }
    if (unlockOnSetting && ((name === 'sound' && value) || (name === 'musicVolume' && value > 0) || name === 'effectsVolume')) unlock();
  }

  function prepareAudio() {
    if(audio)return;
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if ((!soundOn() && !volume(options.musicVolume)) || !Audio) return;
    try {
      const shared=sharedAudio?.();
      audio = shared??new Audio();
      effectsBus = audio.createGain();
      musicBus = audio.createGain();
      effectsBus.gain.value = soundOn() ? volume(options.effectsVolume) : 0;
      musicBus.gain.value = volume(options.musicVolume);
      limiter = audio.createDynamicsCompressor();
      limiter.threshold.value = -17;
      limiter.knee.value = 12;
      limiter.ratio.value = 10;
      limiter.attack.value = .003;
      limiter.release.value = .2;
      effectsBus.connect(limiter);
      musicBus.connect(limiter);
      limiter.connect(audio.destination);
      if(shared)addEventListener('pagehide',event=>{
        if(event.persisted)return;
        clearInterval(musicTimer);
        effectsBus.disconnect();musicBus.disconnect();limiter.disconnect();
      },{once:true});
    } catch {}
  }

  function unlock() {
    if(interfaceOnly){
      try { Object.assign(options,JSON.parse(storage().getItem(storageKey())||'{}')); } catch {}
      if(effectsBus)effectsBus.gain.setTargetAtTime(soundOn()?volume(options.effectsVolume):0,audio.currentTime,.02);
    }
    if(!soundOn()&&!volume(options.musicVolume))return;
    try {
      prepareAudio();
      if(!audio)return;
      if (audio.state !== 'running') void audio.resume().catch(() => {});
      if (!interfaceOnly && volume(options.musicVolume) && musicTimer === undefined) {
        nextMusic = audio.currentTime + .08;
        musicTimer = setInterval(musicTick, 115);
      }
    } catch {}
  }

  function voice(node, sustain, level, offset, bus, attack = .009) {
    const time = audio.currentTime + offset;
    const envelope = audio.createGain();
    envelope.gain.setValueAtTime(.0001, time);
    envelope.gain.exponentialRampToValueAtTime(Math.max(.0002, level), time + attack);
    envelope.gain.exponentialRampToValueAtTime(.0001, time + sustain);
    node.connect(envelope).connect(bus);
    return time;
  }

  function tone(from, to, length, level, type = 'sine', offset = 0, bus = effectsBus, attack) {
    const node = audio.createOscillator();
    node.type = type;
    const time = voice(node, length, level, offset, bus, attack);
    node.frequency.setValueAtTime(from, time);
    node.frequency.exponentialRampToValueAtTime(to, time + length);
    node.start(time);
    node.stop(time + length + .014);
  }

  function grit(from, to, length, level, offset = 0, q = .8, attack) {
    if (!noise) {
      noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const node = audio.createBufferSource(), filter = audio.createBiquadFilter();
    node.buffer = noise;
    filter.type = 'bandpass';
    filter.Q.value = q;
    node.connect(filter);
    const time = voice(filter, length, level, offset, effectsBus, attack);
    filter.frequency.setValueAtTime(from, time);
    filter.frequency.exponentialRampToValueAtTime(to, time + length);
    node.start(time, Math.random() * .18);
    node.stop(time + length + .014);
  }

  function glass(weight = 1, pitch = 1, offset = 0, pieces = 4) {
    grit(5000 * pitch, 2750 * pitch, .14, .072 * weight, offset, 1.38);
    for (let i = 0; i < pieces; i++) {
      const f = (1830 + i * 792 + i * i * 73) * pitch;
      tone(f, f * (.89 + i * .015), .15 + (i % 3) * .045, .031 * weight / (1 + i * .18),
        'sine', offset + i * .014);
    }
  }

  function chord(root, notes, weight, duration = .32, gap = .037) {
    notes.forEach((note, i) => {
      const frequency = root * 2 ** (note / 12);
      tone(frequency, frequency * 1.001, duration, weight / (1 + i * .25), 'sine', i * gap, effectsBus, .016);
      tone(frequency * 2, frequency * 1.999, duration * .60, weight * .23, 'sine', i * gap);
    });
  }

  function musicTick() {
    if (!volume(options.musicVolume)) {
      clearInterval(musicTimer);
      musicTimer = undefined;
      return;
    }
    if (document.hidden || audio.state !== 'running') return;
    const now = audio.currentTime;
    nextMusic = Math.max(now + .03, nextMusic);
    if (nextMusic > now + .23) return;
    const progress = [[0, 7, 10, 14], [-4, 3, 7, 10], [-7, 0, 3, 7], [-2, 5, 9, 12]];
    const harmony = progress[Math.floor(musicStep / 8) % progress.length];
    const note = harmony[[0, 2, 1, 3, 1, 2, 0, 3][musicStep % 8]];
    const pitch = 146.83 * 2 ** (note / 12);
    tone(pitch, pitch, .87, .043, 'sine', nextMusic - now, musicBus, .095);
    tone(pitch * 2, pitch * 2, .47, .014, 'sine', nextMusic - now, musicBus, .032);
    nextMusic += .46;
    musicStep++;
  }

  function cue(type, stage, intensity = 1, depth = 0) {
    const heavy = type === 'bomb' || type === 'nova' || type === 'combo';
    if (options.haptics && !options.reduced && (stage === 'launch' || stage === 'impact' && heavy)) {
      navigator.vibrate?.(heavy ? [25, 16, 23] : type === 'hammer' ? 21 : 12);
    }
    if (!soundOn() || audio?.state !== 'running' || document.hidden) return;
    if(type==='garden'){
      gardenAccent(stage,{tone,grit,chord});
      return;
    }
    if (type === 'hammer' && (stage === 'swing' || stage === 'launch' || stage === 'contact')) {
      hammerAccent(stage, {tone, grit, glass});
      return;
    }
    if (type === 'wind') {
      windAccent(stage, {tone, grit, chord});
      return;
    }
    const w = Math.min(1.6, intensity), pitch = 1 + [0, .032, -.026, .018, -.017][variation++ % 5];
    if (stage === 'charge') {
      const low = heavy ? 115 : type === 'column' ? 215 : 270;
      grit(low * 1.4, low * 6, .22, .067 * w, 0, 2.4, .06);
      tone(low, low * 4.2, .25, .046 * w, 'triangle', 0, effectsBus, .055);
      if (type !== 'hammer') chord(275 * pitch, [0, 7, 15], .039 * w, .29, .039);
    } else if (stage === 'flight') {
      for (let i = 0; i < 4; i++) {
        grit(3820 - i * 390, 7100, .105, .062, i * .062, 1.85);
        tone(910 + i * 148, 1050 + i * 167, .17, .031, 'sine', i * .067);
      }
    } else if (stage === 'impact') {
      const sub = heavy ? 91 : 205;
      tone(sub, heavy ? 36 : 53, heavy ? .64 : .34, (heavy ? .55 : .32) * w, 'sine');
      tone(sub * 2.3, sub * .7, heavy ? .42 : .22, .16 * w, 'triangle');
      grit(heavy ? 365 : 630, 110, heavy ? .49 : .21, .29 * w);
      glass(w, pitch, .012, heavy ? 7 : 6);
      chord(heavy ? 183 : 293, [0, 7, 15, 22], .075 * w, heavy ? .86 : .51, .058);
    } else if (stage === 'launch') {
      const high = type === 'column' ? 1560 : 2460;
      grit(high * .32, high * 1.5, .37, .16 * w, 0, 2.2);
      tone(high, high * .31, .29, .063 * w, 'triangle');
      chord(330, type === 'prism' ? [0, 4, 7, 11, 16] : type === 'butterfly' ? [0, 12, 19] : [0, 7, 12], .044);
    } else if (stage === 'contact' && type !== 'hammer') {
      // A dense cascade can cross several tiles in one frame. Mix them as one pulse.
      if (audio.currentTime - lastCrack < .027) return;
      lastCrack = audio.currentTime;
      glass(.57 * w, pitch * (1 + (depth % 6) * .041), 0, 3);
    } else if (stage === 'game') {
      const root = 293.66 * 2 ** (pentatonic[Math.min(pentatonic.length - 1, depth)] / 12);
      if (type === 'swap' || type === 'return') {
        grit(type === 'swap' ? 865 : 1510, type === 'swap' ? 2150 : 470, .11, .073 * w);
        if (type === 'return') tone(243, 145, .14, .044, 'triangle');
      } else if (type === 'match') chord(root * pitch, depth ? [0, 5, 12, 19] : [0, 7, 12], .072, .25);
      else if (type === 'clear') glass(.68 * w, pitch * root / 294, 0, 4);
      else if (type === 'fall') {
        for (let i = 0; i < 3; i++) {
          tone(165 + i * 46, 61 + i * 24, .12, .044, 'triangle', i * .041);
          grit(1100 + i * 250, 490, .078, .049, i * .041);
        }
      } else if (type === 'forge') chord(root * 1.1, [0, 4, 7, 12, 19], .092, .51);
      else if (type === 'goal') chord(349.23, [0, 7, 12, 16], .090, .54, .058);
      else if (type === 'win') chord(261.63, [0, 7, 12, 16, 19, 24], .11, .85, .105);
    }
  }

  function audition(sound) {
    previewSound = sound;
    if (effectsBus) effectsBus.gain.setTargetAtTime(soundOn() ? volume(options.effectsVolume) : 0, audio.currentTime, .02);
    if (soundOn()) unlock();
  }

  function earned(plan, stage) {
    if (stage === 'launch' && !plan.reduced && options.haptics) navigator.vibrate?.(plan.power >= 1.4 ? [22, 16, 29] : 18);
    if (!soundOn() || audio?.state !== 'running' || document.hidden) return;
    powerAccent(plan, stage, {tone, grit, chord, glass});
  }

  return {options, setting, prepareAudio, unlock, cue, audition, earned, refreshSettings,
    audioGraph:()=>audio?{audio,effectsBus,musicBus,limiter}:null};
}
