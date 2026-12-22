/** Probe compiled scenery independently of the scoring system and the touch UI. */
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {openFolio} from './folio-fixture';
import {inspectPlayfield} from './folio-layout';
import {TENSE_TIMELINE_ROUNDS} from '../src/systems/content/english/tenseTimeline';

const {mode,engine,dir,base,ctx,page,errors,w,h,size:resizeView,close}=await openFolio();
const entries:Record<string,unknown>[]=[];
const live=mode==='gl'||mode==='webgpu';
try {
  if(mode==='none')await page.addInitScript(()=>{
    Object.defineProperty(navigator,'gpu',{value:undefined});
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,name:string,...args:unknown[]){
      return name.includes('webgl')?null:Reflect.apply(get,this,[name,...args]);
    } as typeof get;
  });
  if(mode==='broken-asset')await ctx.route('**/*.glb',r=>r.abort());
  await resizeView({width:h,height:w});
  await page.goto(base+'/game/1/2',{waitUntil:'domcontentloaded'});
  const board=page.locator('.tense-raid');
  const clock=board.locator('[data-folio="tense_trials"]');
  const liveClock=board.locator('[data-folio="tense_trials"][data-realm-ready="true"]');
  await clock.waitFor();
  const id=await board.getAttribute('data-timeline-id');
  const round=TENSE_TIMELINE_ROUNDS.find(item=>item.id===id);
  assert.ok(round);
  const answer=page.getByRole('button',{name:round.forms[0],exact:true});
  const socket=page.getByRole('button',{name:new RegExp('^'+round.point+' socket','i')});
  const pulse=page.getByRole('button',{name:'Send pulse',exact:true});
  const record=async(moment:string,active=live)=>{
    if(active) await liveClock.waitFor({timeout:18000});
    await page.waitForTimeout(250);
    const info=await clock.evaluate(node=>{
      const el=node as HTMLElement,canvas=node.querySelector('canvas');
      const image=node.querySelector<HTMLImageElement>('.folio-relief');
      const poster=node.querySelector<HTMLElement>('.folio-poster')!;
      const bounds=el.getBoundingClientRect();
      return {key:el.dataset.folio,backend:el.dataset.backend,ready:el.dataset.realmReady,
        paused:el.dataset.realmPaused,scale:el.dataset.renderScale,
        limit:el.dataset.frameLimit, count:document.querySelectorAll('.folio canvas').length,
        visible:getComputedStyle(poster).visibility!=='hidden'&&Boolean(image?.complete&&image?.naturalWidth),
        dimensions:[bounds.width,bounds.height],buffer:[canvas?.width,canvas?.height]};
    });
    const fit=await page.evaluate(inspectPlayfield);
    entries.push({number:moment, ...info,...fit,errors:[...errors]});
    await page.screenshot({path:dir+'/'+moment+'.png'});
    console.log(moment,JSON.stringify(info),fit.violations);
    assert.equal(await board.getAttribute('data-timeline-id'),id);
    assert.equal(info.count,active?1:0);
    if(active){
      assert.ok(info.ready==='true' && info.buffer.every(x=>x&&x>10));
      assert.ok(!info.visible);
    } else assert.ok(info.visible,'Fallback illustration must be loaded and visible');
    assert.deepEqual(fit.violations,[]);
    assert.deepEqual(errors,[]);
  };
  await clock.locator('img.folio-relief').evaluate(el=>(el as HTMLImageElement).decode());
  if(!live&&mode!=='still')await board.locator('[data-backend="offline"]').waitFor();
  await record('launch');
  if(live && mode==='webgpu')assert.equal(await clock.getAttribute('data-backend'),'webgpu');
  if(live && mode==='gl')assert.equal(await clock.getAttribute('data-backend'),'webgl2');
  assert.ok(await pulse.isDisabled());
  await answer.tap();
  await socket.tap();
  assert.ok(await pulse.isEnabled());
  await resizeView({width:w,height:h});
  await record('upright');
  assert.ok(await pulse.isEnabled());
  if(live){
    // Exercise the same pause flags set by the native visibility bridge.
    await page.evaluate(()=>{document.documentElement.dataset.nativePaused='true';});
    await page.waitForFunction(()=>document.querySelector('[data-folio]')?.getAttribute('data-realm-paused')==='true');
    await page.waitForTimeout(200);
    await page.evaluate(()=>{delete document.documentElement.dataset.nativePaused;});
    await page.waitForFunction(()=>document.querySelector('[data-folio]')?.getAttribute('data-realm-paused')==='false');
    await record('foreground');
    await page.emulateMedia({reducedMotion:'reduce'});
    await clock.locator('canvas').waitFor({state:'detached'});
    await record('reduce',false);
    assert.ok(await pulse.isEnabled());
    await page.emulateMedia({reducedMotion:'no-preference'});
    await record('reactivate');
    if(mode==='gl' && engine==='chromium'){
      const existing=await clock.locator('canvas').elementHandle();
      assert.ok(existing);
      const lost=await existing.evaluate(el=>{
        const ext=(el as HTMLCanvasElement).getContext('webgl2')?.getExtension('WEBGL_lose_context');
        ext?.loseContext();
        return Boolean(ext);
      });
      assert.ok(lost);
      await page.waitForFunction(el=>!el.isConnected,existing);
      await record('restored');
    }
  }
  await resizeView({width:h,height:w});
  await record('sideways');
  assert.ok(await pulse.isEnabled());
  await pulse.tap();
  await page.locator('.tense-raid[data-phase="powered"]').waitFor();
  await record('powered');
  const navigate=async (path:string)=>page.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'));},path);
  for(const path of ['/game/5/1','/game/3/2','/game/1/5','/game/4/4','/game/1/1']){
    await navigate(path);
    await page.waitForTimeout(180);
  }
  await resizeView({width:w,height:h});
  await page.locator('[data-folio="grammar_gauntlet"]').waitFor();
  if(live)await page.locator('[data-folio="grammar_gauntlet"][data-realm-ready="true"]').waitFor({timeout:18000});
  else await page.locator('[data-folio="grammar_gauntlet"] .folio-relief').evaluate(el=>(el as HTMLImageElement).decode());
  await page.waitForTimeout(600);
  assert.equal(await page.locator('.folio canvas').count(),live?1:0);
  assert.deepEqual(errors,[]);
  console.log('PASS',mode,engine,'rotation, fallback, state and rapid handoff');
} finally{
  await writeFile(dir+'/report.json',JSON.stringify(entries,null,2));
  await close();
}
