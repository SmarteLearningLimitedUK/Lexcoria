import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright';
import {SURGERY_MISSIONS} from '../src/systems/content/english/varietyMissions';
import { installIOSAccountFixture } from './fixtures/ios-account-fixture';
const origin=process.env.ENGLISH_QA_URL||'http://127.0.0.1:4176';
const browser=await chromium.launch();
async function loadPress(page:Page){
 const id=await page.locator('[data-mission-id]').getAttribute('data-mission-id');
 const mission=SURGERY_MISSIONS.find(m=>m.id===id)!;
 await page.getByRole('button',{name:mission.diagnosis[0],exact:true}).click();
 await page.getByRole('button',{name:'Confirm diagnosis',exact:true}).click();
 for(let i=0;i<mission.pieces.length;i++){
  await page.locator('.campaign-sentence-parts').getByRole('button',{name:mission.pieces[i],exact:true}).click();
  await page.locator(`.campaign-sentence-sockets [data-placement-target="${i}"]`).click();
 }
 return id;
}
try{
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'no-preference'});
 if (process.env.ENGLISH_QA_NATIVE_ACCOUNT === 'true') await installIOSAccountFixture(page.context(), 'mochi');
 await page.addInitScript({content:`window.__name=v=>v;
  localStorage.setItem('sats_mastery_music_enabled','false');
  localStorage.setItem('sats_mastery_muted','false');
  window.contactTrace={starts:[],active:0};
  const values=new WeakMap(),set=AudioParam.prototype.setValueAtTime;
  AudioParam.prototype.setValueAtTime=function(value,time){values.set(this,value);return set.call(this,value,time)};
  const create=AudioContext.prototype.createOscillator;
  AudioContext.prototype.createOscillator=function(){
   const node=create.call(this),start=node.start.bind(node),stop=node.stop.bind(node);let active=false;
   node.start=(...args)=>{active=true;window.contactTrace.active++;window.contactTrace.starts.push(values.get(node.frequency)??node.frequency.value);return start(...args)};
   const finish=()=>{if(active){active=false;window.contactTrace.active--}};
   node.addEventListener('ended',finish);node.stop=(...args)=>{finish();return stop(...args)};return node;
  };`});
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/game/1/4');
 await page.bringToFront();
 await page.locator('.variety-main').waitFor();
 await page.locator('[data-vision-ready=true]').waitFor();
 assert.equal(await page.evaluate(()=> (window as any).contactTrace.starts.length),0,'No contact autoplay');
 await page.getByRole('button',{name:'Tips: how to play',exact:true}).click();
 await page.getByRole('dialog').waitFor();
 await page.waitForFunction(()=>document.querySelector('[data-vision-paused=true]'));
 await page.keyboard.press('Escape');
 await page.getByRole('dialog').waitFor({state:'hidden'});
 await page.waitForFunction(()=>document.querySelector('[data-vision-paused=false]'));
 const id=await loadPress(page);
 await page.getByRole('button',{name:'Run press',exact:true}).click();
 try{await page.waitForFunction(()=> (window as any).contactTrace.starts.some((pitch:number)=>pitch>60&&pitch<100));}catch(error){console.log('CONTACT',await page.evaluate(()=>({trace:(window as any).contactTrace,hidden:document.hidden,muted:localStorage.getItem('sats_mastery_muted'),cue:document.querySelector('.game-screen-layout')?.getAttribute('data-campaign-cue'),prop:[...document.querySelectorAll('.campaign-setpiece')].map(e=>e.outerHTML.slice(0,250)),result:document.querySelector('.variety-main')?.getAttribute('data-result')})));throw error;}
 assert.equal(await page.locator('.game-screen-layout').getAttribute('data-campaign-cue'),'reward');
 assert.equal(await page.locator('.campaign-setpiece').getAttribute('data-contact-material'),'engine');
 await page.waitForFunction(previous=>document.querySelector('[data-mission-id]')?.getAttribute('data-mission-id')!==previous,id);
 await page.locator('.legend-dock-button').filter({hasText:'Sound'}).click();
 const before=await page.evaluate(()=> (window as any).contactTrace.starts.length);
 await loadPress(page);await page.getByRole('button',{name:'Run press',exact:true}).click();
 await page.waitForTimeout(550);
 assert.equal(await page.evaluate(()=> (window as any).contactTrace.starts.length),before,'Muted prop contacts remain silent');
 await page.evaluate(()=>{window.dispatchEvent(new Event('pagehide'));});
 await page.waitForFunction(()=> (window as any).contactTrace.active===0);
 assert.deepEqual(errors,[]);
 await mkdir('qa-artifacts/native-shell/effects',{recursive:true});
 await writeFile('qa-artifacts/native-shell/effects/results.json',JSON.stringify({noAutoplay:true,actorPausesForGuide:true,actualPressRunsWithEngineContact:true,mutedContactsSilent:true,pageHideCleansUp:true,runtimeErrors:errors,physicalAudioReview:'not run'},null,2));
 console.log('PASS: native actor pauses for guide; actual press triggers engine contact; no autoplay; mute and pagehide clean up sound');
}finally{await browser.close();}
