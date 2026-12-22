import { artworkInsetIssues } from './assert-artwork-insets';
/** Drive the shipped UI with the same questions and hand gestures a learner sees. */
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import type { Page } from 'playwright';
import { selectPassageQuote } from './fixtures/select-passage-quote';
import { openFolio } from './folio-fixture';
import { describeLayout, inspectPlayfield } from './folio-layout';

import { getGameOrientation } from '../src/design/gameOrientation';
import { GRAMMAR_GAUNTLET_QUESTIONS, PUNCTUATION_PANIC_QUESTIONS, PUNCTUATION_MASTERY_QUESTIONS } from '../src/systems/content/english/satsSpec';
import { makeReadingQuestions } from '../src/systems/content/english/assessmentQuestions';
import { GPS_REVISION_QUESTIONS } from '../src/systems/content/english/gpsBank';
import { SURGERY_MISSIONS, CIRCUIT_MISSIONS, SUMMIT_MISSIONS } from '../src/systems/content/english/varietyMissions';
import { TENSE_TIMELINE_ROUNDS } from '../src/systems/content/english/tenseTimeline';
import { READING_MISSIONS } from '../src/systems/content/english/readingMissions';
import { WORD_DEFENCE_WAVES } from '../src/systems/content/english/wordDefence';
import { SPELLING_RULE_ENTRIES } from '../src/systems/content/english/spellingBank';


const {env,mode,dir,base,page,errors,games,w,h,size:resizeView,close} = await openFolio();
const results: Record<string,unknown>[] = [];
let number='', key='', frame=0;
const record = async (moment:string) => {
  await page.waitForTimeout(Number(env.DELAY ?? 140));
  await page.evaluate(async()=>await document.fonts.ready);
  // The page-turn animation temporarily tilts adjacent paragraphs. Measure
  // the final surfaces once their opening transitions are complete.
  if (await page.locator('.reading-book-overlay').count()) {
    await page.evaluate(()=>Promise.all([...document.querySelectorAll('.reading-book-overlay,.reading-scroll-panel')]
      .flatMap(el=>el.getAnimations()).filter(a=>Number(a.effect?.getComputedTiming().endTime)<500)
      .map(a=>a.finished.catch(()=>undefined))));
  }
  const checks=await page.evaluate(inspectPlayfield);
  const insets=await artworkInsetIssues(page);
  checks.violations.push(...insets);
  const shot=number+'-'+key+'-'+(++frame)+'-'+moment;
  const status=await page.evaluate(()=>{
    const main=document.querySelector('.game-screen-layout');
    const stage=main?.querySelector<HTMLElement>('[data-folio]');
    return {
      screen:main?.getAttribute('data-game'),
      backend: stage?.dataset.backend,
      text:(main as HTMLElement)?.innerText?.slice(0,450),
      parts:stage?.dataset.parts,
      free:[...document.querySelectorAll('textarea, input:not([type="range"]):not([type="radio"]):not([type="checkbox"]),[contenteditable=true]')].filter(e=>e.clientHeight&&e.clientWidth).length,
      scroll:Math.max(document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight),
    };
  });
  if(status.screen!==key)checks.violations.push('unexpected navigation');
  if(status.free && key!=='spellbound_forge') checks.violations.push('free text field');
  if(status.scroll>1) checks.violations.push('fullscreen overflow');
  if(!env.NO_CAPTURE||checks.violations.length)await page.screenshot({path:dir+'/'+shot+'.png'});
  const trace=env.TRACE?await page.evaluate(describeLayout,env.TRACE):undefined;
  results.push({key,number,shot,moment,trace,...status,...checks,errors:[...errors]});
  if(checks.violations.length) console.log('layout',shot,checks.violations.slice(0,2).join(' / '));
};
const pace = async (p:Page) => {assert.equal(p,page);await record('action');};
const labelled = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

// The ordinary playthrough uses the footer. A separate pass must use the
// stage directly, including in the frame after an answer is selected.
async function perform(target: ReturnType<Page['locator']>) {
  if(!env.DIRECT)return target.tap();
  const lever=page.locator('.folio-lever:visible');
  await lever.waitFor();
  await page.evaluate(async()=>{for(let i=0;i<5;i++) await new Promise(requestAnimationFrame)});
  const info=await lever.evaluate(el=>{
    const host=el.closest('.folio') as HTMLElement;
    const rect=el.getBoundingClientRect();
    return {x:rect.left+rect.width/2,y:rect.top+rect.height/2,width:rect.width,height:rect.height,
      gesture:el.getAttribute('data-gesture')!, ready:host.dataset.realmReady,
      reachable:el.contains(document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2))};
  });
  assert.ok(info.width>=44 && info.height>=44 && info.reachable,JSON.stringify(info));
  if(mode==='webgpu')assert.equal(info.ready,'true',key+' lost its live stage');
  if(env.DIRECT==='tap')return lever.tap();
  const vector=({launch:[1,0],fire:[1,0],lift:[0,-1],pull:[0,1],strike:[0,1]} as Record<string,number[]>)[info.gesture];
  assert.ok(vector);
  await page.mouse.move(info.x,info.y);
  await page.mouse.down();
  await page.mouse.move(info.x+46*vector[0],info.y+46*vector[1],{steps:10});
  await page.mouse.up();
}

async function readingMission(page:Page,kind:keyof typeof READING_MISSIONS) {
  const missionId=await page.locator('[data-mission-id]').getAttribute('data-mission-id');
  const mission=READING_MISSIONS[kind].find(item=>item.id===missionId)!;
  if(kind==='author' && mission.swap) {
    const swap=page.locator('.author-book-pages button').last();
    await swap.tap();
    assert.equal(await swap.getAttribute('aria-pressed'),'true');
    await record('new-word');
  }
  await page.locator('.lexcoria-book-open').tap();
  const dialog=page.getByRole('dialog');
  await dialog.waitFor();
  await record('read');
  await dialog.getByRole('button',{name:'Close passage'}).tap();
  await dialog.waitFor({state:'hidden'});
  for(const choice of [mission.claims[0],mission.evidence[0],kind==='inference'?mission.claims[1]:mission.secondEvidence?.[0]]){
    if(!choice)continue;
    await labelled(page,choice).tap();
    await record('pin');
    const target=page.locator('.revision-footer .ui-button-primary').first();
    if(kind==='author') await target.tap();
    else await perform(target);
  }
  await page.locator('.reading-mission-result').getByText('Success',{exact:true}).waitFor();
}

async function punctuation(page:Page) {
  const board=page.locator('.english-punctuation-playfield');
  const id=await board.getAttribute('data-question-id');
  const question=PUNCTUATION_PANIC_QUESTIONS.find(item=>item.id===id);
  assert.ok(question);
  const hp=page.getByRole('progressbar',{name:'Punctuation Phantom health'});
  const before=Number(await hp.getAttribute('aria-valuenow'));
  for(const [index,gap] of question.parts.filter(x=>typeof x!=='string').entries()) {
    const slot=board.locator('[data-placement-target]').nth(index);
    await slot.tap();
    await board.locator('.punctuation-cast-tray').getByRole('button',{name:gap.correct||'No mark',exact:true}).tap();
    assert.equal(await slot.getAttribute('data-punctuation-value'),gap.correct);
  }
  assert.equal(Number(await hp.getAttribute('aria-valuenow')),before);
  await record('loaded');
  await perform(labelled(page,'Cast spell'));
  await page.waitForFunction(before=>Number(document.querySelector('[aria-label="Punctuation Phantom health"]')?.getAttribute('aria-valuenow'))<before,before);
  assert.equal(Number(await hp.getAttribute('aria-valuenow')),before-question.difficulty);
}
const demos: Record<string, { play: (page: Page) => Promise<void> }> = {
  punctuation_panic: { play: page => punctuation(page) },
  grammar_gauntlet: { async play(page) {
    const id = await page.locator('[data-round-id]').getAttribute('data-round-id');
    const question = GRAMMAR_GAUNTLET_QUESTIONS.find(item => item.id === id)!;
    const index = question.sentence.split(/\s+/).findIndex(word => word.replace(/[.,!?;:]/g, '') === question.wrongWord);
    await page.locator('button[data-word-index]').nth(index).tap();
    await page.locator('.manuscript-choices button').filter({ hasText: question.replacements[question.correctReplacementIndex] }).and(labelled(page, question.replacements[question.correctReplacementIndex])).tap();
    await page.locator('.manuscript-choices .sats-answer-btn--selected').waitFor();
    await pace(page);
    await perform(labelled(page, 'Submit'));
    await page.locator('.grammar-adventure-main[data-result="success"]').waitFor();
  } },
  tense_trials: { async play(page) {
    const id = await page.locator('[data-timeline-id]').getAttribute('data-timeline-id');
    const round = TENSE_TIMELINE_ROUNDS.find(item => item.id === id)!;
    await labelled(page,round.forms[0]).tap();
    await page.getByRole('button',{name:new RegExp('^'+round.point+' socket','i')}).tap();
    await record('routed');
    await labelled(page,'Send pulse').tap();
    await page.locator('.tense-raid[data-phase="powered"]').waitFor();
  } },
  sentence_surgery: { async play(page) {
    const id = await page.locator('[data-mission-id]').getAttribute('data-mission-id');
    const mission = SURGERY_MISSIONS.find(item => item.id === id)!;
    await labelled(page, mission.diagnosis[0]).tap();
    await pace(page);
    await perform(labelled(page, 'Confirm diagnosis'));
    for (const [slot, part] of mission.pieces.entries()) {
      await page.getByRole('group', { name: 'Scrambled sentence parts' }).getByRole('button', { name: part, exact: true }).tap();
      await page.locator(`.campaign-sentence-sockets [data-placement-target="${slot}"]`).tap();
    }
    await pace(page);
    await page.locator('.game-screen-bottom .ui-button-primary').tap();
    await page.locator('.variety-main[data-result="correct"]').waitFor();
  } },
  cohesion_connector: { async play(page) {
    const id = await page.locator('[data-mission-id]').getAttribute('data-mission-id');
    const mission = CIRCUIT_MISSIONS.find(item => item.id === id)!;
    for (const [slot, token] of mission.answer.entries()) {
      await page.locator(`.mission-circuit-board [data-rune-id="${token}"]`).tap();
      await labelled(page, `Socket ${slot + 1}`).tap();
      await page.locator(`[data-placement-target="${slot}"].sats-answer-btn--selected`).waitFor({ state: 'attached' });
      await pace(page);
    }
    for (let turn = 0; turn < 8; turn++) await page.locator('.mission-crank').press('ArrowRight');
    await page.locator('.variety-main[data-result="correct"]').waitFor();
  } },
  punctuation_mastery: { async play(page) {
    const id = await page.locator('.engraving-press').getAttribute('data-question-id');
    const question = PUNCTUATION_MASTERY_QUESTIONS.find(item => item.id === id)!;
    const slots = question.parts.filter(part => typeof part !== 'string');
    for (const [slot, part] of slots.entries()) {
      await labelled(page, `Slot ${slot + 1}`).tap();
      await labelled(page, part.correct || 'No mark').tap();
    }
    await labelled(page, 'Stamp plate').tap();
    await page.getByText('Plate printed.', { exact: true }).waitFor();
  } },
  inference_island: { play: page => readingMission(page, 'inference') },
  evidence_hunter: { async play(page) {
    const source=page.locator('.evidence-source-line').first();
    await source.tap();
    assert.equal(await source.getAttribute('aria-pressed'),'true');
    await record('pin');
    await source.tap();
    assert.equal(await source.getAttribute('aria-pressed'),'false');
  } },
  word_meaning_woods: { async play(page) {
    for (const id of [0, 1]) {
      const cover = page.locator(`[data-card-id="${id}"] .mission-scratch-cover`);
      if (id === 0) await cover.tap();
      else for (let stroke=0;stroke<4;stroke++) await cover.press('Space');
      await page.locator(`[data-card-id="${id}"] .mission-revealed-rune`).tap();
      await page.locator(`[data-card-id="${id}"][data-face-up="true"]`).waitFor();
      await pace(page);
    }
    assert.equal(await page.locator('.mission-memory-card.sats-answer-btn--correct').count(), 2);
  } },
  summit_summariser: { async play(page) {
    const id = await page.locator('[data-mission-id]').getAttribute('data-mission-id');
    const mission = SUMMIT_MISSIONS.find(item => item.id === id)!;
    for (const fact of mission.essential) {
      await page.locator(`[data-fact-id="${fact}"]`).tap();
      await pace(page);
    }
    await page.locator('.mission-climb-control').press('ArrowUp');
    await page.locator('.variety-main[data-result="correct"]').waitFor();
  } },
  author_intent_arena: { play: page => readingMission(page, 'author') },
  text_detective: { async play(page) {
    await page.locator('.lexcoria-draggable-choice').first().tap();
    await page.locator('.lexcoria-draggable-choice.sats-answer-btn--selected').waitFor();
    await pace(page);
    await perform(labelled(page, 'File clue'));
  } },
  clause_crusher: { async play(page) {
    const stone = page.locator('.clause-stone').first();
    await stone.tap();
    await page.locator('.clause-plan-drop[data-filled="true"]').waitFor();
    await pace(page);
    await stone.tap();
    await page.locator('.clause-plan-drop[data-filled="false"]').waitFor();
  } },
  word_class_wars: { async play(page) {
    const id = await page.locator('[data-puzzle-id]').getAttribute('data-puzzle-id');
    const wave = WORD_DEFENCE_WAVES.find(item => item.id === id)!;
    for (const [token, category] of wave.answer.entries()) {
      const source = page.locator(`.word-class-word-bank [data-token-id="${token}"]`);
      const target = page.locator(`[data-sort-target="${category}"]`);
      const start = await source.boundingBox();
      const finish = await target.boundingBox();
      assert.ok(start && finish);
      await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
      await page.mouse.down();
      await page.mouse.move(finish.x + finish.width / 2, finish.y + finish.height / 2, { steps: 12 });
      await page.mouse.up();
      await target.locator(`[data-token-id="${token}"]`).waitFor();
      await pace(page);
    }
    await perform(labelled(page, 'Fire towers'));
    await page.locator('.rune-defence-arena[data-outcome="firing"]').waitFor();
  } },
  spellbound_forge: { async play(page) {
    const id = await page.locator('[data-word-id]').getAttribute('data-word-id');
    const entry = SPELLING_RULE_ENTRIES.find(item => item.id === id)!;
    await page.getByRole('textbox', { name: 'Your spelling' }).pressSequentially(entry.word, { delay: 115 });
    await pace(page);
    await perform(labelled(page, 'Strike anvil'));
    await page.locator('[data-forge-state="forged"]').waitFor();
  } },
  noun_phrase_builder: { async play(page) {
    const choices = page.locator('.game-screen-main button.lexcoria-draggable-choice');
    await choices.first().tap();
    await page.locator('.lexcoria-phrase-slot.sats-answer-btn--selected').first().waitFor();
    await pace(page);
    await choices.nth(1).tap();
  } },
  voice_switch_vault: { async play(page) {
    await page.locator('.adventure-token-bank .adventure-token').first().tap();
    await page.locator('.adventure-order-slot.is-filled').first().waitFor();
    await pace(page);
    await page.locator('.adventure-token-bank .adventure-token:not([aria-pressed="true"])').first().tap();
  } },
  formal_fixer: { async play(page) {
    await page.locator('.adventure-token-bank .adventure-token').first().tap();
    await page.locator('.adventure-token-bank button[aria-pressed="true"]').waitFor();
    await pace(page);
    await perform(labelled(page, 'Send letter'));
  } },
  trial_of_reading: { async play(page) {
    const id = await page.locator('.revision-assessment-main').getAttribute('data-question-id');
    const question = makeReadingQuestions().find(item => item.id === id)!;
    await labelled(page, 'Open passage').tap();
    await pace(page);
    await page.getByRole('dialog').getByRole('button', { name: 'Close passage' }).tap();
    if (question.type === 'quote') {
      await selectPassageQuote(page.locator('.passage-quote-picker'), question.quote);
    } else {
      const options = question.type === 'mcq' ? [question.choices[question.answerIndex]] : question.answerIndices.map(index => question.sentences[index]);
      for (const option of options) await labelled(page, option).tap();
      await page.locator('.revision-paper-options button[aria-pressed="true"]').first().waitFor();
    }
    await pace(page);
    await labelled(page, 'Submit').tap();
  } },
  trial_of_gps: { async play(page) {
    const id = await page.locator('.revision-assessment-main').getAttribute('data-question-id');
    const question = GPS_REVISION_QUESTIONS.find(item => item.id === id)!;
    await labelled(page, question.choices[question.answerIndex]).tap();
    await pace(page);
    await labelled(page, 'Submit').tap();
  } },
  story_sequencer: { async play(page) {
    for (const index of [0, 1]) {
      await page.locator('[data-sequence-stage] .story-dispatch-event').first().tap();
      await page.locator('.lexcoria-sequence-slot').nth(index).tap();
      await page.locator('.lexcoria-sequence-slot--filled').nth(index).waitFor();
      await pace(page);
    }
    const first=page.locator('.lexcoria-sequence-slot').first();
    await first.tap();
    await first.tap();
    assert.ok(!(await first.getAttribute('class'))?.includes('slot--filled'));
  } },
  fact_or_fiction_forge: { async play(page) {
    await labelled(page, 'Supported').tap();
    await pace(page);
    await perform(labelled(page, 'Weigh evidence'));
    await page.locator('.evidence-verdict-options .sats-answer-btn--correct').waitFor();
  } },
  compare_contrast_canyon: { play: page => readingMission(page, 'compare') },
};
try {
  page.setDefaultTimeout(Number(env.TIMEOUT??3700));
  for(const g of games) {
    key=g.key;
    number=g.path.split('/').slice(-2).join('-');
    if(env.ONLY&&!new RegExp(env.ONLY).test(key+' '+number))continue;
    if(!env.FULL&&key==='punctuation_panic'&&number!=='1-3')continue;
    const wide=env.TURN?env.TURN==='wide':getGameOrientation(key).preferred==='landscape';
    const viewport=wide?{width:h,height:w}:{width:w,height:h};
    await resizeView(viewport);
    errors.length=0;frame=0;
    try {
      if(page.url().startsWith(base))await page.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'))},g.path);
      else await page.goto(base+g.path,{waitUntil:'domcontentloaded'});
      await page.locator('.game-screen-layout[data-game="'+key+'"]').waitFor({timeout:10000});
      await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity==='1');
      if(env.STYLE_TEST&&!await page.locator('#style-test').count()){
        const content=(await readFile('src/folio/folio.css','utf8')).replace(/^@import[^;]*;|url\([^)]+\)/gm,part=>part.startsWith('@import')?'':'none');
        const style=await page.addStyleTag({content});
        await style.evaluate(s=>(s as HTMLElement).id='style-test');
      }
      if(mode!=='still')await page.waitForFunction(()=>[...document.querySelectorAll<HTMLElement>('[data-folio]')].every(n=>!n.clientHeight||!n.clientWidth||n.dataset.realmReady==='true'||['offline','poster'].includes(n.dataset.backend??'')),null,{timeout:18000});
      await page.waitForTimeout(210);
      await record('opening');
      assert.ok(demos[key],key);
      await demos[key].play(page);
      await record('response');
      console.log('played',number,key,frame);
    } catch(e) {
      const failure=String(e).slice(0,650);
      console.log('failed',number,key,failure.slice(0,195));
      results.push({number,key,moment:'failed',errors:[...errors,failure],violations:['action failed']});
      await page.screenshot({path:dir+'/'+number+'-'+key+'-failed.png'}).catch(()=>{});
    }
    await writeFile(dir+'/report.json',JSON.stringify(results,null,2));
  }
  assert.ok(results.length);
  if(results.some((r:any)=>r.violations?.length||r.errors?.length)) process.exitCode=1;
}finally{await close();}
