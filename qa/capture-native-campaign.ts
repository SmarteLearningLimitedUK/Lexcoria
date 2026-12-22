import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {chromium,type Page} from 'playwright';
import {createServer} from 'vite';
import {ENGLISH_CAMPAIGN} from '../src/games/english/englishCampaign';
import {getGameOrientation} from '../src/design/gameOrientation';
import {GRAMMAR_GAUNTLET_QUESTIONS} from '../src/systems/content/english/satsSpec';
import {TENSE_TIMELINE_ROUNDS} from '../src/systems/content/english/tenseTimeline';
import {SURGERY_MISSIONS} from '../src/systems/content/english/varietyMissions';
import {WORD_DEFENCE_WAVES} from '../src/systems/content/english/wordDefence';

const origin=process.env.ENGLISH_QA_URL||'http://127.0.0.1:4176';
const folder=process.env.ENGLISH_CAPTURE_OUTPUT||'qa-artifacts/native-shell/gallery';
await mkdir(folder,{recursive:true});
const catalog=await createServer({mode:'ios',server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true,entries:[]}});
const {ISLANDS}=await catalog.ssrLoadModule('/src/constants.ts');await catalog.close();
const browser=await chromium.launch();
type Capture={island:string;title:string;key:string;standard:string;compact:string;state:string;mechanic:string;story:string;chapter:string};
const requested=process.env.ENGLISH_CAPTURE_KEYS?.split(',');
const captures:Capture[]=requested?JSON.parse(await readFile(`${folder}/captures.json`,'utf8')).filter((capture:Capture)=>!requested.includes(capture.key)):[];
async function interact(page:Page,key:string):Promise<string>{
 if(key==='grammar_gauntlet'){
  const sentence=(await page.locator('.lexcoria-word-stone').allTextContents()).join(' ');
  const round=GRAMMAR_GAUNTLET_QUESTIONS.find(q=>q.sentence===sentence)!;
  const word=round.sentence.split(/\s+/).find(w=>w.replace(/[.,!?;:]/g,'')===round.wrongWord)!;
  await page.getByRole('button',{name:`Select word ${word}`,exact:true}).click();
  return 'The selected word brick has been broken; the garden is visible through the opening.';
 }
 if(key==='tense_trials'){
  const id=await page.locator('[data-timeline-id]').getAttribute('data-timeline-id');
  const round=TENSE_TIMELINE_ROUNDS.find(q=>q.id===id)!;
  await page.getByRole('button',{name:round.forms[0],exact:true}).click();
  await page.getByRole('button',{name:new RegExp(`^${round.point} socket`,'i')}).click();
  return 'A verb gear is connected to a time socket. The player can send the pulse.';
 }
 if(key==='sentence_surgery'){
  const id=await page.locator('[data-mission-id]').getAttribute('data-mission-id');
  const mission=SURGERY_MISSIONS.find(q=>q.id===id)!;
  await page.getByRole('button',{name:mission.diagnosis[0],exact:true}).click();
  await page.getByRole('button',{name:'Confirm diagnosis',exact:true}).click();
  for(let i=0;i<mission.pieces.length;i++){
   await page.locator('.campaign-sentence-parts').getByRole('button',{name:mission.pieces[i],exact:true}).click();
   await page.locator(`.campaign-sentence-sockets [data-placement-target="${i}"]`).click();
  }
  return 'The sentence parts have been fitted into the press; Run press is ready.';
 }
 if(key==='word_class_wars'){
  const id=await page.locator('[data-puzzle-id]').getAttribute('data-puzzle-id');
  const round=WORD_DEFENCE_WAVES.find(q=>q.id===id)!;
  const source=page.locator('[data-token-id="0"]'),target=page.locator(`[data-sort-target="${round.answer[0]}"]`);
  await source.dragTo(target);
  return 'One word has been dragged into a tower. The remaining towers still need loading.';
 }
 if(await page.locator('.lexcoria-connection-source').count()){
  const source=page.locator('.lexcoria-connection-source').first();
  const id=await source.getAttribute('data-source-id');await source.click();
  await page.locator(`[data-match-target="${id}"]`).click();
  return 'One meaning connection has been wired; the remaining ports are still open.';
 }
 if(key==='spellbound_forge'){
  const input=page.locator('input:not([type=hidden])').first();
  if(await input.count())await input.fill('exp');
  return 'A spelling is being produced from the spoken dispatch; it has not been submitted.';
 }
 if(key==='evidence_hunter'){
  await page.locator('.evidence-source-line').first().click();
  return 'A source line is pinned while the clue stays visible.';
 }
 if(key==='author_intent_arena'){
  const alternative=page.locator('.author-book-pages button').last();
  if(await alternative.count()){
   await alternative.click();
   return 'The open book shows the original word and a trial replacement on facing pages.';
  }
  return 'The open book shows the two sections the player compares.';
 }
 if(key==='story_sequencer'){
  await page.locator('.story-dispatch-event').first().click();
  await page.locator('.lexcoria-sequence-slot').first().click();
  return 'An event has been loaded into the timeline and can be moved to a different slot.';
 }
 if(key==='punctuation_panic'){
  await page.locator('.punctuation-cast-tray button').first().click();
  return 'A tile has been placed in the sentence using the spell tray.';
 }
 const choice=page.locator('.game-screen-main button:is(.sats-answer-btn,.adventure-token,.lexcoria-draggable-choice,[data-punctuation-value])').filter({visible:true}).filter({hasNot:page.locator('[disabled]')});
 const enabled=await choice.all();
 for(const button of enabled){if(await button.isEnabled()){await button.click();return 'An actual gameplay choice is selected; the player can change it before submitting.';}}
 return 'The playable opening round is shown; no response has been submitted.';
}
try{
 const context=await browser.newContext({hasTouch:true,reducedMotion:'reduce'});
 await context.addInitScript('window.__name=v=>v');
 const page=await context.newPage();page.setDefaultTimeout(45000);page.setDefaultNavigationTimeout(90000);
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 for(const island of ISLANDS)for(const level of island.levels){
  const key=level.blueprintKey as string,campaign=ENGLISH_CAMPAIGN[key];
  if(requested&&!requested.includes(key))continue;
  const landscape=getGameOrientation(key).preferred==='landscape';
  const files:string[]=[];let state='';
  for(const compact of [false,true]){
   await page.setViewportSize(landscape?compact?{width:667,height:375}:{width:844,height:390}:compact?{width:320,height:568}:{width:390,height:844});
   await page.goto(`${origin}/game/${island.id}/${level.id}`,{waitUntil:'domcontentloaded'});
   await page.locator(`.game-screen-layout[data-game="${key}"]`).waitFor();
   await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-qa-root="screen"]')!).opacity==='1');
   await page.evaluate(()=>document.fonts.ready);
   await page.waitForTimeout(450);
   state=await interact(page,key);
   await page.waitForFunction(()=>[...document.images].filter(i=>i.getClientRects().length).every(i=>i.complete));
   await page.waitForFunction(()=>[...document.querySelectorAll('[data-artwork-ready]')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0}).every(e=>e.getAttribute('data-artwork-ready')==='true'));
   await page.waitForTimeout(350);
   const file=`${island.id}-${level.id}-${key}${compact?'-compact':''}.png`;
   await page.screenshot({path:`${folder}/${file}`,animations:'disabled'});files.push(file);
  }
  captures.push({island:island.name,title:level.displayName,key,standard:files[0],compact:files[1],state,mechanic:campaign.mechanic,story:campaign.story,chapter:campaign.chapter});
  console.log(`CAPTURED ${level.displayName}: standard and compact`);
 }
 assert.deepEqual(errors,[]);await context.close();
}finally{await browser.close();}
const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const order=ISLANDS.flatMap(island=>island.levels.map(level=>level.blueprintKey));
captures.sort((a,b)=>order.indexOf(a.key)-order.indexOf(b.key));
await writeFile(`${folder}/captures.json`,JSON.stringify(captures,null,2));
await writeFile(`${folder}/index.html`,`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lexcoria · native campaign</title><style>body{margin:0;background:#061e2d;color:#fff3ce;font:16px/1.5 system-ui}main{max-width:1500px;margin:auto;padding:24px}h1,h2{color:#ffe79b}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:24px}article{background:#0e3547;border:1px solid #8d7950;border-radius:14px;overflow:hidden}article>div{padding:18px}figure{display:flex;align-items:start;gap:12px;margin:0;padding:12px;background:#031723}figure a{flex:1;min-width:0}img{display:block;max-height:680px;width:100%;object-fit:contain}small{color:#a2d5d8}.note{color:#b9d4de}a{color:#8de9ff}h3{margin:0 0 8px}details{padding-top:10px}</style><main><h1>Lexcoria · the native campaign</h1><p>23 playable games. Original Matharia iOS HUD, frames, characters and illustrated props. Each image is a real rendered game state, reached through the controls.</p><p class="note">Standard iPhone and compact iPhone compositions in each game's current preferred orientation. Browser captures; physical-device testing remains separate. Selected responses are not labelled correct until submitted.</p>${ISLANDS.map(island=>`<h2>${esc(island.name)}</h2><section>${captures.filter(c=>c.island===island.name).map(c=>`<article><div><small>${esc(c.chapter)}</small><h3>${esc(c.title)}</h3><p>${esc(c.mechanic)}</p><details><summary>Story and captured action</summary><p>${esc(c.story)}</p><p>${esc(c.state)}</p></details></div><figure><a href="${c.standard}"><img loading="lazy" src="${c.standard}" alt="${esc(c.title)} standard iPhone"><small>Standard iPhone</small></a><a href="${c.compact}"><img loading="lazy" src="${c.compact}" alt="${esc(c.title)} compact iPhone"><small>Compact iPhone</small></a></figure></article>`).join('')}</section>`).join('')}</main></html>`);
console.log(`PASS ${captures.length} games, ${captures.length*2} actual screenshots: ${folder}/index.html`);
