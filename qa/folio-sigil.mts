/** Play each Punctuation Panic page through the UI, including multi-line
 * sentences and the expanded enemy hint. Use NEG=1 to deliberately miss
 * two questions in each stage. TURN=tall selects a portrait viewport.
 * Usage after build: node --import tsx qa/folio-sigil.mts
 */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {openFolio} from './folio-fixture'
import {inspectPlayfield} from './folio-layout'
import {artworkInsetIssues} from './assert-artwork-insets'
import {PUNCTUATION_PANIC_QUESTIONS as bank} from '../src/systems/content/english/punctuationPanic'
const {env,engine,mode,w,h,page,base,dir,size,errors,saved,close}=await openFolio()
const log:any[]=[]
let key=''
const board=page.locator('.english-punctuation-playfield')
const cast=page.getByRole('button',{name:'Cast spell',exact:true})
const inspect=async(when:string)=>{
 await page.waitForTimeout(78)
 const state=await page.evaluate(inspectPlayfield)
 const violations=state.violations
 violations.push(...await artworkInsetIssues(page))
 const duel = await page.evaluate(()=>{
  const rect=(s:string)=>document.querySelector(s)!.getBoundingClientRect()
  const hp=rect('.english-phantom-details'),phantom=rect('.english-phantom-portrait'),stage=rect('.punctuation-story-duel'),tile=rect('.english-punctuation-sentence')
  const dx=Math.min(phantom.right,hp.right)-Math.max(phantom.left,hp.left)
  const dy=Math.min(phantom.bottom,hp.bottom)-Math.max(phantom.top,hp.top)
  return {width:stage.width,height:stage.height,deltaX:dx,deltaY:dy,clearance:tile.top-hp.bottom,
    action:[phantom.width,phantom.height],tilt:innerWidth>innerHeight?'wide':'tall',backend:document.querySelector('.punctuation-story-duel .folio')?.getAttribute('data-backend')}
 })
 if(duel.deltaX>3&&duel.deltaY>3)violations.push('phantom touches health display: '+[duel.deltaX,duel.deltaY].map(Math.round))
 if(duel.clearance<0&&duel.tilt==='tall')violations.push('health intersects tiles')
 const bad=violations.length||state.notes?.length
 if (bad)console.log(key,when,violations.slice(0,2),state.notes)
 if(bad||env.PICTURES||key==='pp-023'){
   await page.screenshot({path:dir+'/'+key+'-'+when+'.png'})
 }
 log.push({key,when,duel,...state,errors:[...errors]})
}
try{
 page.setDefaultTimeout(6500)
 if(env.TURN!=='tall')await size({width:h,height:w})
 const routes=env.ROUTES?env.ROUTES.split(','):['10','9','3','7','8']
 for (const route of routes){
   await page.goto(base+'/game/1/'+route)
   await board.waitFor()
   await page.waitForTimeout(570)
   const seen=new Set<string>()
   for(let i=0;i<5;i++){
     key=(await board.getAttribute('data-question-id'))!
     const q=bank.find(({id})=>id===key)!
     assert.ok(q&&!seen.has(key))
     seen.add(key)
     assert.ok(await cast.isDisabled())
     const hp=page.getByRole('progressbar',{name:'Punctuation Phantom health'})
     const before=Number(await hp.getAttribute('aria-valuenow'))
     const wrong=Boolean(env.NEG)&&i%2===1
     await inspect('blank')
     if(i===0){
       const enemy=page.getByRole('button',{name:'Inspect Punctuation Phantom'})
       await enemy.tap();await inspect('hint');await enemy.tap()
     }
     for(const [index,slot] of q.parts.filter(p=>typeof p!=='string').entries()){
       const cell=board.locator('[data-placement-target]').nth(index)
       assert.equal(await cell.getAttribute('aria-pressed'),'true')
       const value=wrong&&index===0?slot.options.find(v=>v!==slot.correct)!:slot.correct
       await board.locator('.punctuation-cast-tray').getByRole('button',{name:value||'No mark',exact:true}).tap()
       assert.equal(await cell.getAttribute('data-punctuation-value'),value)
       await inspect('fitted'+index)
     }
     assert.ok(await cast.isEnabled())
     await cast.tap()
     await page.locator('.manuscript-mission[role="status"]').waitFor()
     await inspect(wrong?'miss':'cast')
     const after=Number(await hp.getAttribute('aria-valuenow'))
     assert.ok(wrong?after===before:after<before,key+' hp '+before+' -> '+after)
     if(i===4){
       await page.locator('.level-result-content').waitFor()
       await saved()
     }
     if(i<4)await page.waitForFunction(last=>document.querySelector('.english-punctuation-playfield')?.getAttribute('data-question-id')!==last,key)
   }
 }
 assert.equal(log.filter(t=>t.when==='blank').length,routes.length*5)
 console.log(engine,mode,log.length,'frames',log.filter(t=>t.violations.length).length,'with issues')
 assert.equal(log.filter(t=>t.violations.length||t.notes?.length||t.errors?.length).length,0)
}finally{
 await writeFile(dir+'/log.json',JSON.stringify(log))
 await close()
}
