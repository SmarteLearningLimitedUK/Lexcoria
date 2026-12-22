/** Track the actual presentation layer from mount, before the first tap. */
import {openFolio} from './folio-fixture';
import {getGameOrientation} from '../src/design/gameOrientation';
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {env}=process;
Object.assign(env,{SIZE:'pad',RENDER:'webgpu',SAFE:'1'});
const {dir,base,page,games,size,engine,errors,close}=await openFolio();
const {hash}=JSON.parse(await readFile(env.FOLIO_OUTPUT+'/assets.json','utf8'));
const launches:any[]=[];
const write=async()=>writeFile(dir+'/entrance.json',JSON.stringify({engine,hash,launches,errors},null,2));
await page.addInitScript(()=>{
  const frames:any[]=[];
  (window as any).testFrames=frames;
  let finished=false;
  function draw(){
    const frame=document.querySelector<HTMLElement>('[data-presentation-screen-frame][data-measured-scene]');
    if(frame){
      const comp=getComputedStyle(frame), matrix=new DOMMatrix(comp.transform==='none'?undefined:comp.transform);
      const bricks=Array.from(frame.querySelectorAll<HTMLButtonElement>('button.grammar-wall-brick, button.lexcoria-word-stone')).map(b=>b.getBoundingClientRect().height).filter(h=>h>1);
      frames.push({alpha:Number(comp.opacity),sx:matrix.a,sy:matrix.d,brick:bricks.length?Math.min(...bricks):null});
      if(frames.length>=48||frames.length>12&&Number(comp.opacity)===1&&frame.querySelector('.game-screen-main'))finished=true;
    }
    if(!finished)requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
});
try{
  for(const {path,key} of games){
    if(env.INCLUDE && !new RegExp(env.INCLUDE).test(key))continue;
    const wide=getGameOrientation(key).preferred==='landscape';
    await size(wide?{width:1024,height:768}:{width:768,height:1024});
    await page.goto(base+path,{waitUntil:'domcontentloaded'});
    await page.locator('.game-screen-layout[data-game="'+key+'"]').waitFor();
    await page.waitForFunction(()=>(window as any).testFrames.length>=13);
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-presentation-screen-frame][data-measured-scene]')!).opacity==='1');
    const frames=await page.evaluate(()=>(window as any).testFrames);
    const minScale=Math.min(...frames.flatMap((f:any)=>[f.sx,f.sy]));
    const shift=Math.max(...frames.map((f:any)=>Math.max(Math.abs(f.sx-1),Math.abs(f.sy-1))));
    const brick=frames.filter((f:any)=>f.brick!==null).map((f:any)=>f.brick);
    console.log(path,key,frames.length,minScale,brick.length?Math.min(...brick):'-');
    launches.push({path,key,wide,minScale,shift,frames});
    await write();
  }
  assert.deepEqual(errors,[]);
  assert.ok(launches.length&&launches.every(t=>t.shift<.0001));
  const wall=launches.find(t=>t.key==='grammar_gauntlet');
  if(wall){
    const bricks=wall.frames.map((f:any)=>f.brick).filter((b:any)=>b!==null);
    assert.ok(bricks.length&&Math.min(...bricks)>=47.5);
  }
}finally{
  await write();
  await close();
}
