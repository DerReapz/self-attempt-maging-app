// The Mage editions differ only in what they put before the Tradition.
const count=v=>Array.isArray(v)?v.filter(Boolean).length:Number.isSafeInteger(v)?v:'—';
export const mageCard=(before='')=>({unnamed:'Unnamed Mage',line:s=>before+(s?.identity?.tradition || '—'),rating:['Arete',s=>count(s?.arete)]});
