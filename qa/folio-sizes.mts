/** Also inspect the orientations outside the usual launch matrix, on a single live document. */
import {openFolio} from './folio-fixture';
import {inspectPlayfield} from './folio-layout';
import {getGameOrientation} from '../src/design/gameOrientation';
import {readFile,writeFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const eng=process.env.ENGINE??'chromium';
Object.assign(process.env,{DEST:'qa-artifacts/folio/two-'+(process.env.TAG??'full')+'-'+eng,RENDER:process.env.RENDER||'still',SAFE:'1',SIZE:'island',SCALE:'1'});
const {dir,base,ctx,page,games,close,errors,bundle,engine}=await openFolio();
const hasher=createHash('sha256');
const files=(await readdir(bundle,{recursive:true,withFileTypes:true})).filter(f=>f.isFile()).map(f=>join(f.parentPath,f.name)).sort();
for (const file of files)hasher.update(file.slice(bundle.length+1).replaceAll('\\','/')).update('\0').update(createHash('sha256').update(await readFile(file)).digest());
const hash=hasher.digest('hex');
const cdp=engine==='chromium'?await ctx.newCDPSession(page):null;
const just=process.env.INCLUDE||'';
const entries=games.filter(g=>new RegExp(just).test(g.key));
const records:any[]=[];
const profiles=[[320,568,0,0],[375,667,0,0],[375,812,50,34],[390,844,47,34],[393,852,59,34],[430,932,59,34],[768,1024,24,20],[1024,1366,24,20]];
const raw=async(name:string)=>writeFile(dir+'/'+name+'.json',JSON.stringify({hash,engine,records,errors},null,2)+'\n');
// Apply insets separately after the viewport changes. UIKit can report them
// on different frames even when the width and height have already settled.
async function hudError(){
 return page.evaluate(()=>{
   const viewport=document.querySelector<HTMLElement>('.app-viewport')!;
   const rect=viewport.getBoundingClientRect(),ratio=rect.height/viewport.clientHeight;
   const hud=viewport.querySelector('[data-testid="shared-top-hud"]')?.getBoundingClientRect();
   const dock=viewport.querySelector('[data-testid="shared-bottom-hud"]')?.getBoundingClientRect();
   const css=getComputedStyle(viewport);
   const read=(key:string)=>parseFloat(css.getPropertyValue('--shared-shell-'+key));
   return Math.max(Math.abs(read('top')-(hud?(hud.bottom-rect.top)/ratio+8:0)),Math.abs(read('bottom')-(dock?(rect.bottom-dock.top)/ratio+8:0)));
 });
}
const giveTime=async()=>{
 await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))));
 await page.waitForTimeout(88);
};
try{
 for(const {path,key} of entries){
  if(!records.length){
    await page.goto(base+path,{waitUntil:'domcontentloaded'});
  }else await page.evaluate(path=>{history.pushState({},'',path);window.dispatchEvent(new PopStateEvent('popstate'))},path);
  await page.locator('.game-screen-layout[data-game="'+key+'"]').waitFor({timeout:20000});
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity==='1');
  await page.evaluate(()=>document.fonts.ready);
  await giveTime();
  const preferred=getGameOrientation(key).preferred==='landscape';
  let k=0;
  for(const [w,h,a,b] of profiles)for(const turn of [preferred,!preferred]){
    const width=turn?h:w,height=turn?w:h;
    const insets=turn&&w<700?{top:0,bottom:b?21:0,left:a,right:a}:{top:a,bottom:b,left:0,right:0};
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    if(cdp)await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets});
    else await page.evaluate(obj=>Object.entries(obj).forEach(([side,value])=>document.documentElement.style.setProperty('--qa-safe-'+side,value+'px','important')),insets);
    await giveTime();
    let fit=await page.evaluate(inspectPlayfield);
    let delayed=false;
    if(fit.violations.length||fit.notes.length){
      await page.waitForTimeout(350);
      delayed=true;
      fit=await page.evaluate(inspectPlayfield);
    }
    if(fit.notes.length||fit.violations.length){
      console.log(key,width,height,fit.notes.join(' '),fit.violations.join(' '));
      k++;
      if(k<=3||fit.violations.length)await page.screenshot({path:dir+'/'+path.split('/').slice(2).join('-')+'-'+width+'x'+height+'.png'});
    }
    const gapError=await hudError();
    if(!(gapError<1))console.log('HUD drift',key,width,height,gapError);
    records.push({path,key,width,height,insets,preferred:preferred===turn,delayed,gapError,...fit});
    assert.deepEqual(errors,[]);
  }
  await raw('checks');
  console.log(eng,path,records.length,'flags',k);
 }
 assert.equal(records.length,entries.length*profiles.length*2);
 assert.ok(!records.some(r=>r.violations.length||r.notes.length||!(r.gapError<1)));
}finally{
 await raw('checks');await close();
}
