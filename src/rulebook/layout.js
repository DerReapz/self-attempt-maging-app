// Every page of a book gets a frame of the same shape, one below the other, so the
// place of any page is known without reading the pages before it.
export const GAP=10, ZOOMS=[1,1.5,2,3,4];
const PIXELS=5e6; // of one drawn page. Phones give a web page little memory for pictures.

export const frame=(room,ratio,zoom)=>{
  const width=Math.round(Math.min(room,900)*zoom);
  return {width,height:Math.round(width/ratio)};
};
export const pageTop=(page,height)=>(page-1)*(height+GAP);
export function pageAt(top,height,count) {
  return Math.min(count,Math.max(1,Math.floor((top+height/3)/(height+GAP))+1));
}
// The pages on screen, and one more on each side.
export function near(top,view,height,count) {
  const first=Math.max(1,Math.floor(top/(height+GAP)));
  const last=Math.min(count,Math.floor((top+view)/(height+GAP))+2);
  return Array.from({length:Math.max(0,last-first+1)},(_,i)=>first+i);
}
export function readPage(text,count) {
  const page=/^\s*\d+\s*$/.test(text)?Number(text):NaN;
  return page>=1 ? Math.min(page,count) : null;
}
// Drawn at the sharpness of the screen, up to the limit above.
export const sharpness=(width,height,density)=>Math.min(density,Math.sqrt(PIXELS/(width*height)));
