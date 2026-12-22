/** Pin the supporting lines in the live Evidence Hunter. No typed responses. */
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { openFolio } from './folio-fixture';
import { inspectPlayfield } from './folio-layout';
import { artworkInsetIssues } from './assert-artwork-insets';
import { getEvidenceHighlightRun } from '../src/systems/content/english/comprehension';

const {base,dir,page,errors,w,h,close,size}=await openFolio();
const questions=getEvidenceHighlightRun(2).questions;
if (process.env.VERBOSE) {
  const began=Date.now();
  page.on('pageerror',e=>console.log("runtime",Date.now()-began,e.name));
  page.on('requestfailed',req=>console.log('request failed',Date.now()-began,new URL(req.url()).pathname,req.failure()?.errorText));
  page.on('response',res=>{if (res.url().includes('save_child_progress')) console.log('save',Date.now()-began,res.status());});
  page.on('load',()=>console.log('load',Date.now()-began));
}
const board=page.locator('.evidence-hunter-main');
const lines=board.locator('.evidence-source-line');
const cta=(name:string)=>page.getByRole('button',{name,exact:true});
const checks:Record<string,unknown>[]=[];
const record=async (state:string)=>{
  await page.waitForTimeout(220);
  const layout=await page.evaluate(inspectPlayfield);
  layout.violations.push(...await artworkInsetIssues(page));
  checks.push({state,...layout,errors:[...errors]});
  await page.screenshot({path:dir+'/'+state+'.png'});
  assert.deepEqual(layout.violations,[],state);
};
try {
  await page.goto(base+'/game/2/2');
  await board.waitFor();
  await page.waitForTimeout(540);
  const seen=new Set();
  for(let i=-1;i<questions.length;i++){
    const id=await board.getAttribute('data-question-id');
    const q=questions.find(q=>q.id===id)!;
    assert.ok(q,id??'no question');
    assert.equal(await lines.count(),q.sentences.length);
    assert.ok(await cta('Seal evidence').isDisabled());
    if(i<0){
      const wrong=q.sentences.findIndex((_,n)=>!q.answerIndices.includes(n));
      assert.ok(wrong!==-1);
      await lines.nth(wrong).tap();
      await cta('Seal evidence').tap();
      await page.locator('[data-result="incorrect"]').waitFor();
      assert.equal(await lines.nth(wrong).getAttribute('data-mark'),'miss');
      await page.getByLabel('2 of 3 lives remaining').waitFor();
      await record('miss');
      // Let the isolated profile acknowledge the in-flight progress update
      // before replacing the WebKit document.
      await page.waitForTimeout(1250);
      await page.waitForLoadState('networkidle');
      await page.reload();
      await board.waitFor();
      await page.waitForTimeout(510);
      continue;
    }
    assert.equal(seen.has(id),false);
    seen.add(id);
    for(const index of [...q.answerIndices].reverse()){
      await lines.nth(index).tap();
      assert.equal(await lines.nth(index).getAttribute('data-mark'),'pinned');
    }
    const destination=i===1?{width:h,height:w}:{width:w,height:h};
    await size(destination);
    // WebKit can report new viewport dimensions before the first layout.
    // Observe that layout before probing hit targets, even on a busy runner.
    await page.waitForFunction(({width,height})=>innerWidth===width&&innerHeight===height,destination);
    await page.evaluate(()=>new Promise<void>(resolve=>{
      const observer=new ResizeObserver(()=>{
        observer.disconnect();
        resolve();
      });
      observer.observe(document.documentElement);
    }));
    await record(i+'-pinned');
    await cta('Seal evidence').tap();
    await page.locator('[data-result="correct"]').waitFor();
    assert.equal(await board.locator('[data-mark="proof"]').count(),q.answerIndices.length);
    assert.equal(await lines.locator('small').count(),q.answerIndices.length);
    await record(i+'-sealed');
    await cta(i===questions.length-1?'Close the case':'Next clue').tap();
  }
  await cta('Close results').waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS incorrect evidence, reload, all '+seen.size+' exact sets, rotation, feedback and result');
} finally {
  await writeFile(dir+'/report.json',JSON.stringify(checks,null,2));
  await close();
}
