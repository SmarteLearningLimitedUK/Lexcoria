/** Play the complete papers by touch, including the last visible choice on each page. */
import assert from 'node:assert/strict';
import { writeFile, readFile } from 'node:fs/promises';
import { selectPassageQuote } from './fixtures/select-passage-quote';
import { openFolio } from './folio-fixture';
import { inspectPlayfield } from './folio-layout';
import { makeReadingQuestions, gpsQuestionToAssessment } from '../src/systems/content/english/assessmentQuestions';
import { GPS_REVISION_QUESTIONS } from '../src/systems/content/english/gpsBank';

const {page,engine,base,size,w,h,dir,saved,errors,close,env}=await openFolio();
const button=(name:string)=>page.getByRole('button',{name,exact:true});
const group=page.locator('.revision-assessment-main');
const bank=page.locator('.revision-paper-options');
const stats:any[]=[];
const miss=env.MISS==='1',rotate=env.ROTATE==='1';
let reviews=0,rotations=0;
let slideChecks=0,problems=0,proofs=0;
const geometry=()=>{
 const pane=document.querySelector<HTMLElement>('.revision-question-reader')!;
 const tray=document.querySelector<HTMLElement>('.revision-paper-options');
 const issues:string[]=[];
 if(pane.scrollHeight>pane.clientHeight+1)issues.push('Question exceeds the available room by '+(pane.scrollHeight-pane.clientHeight)+'px');
 const question=pane.querySelector<HTMLElement>('[data-game-question]')!;
 const label=pane.getBoundingClientRect();
 const questionBox=question.getBoundingClientRect();
 if(questionBox.bottom>label.bottom+1.6||questionBox.top<label.top-1.6)issues.push('Question frame cuts across its panel');
 const visible:number[]=[];
 if(tray) {
   const rect=tray.getBoundingClientRect();
   const top=rect.top+tray.clientTop,bottom=top+tray.clientHeight;
   const items=[...tray.querySelectorAll<HTMLButtonElement>('button.sats-answer-btn')];
   for(const [index,choice] of items.entries()){
     const r=choice.getBoundingClientRect();
     const height=Math.min(bottom,r.bottom)-Math.max(top,r.top);
     if(height<1.5)continue;
     if(height<r.height-2)issues.push('Incomplete row '+(index+1)+' ('+height.toFixed(1)+' of '+r.height.toFixed(1)+')');
     const mark=choice.querySelector<SVGElement>('.paper-answer-mark')?.getBoundingClientRect();
     const copy=choice.querySelector<HTMLElement>('.paper-answer-label')?.getBoundingClientRect();
     if(!mark||!copy||mark.right>copy.left-3||mark.left<r.left+8||copy.right>r.right-8)issues.push('Unclear mark or text inset on '+(index+1));
     const centre=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
     if(!choice.disabled && !choice.contains(centre))issues.push('Missed touch '+(index+1));
     visible.push(index);
   }
   if(!visible.length)issues.push('No choice visible');
   if(tray.scrollHeight>tray.clientHeight+1&&tray.dataset.paged!=='true')issues.push('Missing navigation');
   if(tray.dataset.paged==='true')for(const arrow of tray.querySelectorAll('button[data-button-skin="none"]')){
    const b=arrow.getBoundingClientRect();
    if(b.height<43.99||b.width<43.99||b.top<top-1||b.bottom>bottom+1)issues.push('Arrow outside rail');
   }
 }
 return {visible,issues,paged:tray?.dataset.paged==='true'};
};
// QUOTE_WINDOWS=1 probes all four excerpts in Trial of Reading. Do this
// before choosing the first word, then restore the caller’s viewport.
const quoteFrames:Record<string, unknown>[]=[]
const hash=env.QUOTE_WINDOWS==='1' ? JSON.parse(await readFile(env.FOLIO_OUTPUT+'/assets.json','utf8')).hash : undefined
async function wholeWords(id:string){
 const box=page.locator('.passage-quote-words')
 for(const [width,height]of [[320,568],[568,320],[375,667],[667,375],[390,844],[844,390],[768,1024],[1024,768]]){
  await size({width,height})
  await page.waitForTimeout(240)
  for(const portion of [0,.5,1]){
   await box.evaluate((el,p)=>{el.scrollTop=p*(el.scrollHeight-el.clientHeight)},portion)
   await page.waitForTimeout(170)
   const rec=await box.evaluate(box=>{
     const edge=box.getBoundingClientRect()
     const tiles=Array.from(box.querySelectorAll('button'))
     const track=box.parentElement!
     const bounds=tiles.map(b=>b.getBoundingClientRect())
     const shown=bounds.flatMap((b,k)=>b.bottom>edge.top+1&&b.top<edge.bottom-1?[k]:[])
     const uneven=shown.filter(i=>bounds[i].top<edge.top-1||bounds[i].bottom>edge.bottom+1)
     const bar=getComputedStyle(track,'::after')
     const railTop=parseFloat(bar.top),length=parseFloat(bar.height)
     const off=track.getBoundingClientRect().top+track.clientTop+railTop
     const overflow=box.scrollHeight-box.clientHeight
     const metrics=tiles.map(el=>{const r=document.createRange();r.selectNodeContents(el);const ink=r.getBoundingClientRect(),b=el.getBoundingClientRect();return Math.min(ink.top-b.top,b.bottom-ink.bottom)})
     return {first:shown[0],last:shown.at(-1),count:bounds.length,rows:new Set(shown.map(i=>bounds[i].top)).size,margin:Math.min(...metrics),box:edge.height,min:Math.min(...bounds.map(b=>Math.min(b.width,b.height))),overflow,scrolled:box.scrollTop,marker:track.hasAttribute('data-scrollable'),markerOK:overflow<=1||off>=edge.top-1&&off+length<=edge.bottom+1,uneven}
   })
   const fit=await page.evaluate(inspectPlayfield)
   const fail=(!rec.rows||rec.uneven.length||rec.min<48||rec.margin<1||rec.marker!==(rec.overflow>1)||!rec.markerOK||(portion===0&&rec.first!==0)||(portion===1&&rec.last!==rec.count-1))?'window':''
   const notes=[fail,...fit.violations,...fit.notes].filter(Boolean)
   if(notes.length||id==='paper-r-19'&&portion!==.5)await page.screenshot({path:dir+'/'+id+'-'+width+'-'+portion+'.png'})
   if(notes.length){console.log('QUOTE',id,width,portion,JSON.stringify(rec),notes.slice(0,3));problems++}
   quoteFrames.push({id,width,height,portion,...rec,notes})
  }
 }
 await writeFile(dir+'/words.json',JSON.stringify({engine,hash,quoteFrames,errors:[...errors]},null,2))
 await size({width:w,height:h});await page.waitForTimeout(320)
 console.log('Quote',id,quoteFrames.length)
}

async function inspect(id:string,moment:string) {
 await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 const situation=await page.evaluate(geometry);
 const standard=await page.evaluate(inspectPlayfield);
 const faults=[...situation.issues,...standard.violations,...standard.notes,...errors.splice(0)];
 if(faults.length){
   if(problems<10)console.log('Problem',id,moment,faults.slice(0,4));problems++;
   if(problems<=10)await page.screenshot({path:dir+'/'+id+'-'+moment+'.png'});
 }else if(moment==='start'&&['paper-r-28','paper-r-37','paper-r-32','paper-r-36','paper-r-38','paper-r-39','paper-r-24','gps-083','gps-142'].includes(id)){
   await page.screenshot({path:dir+'/'+id+'.png'});
 }
 stats.push({id,moment,...situation,faults});
 return situation;
}
try {
 await size(env.TURN==='wide'?{width:h,height:w}:{width:w,height:h});
 page.setDefaultTimeout(8500);
 for(const test of ['Reading','GPS']){
  if(env.ONLY&&test!==env.ONLY)continue;
  const reading=test==='Reading', total=reading?40:50;
  const questions=reading?makeReadingQuestions():GPS_REVISION_QUESTIONS.map(gpsQuestionToAssessment);
  const seen=new Set<string>();
  await page.goto(base+'/game/4/'+(reading?'1':'2'));
  await page.locator('[data-question-id]').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await page.waitForTimeout(570);
  for(let index=0;index<total;index++){
   const id=await group.getAttribute('data-question-id')||'';
   assert(!seen.has(id),'Repeated '+id);
   seen.add(id);
   const q=questions.find(q=>q.id===id)!;
   assert(q,id);
   let state=await inspect(id,'start');
   if(q.type==='quote'){
    ++proofs;
    if(env.QUOTE_WINDOWS==='1')await wholeWords(id);
    const picker=page.locator('.passage-quote-picker');
    await picker.getByRole('status').waitFor();
    if(miss) {
      const tiles=picker.locator('[data-word-index]');
      const pos=(await tiles.allTextContents()).findIndex(text=>!q.quote.toLowerCase().includes(text.toLowerCase()));
      assert(pos!==-1);
      await tiles.nth(pos).tap();
      if(q.quote.trim().split(/\s+/).length>1) {
       await picker.getByRole('status').filter({hasText:'Now tap the last word.'}).waitFor();
       await tiles.nth(pos+1).tap();
      }
    }else await selectPassageQuote(picker,q.quote);
   }else{
    let desired=q.type==='mcq'?[q.choices[q.answerIndex]]:q.answerIndices.map(a=>q.sentences[a]);
    const names=await bank.locator('.sats-answer-btn').evaluateAll(buttons=>buttons.map(b=>b.getAttribute('aria-label')||''));
    if(miss)desired=names.filter(n=>!desired.includes(n)).slice(0,1);
    assert(desired.length, 'Viable choice for '+id);
    const reached=new Set<number>();
    for(let pass=0;pass<names.length;pass++){
      for(const n of state.visible){
        if(!reached.has(n)&&desired.includes(names[n]))await button(names[n]).tap();
        reached.add(n);
      }
      if(reached.size===names.length||!state.paged)break;
      const next=button('Next choices');
      assert(await next.isEnabled(),'No more choices at '+id);
      await next.tap();
      await page.waitForTimeout(95);
      slideChecks++;
      state=await inspect(id,'move-'+pass);
      if(pass===0&&['paper-r-28','paper-r-36','paper-r-32'].includes(id))await page.screenshot({path:dir+'/'+id+'-next.png'});
    }
    if(!state.paged&&reached.size!==names.length)throw Error('Some choices were inaccessible for '+id);
    assert.equal(reached.size,names.length,id+' reachability');
    assert.equal(await bank.locator('button[aria-pressed="true"]').count(),desired.length,id+' preserved choices');
    if(state.paged){
     await button('Previous choices').tap();
     await page.waitForTimeout(95);
     await inspect(id,'return');
     assert.equal(await bank.locator('button[aria-pressed="true"]').count(),desired.length,id+' retained choices on return');
     if(rotate) {
      for(const dims of [{width:w,height:h},{width:h,height:w}]){
       await size(dims);
       await page.waitForTimeout(260);
       await inspect(id,'rotate-'+(++rotations));
       assert.equal(await group.getAttribute('data-question-id'),id);
       assert.equal(await bank.locator('button[aria-pressed="true"]').count(),desired.length,id+' retained choices on turn');
      }
     }
    }
   }
   const snapshots=['paper-r-13','paper-r-28','paper-r-37','paper-r-24','paper-r-01'];
   if(snapshots.includes(id))await page.screenshot({path:dir+'/'+id+'-selected.png'});
   await button('Submit').tap();
   await page.locator('.revision-question-meta').filter({hasText:miss?/Review/:/Correct!/}).waitFor();
   await inspect(id,'feedback');
   if(snapshots.includes(id))await page.screenshot({path:dir+'/'+id+'-marked.png'});
   if(miss){
    assert.match(await page.locator('.revision-question-meta').innerText(),/^0\//);
    await button('Review').tap();
    const dialog=page.getByRole('dialog',{name:'Answer review'});
    await dialog.waitFor();
    await page.waitForTimeout(110);
    if(['paper-r-01','paper-r-28','paper-r-13','paper-r-37'].includes(id))await page.screenshot({path:dir+'/'+id+'-check.png'});
    const reviewStats=await page.evaluate(inspectPlayfield);
    const faults=[...reviewStats.violations,...reviewStats.notes,...errors.splice(0)];
    if(faults.length){
     if(problems<10)await page.screenshot({path:dir+'/'+id+'-review.png'});
     if(problems<5)console.log('Review problem',id,faults.slice(0,3));
     problems++;
    }
    stats.push({id,moment:'review',faults});
    await dialog.getByRole('button',{name:'Back to question'}).tap();
    await dialog.waitFor({state:'hidden'});
    assert.equal(await group.getAttribute('data-question-id'),id);
    await inspect(id,'back');
    ++reviews;
   }
   await writeFile(dir+'/report.json',JSON.stringify(stats));
   await button(index===total-1?'Results':'Next').tap();
   if(index!==total-1)await page.waitForFunction(prev=>document.querySelector('[data-question-id]')?.getAttribute('data-question-id')!==prev,id);
  }
  assert.match(await page.locator('.game-question-card').innerText(),miss?/^0\/50 marks/m:/50\/50 marks/);
  assert.equal(seen.size,total);
  await saved();
  console.log(engine,test,seen.size,miss?'wrong answers earned 0/50':'answers earned 50/50');
 }
 assert.deepEqual(errors,[]);
 assert.equal(problems,0);
 console.log('PASS',stats.length,'views',slideChecks,'forward moves',proofs,'quote selections',reviews,'reviews',rotations,'orientation changes');
} catch(error){
 await page.screenshot({path:dir+'/failed.png'}).catch(()=>{});
 console.error('Recorded',stats.length,stats.at(-1),String(error).slice(0,265));process.exitCode=1;
}finally{await close()}
