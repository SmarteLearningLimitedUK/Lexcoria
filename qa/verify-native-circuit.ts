import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {CIRCUIT_MISSIONS} from '../src/systems/content/english/varietyMissions';
import { artworkInsetIssues } from './assert-artwork-insets';
const origin=process.env.ENGLISH_QA_URL||'http://127.0.0.1:4176';
const browser=await chromium.launch();const results:unknown[]=[];
try{
 for(const viewport of [{width:320,height:568},{width:390,height:844},{width:667,height:375}]){
  const page=await browser.newPage({viewport,reducedMotion:'reduce'});
  await page.addInitScript('window.__name=v=>v');
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/game/1/5');await page.locator('.mission-circuit-board').waitFor();
  for(let stage=0;stage<CIRCUIT_MISSIONS.length;stage++){
   const id=await page.locator('[data-mission-id]').getAttribute('data-mission-id');
   const mission=CIRCUIT_MISSIONS.find(m=>m.id===id)!;
   assert.deepEqual(await artworkInsetIssues(page), [], `${viewport.width} ${id}: empty circuit text insets`);
   for(const [slot,token] of mission.answer.entries()){
    await page.locator(`[data-rune-id="${token}"]`).click();
    await page.getByRole('button',{name:`Socket ${slot+1}`,exact:true}).click();
   }
   const issues=await page.locator('.mission-circuit-board button,.mission-crank').evaluateAll(es=>es.filter(e=>e.getClientRects().length).flatMap(e=>{const r=e.getBoundingClientRect();return r.width<43.5||r.height<43.5||e.scrollWidth>e.clientWidth+4||e.scrollHeight>e.clientHeight+4||r.left<0||r.right>innerWidth+1?[e.textContent]:[]}));
   assert.deepEqual(issues,[],`${viewport.width} ${id}: controls fit`);
   assert.deepEqual(await artworkInsetIssues(page), [], `${viewport.width} ${id}: connected circuit text insets`);
   if(viewport.width>viewport.height){const scene=(await page.locator('.variety-scene').boundingBox())!,crank=(await page.locator('.mission-crank').boundingBox())!;assert.ok(scene.x+scene.width<=crank.x+1||scene.y+scene.height<=crank.y+1,'The crank must not cover the hero or pumps');}
   const wheel=(await page.locator('.mission-crank-wheel').boundingBox())!;
   const centre={x:wheel.x+wheel.width/2,y:wheel.y+wheel.height/2};
   await page.mouse.move(centre.x+16,centre.y);await page.mouse.down();
   for(let step=1;step<=40;step++)await page.mouse.move(centre.x+16*Math.cos(step*Math.PI/18),centre.y+16*Math.sin(step*Math.PI/18));
   await page.mouse.up();
   assert.equal(await page.locator('.variety-main').getAttribute('data-result'),'correct');
   if(stage<CIRCUIT_MISSIONS.length-1)await page.waitForFunction(old=>document.querySelector('[data-mission-id]')?.getAttribute('data-mission-id')!==old,id);
   else await page.getByRole('button',{name:'Close results',exact:true}).waitFor();
  }
  assert.deepEqual(errors,[]);results.push({viewport,stages:CIRCUIT_MISSIONS.length,tapSockets:true,realCrankRotation:true,completion:true});
  console.log(`PASS ${viewport.width}: all story circuits, sockets, actual crank rotation and completion`);await page.close();
 }
 await mkdir('qa-artifacts/native-shell/circuit',{recursive:true});
 await writeFile('qa-artifacts/native-shell/circuit/results.json',JSON.stringify(results,null,2));
}finally{await browser.close();}
