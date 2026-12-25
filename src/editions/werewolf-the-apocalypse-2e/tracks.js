import { willpowerBoxes } from '../mage-ascension-2e/willpower.js';
import { tracks } from './schema.js';

// Rage, Gnosis and Willpower each have a permanent rating and ten boxes for what is left.
// Boxes are 0 beyond the rating, 1 available and 2 spent.
const fit=(sheet,key,value=sheet[key])=>willpowerBoxes({willBoxes:sheet[key+'Boxes']},value);
export const settle=sheet=>({...sheet,...Object.fromEntries(tracks.map(key=>[key+'Boxes',fit(sheet,key)]))});
export const isTrack=key=>tracks.includes(key.replace(/Boxes$/,''));
export function updateTrack(sheet,[key,i],value) {
  if (tracks.includes(key)) return {...sheet,[key]:value,[key+'Boxes']:fit(sheet,key,value)};
  const track=key.replace(/Boxes$/,'');
  if (!Number.isInteger(i) || i<0 || i>=sheet[track] || ![1,2].includes(value)) return sheet;
  return {...sheet,[key]:fit(sheet,track).map((v,j)=>j===i?value:v)};
}
