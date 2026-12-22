/** Exercise the fast drop / tap boundary on all four common moveable objects.
 * Chromium receives actual touch events. WebKit uses pointer drags and touch taps. */
import {openFolio} from './folio-fixture';
import {inspectPlayfield,inspectRewardMotion} from './folio-layout';
import {NOUN_PHRASE_BUILDER_QUESTIONS as nouns,GRAMMAR_GAUNTLET_QUESTIONS as grammar} from '../src/systems/content/english/satsSpec';
import {buildExpandedNounPhrase} from '../src/systems/content/english/nounPhrase';
import {CLAUSE_ADVENTURES as clauses} from '../src/systems/content/english/adventurePuzzles';
import {getGpsQuestionsForGame} from '../src/systems/content/english/gpsBank';
import {ROYAL_LETTERS as letters} from '../src/systems/content/english/royalLetters';
import {getGameOrientation} from '../src/design/gameOrientation';
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import type {Locator} from 'playwright';
const {page,base,engine,dir,env,w,h,games,errors,size,close,saved}=await openFolio();
const cdp=engine==='chromium'?await page.context().newCDPSession(page):null;
const records:any[]=[];
const button=(name:string)=>page.getByRole('button',{name,exact:true});
async function launch(key:string){
  const game=games.find(g=>g.key===key)!;
  if(page.url().startsWith(base))await saved();
  const wide=env.TURN?env.TURN==='wide':getGameOrientation(key).preferred==='landscape';
  await size(wide?{width:h,height:w}:{width:w,height:h});
  await page.goto(base+game.path);
  await page.locator('[data-game="'+key+'"]').first().waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await page.waitForTimeout(720);
}
async function capture(key:string){
  await page.waitForTimeout(130);
  const sample={key,...await page.evaluate(inspectPlayfield),errors:errors.splice(0)};
  records.push(sample);
  if(sample.violations.length||!key.includes('noun-begin-'))await page.screenshot({path:dir+'/'+key+'.png'});
  await writeFile(dir+'/report.json',JSON.stringify(records,null,2));
  if(sample.violations.length)console.log(key,sample.violations);
}
async function centre(el:Locator){
  await el.waitFor();const r=await el.boundingBox();assert(r);
  return {x:r.x+r.width*.5,y:r.y+r.height*.5};
}
let quickDrops=0;
async function drag(source:Locator,target:Locator){
  const a=await centre(source),b=await centre(target);
  if(env.NO_MOVES==='1'){
    quickDrops++;
    // Keep genuine touch/mouse input but withhold intermediate moves,
    // as WebKit can do when the release happens inside a busy frame.
    await page.evaluate(()=>{
      const skip=(event:PointerEvent)=>event.stopImmediatePropagation();
      document.addEventListener('pointermove',skip,true);
      document.addEventListener('pointerup',()=>document.removeEventListener('pointermove',skip,true),{capture:true,once:true});
    });
  }
  if(cdp){
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[a]});
    for(let i=1;i<=6;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:a.x+(b.x-a.x)*i/6,y:a.y+(b.y-a.y)*i/6}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{
    await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(b.x,b.y,{steps:6});await page.mouse.up();
  }
}
try{
  await launch('grammar_gauntlet');
  const id=await page.locator('[data-round-id]').getAttribute('data-round-id');
  const q=grammar.find(q=>q.id===id)!;
  const index=q.sentence.split(/\s+/).findIndex(s=>s.replace(/[.,!?:;]/g,'')===q.wrongWord);
  await page.locator('button[data-word-index]').nth(index).tap();
  await page.waitForTimeout(470);
  await capture('wall-open');
  await drag(page.locator('.manuscript-choices button').and(button(q.replacements[q.correctReplacementIndex])),page.locator('[data-repair-slot]'));
  await button('Submit').tap();
  await page.locator('.grammar-wall-main[data-result=success]').waitFor();
  await capture('wall-closed');

  await launch('clause_crusher');
  const challenge=page.locator('[data-construction-id]');
  for(let i=0;i<2;i++){
    const id=await challenge.getAttribute('data-construction-id');
    const plan=clauses.find(q=>q.id===id);
    const dest=page.locator(i?'.clause-plan-drop':'.clause-bridge-scene');
    if(plan){
      for(const piece of plan.answer)await drag(page.locator('[data-construction-token="'+piece+'"]'),dest);
      await button('Check clause').tap();
      await page.locator('[data-independence="'+plan.instruction.includes('main')+'"]').tap();
    }else{
      const p=getGpsQuestionsForGame('clause_crusher').find(p=>p.id===id)!;
      await drag(button(p.choices[p.answerIndex]),dest);
    }
    await button('Build bridge').tap();await page.locator('[data-result=success]').waitFor();
    await capture(i?'keystone':'bridge');
    await page.waitForFunction(last=>document.querySelector('[data-construction-id]')?.getAttribute('data-construction-id')!==last,id);
  }

  await launch('formal_fixer');
  const letterId=await page.locator('[data-puzzle-id]').getAttribute('data-puzzle-id');
  const letter=letters.find(l=>l.id===letterId)!;
  await drag(page.locator('[data-token-id="'+letter.answer[0]+'"]'),page.locator('.adventure-letter-preview'));
  await button('Send letter').tap();
  await page.locator('[data-result=success]').waitFor();
  await capture('dispatch');

  await launch('noun_phrase_builder');
  const read=page.locator('[data-question-id]').first();
  const seen=new Set<string>();
  for(const _ of nouns){
    const id=await read.getAttribute('data-question-id');
    assert(id&&!seen.has(id));seen.add(id);
    const noun=nouns.find(x=>x.id===id)!;
    await capture('noun-begin-'+id);
    for(const [i,word] of [...noun.correctSequence].reverse().entries()){
      const choice=page.locator('.lexcoria-draggable-choice').and(button(word));
      if(i===1)await choice.tap();else await drag(choice,page.locator('.lexcoria-phrase-slots'));
    }
    await capture('noun-filled-'+id);
    assert.equal((await page.locator('.lexcoria-phrase-preview').innerText()).trim(),buildExpandedNounPhrase(noun.base,noun.correctSequence));
    await button('Lock target').tap();
    await page.locator('.lexcoria-workbench-feedback[role="status"]').filter({hasText:/^Correct!$/}).waitFor();
    assert.equal((await page.locator('.lexcoria-phrase-preview').innerText()).trim(),buildExpandedNounPhrase(noun.base,noun.correctSequence));
    await capture('noun-accepted-'+id);
    if(seen.size<nouns.length)await page.waitForFunction(last=>document.querySelector('[data-question-id]')?.getAttribute('data-question-id')!==last,id);
  }
  await button('Close results').waitFor();
  const animation=await page.evaluate(inspectRewardMotion);
  await writeFile(dir+'/motion.json',JSON.stringify(animation,null,2));
  await capture('noun-results');
  assert(animation.frames>3 && Math.max(animation.horizontal,animation.vertical,animation.escaped)<=1,JSON.stringify(animation));
  assert(records.every(r=>!r.errors.length&&!r.violations.length));
  if(quickDrops){
    const hash=JSON.parse(await readFile(env.FOLIO_OUTPUT+'/assets.json','utf8')).hash;
    console.log('Quick gestures',quickDrops);
    await writeFile(dir+'/control.json',JSON.stringify({hash,engine,quickDrops,records,errors},null,2));
  }
  console.log('PASS wall, both bridge surfaces, letter,',seen.size,'noun sets and immediate taps');
}catch(e){
  await page.screenshot({path:dir+'/failed.png'});
  throw e;
}finally{await close();}
