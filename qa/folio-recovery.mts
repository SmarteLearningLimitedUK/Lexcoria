/** Interrupt a real game at its first winning write, then cold-load the signed-in
 * child again. The only server is the local account fixture. Do this both before
 * delivery and after a successful write whose acknowledgement was lost. */
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { openFolio } from './folio-fixture';
import { SPELLING_RULE_ENTRIES, statutoryEntries } from '../src/systems/content/english/spellingBank';

const {base,dir,env,errors,page,engine,close,requests} = await openFolio();
const afterCommit=env.ACK === 'lost';
const child='00000000-0000-4000-8000-000000000002';
const box='legends-outbox:'+child+':english';
const key='sats-legends-save:english:'+child;
const profile='maths_quest_player_v2:english:'+child;
const names=(name:string)=>page.getByRole('button',{name,exact:true});
const known=[...SPELLING_RULE_ENTRIES,...statutoryEntries('Y34'),...statutoryEntries('Y56')];
const saved=()=>page.evaluate(({key,profile})=>{
  const state=JSON.parse(localStorage.getItem(key)??'{}').state;
  const player=JSON.parse(localStorage.getItem(profile)??'{}');
  return {level:state.levels['3-3'],xp:state.player.totalXpEarned,stars:state.totalStars,sessions:player?.telemetry?.sessionsPlayed};
},{key,profile});
try{
  await page.addInitScript((afterCommit:boolean)=>{
    const pass=window.fetch.bind(window);
    if(sessionStorage.getItem('folio-interruption'))return;
    window.fetch=async(input, options)=>{
      const url=input instanceof Request?input.url:String(input);
      if(url.endsWith('/rpc/save_child_progress')){
        const json=input instanceof Request?await input.clone().text():String(options?.body);
        const data=JSON.parse(json);
        if(data?.progression_data?.levels?.['3-3']?.completed){
          if(afterCommit){
            const reply=await pass(input,options);
            if(!reply.ok)throw new Error('Fixture did not confirm write');
            await reply.text();
          }
          sessionStorage.setItem('folio-interruption',data.request_id);
          return await new Promise<Response>(()=>{});
        }
      }
      return pass(input,options);
    };
  },afterCommit);
  await page.goto(base+'/game/3/3');
  const word=page.getByRole('textbox',{name:'Your spelling',exact:true});
  await word.waitFor();
  let rounds=0;
  while(!await names('Collect XP').isVisible()){
    assert.ok(++rounds<=30);
    const id=await page.locator('[data-word-id]').getAttribute('data-word-id');
    const item=known.find(e=>e.id===id);
    assert.ok(item);
    await word.fill(item.word);
    await names('Strike anvil').tap();
    await names('Next rune').tap();
  }
  await names('Collect XP').tap();
  await names('Close results').waitFor();
  await page.waitForFunction(()=>!!sessionStorage.getItem('folio-interruption'));
  const interrupted=await page.evaluate(box=>({
    id:sessionStorage.getItem('folio-interruption'),
    queued:JSON.parse(localStorage.getItem(box)??'{}').attempt?.requestId,
  }),box);
  assert.ok(interrupted.id);
  assert.equal(interrupted.id,interrupted.queued);
  const before=await saved();
  assert.ok(before.level.completed && before.stars>0 && before.xp>0);
  assert.equal(before.level.timesPlayed,1);
  const acknowledged=()=>requests.filter(r=>r.path.endsWith('save_child_progress') && r.body?.request_id===interrupted.id).length;
  assert.equal(acknowledged(),afterCommit?1:0);
  await page.reload({waitUntil:'domcontentloaded'});
  await word.waitFor();
  await page.waitForFunction(box=>!localStorage.getItem(box),box,{timeout:14000});
  await page.waitForTimeout(550);
  const after=await saved();
  assert.deepEqual(after,before);
  assert.equal(acknowledged(),1,'Each winning request must reach the fixture exactly once');
  assert.deepEqual(errors,[]);
  const report={engine,afterCommit,rounds,before,after,deliveries:acknowledged(),errors};
  await writeFile(dir+'/report.json',JSON.stringify(report,null,2));
  console.log('PASS',engine,afterCommit?'lost reply':'interrupted write',rounds,'words, one play, one commit, stable XP, stars and completion');
}finally{
  await close();
}
