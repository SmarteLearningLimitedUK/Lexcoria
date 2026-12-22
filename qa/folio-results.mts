/** Inspect an actual completed run through both device orientations. This
 * lets us inspect the rewards as well as the always-visible actions. */
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {openFolio} from './folio-fixture';
import {inspectPlayfield,describeLayout,inspectRewardMotion} from './folio-layout';
import {SPELLING_RULE_ENTRIES, statutoryEntries} from '../src/systems/content/english/spellingBank';

const {base,dir,page,env,w,h,size,errors,close}=await openFolio();
const known=[...SPELLING_RULE_ENTRIES,...statutoryEntries('Y34'),...statutoryEntries('Y56')];
const names=(name:string)=>page.getByRole('button',{name,exact:true});
const reports:unknown[]=[];
try {
  page.setDefaultTimeout(6000);
  if(env.LEVEL_UP) {
    // A genuine run across an XP boundary exercises the extra row and both bonuses.
    await page.route('**/rest/v1/child_progress?*', async route=>{
      if(route.request().method()!=='GET')return route.fallback();
      await route.fulfill({json:{player:{xp:80,level:1,avatarId:'barratt'},progression:null,revision:0},headers:{
        'access-control-allow-origin':route.request().headers().origin,'access-control-allow-credentials':'true',
      }});
    });
  }
  await page.goto(base+'/game/3/3');
  const word=page.getByRole('textbox',{name:'Your spelling',exact:true});
  await word.waitFor();
  const seen=new Set<string>();
  while(!await names('Collect XP').isVisible()){
    assert.ok(seen.size < 30);
    const id=await page.locator('[data-word-id]').getAttribute('data-word-id');
    const item=known.find(e=>e.id===id);
    assert.ok(item && !seen.has(item.id));
    seen.add(item.id);
    await word.fill(item.word);
    await names('Strike anvil').tap();
    await names('Next rune').tap();
  }
  assert.equal(seen.size,12);
  await names('Collect XP').tap();
  await names('Close results').waitFor();
  const animation=await page.evaluate(inspectRewardMotion);
  await writeFile(dir+'/motion.json',JSON.stringify(animation,null,2));
  assert(animation.frames>3 && Math.max(animation.horizontal,animation.vertical,animation.escaped)<=1,JSON.stringify(animation));
  await names('Next Level').waitFor();
  await page.waitForTimeout(env.RENDER==='webgpu'?3300:1150);
  const progress=page.getByRole('progressbar',{name:'Level progress'});
  const expected=await page.evaluate(()=>{
    const key=Object.keys(localStorage).find(k=>k.startsWith('sats-legends-save:english:'))!;
    const player=JSON.parse(localStorage.getItem(key)!).state.player;
    return {current:player.currentXp,level:player.level};
  });
  assert.equal(typeof expected.current,'number');
  if(env.LEVEL_UP){
    assert.ok(expected.level>1);
    await page.getByText('Level Up!',{exact:true}).first().waitFor();
    assert.ok(await page.locator('.level-result-bonuses > div > div').count()>=2);
  }
  const sizes = env.SAFE ? [[w,h],[h,w]] : [[320,568],[568,320],[375,667],[667,375],[390,844],[844,390],[768,1024],[1024,768],[1366,1024]];
  for (const [width,height] of sizes) {
    await size({width,height});
    await page.waitForTimeout(340);
    const checks=await page.evaluate(inspectPlayfield);
    const shown=await progress.getAttribute('aria-valuenow');
    if(shown!==String(expected.current)) checks.violations.push('XP changed on rotate '+shown+' expected '+expected.current);
    const meter=page.locator('.level-result-progress-meter');
    if(!(await meter.innerText()).toLowerCase().includes('level '+expected.level))checks.violations.push('Wrong displayed level');
    const trace=await page.evaluate(describeLayout,'.level-result-card,.level-result-content,.level-result-stats,.level-result-bonuses,.level-result-medals,.level-result-progression,.adventure-result-hero,.adventure-hero-caption,.vision-character');
    const key=width+'x'+height;
    await page.screenshot({path:dir+'/'+key+'.png'});
    reports.push({key,trace,shown,expected,...checks,errors:[...errors]});
    if(checks.violations.length)console.log(key,checks.violations.slice(0,4));
    assert.ok(await names('Map').isVisible() && await names('Next Level').isEnabled());
  }
  assert.deepEqual(errors,[]);
  assert.ok(reports.every((r:any)=>!r.violations.length));
  console.log('PASS results, '+reports.length+' rotations and 12 dictated words');
} finally {
  await writeFile(dir+'/report.json',JSON.stringify(reports,null,2));
  await close();
}
