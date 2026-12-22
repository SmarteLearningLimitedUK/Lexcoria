/** Guard the scoring boundary, cancelled gestures, retry and heart recovery. */
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { openFolio } from './folio-fixture';
import { inspectPlayfield } from './folio-layout';
import { GRAMMAR_GAUNTLET_QUESTIONS as repairs } from '../src/systems/content/english/satsSpec';
import { GRAMMAR_TRANSFERS } from '../src/systems/content/english/grammarAdventure';
import { getGpsQuestionsForGame } from '../src/systems/content/english/gpsBank';
import { playMove, startRun } from '../src/app/heroRun';

const wins=(moves:boolean[])=>moves.reduce(playMove,startRun());
assert.equal(wins([true,true,true]).lives,3);
assert.equal(wins([true,true,true]).move,'charged');
assert.equal(wins([true,true,false,true]).streak,1);
assert.equal(wins([false,true,true,true]).move,'rally');
assert.equal(wins([false,false,true,true,true,true,true,true]).lives,3);
assert.equal(wins([false,false,false,true,true,true]).lives,0);

const {base,page,w,h,size,errors,dir,close,saved}=await openFolio();
const board=page.locator('.grammar-wall-main');
const lever=page.getByRole('button',{name:'Strike the fitted brick'});
const bank=getGpsQuestionsForGame('grammar_gauntlet');
const report:object[]=[];
async function lives(expected:number){
  await page.locator('.legend-hud-lives[aria-label="'+expected+' of 3 lives remaining"]').waitFor();
  assert.equal(await page.locator('.concept-life:not(.is-empty)').count(),expected);
}
async function press(delta:number) {
  const r=await lever.boundingBox();
  assert.ok(r&&r.width>=44&&r.height>=44);
  const x=r.x+r.width/2,y=r.y+r.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x,y+delta,{steps:8});
  await page.mouse.up();
}
try {
  await size({width:w,height:h});
  await page.goto(base+'/game/1/1',{waitUntil:'domcontentloaded'});
  await board.waitFor();
  await lives(3);
  const steps=['miss','hit','hit','rally','miss','miss'];
  for (const [round,move] of steps.entries()) {
    const id=await board.getAttribute('data-round-id');
    const q=repairs.find(r=>r.id===id);
    const next=Object.values(GRAMMAR_TRANSFERS).find(r=>r.id===id)??bank.find(r=>r.id===id);
    const options=q?q.replacements:next!.choices;
    const answer=q?q.correctReplacementIndex:next!.answerIndex;
    if(q){
      const position=q.sentence.split(/\s+/).findIndex(word=>word.replace(/[.,!?;:]/g,'')===q.wrongWord);
      await board.locator('[data-word-index]').nth(position).tap();
    }
    const chosen=options[move==='miss'?(answer+1)%options.length:answer];
    await board.locator('.grammar-wall-choices').getByRole('button',{name:chosen,exact:true}).tap();
    await lever.waitFor({timeout:4000}).catch(async error=>{
      console.log(round,id,await board.locator('.folio-rampart').evaluate(e=>[e.getBoundingClientRect().toJSON(),e.querySelector('button')?.getBoundingClientRect().toJSON(),e.getAttribute('aria-hidden')]));
      await page.screenshot({path:dir+'/missing.png'});
      throw error;
    });
    if(!round){
      await press(-35);
      await press(15);
      await page.waitForTimeout(160);
      assert.equal(await board.getAttribute('data-result'),null,'a cancelled or short swipe spent a heart');
      await lives(3);
    }
    if(round===2) {
      await size({width:h,height:w});await page.waitForTimeout(430);
      await lives(2);
      await size({width:w,height:h});await page.waitForTimeout(430);
      assert.equal(await board.getAttribute('data-round-id'),id);
      await lives(2);
    }
    if(round%2) await press(50);
    else await lever.tap();
    await page.locator('.grammar-wall-main[data-result="'+(move==='miss'?'miss':'success')+'"]').waitFor({timeout:2400});
    await page.locator('.screen-gameplay[data-move="'+move+'"]').waitFor({timeout:2500});
    const remaining=[2,2,2,3,2,1][round];
    await lives(remaining);
    const viewport=page.locator('.screen-gameplay');
    assert.equal(await viewport.getAttribute('data-primed'),round===2?'true':null);
    assert.equal(await viewport.getAttribute('data-last-heart'),remaining===1?'true':null);
    const check=await page.evaluate(inspectPlayfield);
    report.push({round,id,move,remaining,...check});
    await page.screenshot({path:dir+'/'+round+'-'+move+'.png'});
    assert.deepEqual(check.violations,[]);
    await page.waitForFunction(last=>document.querySelector('[data-round-id]')?.getAttribute('data-round-id')!==last,id);
  }
  await saved();
  await page.reload({waitUntil:'domcontentloaded'});
  await board.waitFor();
  await lives(3);
  assert.equal(await page.locator('.screen-gameplay').getAttribute('data-move'),'ready');
  assert.deepEqual(errors,[]);
  console.log('PASS heart cap, 6 settled judgements, 2 cancelled gestures, turn and return, last heart and fresh attempt');
} finally {
  await writeFile(dir+'/report.json',JSON.stringify(report,null,2));
  await close();
}
