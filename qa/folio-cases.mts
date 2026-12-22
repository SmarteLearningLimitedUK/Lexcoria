/** Play every Text Detective clue against the compiled app. No live account. */
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { openFolio } from './folio-fixture';
import { inspectPlayfield } from './folio-layout';
import { selectPassageQuote } from './fixtures/select-passage-quote';
import { TEXT_DETECTIVE_LEVELS as books } from '../src/systems/content/english/satsSpec';

const {page,base,dir,w,h,size,errors,saved,close,env}=await openFolio();
const report:object[]=[];
const failures:string[]=[];
const button=(name:string)=>page.getByRole('button',{name,exact:true});
const stage=page.locator('.detective-case');
const file=button('File clue');
const selector='.lexcoria-draggable-choice';
const capture=async (id:string, screenshot=false) => {
  const {violations}=await page.evaluate(inspectPlayfield);
  if(screenshot||violations.length)await page.screenshot({path:dir+'/'+id+'.png'});
  if (violations.length) failures.push(id+' '+JSON.stringify(violations));
};
const all=new Set<string>();
async function run(index:number,outcome:'win'|'loss'|'last'){
  const book=books[index],seen=new Set<string>();
  // Select a known case and keep its shuffle stable. The keys are matched
  // by question ID and choice text, not a predictable button position.
  await page.addInitScript(draw=>{Math.random=()=>draw},(index+.5)/books.length);
  await page.goto(base+'/game/5/2',{waitUntil:'domcontentloaded'});
  await stage.waitFor();
  await page.locator('.legend-hud-lives[aria-label="3 of 3 lives remaining"]').waitFor();
  const total=outcome==='loss'?3:book.questions.length;
  for(let step=1;step<=total;step++){
    await stage.locator(selector).first().waitFor();
    const id=await stage.getAttribute('data-question-id');
    const q=book.questions.find(item=>item.id===id);
    assert.ok(q&&id&&!seen.has(id),[index,id].join(' '));
    seen.add(id);all.add(id);
    const right=outcome==='win'||(outcome==='last'&&step<total);
    const choice=q.options[(q.correctAnswerIndex+Number(!right))%q.options.length];
    const copy=right && env.COPY==='1' && await button('Copy answer').isVisible();
    await capture(id+'-opening',step===1);
    if(copy) {
      await button('Copy answer').tap();
      await selectPassageQuote(page.locator('.passage-quote-picker'),choice);
    } else {
      const options=stage.locator(selector);
      const slot=(await options.allTextContents()).findIndex(s=>s.trim()===choice);
      assert.ok(slot>=0,choice);
      await options.nth(slot).tap();
    }
    await page.waitForFunction(()=>!!document.querySelector('.game-screen-bottom button:not(:disabled)'));
    await page.waitForTimeout(130);
    const lever=page.locator('.folio-lever:visible');
    const direct=await lever.isVisible();
    await capture(id+'-loaded',step===1||!direct&&!copy);
    report.push({index,id,step,outcome,right,copy,direct});
    if(!copy&&!direct&&env.TURN!=='wide')failures.push(id+' lens not reachable');
    if(direct&&step%2)await lever.tap();
    else await file.tap();
    if(!copy)await stage.locator('[data-file-state="'+(right?'filed':'rejected')+'"]').waitFor({timeout:2000});
    await capture(id+'-response');
    if(step!==total) await page.waitForFunction(id=>{
      const next=document.querySelector('.detective-case')?.getAttribute('data-question-id');
      return next && next!==id;
    },id,{timeout:4500});
  }
  const status=page.locator('.level-result-status');
  await status.waitFor({timeout:5500});
  const stats=await page.locator('.level-result-stats').innerText();
  await page.screenshot({path:dir+'/'+index+'-'+outcome+'.png'});
  assert.equal(await status.textContent(),outcome==='loss'?'Try Again':'Level Complete');
  const expected=outcome==='loss'?0:outcome==='last'?Math.round((total-1)*100/total):100;
  assert.ok(stats.includes(expected+'%'),stats);
  if(outcome==='loss')assert.ok(stats.includes('0/3'),stats);
  await saved();
  assert.equal(await page.locator('.level-result-card').count(),1);
  console.log(book.passageTitle,outcome,total,expected+'%');
}
try{
  page.setDefaultTimeout(6000);
  await size(env.TURN==='wide'?{width:h,height:w}:{width:w,height:h});
  for (let i=0;i<books.length;i++)await run(i,'win');
  await run(1,'loss');await run(2,'last');
  assert.equal(all.size,books.reduce((sum,b)=>sum+b.questions.length,0));
  assert.deepEqual(errors,[]);
  assert.deepEqual(failures,[]);
} catch(e) {
  await page.screenshot({path:dir+'/failure.png'});throw e;
} finally {
  await writeFile(dir+'/report.json',JSON.stringify({report,failures},null,2));
  await close();
}
