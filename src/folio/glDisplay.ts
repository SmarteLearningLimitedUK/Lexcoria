/** WebKit can report a valid drawing buffer while its attached WebGL
 * layer remains invisible after a screen transition. A fresh front canvas
 * presents that same frame. No synchronous readPixels or image encoding. */
export function needsGlDisplay(){
  return navigator.vendor==='Apple Computer, Inc.';
}

export function glDisplay(source:HTMLCanvasElement,display=document.createElement('canvas')){
  const paint=display.getContext('2d');
  if(!paint)throw new Error('Canvas presentation unavailable');
  return {
    source,display,
    present(){
      if(display.width!==source.width)display.width=source.width;
      if(display.height!==source.height)display.height=source.height;
      // Changes of backing size reset the compositing operation. Copy also
      // clears transparent pixels left by the preceding pose.
      paint.globalCompositeOperation='copy';
      paint.drawImage(source,0,0);
    },
  };
}
