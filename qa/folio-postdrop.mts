/** Real Chromium pointer sequence through the clockwork sockets. */
import { openFolio } from './folio-fixture';
import { readFile,writeFile } from 'node:fs/promises';
import { TENSE_TIMELINE_ROUNDS } from '../src/systems/content/english/tenseTimeline';
import assert from 'node:assert/strict';
import type { Locator } from 'playwright';

const {page,ctx,base,size,close,saved,errors,dir,env}=await openFolio();
const hash=JSON.parse(await readFile(env.FOLIO_OUTPUT+'/assets.json','utf8')).hash;
const board=page.locator('.tense-raid');
const button=(name:string)=>page.getByRole('button',{name,exact:true});
const visits:{ width:number; height:number; id:string|null; test:string; detail:string }[]=[];
const touch=await ctx.newCDPSession(page);
type Point={x:number,y:number,id:number};
const hit=async(which:Locator,id=0)=>{
 const b=await which.boundingBox();assert.ok(b);
 return {x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2),id};
};
const send=async(type:'touchStart'|'touchMove'|'touchEnd'|'touchCancel',...points:Point[])=>{
 await touch.send('Input.dispatchTouchEvent',{type,touchPoints:points});
};
const phase=()=>board.getAttribute('data-phase');
const drag=async(a:Point,b:Point)=>{await send('touchStart',a);await send('touchMove',b);await send('touchEnd')};
try{
 for(const [width,height] of [[667,375],[320,568],[390,844],[1024,768]]){
  await size({width,height});
  for(const test of ['cancel','escape','second-finger','duplicate-click']){
   console.log('start',width,test);
   await page.goto(base+'/game/1/2',{waitUntil:'domcontentloaded'});
   await board.waitFor();await page.evaluate(()=>document.fonts.ready);
   await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity==='1');
   const id=await board.getAttribute('data-timeline-id');
   const round=TENSE_TIMELINE_ROUNDS.find(x=>x.id===id)!;
   const gear=button(round.forms[0]);
   const a=await hit(gear);
   const socket=page.getByRole('button',{name:new RegExp('^'+round.point+' socket','i')});
   const b=await hit(socket);
   const pulse=button('Send pulse');
   const c=await hit(pulse);
   let detail='';
   if(test==='cancel'){
     await send('touchStart',a);await send('touchMove',b);await send('touchCancel');
     await page.waitForTimeout(50);
     assert.equal(await pulse.isEnabled(),false);
     assert.equal(await board.locator('[data-routed="true"]').count(),0);
     assert.equal(await board.locator('.mission-drag-ghost').count(),0);
     detail='An interrupted drag left no placement or ghost';
   }
   if(test==='second-finger'){
     const other=await hit(button(round.forms[1]),1);
     await send('touchStart',a);await send('touchStart',a,other);await send('touchMove',b,other);
     await send('touchEnd');
     detail='A second finger did not replace the dragged word';
   }else await drag(a,b);
   assert.equal(await gear.getAttribute('aria-pressed'),'true',test+' word');
   assert.equal(await socket.getAttribute('aria-pressed'),'true',test+' socket');
   assert.ok(await pulse.isEnabled());
   if(test==='escape'){
     await drag(c,b);
     await page.waitForTimeout(720);
     assert.equal(await phase(),'wiring');
     assert.equal(await board.locator('[data-lit=true]').count(),0);
     detail='Sliding off the button did not submit, and a later deliberate tap worked';
   }
   if(test==='duplicate-click'||test==='escape'){
     // Bypass a browser-generated click in order to simulate the missing
     // compatibility event. Then insert a delayed one and check only one advance.
     await page.evaluate(()=>{
       document.addEventListener('click',e=>{
         if(e.isTrusted&&e.detail>0) e.stopImmediatePropagation();
       },{capture:true});
     });
     if(test==='duplicate-click') detail='A recovered tap and later compatibility click advanced once';
   }
   await send('touchStart',c);await send('touchEnd');
   await page.locator('.tense-raid[data-phase=powered]').waitFor({timeout:2000});
   if(test==='duplicate-click'){
     await button('Next circuit').dispatchEvent('click',{detail:1});
     await page.waitForTimeout(140);
     assert.equal(await phase(),'powered');
   }
   assert.equal(await board.locator('[data-lit=true]').count(),1);
   await button('Next circuit').focus();await page.keyboard.press('Enter');
   assert.notEqual(await board.getAttribute('data-timeline-id'),id);
   assert.equal(await phase(),'wiring');
   assert.equal(await board.locator('[data-lit=true]').count(),1);
   assert.equal(await page.locator('.legend-hud-lives').getAttribute('aria-label'),'3 of 3 lives remaining');
   assert.deepEqual(errors,[]);
   visits.push({width,height,id,test,detail});
   console.log(width,height,test,id,'pass');
   await saved();
  }
 }
 assert.equal(visits.length,16);
 await writeFile(dir+'/control.json',JSON.stringify({hash,platform:'Chromium, Playwright touch and simulated compatibility click',visits},null,2)+'\n');
} catch(e){console.log('Recorded',visits.length);await page.screenshot({path:dir+'/issue.png'});throw e} finally{await close()}
