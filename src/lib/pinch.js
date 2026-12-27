// Pinch zoom, only while a character sheet is open in the Android app. The rest of
// the app keeps its fixed size. Android also needs `zoomEnabled` in
// capacitor.config.json, or it ignores the pinch whatever the page allows.
const viewport=(initial,max)=>`width=device-width, initial-scale=${initial}, minimum-scale=1, maximum-scale=${max}`;
let open=false, turn=0;
const set=content=>{document.querySelector('meta[name=viewport]').content=content;};

// Returns the function that turns it off again, which also ends any zoom.
export function startPinch() {
  open=true; turn=0;
  set(viewport(1,4));
  return ()=>{open=false;set(viewport(1,1)+', user-scalable=no');};
}

// Back to the normal size. A page can't set the zoom, but Chrome returns to the
// initial scale whenever that changes, so it changes by an invisible amount.
// Lowering the maximum for a moment also ends the zoom, but then Chrome can
// ignore the next pinch.
export function endZoom() {
  if (open && window.visualViewport?.scale>1.001) set(viewport(turn++%2?1:1.0001,4));
}
