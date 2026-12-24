import { willpowerBoxes } from '../mage-ascension-2e/willpower.js';

// Willpower and Sekhem each have a permanent rating and ten boxes for what is left.
const boxesOf={willpower:'willBoxes',sekhem:'sekhemBoxes'};
const ratingOf={willBoxes:'willpower',sekhemBoxes:'sekhem'};
// Boxes are 0 beyond the rating, 1 available and 2 spent.
const fit=(sheet,rating,value=sheet[rating])=>willpowerBoxes({willBoxes:sheet[boxesOf[rating]]},value);

export function settle(sheet) {
  return {...sheet,willBoxes:fit(sheet,'willpower'),sekhemBoxes:fit(sheet,'sekhem')};
}
export function updateTrack(sheet,[key,i],value) {
  if (boxesOf[key]) return {...sheet,[key]:value,[boxesOf[key]]:fit(sheet,key,value)};
  const rating=ratingOf[key], boxes=fit(sheet,rating);
  if (!Number.isInteger(i) || i<0 || i>=sheet[rating] || ![1,2].includes(value)) return sheet;
  boxes[i]=value;
  return {...sheet,[key]:boxes};
}
export const isTrack=key=>Object.hasOwn(boxesOf,key) || Object.hasOwn(ratingOf,key);
