/**
 * Run the QA suites against a single compiled iOS web bundle. Nothing here
 * writes to a live account. Run from the Lexcoria root after npm run build:ios.
 * node qa/folio-pass.mjs layout     or   node qa/folio-pass.mjs all
 */
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir,readFile,readdir,open,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {loadEnv} from 'vite';

const bundle=process.env.BUNDLE||'dist-ios';
const dest=process.env.FOLIO_OUTPUT||'qa-artifacts/folio/candidate';
const jobs=[];
function add(group,id,suite,size,opts={}) {
  jobs.push({group,id,suite,size,opts});
}
const phone={SAFE:1}, apple={SAFE:1,ENGINE:'webkit'}, live={SAFE:1,RENDER:'webgpu'};
const screen={...live,SCALE:2};
add('media','assets','assets','phone');
add('media','games','play','phone',{...screen,FULL:1});
add('media','shell','shell','phone',{...screen,COMPLETE:1});
add('media','tablet','results','pad',live);
add('media','map','navigation','phone',live);
add('media','rampart','rampart','pad',live);
add('menus','rampart-tablet','rampart','pad',apple);

for(const [name,size,opts] of [
  ['compact','small',{TURN:'tall'}], ['landscape','small',{TURN:'wide'}],
  ['se','se',{}], ['mini','mini',phone], ['cutout','island',apple],
  ['ipad','pad',phone], ['large','large',apple],
  ['pad-wide','pad',{...phone,TURN:'wide'}], ['pad-tall','pad',{...apple,TURN:'tall'}]
]) add('layout',name,'play',size,{...opts,FULL:1,...(name==='compact'||name==='landscape'?{}:{NO_CAPTURE:1})});

for(const [name,size,opts] of [
  ['low','small',{TURN:'wide'}], ['narrow','small',{TURN:'tall'}],
  ['safe','island',apple], ['wide','pad',{...apple,TURN:'wide'}]
]) {
  add('journey','route-'+name,'journeys',size,opts);
  add('touch','drag-'+name,'touch',size,opts);
  add('touch','slot-'+name,'vault',size,opts);
  add('touch','imprint-'+name,'press',size,opts);
}
for(const [name,size,opts] of [
  ['small','small',{TURN:'tall'}],['wide','small',{TURN:'wide'}],
  ['cutout','island',apple],['pad','pad',phone],['se','se',{TURN:'wide',ENGINE:'webkit'}],
]) add('reading','comprehension-'+name,'comprehension',size,opts);
for(const draw of [.221,.371,.658,.706]) {
  add('assembly','sentences-'+(draw*1000),'journeys','small',{TURN:'wide',ONLY:'sentence_surgery',DRAW:draw,SNAP:'-repair$'});
  if(draw<.7) add('assembly','bridges-'+(draw*1000),'journeys','small',{TURN:'tall',ONLY:'clause_crusher',DRAW:draw,SNAP:'-gps-.*-plan$'});
}
add('touch','drag-real','touch','phone',live);
add('touch','slot-real','vault','island',{...live,TURN:'wide'});
add('touch','imprint-real','press','phone',live);
add('touch','gears','drive','phone',{...live,AVATAR:'bran'});
add('touch','gears-small','drive','small',{ENGINE:'webkit',AVATAR:'vex'});
add('touch','gears-ipad','drive','pad',{...live,AVATAR:'mochi'});
add('touch','gears-cutout','drive','island',apple);
add('touch','proof','evidence','small',{});
add('touch','proof-cutout','evidence','island',apple);

for(const backend of ['still','none','broken-asset','gl','webgpu'])
  add('resilience','gpu-'+backend,'lifecycle','phone',{SAFE:1,RENDER:backend});
for(const ENGINE of ['chromium','webkit']) for(const ACK of ['lost','unsent'])
  add('resilience','outbox-'+ENGINE+'-'+ACK,'recovery','phone',{ENGINE,ACK,SAFE:1});
add('resilience','summary','results','small');
add('resilience','level-up','results','small',{LEVEL_UP:1});
add('resilience','level-up-mini','results','mini',{...apple,LEVEL_UP:1});
add('resilience','summary-cutout','results','island',apple);
add('resilience','paper-recovery','verify-paper-recovery.ts','phone');
add('resilience','progress','progression','phone');

for(const [i,size] of ['small','small','island','pad','pad'].entries()){
  const opts={...(i===0?{ENGINE:'webkit'}:i===1?{}:i===4?live:apple),TURN:[1,2,4].includes(i)?'wide':'tall'};
  add('menus','menus-'+i,'shell',size,{...opts,OUTSIDE:1});
  add('menus','nav-'+i,'navigation',size,opts);
}
add('menus','grove-small','shell','small',{ENGINE:'webkit',INSIDE:1,COMPLETE:1});
add('menus','grove-ipad','shell','pad',{...live,TURN:'wide',INSIDE:1,COMPLETE:1});

for (const ENGINE of ['chromium','webkit']) {
  add('input','keyboard-'+ENGINE,'keyboard','small',{ENGINE});
  add('input','keyboard-'+ENGINE+'-safe','keyboard','phone',{ENGINE,SAFE:1});
  add('input','runes-'+ENGINE,'runes','phone',{...live,ENGINE});
}

const active='grammar_gauntlet|sentence_surgery|word_class_wars|punctuation_panic|formal_fixer|fact_or_fiction_forge|text_detective|spellbound_forge|inference_island|compare_contrast_canyon';
add('action','fire','play','phone',{...live,FULL:1,DIRECT:'swipe',ONLY:active});
add('action','direct','play','phone',{...apple,FULL:1,DIRECT:'tap',ONLY:active});
add('action','draw','play','pad',{...apple,FULL:1,DIRECT:'swipe',ONLY:active});
add('action','rally','rally','phone',live);
add('action','rally-cutout','rally','island',apple);
add('cases','detective-small','cases','small',{ENGINE:'webkit'});
add('cases','detective-side','cases','small',{TURN:'wide'});
add('cases','detective-copy','cases','phone',{...phone,COPY:1});
add('cases','prop-small','play','small',{ENGINE:'webkit',FULL:1,DIRECT:'tap',ONLY:active});

async function fingerprint() {
  const digest=createHash('sha256');
  const files=(await readdir(bundle,{recursive:true,withFileTypes:true})).filter(e=>e.isFile())
    .map(e=>join(e.parentPath,e.name)).sort();
  if(!files.includes(join(bundle,'index.html')))throw new Error('Build the iOS bundle first.');
  for(const path of files){
    digest.update(path.slice(bundle.length+1).replaceAll('\\','/')).update('\0');
    digest.update(createHash('sha256').update(await readFile(path)).digest());
  }
  return digest.digest('hex');
}
const requested=process.argv.slice(2);
const run=jobs.filter(({id,group})=>requested.includes('all')||requested.includes(id)||requested.includes(group));
if(!run.length)throw new Error('Choose media, layout, journey, reading, assembly, touch, input, resilience, menus, action, cases, all or a job ID.');
const hash=await fingerprint();
await mkdir(dest,{recursive:true});
console.log('iOS web build',hash,run.length,'checks');
const accountOrigin=loadEnv('ios','.','VITE_').VITE_SUPABASE_URL;
let failures=0;
for(const {group,id,suite,size,opts} of run) {
  const dir=join(dest,id);
  await mkdir(dir,{recursive:true});
  const env={...process.env};
  for(const key of ['QUICK','DELAY','TURN','SAFE','FULL','STYLE_TEST','SCALE','ACK','COMPLETE','OUTSIDE','INSIDE','RENDER','NO_CAPTURE','ONLY','TRACE','AVATAR','ENGINE','MOUSE_DRAG','DIRECT','COPY','DRAW','SNAP','LEVEL_UP'])delete env[key];
  Object.assign(env,{BUNDLE:bundle,DEST:dir,SIZE:size,TIMEOUT:8000,LEXCORIA_IOS_QA_BUNDLE:bundle,LEXCORIA_IOS_QA_OUTPUT:dir,...opts});
  if(accountOrigin)env.LEXCORIA_IOS_QA_ACCOUNT_ORIGIN=accountOrigin;
  const log=await open(dir+'.log','w');
  const file=suite.endsWith('.ts')?suite:'folio-'+suite+'.mts';
  const start=Date.now();
  let code;
  try {
    const child=spawn(process.execPath,['--import','tsx','qa/'+file],{env,stdio:['ignore',log.fd,log.fd],timeout:8*60*1000});
    code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',x=>resolve(x??1));});
  } finally {await log.close();}
  const same=(await fingerprint())===hash;
  const ok=code===0&&same;
  const check={id,group,suite,hash,opts,size,code,ok,durationMs:Date.now()-start};
  await writeFile(dir+'.json',JSON.stringify(check,null,2)+'\n');
  if(!ok)failures++;
  console.log(ok?'PASS':'FAIL',id,Math.round(check.durationMs/1000)+'s');
  if(!same)throw new Error('Build changed during QA. Start a new pass.');
}
if(failures)process.exitCode=1;
