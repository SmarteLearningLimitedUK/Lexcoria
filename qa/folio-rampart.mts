/** A six-word round needs a third course. Check the full wall before
 * navigation asks a landscape tablet to turn to the portrait preference. */
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import {openFolio} from './folio-fixture';
import {inspectPlayfield} from './folio-layout';
import {GRAMMAR_GAUNTLET_QUESTIONS as repairs} from '../src/systems/content/english/satsSpec';
import {GRAMMAR_TRANSFERS} from '../src/systems/content/english/grammarAdventure';
import {getGpsQuestionsForGame} from '../src/systems/content/english/gpsBank';

const {page,size,base,errors,dir,close,mode}=await openFolio();
const reports:any[]=[];
const stage=page.locator('.grammar-wall-main');
const scene=page.locator('.folio-rampart');
const check=async (step:string,width:number,height:number)=>{
  await size({width,height}); await page.waitForTimeout(360);
  const checks=await page.evaluate(inspectPlayfield);
  const found=await scene.evaluate(el=>{
    const r=el.getBoundingClientRect();
    const wall=document.querySelector('.grammar-wall-masonry')!.getBoundingClientRect();
    const q=document.querySelector('.game-question-card')!.getBoundingClientRect();
    return {room:Math.floor(r.height),over:Math.round(q.bottom-r.top),hover:Math.round(wall.top-r.bottom)};
  });
  if(found.room<44||found.over>3||found.hover>1)checks.violations.push('wall and stage bounds '+JSON.stringify(found));
  const key=step+'-'+width+'x'+height;
  reports.push({key,...checks,...found,errors:[...errors]});
  if(checks.violations.length||step==='full'||step==='open'||step==='challenge-4')await page.screenshot({path:dir+'/'+key+'.png'});
  await writeFile(dir+'/report.json',JSON.stringify(reports,null,2));
  if(checks.violations.length)console.log(key,checks.violations);
};
try{
  await page.addInitScript(()=>{
    const random=Math.random;
    Math.random=()=>.315+random()*.0001;
  });
  await size({width:1024,height:768});
  await page.goto(base+'/game/1/1');
  await stage.waitFor();await page.waitForTimeout(630);
  assert.equal(await page.locator('[data-word-index]').count(),6,'exercise the longest repair');
  await check('full',1024,768);
  if(mode!=='still')await page.locator('.folio-rampart[data-realm-ready=true]').waitFor();
  for(const [width,height] of [[960,610],[720,620],[932,700],[980,720],[1180,820],[1366,1024],[1133,744],[768,1024],[1024,768]])await check('full',width,height);
  const bank=getGpsQuestionsForGame('grammar_gauntlet');
  for(let round=0;round<12;round++){
    const id=(await stage.getAttribute('data-round-id'))!;
    const kind=(await stage.getAttribute('data-round-kind'))!;
    const repair=repairs.find(q=>q.id===id);
    const future=Object.values(GRAMMAR_TRANSFERS).find(q=>q.id===id)??bank.find(q=>q.id===id);
    const answer=repair?repair.replacements[repair.correctReplacementIndex]:future!.choices[future!.answerIndex];
    if(repair){
      const index=repair.sentence.split(/\s+/).findIndex(w=>w.replace(/[.,!?:;]/g,'')===repair.wrongWord);
      await page.locator('[data-word-index]').nth(index).tap();
      await page.waitForTimeout(460);
    }
    await check(round===0?'open':kind+'-'+round,1024,768);
    if(kind==='challenge' && mode==='still'){
      for (const [width,height] of [[960,610],[720,620],[932,700],[1133,744]]) await check(kind+'-'+round,width,height);
    }
    await page.locator('.grammar-wall-choices').getByRole('button',{name:answer,exact:true}).tap();
    if (mode==='still') {
      await check('charged-'+kind+'-'+round,320,568);
      assert.ok(await page.locator('.folio-rampart .folio-lever').isVisible(),'No direct hammer in round '+round);
      await check('charged-'+kind+'-'+round,375,667);
    }
    await page.getByRole('button',{name:'Submit',exact:true}).tap();
    await page.locator('.grammar-wall-main[data-result=success]').waitFor();
    await page.waitForFunction(last=>document.querySelector('[data-round-id]')?.getAttribute('data-round-id')!==last || Boolean(document.querySelector('.results-overlay')),id);
  }
  await page.getByRole('button',{name:'Close results'}).waitFor();
  assert.equal(errors.length,0);
  assert.ok(!reports.some(r=>r.violations.length));
  console.log('PASS 12 wall rounds with room for the hero. Minimum stage',Math.min(...reports.map(r=>r.room)));
}finally{await close()}
