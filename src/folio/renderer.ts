import {UnsignedByteType,WebGPURenderer} from 'three/webgpu';
import {glDisplay,needsGlDisplay} from './glDisplay';
import {sceneryBudget} from './frameBudget';
import {bindOrbit} from './orbit';
import type {Signals,View} from './direction';
import {makeScene,type SceneRig} from './directionScene';

/** One live renderer. Each WebKit GL view gets a fresh display surface
 * while the backing renderer is reused across adjacent scenes.
 * The game shell always exists independently, including during device loss. */
let shared:WebGPURenderer|undefined;
let live:{release:()=>void;lost:(device:WebGPURenderer)=>void}|undefined;
let retirement:number|undefined;
let foregroundFallback:MutationObserver|undefined;

function preferWebGLUntilBackground(){
  if(foregroundFallback)return;
  // LearningSupportRuntime combines document visibility and native app
  // backgrounding here, even while no scene is mounted during recovery.
  const root=document.documentElement;
  foregroundFallback=new MutationObserver(()=>{
    if(root.dataset.ambientPaused!=='true'&&root.dataset.nativePaused!=='true')return;
    foregroundFallback?.disconnect();
    foregroundFallback=undefined;
  });
  foregroundFallback.observe(root,{attributes:true,attributeFilter:['data-ambient-paused','data-native-paused']});
}

function discard(renderer:WebGPURenderer|undefined){
  if(!renderer||renderer!==shared)return;
  shared=undefined;
  // Three owns a separate animation frame loop, even when our paint loop
  // is stopped. dispose() also waits for any pending init() to finish.
  void renderer.dispose().catch(error=>{
    if(import.meta.env.DEV)console.warn('Scenery disposal interrupted',error);
  });
}
function connect(){
  // WebGPURenderer selects WebGL2 when a WebGPU adapter cannot be acquired.
  const renderer=new WebGPURenderer({
    alpha:true, antialias:true, samples:4, outputBufferType:UnsignedByteType,
    powerPreference:'low-power',forceWebGL:Boolean(foregroundFallback)||!('gpu' in navigator&&navigator.gpu),
  });
  renderer.setClearColor(0,0);
  renderer.onDeviceLost=info=>{
    if(renderer!==shared||info.reason==='destroyed')return;
    live?.lost(renderer);
    discard(renderer); // Loss can also arrive between scenes or during init.
  };
  return renderer;
}
function retire(){
  window.clearTimeout(retirement);
  retirement=window.setTimeout(()=>{
    if(!live)discard(shared);
  },9000);
}

export function mount(node:HTMLElement,view:View,signals:{current:Signals},recover?:()=>void){
  live?.release();
  window.clearTimeout(retirement);
  const controller=new AbortController();
  const orbit=bindOrbit(node,controller.signal);
  let renderer:WebGPURenderer|undefined;
  let layer:ReturnType<typeof glDisplay>|undefined;
  let rig:SceneRig|undefined;
  let handle=0,width=0,height=0;
  let disposed=false,ready=false,last=-1,time=0;
  let aimX=0,aimY=0;
  const budget=sceneryBudget();
  let easing=false,offscreen=false;
  const html=document.documentElement;
  node.dataset.backend='loading';
  delete node.dataset.frameLimit;
  delete node.dataset.renderScale;

  function hidden(){
    return signals.current.pause||offscreen||document.hidden||html.dataset.nativePaused==='true'||html.dataset.ambientPaused==='true'||
      html.dataset.parentOverlay==='true'||!width||!height||!node.isConnected;
  }
  function sync(){
    if(disposed)return;
    const paused=hidden();
    node.dataset.realmPaused=String(paused);
    if(paused){
      cancelAnimationFrame(handle);
      handle=0;
      last=-1;
      budget.reset();
    }else if(renderer&&rig&&!handle)handle=requestAnimationFrame(paint);
  }
  function resize(){
    if(disposed)return;
    width=node.clientWidth;height=node.clientHeight;
    if(renderer&&rig&&width&&height){
      // Give the map more resolution. The overlaid HUD stays at native density.
      const pixels=view.kind==='island'?890000:view.kind==='greeting'?440000:460000;
      // Supersample the miniature in the picker. Its fine gold rails and
      // spires otherwise shimmer at the very small display size.
      const picker=view.kind==='island'&&height<180;
      const smallSet=view.kind==='game'&&height<180;
      const density=picker?2.5:Math.max(smallSet?1.45:1,window.devicePixelRatio||1);
      // Apply the scale after capping by DPR. A viewport below the pixel
      // budget still needs to shed work if it is already missing frames.
      const ratio=Math.min(density,picker||smallSet?2.5:2,Math.sqrt(pixels/(width*height)))*Math.sqrt(budget.area);
      node.dataset.renderScale=budget.area.toFixed(2);
      try{
        renderer.setSize(Math.max(1,Math.round(width*ratio)),Math.max(1,Math.round(height*ratio)),false);
        rig.resize(width,height);
      }catch(error){
        if(import.meta.env.DEV)console.warn('Scenery resize interrupted',error);
        lost();return;
      }
    }
    sync();
  }
  function paint(now:number){
    handle=0;
    if(!renderer||!rig||disposed||hidden())return;
    const interval=last<0?0:now-last;
    if(last>=0&&interval<1000/budget.rate-1.1){
      handle=requestAnimationFrame(paint);return;
    }
    const dt=Math.min(.085,Math.max(0,interval/1000));
    last=now;time+=dt;
    if(easing){aimX*=Math.exp(-dt*2.7);aimY*=Math.exp(-dt*2.7);}
    try{
      rig.render(time,dt,signals.current,aimX,aimY,orbit(dt));
      renderer.render(rig.scene,rig.cam);
      layer?.present();
      if(!ready){
        ready=true;
        node.dataset.parts=rig.parts.join(',');
        node.dataset.backend='isWebGPUBackend' in renderer.backend?'webgpu':'webgl2';
        node.dataset.realmReady='true';
      }
    }catch(error){
      if(import.meta.env.DEV)console.warn('Scenery interrupted',error);
      lost(renderer);return;
    }
    const previousArea=budget.area;
    if(budget.sample(interval)){
      node.dataset.frameLimit=String(budget.rate);
      if(previousArea!==budget.area){
        resize();
        return;
      }
    }
    handle=requestAnimationFrame(paint);
  }
  function aim(e:PointerEvent){
    if(disposed||hidden()||!e.isPrimary)return;
    const bounds=node.getBoundingClientRect();
    aimX=Math.max(-1,Math.min(1,2*(e.clientX-bounds.left)/bounds.width-1));
    aimY=Math.max(-1,Math.min(1,2*(e.clientY-bounds.top)/bounds.height-1));
    easing=false;
  }
  function settle(){easing=true;}
  // Resize the backing texture outside the browser's observation cycle.
  let resizeFrame=0;
  const size=new ResizeObserver(()=>{
    if(!disposed&&!resizeFrame)resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;resize()});
  });
  const watch=new MutationObserver(sync);
  // Island previews and the portrait in the profile can scroll completely
  // outside their panels without the app itself going into the background.
  const visibility=new IntersectionObserver(entries=>{
    const latest=entries.at(-1);
    if(latest){offscreen=!latest.isIntersecting;sync();}
  });
  function release(){
    if(disposed)return;
    disposed=true;
    controller.abort();
    if(live?.release===release)live=undefined;
    cancelAnimationFrame(handle);
    cancelAnimationFrame(resizeFrame);
    size.disconnect();watch.disconnect();visibility.disconnect();
    window.removeEventListener('pointerdown',aim);
    window.removeEventListener('pointermove',aim);
    window.removeEventListener('pointerup',settle);
    window.removeEventListener('pointercancel',settle);
    window.removeEventListener('pagehide',settle);
    document.removeEventListener('visibilitychange',sync);
    const front=layer?.display??renderer?.domElement;
    if(front?.parentElement===node)front.remove();
    try{rig?.dispose();}
    catch(error){if(import.meta.env.DEV)console.warn('Scenery cleanup interrupted',error);}
    rig=undefined;
    // The WebKit renderer's GL canvas was never attached to a screen.
    // Preserve that context, retiring only the display we just removed.
    // Other GL renderers use their directly attached surface as before.
    if(!layer&&renderer&&!('isWebGPUBackend' in renderer.backend))discard(renderer);
    renderer=undefined;
    layer=undefined;
    delete node.dataset.realmReady;
    delete node.dataset.parts;
    delete node.dataset.backend;
    delete node.dataset.realmPaused;
    delete node.dataset.frameLimit;
    retire();
  }
  function lost(device?:WebGPURenderer){
    if(disposed)return;
    const engine=device??renderer;
    // An adapter can advertise WebGPU but fail device creation or first draw.
    // Only hardware failures justify retrying a fresh backend. Missing art stays
    // on its still, with the same controls and answer state.
    const switchToGl=Boolean(device&&'isWebGPUBackend' in device.backend&&!foregroundFallback&&!hidden());
    if(switchToGl)preferWebGLUntilBackground();
    release();
    discard(engine);
    node.dataset.backend=switchToGl?'retrying':'offline';
    if(ready||switchToGl)recover?.();
  }
  live={release,lost};
  size.observe(node);
  visibility.observe(node);
  watch.observe(html,{attributes:true,attributeFilter:['data-ambient-paused','data-parent-overlay','data-native-paused']});
  window.addEventListener('pointerdown',aim,{passive:true});
  window.addEventListener('pointermove',aim,{passive:true});
  window.addEventListener('pointerup',settle,{passive:true});
  window.addEventListener('pointercancel',settle,{passive:true});
  window.addEventListener('pagehide',settle);
  document.addEventListener('visibilitychange',sync);
  async function initialise(){
    let engine:WebGPURenderer|undefined;
    try{
      // Publish ownership before awaiting Three's shared init promise.
      // A retired initialization must never replace its successor.
      engine=shared??=connect();
      await engine.init();
      if(disposed)return;
      const next=await makeScene(view,node,controller.signal);
      if(disposed){next?.dispose();return;}
      if(!next){lost();return;}
      renderer=engine;
      rig=next;
      if(needsGlDisplay()&&!('isWebGPUBackend' in engine.backend))layer=glDisplay(engine.domElement);
      node.appendChild(layer?.display??engine.domElement);
      resize();
    }catch(error){
      if(import.meta.env.DEV&&!disposed)console.warn('Scenery unavailable',error);
      if(disposed)return;
      lost(engine&&!engine.initialized?engine:undefined);
    }
  }
  resize();
  void initialise();
  return {sync,release};
}
