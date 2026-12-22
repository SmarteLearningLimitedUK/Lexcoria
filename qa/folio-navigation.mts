/** Navigate through live map details and all the level sheets without using deep links for the games. */
import {openFolio} from './folio-fixture';
import {inspectPlayfield} from './folio-layout';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const {page,base,mode,env,dir,errors,w,h,size,close}=await openFolio();
const records:any[]=[];
const shot=async(key:string,image=false)=>{
  await page.waitForTimeout(160);
  const r={key,...await page.evaluate(inspectPlayfield),errors:errors.splice(0)};
  records.push(r);
  if(image||r.violations.length)await page.screenshot({path:dir+'/'+key+'.png'});
  await writeFile(dir+'/report.json',JSON.stringify(records,null,2));
  if(r.violations.length||r.errors.length) console.log(key,r.violations,r.errors);
};
const pole=page.locator('.lexcoria-island-catalogue');
const hero=page.locator('.folio-next [data-folio]');
async function scroll(end:boolean) {
  return pole.evaluate((p,end)=>{
    const list=p.querySelector<HTMLElement>('.folio-chapter-list')!;
    const scroller=list.scrollHeight>list.clientHeight+1?list:p;
    scroller.scrollTo(0,end?scroller.scrollHeight:0);
    return scroller===p && scroller.scrollHeight-scroller.clientHeight>(p.querySelector('.folio-next')?.clientHeight??0)+12;
  },end);
}
const wide=env.TURN==='wide';
try{
  await size(wide?{width:h,height:w}:{width:w,height:h});
  await page.goto(base+'/map');
  let total=0,paused=0;
  for(const id of (env.QUICK?[1]:[5,4,3,2,1])){
    const node=page.locator('[data-map-island-id="'+id+'"]');
    await node.tap();
    const detail=page.locator('.lexcoria-atlas-detail');
    await detail.waitFor();
    const sculpture=detail.locator('[data-folio]');
    if(mode!=='still')await detail.locator('[data-realm-ready=true]').waitFor();
    const box=await sculpture.boundingBox();
    if(box&&box.width&&box.height){
      await page.mouse.move(box.x+box.width*.3,box.y+box.height*.5);
      await page.mouse.down();
      await page.mouse.move(box.x+box.width*.74,box.y+box.height*.5,{steps:8});
      await page.mouse.up();
    }
    await shot('detail-'+id,id===1);
    await detail.getByRole('button',{name:'Explore Island'}).tap();
    await pole.waitFor();
    if(mode!=='still' && await hero.count()) await pole.locator('[data-realm-ready=true]').waitFor();
    await page.waitForFunction(()=>document.fonts.status==='loaded' &&
      [...document.images].filter(i=>i.matches('.folio-vista,.folio-emblem'))
        .every(i=>i.complete&&i.naturalWidth>0),null,{timeout:16000});
    const titles=pole.locator('button[aria-expanded]');
    const n=id===5?3:5;
    assert.equal(await titles.count(),n);assert.equal(await pole.locator('.folio-vista').count(),n);
    assert.equal(await pole.locator('.folio-emblem').count(),n);
    for(let i=0;i<n;i++){
      const btn=titles.nth(i);
      await btn.tap();
      assert.equal(await btn.getAttribute('aria-expanded'),'true');
      const row=pole.locator('.lexcoria-island-group').nth(i);
      assert((await row.locator('.lexcoria-island-action').count())>0);
      await row.locator('.lexcoria-island-action').first().scrollIntoViewIfNeeded();
      await shot('panel-'+id+'-'+i,id===1&&i===0);
      await btn.tap();
      assert.equal(await btn.getAttribute('aria-expanded'),'false');
      total++;
    }
    const canHide=await scroll(true);
    if(mode!=='still'&&canHide&&await hero.count()) {
      await pole.locator('[data-realm-paused=true]').waitFor();
      paused++;
    }
    await shot('bottom-'+id,id===3);
    await scroll(false);
    if(mode!=='still'&&await hero.count())await pole.locator('[data-realm-paused=false]').waitFor();
    await shot('overview-'+id,id===1);
    if(id>1)await page.getByRole('button',{name:'Back to islands'}).tap();
  }
  await pole.getByRole('button',{name:'Continue',exact:true}).tap();
  await page.locator('.game-screen-layout[data-game=grammar_gauntlet]').waitFor();
  await page.waitForTimeout(450);
  if(mode!=='still'){
    try{
      await page.locator('.game-screen-layout [data-realm-ready=true]').waitFor({timeout:9000});
    }catch(e){
      console.log('Renderer state',await page.locator('[data-folio]').evaluateAll(ns=>ns.map((n:any)=>[n.dataset,n.getBoundingClientRect(),n.querySelectorAll('canvas').length])),await page.evaluate(()=>({...document.documentElement.dataset})),errors);
      await shot('renderer',true);throw e;
    }
  }
  await shot('launch',true);
  assert.equal(total,env.QUICK?5:23);
  if(mode!=='still'&&!wide&&h<1024)assert(paused>0);
  assert(records.every(r=>!r.errors.length&&!r.violations.length));
  console.log(total,'chapter cards, 5 island details,',paused,'offscreen pauses and resumes, live launch PASS');
}finally{await close();}
