/** A tap immediately following a scratch must select the rune exactly once. */
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {openFolio} from './folio-fixture';
import {inspectPlayfield} from './folio-layout';
const {engine,browser,base,page,ctx,dir,errors,saved,close}=await openFolio();
const cdp=engine==='chromium'?await ctx.newCDPSession(page):null;
const results:unknown[]=[];
const rune=(id:number)=>page.locator('[data-card-id="'+id+'"] .mission-revealed-rune');
const cover=(id:number)=>page.locator('[data-card-id="'+id+'"] .mission-scratch-cover');
const selected=(id:number)=>page.waitForFunction(id=>document.querySelector('[data-card-id="'+id+'"] button')?.getAttribute('aria-pressed')==='true',id,{timeout:2000});
async function uncover(id:number) {
  const area=await cover(id).boundingBox();
  assert.ok(area);
  const samples=[.125,.375,.625].flatMap(y=>[.125,.375,.625,.875].map(x=>({x:area.x+x*area.width,y:area.y+y*area.height})));
  if(cdp){
    for(const [i,sample] of samples.entries())await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{id:1,...sample}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{
    // The Windows WebKit driver supports taps but not a CDP touch trajectory.
    await page.mouse.move(samples[0].x,samples[0].y);await page.mouse.down();
    for(const pt of samples.slice(1))await page.mouse.move(pt.x,pt.y);
    await page.mouse.up();
  }
}
async function record(moment:string){
  const sample=await page.evaluate(inspectPlayfield);
  results.push({moment,...sample});
  assert.deepEqual(sample.violations,[],moment);
  assert.deepEqual(sample.notes,[],moment);
}
try{
  for(let round=1;round<=8;round++){
    await page.goto(base+'/game/2/3',{waitUntil:'domcontentloaded'});
    await cover(0).waitFor();
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity==='1');
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForTimeout(340);
    for(let id=0;id<6;id++){
      await uncover(id);
      await rune(id).tap();
      await selected(id);
      if(id%2===1){
        const matches=page.locator('.mission-memory-card.sats-answer-btn--correct');
        await matches.nth(id).waitFor({timeout:2000});
        assert.equal(await matches.count(),id+1);
        await record('Match '+round+' pair '+((id+1)/2));
        if(id<5)await page.waitForTimeout(415);
      }
    }
    await page.getByRole('button',{name:'Claim runes',exact:true}).tap();
    await page.locator('[data-result="correct"]').waitFor();
    await saved();
  }
  await page.goto(base+'/game/2/3',{waitUntil:'domcontentloaded'});
  await cover(0).waitFor();
  await cover(0).tap();
  await rune(0).tap();
  await selected(0);
  await rune(0).tap();
  assert.equal(await rune(0).getAttribute('aria-pressed'),'false');
  await rune(0).press('Enter');
  await selected(0);
  await rune(0).press('Space');
  assert.equal(await rune(0).getAttribute('aria-pressed'),'false');
  if(cdp){
    const box=await rune(0).boundingBox();
    assert.ok(box);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:2,x:box.x+22,y:box.y+22}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
    assert.equal(await rune(0).getAttribute('aria-pressed'),'false');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS',engine,browser.version(),cdp?'touch paths and taps':'mouse scratch paths and touch taps','8 full rounds, 24 pairs, fresh tap, deselect and keyboard');
}finally{
  await writeFile(dir+'/report.json',JSON.stringify(results,null,2));
  await close();
}
