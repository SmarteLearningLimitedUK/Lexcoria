import { chromium, webkit } from 'playwright';
import { loadEnv, preview } from 'vite';
import { installIOSAccountFixture } from './fixtures/ios-account-fixture';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';

export async function openFolio() {
  const env=process.env;
  const engine = env.ENGINE === 'webkit' ? 'webkit' : 'chromium';
  const mode=env.RENDER ?? 'still';
  const group=env.SIZE ?? 'phone';
  const dir=env.DEST ?? 'qa-artifacts/folio/'+[engine,group,mode].join('-');
  const bundle=env.BUNDLE??'dist-ios';
  const source=await readFile('src/constants.ts','utf8');
  const games=[...source.matchAll(/\bid: (\d),\s+name: '([^']+)',\s+category: '[^']+',.*?levels: \[(.*?)\]/gs)].flatMap(([,id,island,levels])=>[
    ...[...levels.matchAll(/\{ id: (\d+),[^}]*blueprintKey: '([^']+)', displayName: ['"]([^'"]+)/g)].map(([,level,key,name])=>({path:'/game/'+id+'/'+level,island,key,name})),
    ...(id==='1' ? [3,7,8,9,10].map(level=>({path:'/game/1/'+level,island,key:'punctuation_panic',name:'Punctuation Panic'})):[]),
  ]);
  assert.equal(games.length,27);
  const server=await preview({mode:'ios',build:{outDir:bundle},preview:{host:'127.0.0.1',port:0,open:false}});
  const base=server.resolvedUrls.local[0].replace(/\/$/,'');
  const browser=await (engine==='webkit'?webkit:chromium).launch({...(engine==='chromium'&&mode==='webgpu'?{channel:'chromium'}:{}),args:engine==='webkit'?[]:mode==='webgpu'?['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']:mode==='gl'?['--enable-unsafe-swiftshader']:[]});
  const [w,h]=({small:[320,568],se:[375,667],mini:[375,812],phone:[390,844],island:[393,852],pro:[430,932],pad:[768,1024],large:[1024,1366]} as Record<string,number[]>)[group]??[390,844];
  const ctx=await browser.newContext({hasTouch:true,viewport:{width:w,height:h},reducedMotion:mode==='still'?'reduce':'no-preference',deviceScaleFactor:Number(env.SCALE??1)});
  await ctx.route(url=>url.origin!==base,route=>route.abort());
  const requests=await installIOSAccountFixture(ctx,env.AVATAR??'barratt',{origin:loadEnv('ios','.','VITE_').VITE_SUPABASE_URL});
  if(mode==='gl')await ctx.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}));
  const page=await ctx.newPage();
  // tsx preserves helper names across the Playwright function boundary.
  await page.addInitScript({content:'window.__name = value => value;'});
  // Exercise notched layouts with real CSS env() inset overrides in Chromium.
  // WebKit on Windows has no device notch. Route env() to orientation-aware
  // variables in local stylesheets, including the unmodified Matharia overlays.
  const safe = env.SAFE === '1';
  const tablet = w >= 768;
  const tall = {top: tablet ? 24 : group === 'mini' ? 50 : group === 'phone' ? 47 : 59, bottom: tablet ? 20 : 34, left:0, right:0};
  const wide = tablet ? tall : {top:0, bottom:21, left:tall.top, right:tall.top};
  const session = safe && engine === 'chromium' ? await ctx.newCDPSession(page) : null;
  if (safe && !session) {
    await ctx.route(url=>url.origin===base&&url.pathname.endsWith('.css'),async route=>{
      const res=await route.fetch();
      const body=(await res.text()).replace(/env\(safe-area-inset-(top|bottom|left|right)(?:,[^)]*)?\)/g,'var(--qa-safe-$1)');
      await route.fulfill({response:res,body});
    });
    const vars=(values:typeof tall)=>Object.entries(values).map(([side,value])=>'--qa-safe-'+side+':'+value+'px!important').join(';');
    await page.addInitScript(css=>{
      document.addEventListener('DOMContentLoaded',()=>{
        const style=document.createElement('style');
        style.textContent=css;
        document.head.appendChild(style);
      });
    },':root{'+vars(tall)+'}@media(orientation:landscape){:root{'+vars(wide)+'}}');
  }
  const size = async (viewport:{width:number;height:number}) => {
    await page.setViewportSize(viewport);
    if (session) await session.send('Emulation.setSafeAreaInsetsOverride',{insets:viewport.width>viewport.height?wide:tall});
  };
  await size({width:w,height:h});
  page.setDefaultTimeout(12000);
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||env.VERBOSE&&m.type()==='warning')console.log(m.type(),m.text().slice(0,320))});
  await mkdir(dir,{recursive:true});
  // Avoid unloading a document while its debounced mock RPC is in flight.
  // Tests for interrupted writes intentionally skip this barrier.
  const saved=async()=>{
    await page.waitForFunction(()=>!Object.keys(localStorage).some(key=>key.startsWith('legends-outbox:')&&key.endsWith(':english')));
    await page.waitForLoadState('networkidle');
  };
  const close=async()=>{await browser.close();await server.close();};
  return {env,engine,mode,group,dir,bundle,base,browser,ctx,page,size,errors,games,w,h,close,requests,saved};
}
