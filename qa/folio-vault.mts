/** Target the real sockets, including a nonsequential drop, then finish all six rounds. */
import {openFolio} from './folio-fixture';
import {inspectPlayfield} from './folio-layout';
import {artworkInsetIssues} from './assert-artwork-insets';
import {VOICE_ADVENTURES} from '../src/systems/content/english/adventurePuzzles';
import {turnVault,vaultSlot} from '../src/games/english/voiceVault';
import assert from 'node:assert/strict';
import {turnStage} from './fixtures/turn-stage';
import {writeFile} from 'node:fs/promises';
import type {Locator} from 'playwright';
const {page,base,mode,env,dir,errors,engine,w,h,size,close}=await openFolio();
const records:any[]=[];
const shot=async(key:string,image=false)=>{
  await page.waitForTimeout(260);
  const r={key,number:key,...await page.evaluate(inspectPlayfield),errors:errors.splice(0)};
  const issues=await page.evaluate(()=>{
    const question=document.querySelector('.game-question-card')?.getBoundingClientRect();
    const view=document.querySelector('.campaign-column-scene')?.getBoundingClientRect();
    const board=document.querySelector('.adventure-workbench')?.getBoundingClientRect();
    const buttons=document.querySelector('.game-screen-bottom')?.getBoundingClientRect();
    const issues:string[]=[];
    if(!question||!view||!board||!buttons)return ['vault missing'];
    if(view.top<question.bottom-2)issues.push('scenery over question');
    if(Math.min(board.right,view.right)>Math.max(board.left,view.left)+2 && board.top<view.bottom-2)issues.push('scenery over board');
    if(board.bottom>buttons.top+1)issues.push('board over actions');
    for(const el of document.querySelectorAll<HTMLElement>('.adventure-order-slot,.adventure-token,.adventure-actor-options button')){
      if(!el.offsetWidth)continue;
      if(el.getBoundingClientRect().height<47.9 && !el.closest('.adventure-actor-options'))issues.push('phrase below 48');
      if(parseFloat(getComputedStyle(el).fontSize)<15.95)issues.push('small phrase');
      if(el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2)issues.push('clipped phrase '+el.innerText);
    }
    // Element scroll size misses single words that run flush against a socket.
    // Measure each line against the rendered gold edge instead.
    for(const slot of document.querySelectorAll<HTMLElement>('[data-vault-slot].is-filled')){
      const span=slot.querySelector('span');
      if(!span||!slot.offsetWidth)continue;
      const range=new Range();
      range.selectNodeContents(span);
      const rect=slot.getBoundingClientRect();
      for(const line of range.getClientRects()){
        if(Math.min(line.left-rect.left,rect.right-line.right)<5.9)
          issues.push('socket text against trim '+span.textContent);
      }
    }
    return issues;
  });
  r.violations.push(...issues,...await artworkInsetIssues(page));
  records.push(r);
  if(image||r.violations.length||key==='voice-vault-1-assembled')await page.screenshot({path:dir+'/'+key+'.png'});
  await writeFile(dir+'/report.json',JSON.stringify(records,null,2));
  if(r.violations.length||r.errors.length)console.log(key,r.violations,r.errors);
};
const wide=env.TURN==='wide';
const orient=async(landscape:boolean)=>{
  await size(landscape?{width:h,height:w}:{width:w,height:h});
  await page.waitForTimeout(360);
};
const slot=(id:number)=>page.locator('[data-vault-slot="'+id+'"]');
const token=(id:number)=>page.locator('[data-token-id="'+id+'"]');
const submit=page.locator('.game-screen-bottom button').first();
const cdp=engine==='chromium'&&!env.MOUSE_DRAG?await page.context().newCDPSession(page):null;
const centre=async(el:Locator)=>{
  const box=await el.boundingBox();
  assert(box);return {x:box.x+box.width/2,y:box.y+box.height/2};
};
async function drag(id:number,place:number) {
  const a=await centre(token(id)),b=await centre(slot(place));
  if(cdp){
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[a]});
    for(let i=1;i<=7;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:a.x+(b.x-a.x)*i/7,y:a.y+(b.y-a.y)*i/7}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{
    await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(b.x,b.y,{steps:8});await page.mouse.up();
  }
  await page.waitForTimeout(115);
}
const filled=async()=>page.locator('.adventure-order-slot.is-filled').count();
try{
  for(const row of VOICE_ADVENTURES) {
    const a=row.answer;
    assert.deepEqual(turnVault([],a[2],3,2),[-1,-1,a[2]]);
    assert.equal(a.map((id,i)=>vaultSlot(row.tokens[id],i,a.length)).join(' '),a.map(id=>row.tokens[id]).join(' '));
  }
  await orient(wide);
  await page.goto(base+'/game/3/5');
  const stage=page.locator('[data-puzzle-id]');
  const seen=new Set<string>();
  for(let i=0;i<VOICE_ADVENTURES.length;i++){
    await stage.waitFor();
    const id=await stage.getAttribute('data-puzzle-id');
    assert(id);assert(!seen.has(id));seen.add(id);
    const puzzle=VOICE_ADVENTURES.find(p=>p.id===id)!;
    const a=puzzle.answer;
    await page.evaluate(()=>document.fonts.ready);
    if(!i&&mode!=='still')await page.locator('[data-realm-ready=true]').waitFor();
    await shot(id+'-begin',!i||id==='voice-vault-1');
    // The longest noun phrase must fit before selection in both orientations,
    // regardless of the order in which the six sentences are drawn.
    if (w===320 || w===768) {
      await orient(!wide);
      await shot(id+'-reoriented',id==='voice-vault-1');
      await orient(wide);
      assert.equal(await stage.getAttribute('data-puzzle-id'),id);
    }
    assert(await submit.isDisabled());
    if(!i){
      await drag(a[1],1);
      assert.equal(await filled(),1);assert.match(await slot(1).innerText(),new RegExp(puzzle.tokens[a[1]]));
      await drag(a[0],2);
      await drag(a[1],2);
      assert.equal(await filled(),2);
      assert.equal((await slot(2).innerText()).trim(),vaultSlot(puzzle.tokens[a[1]],2,3));
      await drag(a[2],2);
      assert.equal(await filled(),2);assert.equal(await token(a[1]).getAttribute('aria-pressed'),'false');
      await orient(!wide);
      await shot(id+'-turned',true);
      assert.equal(await filled(),2);assert(await submit.isDisabled());
      await slot(1).tap();
      assert.equal(await filled(),1);assert(await slot(2).isEnabled());
      await orient(wide);
      await token(a[0]).tap();
      await shot(id+'-gap',true);
      await drag(a[1],1);
    }else for(const n of a)await token(n).tap();
    await shot(id+'-assembled',!i);
    assert.equal(await filled(),3);
    for(let j=0;j<a.length;j++)assert.equal((await slot(j).innerText()).trim(),puzzle.tokens[a[j]]);
    await submit.tap();
    const actor=page.locator('.adventure-actor-options').getByRole('button',{name:puzzle.actorCheck![0],exact:true});
    await actor.waitFor({timeout:3200});
    await shot(id+'-actor',!i);
    if(i===1){
      await actor.tap();
      await page.getByRole('button',{name:'Edit sentence'}).tap();
      assert.equal(await filled(),3);
      await submit.tap();
      assert(await submit.isDisabled());
    }
    await actor.tap();
    await shot(id+'-key',!i);
    const key=page.getByRole('button',{name:'Turn the vault key'});
    if(i%2===0&&await key.isVisible()){
      if(i===2)await key.tap();
      else await turnStage(key,i===4,dir+'/wind-key-'+i+'.png');
    } else await submit.tap();
    await page.locator('[data-result="success"]').waitFor();
    await shot(id+'-feedback',!i);
    if(i<VOICE_ADVENTURES.length-1)await page.waitForFunction(id=>{const el=document.querySelector('[data-puzzle-id]');return el&&el.getAttribute('data-puzzle-id')!==id;},id);
  }
  await page.locator('.level-result-content').waitFor();
  assert.equal(seen.size,6);
  assert(records.every(r=>!r.errors.length&&!r.violations.length));
  console.log('PASS 6 vault sentences, 6 agents, slot swaps and displacement, undo, rotation, edit, final result');
}catch(e){await page.screenshot({path:dir+'/failed.png'});throw e;}finally{await close();}
