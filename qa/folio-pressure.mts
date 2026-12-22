/** Measure real :active styles independently of the game's tap effects.
 * Capture events above React so each eligible button can be held on one screen.
 * Actual touch submissions, undo, drags and repeated taps are tested separately.
 */
import {openFolio} from './folio-fixture';
import {getGameOrientation} from '../src/design/gameOrientation';
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const {env}=process;
Object.assign(env,{SIZE:'small',RENDER:env.RENDER||'still',SAFE:'0'});
const {dir,base,page,games,size,engine,errors,close}=await openFolio();
const {hash}=JSON.parse(await readFile(env.FOLIO_OUTPUT+'/assets.json','utf8'));
const tests:any[]=[];
const controls=page.locator('.screen-gameplay button:not(:disabled)');
const write=async()=>writeFile(dir+'/pressure.json',JSON.stringify({engine,hash,tests,errors},null,2));
await page.addInitScript(()=>{
  for(const name of ['mousedown','pointerdown','pointerup','mouseup','click','auxclick','dblclick']) {
    window.addEventListener(name,event=>{
      if(name==='mousedown') (window as any).testPress=(event.target as Element).closest('button');
      event.stopImmediatePropagation();
      if(name==='click')event.preventDefault();
    },{capture:true});
  }
});
try{
  for(const {path,key} of games){
    if(env.INCLUDE && !new RegExp(env.INCLUDE).test(key))continue;
    const wide=getGameOrientation(key).preferred==='landscape';
    const both=!!env.BOTH;
    for(const turn of (both?[wide,!wide]:[wide])){
      await size(turn?{width:568,height:320}:{width:320,height:568});
      if(!tests.length)await page.goto(base+path,{waitUntil:'domcontentloaded'});
      else await page.evaluate(route=>{history.pushState({},'',route);dispatchEvent(new PopStateEvent('popstate'));},path);
      await page.locator('.game-screen-layout[data-game="'+key+'"]').waitFor();
      await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity==='1');
      await page.evaluate(()=>document.fonts.ready);
      await page.waitForTimeout(360);
      const eligible=await controls.evaluateAll(nodes=>nodes.flatMap((el,i)=>{
        const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
        if(!el.contains(document.elementFromPoint(x,y))||el.getAttribute('aria-hidden')==='true'||!r.width||!r.height)return [];
        const dock=el.closest('[data-testid="shared-bottom-hud"]')!==null;
        return [{i,x,y,w:r.width,h:r.height,dock,label:(el.getAttribute('aria-label')||el.textContent||'').trim().slice(0,60),class:el.className.slice(0,80)}];
      }));
      const entry={path,key,wide:turn,presses:[] as any[]};
      for(const m of eligible){
        if(m.dock && tests.some(t=>t.wide===turn))continue;
        await page.mouse.move(m.x,m.y);
        await page.evaluate(()=>{(window as any).testPress=null;});
        await page.mouse.down();
        try {
          await page.waitForTimeout(182);
          const active=await controls.nth(m.i).evaluate(el=>{
            const r=el.getBoundingClientRect();
            return {width:r.width,height:r.height,held:el.matches(':active'),target:(window as any).testPress===el,dx:r.x+r.width/2,dy:r.y+r.height/2,transform:getComputedStyle(el).transform};
          });
          const shift=Math.max(Math.abs(active.dx-m.x),Math.abs(active.dy-m.y));
          const size=Math.min(m.w,m.h,active.width,active.height);
          // WebKit can remove :active while a nested selectable text node
          // still owns the press. Require the actual hit on that same button.
          const bad=!active.target||size<43.95||shift>1;
          if(bad)console.log('CHECK',key,turn,m.class.split(' ')[0],m.label.slice(0,16),active.held,size.toFixed(2),shift.toFixed(2),active.transform);
          if(!active.held)console.log('State',path,turn,m.label.slice(0,24),'event',active.target);
          entry.presses.push({...m,...active,shift,size,bad});
        }finally{await page.mouse.up();}
      }
      tests.push(entry);
      await write();
      console.log('Measured',path,turn?'wide':'tall',entry.presses.length);
    }
  }
  assert.deepEqual(errors,[]);
  assert.ok(tests.length && tests.every(t=>t.presses.length));
  assert.ok(!tests.some(t=>t.presses.some((p:any)=>p.bad)));
}finally{
  await write();
  await close();
}
