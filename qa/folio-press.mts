import assert from 'node:assert/strict';
import {turnStage} from './fixtures/turn-stage';
import { writeFile } from 'node:fs/promises';
import { openFolio } from './folio-fixture';
import { describeLayout,inspectPlayfield } from './folio-layout';
import { PUNCTUATION_MASTERY_QUESTIONS as bank } from '../src/systems/content/english/satsSpec';
const {dir,base,env,w,h,size,close,page,errors,saved}=await openFolio();
const button=(name:string)=>page.getByRole('button',{name,exact:true});
const reports:any[]=[];
const inspect=async(key:string,moment:string)=>{
  await page.waitForTimeout(130);
  const sample=await page.evaluate(inspectPlayfield);
  const trace=await page.evaluate(describeLayout,'.engraving-press,.engraving-plate,.engraving-apparatus,.engraving-faces,.folio-drive,.game-screen-main');
  const r={key,moment,...sample,trace,errors:[...errors]};
  if(moment==='ready'||sample.violations.length||env.SNAP){
    await page.screenshot({path:dir+'/'+key+'-'+moment+'.png'});
  }
  if(sample.violations.length)console.log(key,moment,sample.violations.slice(0,3));
  reports.push(r);
};
try{
  page.setDefaultTimeout(5200);
  if(env.TURN==='wide')await size({width:h,height:w});
  await page.goto(base+'/game/1/6');
  const press=page.locator('.engraving-press');
  await press.waitFor();
  await page.waitForTimeout(790);
  const seen=new Set<string>();
  let strokes=0,handle=0;
  for(let i=0;i<bank.length;i++){
    const key=(await press.getAttribute('data-question-id'))!;
    const q=bank.find(p=>p.id===key)!;
    assert.ok(!seen.has(key) && q);
    seen.add(key);
    assert.ok(await button('Stamp plate').isDisabled());
    const slots=q.parts.filter(p=>typeof p!=='string');
    for (const [k,part] of slots.entries()){
      const socket=press.locator('[data-placement-target="'+k+'"]');
      assert.equal(await socket.getAttribute('aria-pressed'),'true');
      await inspect(key,'step'+k);
      const pick=press.getByRole('group',{name:'Engraving dies'}).getByRole('button',{name:part.correct||'No mark',exact:true});
      if(k===0 && i%2===0){
        await pick.dragTo(socket);
        strokes++;
      }else await pick.tap();
      await press.locator('[data-placement-target="'+k+'"][data-filled="true"]').waitFor();
    }
    await inspect(key,'ready');
    assert.ok(await button('Stamp plate').isEnabled());
    const wheel=button('Pull the press handle');
    if(await wheel.isVisible() && i%2===0){
      handle++;
      if(handle%2===0)await wheel.tap();
      else await turnStage(wheel,false,dir+'/pull-press-'+i+'.png');
    } else await button('Stamp plate').tap();
    await page.locator('[data-stamp="printed"]').waitFor();
    await inspect(key,'sealed');
    assert.equal(await press.locator('.engraving-imprint').textContent(),q.parts.map(p=>typeof p==='string'?p:p.correct).join(''));
    await button(i+1===bank.length?'Finish':'Next plate').tap();
  }
  await button('Close results').waitFor();
  await page.waitForTimeout(860);
  await inspect('press','results');
  await saved();
  console.log('Completed',seen.size,'plates',strokes,'drags',handle,'handle presses');
  assert.deepEqual(errors,[]);
  assert(!reports.some(t=>t.violations.length));
}catch(e){
  await page.screenshot({path:dir+'/latest.png'});throw e;
}finally{
  await writeFile(dir+'/report.json',JSON.stringify(reports,null,2));
  await close();
}
