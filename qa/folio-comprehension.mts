/** Check the complete claim → evidence → reasoning flow, including the
 * physical comparison on the open book and a deliberately mistaken claim. */
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {openFolio} from './folio-fixture';
import {inspectPlayfield} from './folio-layout';
import {artworkInsetIssues} from './assert-artwork-insets';
import {READING_MISSIONS} from '../src/systems/content/english/readingMissions';

const {page,base,dir,env,w,h,errors,size,saved,close}=await openFolio();
const button=(name:string)=>page.getByRole('button',{name,exact:true});
const board=page.locator('[data-mission-id]');
const action=page.locator('.revision-footer .ui-button-primary').first();
const reports:unknown[]=[];
const issues:string[]=[];
const norm=(text:string)=>text.replace(/\s+/g,' ').trim();
let key='';
let missionId='';
async function inspect(moment:string) {
  await page.waitForTimeout(175);
  await page.evaluate(()=>document.fonts.ready);
  const checks=await page.evaluate(inspectPlayfield);
  checks.violations.push(...await artworkInsetIssues(page));
  // Perspective on the paper can pull the last letters towards the trim.
  // Include both the original and the substitute, even on an inactive leaf.
  if(key==='author' && moment!=='passage'){
    const edge=checks.notes.filter(s=>s.startsWith('edge '));
    checks.violations.push(...edge.map(s=>'book clearance '+s));
  }
  const error=errors.splice(0);
  const label=[key,missionId,moment].join('-');
  reports.push({key,id:missionId,moment,...checks,errors:error});
  await writeFile(dir+'/report.json',JSON.stringify(reports,null,2));
  for(const warning of [...checks.violations,...error])issues.push(label+' '+warning);
  if(checks.violations.length||error.length||checks.notes.length||key==='author'&&moment==='open')
    await page.screenshot({path:dir+'/'+label+'.png'});
}

try {
  page.setDefaultTimeout(8500);
  await size(env.TURN==='wide'?{width:h,height:w}:{width:w,height:h});
  for(const [slug,kind] of [['2/5','author'],['2/1','inference'],['4/5','compare']] as const) {
    if(env.ONLY&&!new RegExp(env.ONLY).test(kind))continue;
    if(key)await saved();
    key=kind;
    const missions=READING_MISSIONS[kind];
    const visited=new Set<string>();
    await page.goto(base+'/game/'+slug);
    await board.waitFor();
    await page.waitForTimeout(640);
    for(let round=0;round<missions.length;round++) {
      missionId=await board.getAttribute('data-mission-id')??'';
      const mission=missions.find(item=>item.id===missionId);
      assert.ok(mission&&!visited.has(missionId));
      visited.add(missionId);
      await inspect('open');
      const alternate=mission.swap;
      if(alternate) {
        const variant=page.getByRole('group',{name:'Compare wording'}).getByRole('button').last();
        await variant.tap();
        assert.equal(await variant.getAttribute('aria-pressed'),'true');
        await inspect('substitution');
      }
      await page.locator('.lexcoria-book-open').tap();
      await page.getByRole('dialog').waitFor();
      await page.waitForTimeout(210);
      const passage=page.locator('.reading-mission-passage');
      if(alternate){
        assert.equal(norm(await passage.innerText()),norm(mission.passage.replace(alternate.from,alternate.to)));
        await button('Original').tap();
      }
      assert.equal(norm(await passage.innerText()),norm(mission.passage));
      await inspect('passage');
      await button('Close passage').tap();
      await page.getByRole('dialog').waitFor({state:'hidden'});
      const valid=round!==1;
      const claim=button(mission.claims[valid?0:1]);
      await claim.tap();
      await action.tap();
      await button('Change idea').tap();
      assert.equal(await claim.getAttribute('aria-pressed'),'true');
      await action.tap();
      await inspect('proof');
      await button(mission.evidence[0]).tap();
      await action.tap();
      if(kind!=='author') {
        await inspect('reason');
        const reason=kind==='compare'?mission.secondEvidence![0]:mission.claims[1];
        await button(reason).tap();
        await action.tap();
      }
      await page.locator('.reading-mission-result').waitFor();
      assert.equal(await board.getAttribute('data-mission-step'),'result');
      assert.equal(await page.locator('.campaign-reading-field').getAttribute('data-cleared'),String(valid));
      const outcome=norm(await page.locator('.reading-mission-result').innerText());
      assert.ok(valid?outcome.startsWith('Success'):outcome.includes(norm(mission.claims[0]).slice(0,12)),outcome);
      await inspect('outcome');
      await action.tap();
      if(round<missions.length-1)await page.waitForFunction(prev=>document.querySelector('[data-mission-id]')?.getAttribute('data-mission-id')!==prev,missionId);
    }
    await button('Close results').waitFor();
    console.log('PASS',kind,visited.size,'unique passages, changed idea and evidence, success and mistake');
  }
  assert.deepEqual(issues,[]);
} catch(e) {
  await page.screenshot({path:dir+'/failed.png'});
  console.error('Stopped during',key,missionId);
  throw e;
} finally {await close();}
