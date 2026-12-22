/** Full in-game touch runs with layouts checked on each move and each resolution.
 * BUNDLE must be an English iOS bundle. The fixture blocks off-site requests. */
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { openFolio } from './folio-fixture';
import { inspectPlayfield,describeLayout } from './folio-layout';
import { artworkInsetIssues } from './assert-artwork-insets';
import { getGameOrientation } from '../src/design/gameOrientation';
import { CLAUSE_ADVENTURES } from '../src/systems/content/english/adventurePuzzles';
import { getGpsQuestionsForGame } from '../src/systems/content/english/gpsBank';
import { ROYAL_LETTERS } from '../src/systems/content/english/royalLetters';
import { createClauseConstructionRun } from '../src/systems/content/english/clauseConstruction';
import { STORY_SEQUENCER_QUESTIONS } from '../src/systems/content/english/satsSpec';
import { CIRCUIT_MISSIONS, RUNE_MISSIONS, SUMMIT_MISSIONS, SURGERY_MISSIONS, SURGERY_RUN_LENGTH } from '../src/systems/content/english/varietyMissions';

const {base,dir,page,env,w,h,errors,close,games,size,saved}=await openFolio();
const records:{violations:string[];errors:string[];key:string;id:string;moment:string}[]=[];
let key='',id='';
const button=(name:string)=>page.getByRole('button',{name,exact:true});
const tap=async(name:string)=>button(name).tap();
const check=async(moment:string,delay=85)=>{
  await page.waitForTimeout(delay);
  const checks=await page.evaluate(inspectPlayfield);
  checks.violations.push(...await artworkInsetIssues(page));
  const target=key+'-'+id+'-'+moment;
  const capture=checks.violations.length>0 || env.SNAP && new RegExp(env.SNAP).test(target);
  if(capture)await page.screenshot({path:dir+'/'+target+'.png'});
  const trace=capture && env.TRACE?await page.evaluate(describeLayout,env.TRACE):undefined;
  if(checks.violations.length)console.log(target,checks.violations.slice(0,3));
  const report={key,id,moment,trace,...checks,errors:[...errors]};
  records.push(report);
};
async function clause(){
  const source=CLAUSE_ADVENTURES.find(q=>q.id===id);
  if(source){
    for(const token of source.answer)await page.locator('[data-construction-token="'+token+'"]').tap();
    await check('stones');
    await tap('Check clause');
    await page.locator('[data-independence="'+source.instruction.includes('main')+'"]').tap();
  }else{
    const q=getGpsQuestionsForGame('clause_crusher').find(q=>q.id===id)!;
    await tap(q.choices[q.answerIndex]);
  }
  await check('plan');await tap('Build bridge');
  await page.locator('[data-result="success"]').waitFor();
}
async function letter(){
  const q=ROYAL_LETTERS.find(q=>q.id===id)!;
  await page.locator('[data-token-id="'+q.answer[0]+'"]').tap();
  await check('draft');
  await tap('Send letter');
  await page.locator('[data-result="success"]').waitFor();
}
async function story(){
  const q=STORY_SEQUENCER_QUESTIONS.find(q=>q.passageTitle===id)!;
  for(const [pos,item] of q.correctOrder.entries()){
    await page.locator('.story-dispatch-bank').getByRole('button',{name:q.events[item],exact:true}).tap();
    await page.locator('.lexcoria-sequence-rail [data-placement-target="'+pos+'"]').tap();
    await check('event'+(pos+1));
  }
  await tap('Play the sequence');
  await tap(q.causeOptions[0]);
  await check('cause');
  await tap('Lock the cause');
  await page.getByText('Correct order and cause!',{exact:true}).waitFor();
}
async function surgery(){
  const q=SURGERY_MISSIONS.find(q=>q.id===id)!;
  await tap(q.diagnosis[0]);await tap('Confirm diagnosis');
  await check('diagnosis');
  for (const [slot,part] of q.pieces.entries()){
    await page.getByRole('group',{name:'Scrambled sentence parts'}).getByRole('button',{name:part,exact:true}).tap();
    await page.locator('.campaign-sentence-sockets [data-placement-target="'+slot+'"]').tap();
    if(slot<q.pieces.length-1) await check('fit-'+(slot+1));
  }
  await check('repair');
  await tap('Run press');
}
async function circuit(){
  const q=CIRCUIT_MISSIONS.find(q=>q.id===id)!;
  for(const [slot,token] of q.answer.entries()){
    await page.locator('.mission-circuit-board [data-rune-id="'+token+'"]').tap();
    await tap('Socket '+(slot+1));
    await check('plug'+(slot+1));
  }
  for(let i=0;i<4;i++)await page.locator('.mission-crank').tap();
}
async function climb(){
  const q=SUMMIT_MISSIONS.find(q=>q.id===id)!;
  for (const [n,index] of q.essential.entries()){
    await page.locator('[data-fact-id="'+index+'"]').tap();
    await check('event'+(n+1));
  }
  await page.locator('.mission-climb-control').tap();
}
async function runes(){
  for (let i=0;i<6;i++) {
    const card=page.locator('[data-card-id="'+i+'"]');
    await card.locator('.mission-scratch-cover').tap();
    await card.locator('.mission-revealed-rune').tap();
    if(i%2===1)await check('match'+(i+1)/2,390);
  }
  await tap('Claim runes');
}
type Trip={count:number;play:()=>Promise<void>;attr?:string};
const trips:Record<string,Trip>={
  clause_crusher:{count:createClauseConstructionRun().length,play:clause,attr:'data-construction-id'},
  story_sequencer:{count:3,play:story,attr:'title'},
  formal_fixer:{count:ROYAL_LETTERS.length,play:letter,attr:'data-puzzle-id'},
  sentence_surgery:{count:SURGERY_RUN_LENGTH,play:surgery},
  cohesion_connector:{count:CIRCUIT_MISSIONS.length,play:circuit},
  summit_summariser:{count:SUMMIT_MISSIONS.length,play:climb},
  word_meaning_woods:{count:RUNE_MISSIONS.length,play:runes},
};
try{
  page.setDefaultTimeout(6800);
  // Optional reproducible draw for the complete assembly pool. It chooses
  // which examples appear. All scoring, taps and transitions stay live.
  if(env.DRAW) {
    const draw = Number(env.DRAW);
    assert.ok(draw > 0 && draw < .999);
    await page.addInitScript(value => {
      const random=Math.random;
      Math.random=()=>value + random()*.0001;
    }, draw);
  }
  for(const [name,{count,play,attr}] of Object.entries(trips)){
    if(env.ONLY && !new RegExp(env.ONLY).test(name))continue;
    key=name;id='opening';errors.length=0;
    try{
      const game=games.find(q=>q.key===name)!;
      const wide=env.TURN?env.TURN==='wide':getGameOrientation(name).preferred==='landscape';
      await size(wide?{width:h,height:w}:{width:w,height:h});
      await page.goto(base+game.path,{waitUntil:'domcontentloaded'});
      await page.locator('.game-screen-layout[data-game="'+name+'"]').waitFor();
      await page.waitForTimeout(520);
      const seen=new Set<string>();
      for(let i=0;i<count;i++){
        const node=attr==='title'?button('Open passage'):page.locator('['+(attr??'data-mission-id')+']');
        id=(await node.getAttribute(attr??'data-mission-id'))!.replace('Open passage: ','');
        assert.ok(id&&!seen.has(id),'Round must be new: '+id);
        seen.add(id);
        await check('opening',165);
        await play();
        if(!attr)await page.locator('.variety-main[data-result="correct"]').waitFor();
        await check('success',205);
        if(i+1<count){
          if(attr==='title')await page.locator('[data-sequence-stage="order"]').waitFor();
          else await page.waitForFunction(([prop,previous])=>document.querySelector('['+prop+']')?.getAttribute(prop)!==previous,[attr??'data-mission-id',id]);
        }
      }
      await button('Close results').waitFor();
      await check('results',650);
      // The next trip opens a new document. Let the result write settle here.
      // Interruption before/after the write is covered in folio-recovery.
      await saved();
      assert.deepEqual(errors,[]);
      console.log('Completed',name,seen.size,'rounds');
    }catch(e){
      const failure=String(e).slice(0,500);
      console.log(name,id,'failed',failure.slice(0,180));
      records.push({key,id,moment:'failed',violations:['Action failed'],errors:[...errors,failure]});
      await page.screenshot({path:dir+'/'+key+'-failed.png'}).catch(()=>undefined);
    }
    await writeFile(dir+'/report.json',JSON.stringify(records,null,2));
  }
  assert.ok(records.length);
  if(records.some(r=>r.violations.length||r.errors.length))process.exitCode=1;
}finally{await close()}
