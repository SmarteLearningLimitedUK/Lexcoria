import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright';
import {SURGERY_MISSIONS} from '../src/systems/content/english/varietyMissions';
import { artworkInsetIssues } from './assert-artwork-insets';
const origin=process.env.ENGLISH_QA_URL||'http://127.0.0.1:4176';
const output='qa-artifacts/native-shell/press';await mkdir(output,{recursive:true});
const browser=await chromium.launch();const checks:unknown[]=[];
async function layout(page:Page,label:string){
 const issues=await page.evaluate(()=>{
  const main=document.querySelector('.game-screen-main')!.getBoundingClientRect();const errors:string[]=[];
  for(const e of document.querySelectorAll<HTMLElement>('.campaign-press-board button,.game-screen-bottom button')){
   if(!e.getClientRects().length)continue;const r=e.getBoundingClientRect();
   if(r.width<43.5||r.height<43.5)errors.push(`Small target ${e.textContent}: ${r.width}x${r.height}`);
   if(e.closest('.campaign-press-board')&&(r.top<main.top-1||r.bottom>main.bottom+1))errors.push(`Outside main: ${e.textContent}`);
   if(e.scrollWidth>e.clientWidth+3||e.scrollHeight>e.clientHeight+3)errors.push(`Clipped text: ${e.textContent}`);
  }
  return errors;
 });issues.push(...await artworkInsetIssues(page));if(issues.length){await page.screenshot({path:output+'/failed.png'});console.log(await page.locator('.game-screen-main').evaluate(e=>({h:e.clientHeight,html:e.textContent,children:[...e.querySelectorAll('[data-workbench],.campaign-press-board-heading,.campaign-sentence-sockets,.campaign-sentence-parts')].map(n=>({c:n.className,h:n.clientHeight,y:n.getBoundingClientRect().y}))})));}assert.deepEqual(issues,[],label);
}
try{
 for(const viewport of [{width:390,height:844},{width:320,height:568},{width:667,height:375},{width:844,height:390},{width:768,height:1024}]){
  if(process.env.PRESS_WIDTH&&viewport.width!==Number(process.env.PRESS_WIDTH))continue;
  const page=await browser.newPage({viewport,reducedMotion:'reduce'});await page.addInitScript('window.__name=v=>v');
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/game/1/4');await page.locator('[data-mission-id]').waitFor();await page.evaluate(()=>document.fonts.ready);
  let rounds=0;
  while(await page.locator('.variety-main').count()){
   const stage=page.locator('.variety-main');const id=(await stage.getAttribute('data-mission-id'))!;const mission=SURGERY_MISSIONS.find(m=>m.id===id)!;assert.ok(mission,id);
   await layout(page, `${viewport.width} ${id} diagnosis`);
   await page.getByRole('button',{name:mission.diagnosis[0],exact:true}).click();await page.getByRole('button',{name:'Confirm diagnosis',exact:true}).click();
   await page.locator('.campaign-sentence-sockets').waitFor();await layout(page,`${viewport.width} ${id} empty`);
   const bank=page.locator('.campaign-sentence-parts');
   for(let slot=0;slot<mission.pieces.length;slot++){
    const piece=bank.getByRole('button',{name:mission.pieces[slot],exact:true});const target=page.locator(`.campaign-sentence-sockets [data-placement-target="${slot}"]`);
    if(viewport.width===390&&rounds===0){await piece.dragTo(target);}else{await piece.click();await target.click();}
   }
   await layout(page,`${viewport.width} ${id} loaded`);
   if(rounds===0){
    await page.screenshot({path:`${output}/${viewport.width}-loaded.png`,animations:'disabled'});
    await page.getByRole('button',{name:'Tips: how to play',exact:true}).click();await page.getByRole('dialog').waitFor();await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});
    assert.equal(await page.locator('.campaign-sentence-sockets .is-filled').count(),4,'Guide preserves the current assembly');
   }
   await page.getByRole('button',{name:'Run press',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('.variety-main')?.getAttribute('data-result')==='correct');
   assert.equal(await page.locator('.game-screen-layout').getAttribute('data-campaign-cue'),'reward');
   if(rounds===0)await page.screenshot({path:`${output}/${viewport.width}-working.png`,animations:'disabled'});
   rounds++;
   await page.waitForFunction(last=>document.querySelector('.variety-main')?.getAttribute('data-mission-id')!==last||Boolean(document.querySelector('.results-overlay')),id);
   if(await page.locator('.results-overlay').count())break;
  }
  assert.equal(rounds,6);assert.deepEqual(errors,[]);checks.push({viewport,rounds,drag:viewport.width===390,tap:true,guidePreservesAssembly:true});console.log(`PASS ${viewport.width}x${viewport.height}: press assembly, six rounds and guide return`);await page.close();
 }
 await writeFile(output+'/results.json',JSON.stringify(checks,null,2));
}finally{await browser.close()}
