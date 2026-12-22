/**
 * Emulate a keyboard changing only visualViewport (as a web view can), then
 * repeat with an actual resize. Exercise the real input, repair and buttons.
 */
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {openFolio} from './folio-fixture';
import {inspectPlayfield} from './folio-layout';
import {SPELLING_RULE_ENTRIES,statutoryEntries} from '../src/systems/content/english/spellingBank';

const {engine,base,page,dir,errors,size,close,env}=await openFolio();
const known=[...SPELLING_RULE_ENTRIES,...statutoryEntries('Y34'),...statutoryEntries('Y56')];
const sizes=env.SAFE==='1' ? [
  [390,844,500],[375,812,465],[393,852,486],[430,932,536],
  [844,390,160],[852,393,195],[812,375,144]
] : [
  [320,568,308],[375,667,407],[375,667,365],[390,844,450],[768,1024,690],
  [667,375,194],[844,390,202],[568,320,155],[568,320,123],[667,375,165],[1024,768,405]
];
const report:unknown[]=[];
const input=page.locator('.revision-written-input');
const button=(name:string)=>page.getByRole('button',{name,exact:true});
const visual=async (height:number)=>page.evaluate(h=>{
  (window as unknown as { imeHeight:number }).imeHeight=h;
  window.visualViewport!.dispatchEvent(new Event('resize'));
},height);

async function inspect(moment:string, keys:number) {
  const layout=await page.evaluate(inspectPlayfield);
  const rects=await page.evaluate(()=>{
    const controls=document.querySelectorAll<HTMLElement>('.spelling-compose input, .spelling-compose button');
    return [...controls].filter(c=>c.getClientRects().length).map(c=>{
      const r=c.getBoundingClientRect();
      return {role:c.getAttribute('aria-label')||c.innerText,
        width:r.width,height:r.height,top:r.top,bottom:r.bottom,
        exposed:[.12,.5,.88].every(y=>c.contains(document.elementFromPoint(r.x+r.width*.5,r.y+r.height*y)))};
    });
  });
  const bench=await page.locator('.revision-dictation-bench').boundingBox();
  report.push({moment,keys,rects,bench,...layout});
  assert.ok(bench&&bench.y>=0&&bench.y+bench.height<=keys,moment+' workbench');
  assert.equal(rects.length,4,moment);
  for(const rect of rects){
    assert.ok(rect.width>=43.99&&rect.height>=43.99,JSON.stringify(rect));
    assert.ok(rect.top>=0&&rect.bottom<=keys&&rect.exposed,JSON.stringify(rect));
  }
  assert.deepEqual(layout.violations,[],moment);
  assert.deepEqual(layout.notes,[],moment);
  if(moment.endsWith('overlay')||moment.startsWith('repair')){
    await page.screenshot({path:dir+'/'+moment+'.png',clip:{x:0,y:0,width:page.viewportSize()!.width,height:keys}});
  }
}
try{
  await page.addInitScript(()=>{
    const proto=Object.getOwnPropertyDescriptor(VisualViewport.prototype,'height')!;
    Object.defineProperty(window.visualViewport!,'height',{configurable:true,get(){
      return (window as unknown as { imeHeight:number }).imeHeight||proto.get!.call(this);
    }});
  });
  await page.goto(base+'/game/3/3',{waitUntil:'domcontentloaded'});
  await input.waitFor();
  await page.evaluate(()=>document.fonts.ready);
  const wordId=await page.locator('[data-word-id]').getAttribute('data-word-id');
  const active=known.find(e=>e.id===wordId);
  assert.ok(active);
  for(const [width,height,keys] of sizes){
    for(const mode of ['overlay','resize']){
      await size({width,height});
      await page.waitForTimeout(220);
      await input.fill('navigator');
      if(mode==='overlay')await visual(keys);
      else await size({width,height:keys});
      await page.locator('.spelling-compose').waitFor();
      await page.waitForTimeout(310);
      await inspect([width,keys,mode].join('-'),keys);
      assert.ok(await input.evaluate(e=>document.activeElement===e));
      assert.equal(await input.inputValue(),'navigator');
      if(mode==='overlay')await visual(0); else await size({width,height});
      await page.locator('.spelling-compose').waitFor({state:'hidden'});
      await input.blur();
      assert.equal(await input.inputValue(),'navigator');
    }
  }
  const [width,height,keys]=sizes[0];
  await size({width,height});
  await input.fill('notright');
  await visual(keys);
  await button('Listen again').tap();
  assert.equal(await input.inputValue(),'notright');
  assert.ok(await input.evaluate(e=>document.activeElement===e));
  await button('Hide keys').tap();
  assert.ok(await input.evaluate(e=>document.activeElement!==e));
  await visual(0);
  assert.equal(await input.inputValue(),'notright');
  await input.focus();
  await visual(keys);
  await button('Strike anvil').tap();
  await page.waitForTimeout(250);
  await visual(0);
  await button('Repair').tap();
  await input.fill(active.word);
  await visual(keys);
  await button('Check repair').waitFor();
  await page.waitForTimeout(240);
  await inspect('repair-'+width,keys);
  await button('Check repair').tap();
  await visual(0);
  await page.getByText('Repair complete.',{exact:false}).waitFor();
  await button('Next rune').tap();
  await page.waitForFunction(id=>document.querySelector('[data-word-id]')?.getAttribute('data-word-id')!==id,wordId);
  assert.equal(await input.inputValue(),'');
  await input.fill('draft');
  await visual(keys);
  await input.press('Enter');
  await visual(0);
  await button('Repair').waitFor();
  await button('Back').waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS',engine,sizes.length*2,'keyboard changes, replay, hide, retained draft, submit, repair, fresh round and Enter');
}finally{
  await writeFile(dir+'/report.json',JSON.stringify(report,null,2));
  await close();
}
