/** Confirm high-density 3D sizing and motion changes without resizing any HUD controls. */
import {openFolio} from './folio-fixture';
import {inspectPlayfield} from './folio-layout';
import {getGameOrientation} from '../src/design/gameOrientation';
import {readFile,writeFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const engineName=process.env.ENGINE??'chromium';
Object.assign(process.env,{DEST:'qa-artifacts/folio/density-'+engineName,RENDER:'webgpu',SAFE:'1',SIZE:'island',SCALE:'3'});
const {dir,base,page,games,w,h,close,errors,bundle,size,engine}=await openFolio();
const hasher=createHash('sha256');
const files=(await readdir(bundle,{recursive:true,withFileTypes:true})).filter(f=>f.isFile()).map(f=>join(f.parentPath,f.name)).sort();
for (const file of files)hasher.update(file.slice(bundle.length+1).replaceAll('\\','/')).update('\0').update(createHash('sha256').update(await readFile(file)).digest());
const hash=hasher.digest('hex');
const entries=games.filter((g,i)=>games.findIndex(a=>g.key===a.key)===i);
assert.equal(entries.length,23);
const records:any[]=[];
const wait=async()=>page.evaluate(()=>new Promise<void>(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok())))));
try{
 for(const entry of entries){
  const {path,key}=entry;
  const wide=getGameOrientation(key).preferred==='landscape';
  const preferred=wide?{width:h,height:w}:{width:w,height:h};
  const turned={width:preferred.height,height:preferred.width};
  await size(preferred);
  if(!records.length)await page.goto(base+path,{waitUntil:'domcontentloaded'});
  else await page.evaluate(path=>{history.pushState({},'',path);window.dispatchEvent(new PopStateEvent('popstate'))},path);
  await page.locator('.game-screen-layout[data-game="'+key+'"]').waitFor({timeout:20000});
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity==='1');
  await page.evaluate(()=>document.fonts.ready);
  const frame=async(phase:string)=>{
    const still=phase==='reduced';
    await page.waitForTimeout(288);
    await wait();
    await page.waitForFunction(still=>{
      const scene=document.querySelector<HTMLElement>('[data-folio]');
      // The compositor explicitly yields its strip when the remaining
      // height cannot contain a model. The static scenery stays behind
      // the answers. A missing surface with available room is a failure.
      if(!scene)return document.querySelector<HTMLElement>('.game-screen-main')?.style.getPropertyValue('--arena-height')==='0px';
      const visible=scene.clientHeight>=42&&scene.clientWidth>=44;
      const canvas=scene.querySelector('canvas');
      if(still)return scene.dataset.still==='true'&&!canvas;
      if(!visible)return !canvas;
      return (scene.dataset.realmReady==='true'&&canvas!=null)||scene.dataset.backend==='offline';
    },still,{timeout:22000});
    await wait();
    // Re-enabling motion starts the existing staggered entrance. Check
    // clipping while it runs and compare the final control rectangles only
    // when the finite entrance animations have reached their resting size.
    const entering=await page.evaluate(inspectPlayfield);
    assert.deepEqual(entering.violations,[],key+' '+phase+' entrance');
    assert.deepEqual(entering.notes,[],key+' '+phase+' entrance');
    const arriving=await page.evaluate(async()=>{
      const moves=document.getAnimations().filter(anim=>anim instanceof CSSAnimation
        && anim.animationName==='lexcoria-choice-arrive'&&anim.playState==='running');
      await Promise.all(moves.map(anim=>anim.finished));
      return moves.length;
    });
    const frame=await page.evaluate(()=>{
      const s=document.querySelector<HTMLElement>('[data-folio]');
      const c=s?.querySelector<HTMLCanvasElement>('canvas');
      const buttons=Array.from(document.querySelectorAll<HTMLElement>('.game-screen-layout button')).map(b=>b.getBoundingClientRect()).filter(r=>r.width&&r.height);
      const box=s?.getBoundingClientRect();
      const reserved=document.querySelector<HTMLElement>('.game-screen-main')?.style.getPropertyValue('--arena-height');
      return {w:innerWidth,h:innerHeight,dpr:devicePixelRatio,scene:s?.dataset.folio,kind:s?.dataset.setting,reserved,backend:c?s.dataset.backend:s?'poster':'background',active:document.querySelectorAll('.folio canvas').length,
        sceneSize:[s?.clientWidth??0,s?.clientHeight??0],buffer:[c?.width??0,c?.height??0],pixels:c?c.width*c.height:0,
        fit:c?Math.max(Math.abs(box.width-c.getBoundingClientRect().width),Math.abs(box.height-c.getBoundingClientRect().height)):0,
        controls:buttons.map(b=>[b.x,b.y,b.width,b.height].map(n=>Math.round(n*100)/100))};
    });
    const layout=await page.evaluate(inspectPlayfield);
    const {controls,...size}=frame;
    records.push({path,key,phase,arriving,...size,buttons:controls.length,...layout});
    const info=key+' '+phase;
    assert.deepEqual(layout.violations,[],info);
    assert.deepEqual(layout.notes,[],info);
    assert.equal(frame.dpr,3,info);
    if(frame.backend==='background'){
      assert.equal(frame.reserved,'0px',info);
      assert.ok(controls.length>0&&phase!=='preferred',info);
      assert.ok(['text_detective','spellbound_forge'].includes(key),info);
    }else assert.equal(frame.scene,key==='author_intent_arena'?'greeting':key,info);
    assert.equal(frame.active,!still&&frame.sceneSize[0]>=44&&frame.sceneSize[1]>=42?1:0,info);
    assert.ok(frame.fit<2,info+' fit '+frame.fit);
    if(frame.active){
      assert.equal(frame.backend,engine==='chromium'?'webgpu':'webgl2',info);
      const limit=frame.kind==='greeting'?440000:460000;
      assert.ok(frame.pixels>0&&frame.pixels<=limit+(frame.buffer[0]+frame.buffer[1]+2)/2,info+' '+frame.pixels);
      assert.ok(frame.buffer.every((v,i)=>v<=2.5*frame.sceneSize[i]+0.5),info);
    }
    assert.deepEqual(errors,[],info);
    return controls;
  };
  await frame('preferred');
  await size(turned);
  const baseButtons=await frame('rotated');
  await page.emulateMedia({reducedMotion:'reduce'});
  const quietButtons=await frame('reduced');
  await page.emulateMedia({reducedMotion:'no-preference'});
  const liveButtons=await frame('restored');
  const largest=(buttons:number[][])=>buttons.length===baseButtons.length?Math.max(0,...buttons.map((v,i)=>Math.max(...v.map((p,j)=>Math.abs(p-baseButtons[i][j]))))):Infinity;
  const movement=Math.max(largest(quietButtons),largest(liveButtons));
  records.at(-1).motionChangeButtonDrift=movement;
  console.log(engine,key,records.length,'buttons',baseButtons.length,'drift',movement);
  if(movement>1){
    console.log(JSON.stringify({baseButtons,quietButtons,liveButtons}));
    throw Error('Button layout changed '+key);
  }
 }
 assert.equal(records.length,92);
}finally{
 await writeFile(dir+'/measurements.json',JSON.stringify({engine,hash,records,errors},null,2)+'\n');
 await close();
}
