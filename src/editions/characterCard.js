import { getEdition } from './registry.js';
import { mageCard } from './mageCard.js';

// What the character list says about a character. An edition that this version does not know
// yet reads as Mage, without changing the character.
export function characterCard({editionId,sheet}) {
  const {unnamed,line,rating:[label,value]}=getEdition(editionId)?.card ?? mageCard();
  return {name:sheet?.identity?.name || unnamed,line:line(sheet),rating:label.toUpperCase()+' '+value(sheet)};
}
