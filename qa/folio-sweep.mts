import { artworkInsetIssues } from './assert-artwork-insets';
import { describeLayout, inspectPlayfield } from './folio-layout';
/** Exercise the compiled iOS assets with an in-memory learner. No real network or test routes. */
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { getGameOrientation } from '../src/design/gameOrientation';

import { openFolio } from './folio-fixture';
const {env,mode,dir,base,page,errors,games,w,h,size:resizeView,close}=await openFolio();
const results:any[]=[];
try{
for(const g of games) {
  const number=g.path.split('/').slice(-2).join('-');
  if(env.ONLY&&!new RegExp(env.ONLY).test(g.key+' '+number))continue;
  if(!env.FULL&&g.key==='punctuation_panic'&&number!=='1-3')continue;
  const landscape=env.TURN?env.TURN==='wide':getGameOrientation(g.key).preferred==='landscape';
  const viewport=landscape?{width:h,height:w}:{width:w,height:h};
  await resizeView(viewport);
  const prefix=dir+'/'+number+'-'+g.key;
  errors.splice(0);
  try {
    if(page.url().startsWith(base))await page.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'))},g.path);
    else await page.goto(base+g.path,{waitUntil:'domcontentloaded'});
    const root=page.locator('.game-screen-layout[data-game="'+g.key+'"]');
    await root.waitFor();
    await page.waitForFunction(()=>document.documentElement.dataset.appTarget==='ios'&&getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity==='1');
    if(env.STYLE_TEST&&!await page.locator('#style-test').count()) {
      const css=(await readFile('src/folio/folio.css','utf8')).replace(/^@import[^;]*;|url\([^)]+\)/gm,part=>part.startsWith('@import')?'':'none');
      const style=await page.addStyleTag({content:css});
      await style.evaluate(s=>(s as HTMLElement).id='style-test');
    }
    await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(im=>im.decode().catch(()=>null)))});
    await page.waitForTimeout(180);
    if(mode!=='still'&&mode!=='before')await page.waitForFunction(()=>[...document.querySelectorAll<HTMLElement>('[data-folio]')].every(n=>!n.clientHeight||!n.clientWidth||n.dataset.realmReady==='true'||['offline','poster'].includes(n.dataset.backend??'')),null,{timeout:18000});
    await page.waitForTimeout(mode==='still'?150:550);
    const checks=await page.evaluate(inspectPlayfield);
    checks.violations.push(...await artworkInsetIssues(page));
    const trace=env.TRACE?await page.evaluate(describeLayout,env.TRACE):undefined;
    const info=await page.evaluate(()=>{
      const root=document.querySelector('.game-screen-layout')!;
      const canvas=root.querySelector<HTMLElement>('[data-folio]');
      const box=(e:Element)=>{const {x,y,width,height}=e.getBoundingClientRect();return [x,y,width,height].map(Math.round)};
      const visible=(e:Element)=>e.getBoundingClientRect().height>0&&e.getBoundingClientRect().width>0&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).display!=='none';
      const controls=[...root.querySelectorAll('button,input,textarea,[role="button"]')].filter(visible).map(e=>({label:(e.textContent||e.getAttribute('aria-label')||'').substring(0,70),name:e.className.toString().slice(0,54),box:box(e),over:[e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight],font:getComputedStyle(e).fontSize}));
      const art=[...root.querySelectorAll('img,canvas,.legend-action-hero,[class*="stage"],[class*="scene"],[class*="playfield"],[class*="apparatus"],[data-result],[data-phase],.game-screen-main,.game-screen-top,.game-screen-bottom')].filter(visible).map(e=>[e.className.toString().slice(0,78),box(e),e.getAttribute('src')?.split('/').at(-1)?.slice(0,40)]);
      const hud=document.querySelector('[data-testid="shared-top-hud"]')?.getBoundingClientRect(),dock=document.querySelector('[data-testid="shared-bottom-hud"]')?.getBoundingClientRect();
      const issues:string[]=[];
      if(!hud||!dock||hud.y< -1||hud.bottom>=dock.top||dock.bottom>innerHeight+1)issues.push('HUD boundary');
      if(document.documentElement.scrollHeight>innerHeight+1||document.documentElement.scrollWidth>innerWidth+1)issues.push('document overflow');
      return {stage:canvas&&box(canvas),backend:canvas?.dataset.backend,ready:canvas?.dataset.realmReady,parts:canvas?.dataset.parts,controls,art,issues};
    });
    if(!env.NO_CAPTURE)await page.screenshot({path:prefix+'.png'});
    results.push({...g,number,viewport,...info,...checks,trace,errors:[...errors]});
    console.log(number,g.key,info.backend??'static',info.issues.join(),checks.violations.length,checks.notes.length,errors.join());
  } catch(e){console.log(number,String(e).slice(0,400));results.push({...g,number,viewport,errors:[...errors,String(e)],issues:['failed']});await page.screenshot({path:prefix+'-failed.png'}).catch(()=>{});}
  await writeFile(dir+'/report.json',JSON.stringify(results,null,2));
}
assert.ok(results.length>0);
assert.ok(!results.some(r=>r.errors.length||r.issues.length),'Layout or runtime failures');
if(env.STRICT)assert.ok(!results.some(r=>r.violations?.length),'Control geometry or text clipping');
}finally{await close()}
