import {useLayoutEffect,useRef} from 'react';

type FrameProps={
  source:string; width:number; height:number;
  cap:number; capX:number; scale:number;
  onReady:(ready:boolean)=>void;
};

/** Pixel-aligned nine-slice in one drawing surface prevents fractional border-image seams. */
export default function CanvasFrame({source,width,height,cap,capX,scale,onReady}:FrameProps){
  const ref=useRef<HTMLCanvasElement>(null);
  useLayoutEffect(()=>{
    const canvas=ref.current;
    if(!canvas||!width||!height)return;
    const img=new Image();
    // WebKit can evict the canvas even while the frame is on screen. Hand
    // painting back to the CSS border until all nine slices are ready again.
    const fallback=()=>onReady(false);
    const paint=()=>{
      if(!img.complete||!img.naturalWidth)return;
      const ratio=Math.min(3,window.devicePixelRatio||1);
      const w=Math.max(1,Math.round(width*ratio)),h=Math.max(1,Math.round(height*ratio));
      if(canvas.width!==w)canvas.width=w;
      if(canvas.height!==h)canvas.height=h;
      const ctx=canvas.getContext('2d');
      if(!ctx||ctx.isContextLost?.())return fallback();
      ctx.imageSmoothingEnabled=true;
      ctx.imageSmoothingQuality='high';
      const sx=Math.round(capX),sy=Math.round(cap);
      const dx=Math.min(Math.floor(w/2),Math.round(capX*scale*ratio));
      const dy=Math.min(Math.floor(h/2),Math.round(cap*scale*ratio));
      const srcX=[0,sx,img.naturalWidth-sx],srcY=[0,sy,img.naturalHeight-sy];
      const srcW=[sx,img.naturalWidth-2*sx,sx],srcH=[sy,img.naturalHeight-2*sy,sy];
      const destX=[0,dx,w-dx],destY=[0,dy,h-dy];
      const destW=[dx,w-2*dx,dx],destH=[dy,h-2*dy,dy];
      ctx.clearRect(0,0,w,h);
      for(let y=0;y<3;y++)for(let x=0;x<3;x++){
        if(destW[x]>0&&destH[y]>0){
          ctx.drawImage(img,srcX[x],srcY[y],srcW[x],srcH[y],destX[x],destY[y],destW[x],destH[y]);
        }
      }
      onReady(!ctx.isContextLost?.());
    };
    canvas.addEventListener('contextlost',fallback);
    canvas.addEventListener('contextrestored',paint);
    img.onload=paint;
    img.onerror=fallback;
    img.src=source;
    return ()=>{
      canvas.removeEventListener('contextlost',fallback);
      canvas.removeEventListener('contextrestored',paint);
      img.onload=img.onerror=null;
    };
  },[source,width,height,cap,capX,scale,onReady]);

  // Release backing stores when leaving a game, even before the next GC.
  useLayoutEffect(()=>{
    const canvas=ref.current!;
    return ()=>{canvas.width=canvas.height=0;};
  },[]);
  return <canvas ref={ref} aria-hidden="true" style={{position:'absolute',inset:0,display:'block',width:'100%',height:'100%',pointerEvents:'none'}}/>;
}
