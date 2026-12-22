/** Use both physical controls, select the same work on the dock, and leave
 * the page with exactly one new round. All labels come from rendered play. */
import assert from 'node:assert/strict';
import {turnStage} from './fixtures/turn-stage';
import { writeFile } from 'node:fs/promises';
import { openFolio } from './folio-fixture';
import { inspectPlayfield } from './folio-layout';
import { CIRCUIT_MISSIONS } from '../src/systems/content/english/varietyMissions';
import { TENSE_TIMELINE_ROUNDS } from '../src/systems/content/english/tenseTimeline';

const {base,dir,page,w,h,size,engine,errors,close,saved}=await openFolio();
const names=(name:string)=>page.getByRole('button',{name,exact:true});
const reports:unknown[]=[];
const inspect=async(key:string)=>{
  await page.waitForTimeout(240);
  const sample=await page.evaluate(inspectPlayfield);
  await page.screenshot({path:dir+'/'+key+'.png'});
  reports.push({key,...sample,errors:[...errors]});
  assert.deepEqual(sample.violations,[]);
};
try {
  page.setDefaultTimeout(6500);
  await size({width:h,height:w});
  await page.goto(base+'/game/1/2');
  const arena=page.locator('[data-timeline-id]');
  const id=await arena.getAttribute('data-timeline-id');
  const round=TENSE_TIMELINE_ROUNDS.find(item=>item.id===id)!;
  await page.waitForTimeout(690);
  assert.equal(await page.locator('.folio-drive').count(),0);
  await names(round.forms[0]).tap();
  assert.equal(await page.locator('.folio-drive').count(),0);
  await page.getByRole('button',{name:new RegExp('^'+round.point+' socket','i')}).tap();
  await inspect('clock');
  assert.equal(await arena.locator('button[aria-pressed="true"]').count(),2);
  assert.ok((await arena.locator('.tense-raid-status').innerText()).toLowerCase().startsWith(round.point+' selected.'));
  const extent=await arena.locator('.tense-raid-field').boundingBox();
  assert.ok(extent&&extent.height>=80,'Clock must have a usable stage above the dock.');
  const clock=names('Power the clock');
  assert.ok(await clock.isVisible());
  if(engine==='webkit'&&w>=390)await clock.tap();
  else await turnStage(clock,w<390,dir+'/wind-clock.png');
  await page.locator('.tense-raid[data-phase="powered"]').waitFor();
  assert.equal(await arena.getAttribute('data-timeline-id'),id);
  assert.ok(await names('Next circuit').isVisible());
  await saved();
  await page.goto(base+'/game/1/5');
  const crank=page.locator('.mission-crank');
  const rotor=page.locator('.folio-drive-pump');
  const station=page.locator('[data-mission-id]');
  await station.waitFor();
  await page.waitForTimeout(660);
  const fill=async()=>{
    const missionId=await station.getAttribute('data-mission-id');
    const mission=CIRCUIT_MISSIONS.find(m=>m.id===missionId)!;
    assert.equal(await crank.getAttribute('data-crank-progress'),'0');
    for(const [slot,token] of mission.answer.entries()){
      assert.equal(await rotor.count(),0);
      await page.locator('.mission-circuit-board [data-rune-id="'+token+'"]').tap();
      await names('Socket '+(slot+1)).tap();
    }
    await rotor.waitFor();
    return missionId;
  };
  const first=await fill();
  await rotor.tap();
  assert.equal(await crank.getAttribute('data-crank-progress'),'90');
  await crank.tap();
  assert.equal(await crank.getAttribute('data-crank-progress'),'180');
  await inspect('pump');
  await size({width:w,height:h});
  await inspect('rotation');
  assert.equal(await crank.getAttribute('data-crank-progress'),'180');
  await crank.press('ArrowRight');
  await crank.press('ArrowRight');
  assert.equal(await crank.getAttribute('data-crank-progress'),'270');
  await (await rotor.isVisible()?rotor:crank).tap();
  await page.locator('[data-result="correct"]').waitFor();
  assert.equal(await rotor.count(),0);
  await page.waitForFunction(last=>document.querySelector('[data-mission-id]')?.getAttribute('data-mission-id')!==last,first);
  await size({width:h,height:w});
  await page.waitForTimeout(300);
  const second=await fill();
  assert.notEqual(second,first);
  const b=(await rotor.boundingBox())!;
  const radius=Math.min(b.width,b.height)*.36;
  const path=Array.from({length:42},(_,i)=>({
    x:b.x+b.width/2+radius*Math.cos(i*Math.PI/18),
    y:b.y+b.height/2+radius*Math.sin(i*Math.PI/18),
  }));
  if(engine==='chromium'){
    const cdp=await page.context().newCDPSession(page);
    for (const [i,p] of path.entries()) await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{...p,id:1}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{
    for (const [i,p] of path.entries()){
      await page.mouse.move(p.x,p.y);
      if(!i)await page.mouse.down();
    }
    await page.mouse.up();
  }
  await page.locator('[data-result="correct"]').waitFor();
  await inspect('power');
  await page.waitForFunction(last=>document.querySelector('[data-mission-id]')?.getAttribute('data-mission-id')!==last,second);
  assert.equal(await crank.getAttribute('data-crank-progress'),'0');
  assert.ok(await page.getByText(/Stage 3\/8.*240 pts/).count());
  assert.deepEqual(errors,[]);
  console.log('PASS clock, crank, dock, rotation, 2 wins, 240 pts');
} catch (e) {
  await page.screenshot({path:dir+'/failed.png'});
  throw e;
} finally {
  await writeFile(dir+'/report.json',JSON.stringify(reports,null,2));
  await close();
}
