/** Run against the built iOS bundle. Keep sign-in, microphone and billing external to this check. */
import { openFolio } from './folio-fixture';
import { describeLayout, inspectPlayfield } from './folio-layout';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
const {env,mode,base,dir,w,h,page,errors,size:resizeView,close}=await openFolio();
const records:any[]=[];
const wide=env.TURN==='wide';
await resizeView(wide?{width:h,height:w}:{width:w,height:h});
const go=async(path:string)=>{
  if (page.url().startsWith(base) && path!=='/') {
    await page.evaluate(p=>{history.pushState({},'',p);dispatchEvent(new PopStateEvent('popstate'))},path);
    await page.waitForTimeout(340);
  } else {
    if(page.url().startsWith(base))await page.waitForLoadState('networkidle');
    await page.goto(base+path,{waitUntil:'domcontentloaded'});
  }
  await page.waitForFunction(()=>document.documentElement.dataset.appTarget==='ios'&&document.body.innerText.length>3,null,{timeout:20000});
};
const capture=async(key:string,extra=0)=>{
  await page.waitForTimeout(550+extra);
  await page.waitForFunction(()=>document.fonts.status==='loaded'&&Array.from(document.images)
    .every(i=>i.loading==='lazy'||i.complete),null,{timeout:16000});
  await page.evaluate(async()=>{
    let timer=0;
    try {
      await Promise.race([
        Promise.all([...document.images].filter(i=>i.loading!=='lazy').map(i=>i.decode().catch(()=>0))),
        new Promise<never>((_,reject)=>{timer=window.setTimeout(()=>reject(Error('Artwork decode stalled')),10000)}),
      ]);
    } finally {window.clearTimeout(timer)}
  });
  if (mode!=='still') await page.waitForFunction(()=>[...document.querySelectorAll<HTMLElement>('[data-folio]')].every(n=>!n.clientHeight||!n.clientWidth||n.dataset.realmReady==='true'||['offline','poster'].includes(n.dataset.backend??'')),null,{timeout:16000});
  const result={key,number:key, path:new URL(page.url()).pathname,
    ...await page.evaluate(inspectPlayfield),
    trace:env.TRACE?await page.evaluate(describeLayout,env.TRACE):undefined,
    content:await page.evaluate(()=>document.body.innerText.slice(0,360)),
    images:await page.evaluate(()=>[...document.images].filter(im=>im.offsetWidth&&im.src&&!im.naturalWidth).map(im=>im.src.split('/').at(-1))),
    errors:errors.splice(0),
    backends:await page.locator('[data-folio]').evaluateAll(ns=>ns.map(n=>(n as HTMLElement).dataset.backend))};
  records.push(result);
  if(!env.NO_CAPTURE)await page.screenshot({path:dir+'/'+key+'.png'});
  console.log(key,result.violations.length,result.notes.length,result.path,result.images.length,result.errors.length,result.backends.join());
  await writeFile(dir+'/report.json',JSON.stringify(records,null,2));
};
async function drag(from:string,to:string|{x:number,y:number}) {
  const a=await page.locator(from).boundingBox();
  const b=typeof to==='string'?await page.locator(to).boundingBox():null;
  assert(a);
  const p=typeof to==='string'?{x:b!.x+b!.width/2,y:b!.y+b!.height/2}:to;
  await page.mouse.move(a.x+a.width/2,a.y+a.height/2);
  await page.mouse.down();await page.mouse.move(p.x,p.y,{steps:10});await page.mouse.up();
}
const hub=page.locator('.grove-paths');
const done=page.getByRole('dialog',{name:'Calm activity complete'});
async function finish(id:string) {
  if(id==='peaceful_pond'){
    const pad=(i:number)=>'[data-pad="'+i+'"]', ring=(i:number)=>'.pond-ring[aria-label="Ring '+i+'"]';
    await drag(pad(1),ring(4));assert.equal(await page.locator('[data-pad]').count(),4);
    await drag(pad(1),ring(1));assert.equal(await page.locator('[data-pad]').count(),3);
    for(const i of [3,4,2]){
      await page.locator(pad(i)).tap();await page.locator(ring(i)).tap();
    }
  } else if (id==='candle_calm'){
    assert(await page.locator('.grove-cradle').isDisabled());
    for(let i=0;i<6;i++)await page.locator('.grove-toy').nth(i).tap();
    await page.locator('.grove-cradle').tap();
  } else if (id==='constellation_connect'){
    const stars=page.locator('.calm-star-target');
    for(let i=0;i<5;i++){
      assert.equal(await page.locator('.grove-sky line').count(),Math.max(i-1,0));
      await stars.nth(i).tap();
    }
  } else if (id==='leaf_drift'){
    await drag('.grove-leaf:first-of-type','.grove-glow');
    assert.equal(await page.locator('.grove-leaf:enabled').count(),2);
    for(let i=0;i<2;i++)await page.locator('.grove-leaf:enabled').first().tap();
  } else if (id==='thought_sort'){
    const words=page.locator('.thought-words button');
    const release=page.getByRole('button',{name:'Release balloon'});
    assert(await release.isDisabled());
    await words.nth(0).tap(); await words.nth(1).tap();
    await capture(id+'-selected');
    await release.tap();
  } else if (id!=='breathing_bloom') throw Error('Unrecognised activity '+id);
  if(id!=='breathing_bloom') await capture(id+'-end');
  await done.waitFor({timeout:55000});
  await capture(id+'-reward');
  await done.getByRole('button',{name:/Back To Mind Garden|Calm Grove/i}).last().tap();
  await hub.waitFor();
}
const wanted=(id:string)=>!env.ONLY||new RegExp(env.ONLY).test(id);
try{
  if(!env.OUTSIDE){
    await go('/wellbeing');await hub.waitFor();await capture('grove');
    const paths=await hub.locator('[data-path]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-path')!));
    assert.equal(paths.length,6);
    for(const id of paths.filter(wanted)){
      if(!await hub.isVisible()){await go('/wellbeing');await hub.waitFor();}
      await hub.locator('[data-path="'+id+'"]').tap();
      await page.locator('[data-calm-game]:not([data-calm-game="Calm Grove"])').waitFor();
      await capture(id);
      if(env.COMPLETE)await finish(id);
    }
  }
  if(!env.INSIDE)for(const route of ['avatar','map','island/1','island/2','island/3','island/4','island/5','profile','settings','achievements','']){
    const key=route.replace('/','-')||'intro';
    if(!wanted(key))continue;
    await go('/'+route);await capture(key,route?420:50);
    if(!route){
      for(let n=0;n<3;n++){
        const skip=page.getByRole('button',{name:/skip|continue|start intro|play intro/i}).first();
        if(!await skip.isVisible())break;
        await skip.tap();await capture('intro-'+(n+1),420);
      }
    }
  }
  assert(!records.some(r=>r.errors.length||r.images.length),'Broken artwork or runtime error');
  assert(!records.some(r=>r.violations.length),'Geometry failures');
} catch(error) {
  console.log(await page.evaluate(()=>document.body.innerText.slice(0,400)).catch(()=>''),errors);
  await page.screenshot({path:dir+'/failure.png'}).catch(()=>{});
  throw error;
} finally {await close()}
