import { AnimationClip, PropertyBinding } from 'three';
import { demoClips } from '/clashgrid-lunara-speeltest/lunara-demo/lunara/character/demo-clips.js';

const legs = /^(Hips|(Left|Right)(UpLeg|Leg|Foot|ToeBase))$/;

export function createPlantedIdle(model, records) {
  const original = model.animations.find(clip => clip.name === 'idle');
  const planted = demoClips(model, records, true).find(clip => clip.name === 'idle');
  const corrected = new Map(planted.tracks.map(track => [track.name, track]));
  const tracks = original.tracks.map(track => {
    const {nodeName, propertyName} = PropertyBinding.parseTrackName(track.name);
    const breathing = propertyName === 'scale' && ['Spine', 'Spine1', 'Neck'].includes(nodeName);
    return legs.test(nodeName) || breathing ? corrected.get(track.name) : track;
  });
  return new AnimationClip(original.name, planted.duration, tracks);
}
