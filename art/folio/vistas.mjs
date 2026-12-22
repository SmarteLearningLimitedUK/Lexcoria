/** Build the small chapter backgrounds from exactly the plates used by
 * gameplay. No server. The picker never decodes five full-screen images. */
import { chromium } from 'playwright';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root=fileURLToPath(new URL('../..',import.meta.url));
const source=resolve(root,'src/design/royalSceneArt.ts');
const output=resolve(root,'src/folio/vistas');
const text=await readFile(source,'utf8');
const paths=new Map([...text.matchAll(/^import (\w+) from '(.+)'/gm)].map(([,id,file])=>[id,resolve(dirname(source),file)]));
const scenes=[...text.matchAll(/^\s*(\w+): \{ background: (\w+)(?:, backgroundLandscape: (\w+))?/gm)];
if(scenes.length!==23)throw new Error('Check the scene catalogue before repacking');
await mkdir(output,{recursive:true});
const browser=await chromium.launch();
try{
  const page=await browser.newPage();
  const built=new Set();
  for(const [,id,normal,landscape] of scenes){
    const key=landscape||normal;
    if(built.has(key)) continue;
    const file=paths.get(key);
    if(!file) throw new Error('Missing artwork for '+id);
    const url='data:image/'+(file.endsWith('.png')?'png':'webp')+';base64,'+(await readFile(file)).toString('base64');
    const preview=await page.evaluate(async source=>{
      const img=new Image();
      img.src=source;
      await img.decode();
      const canvas=document.createElement('canvas');
      const g=canvas.getContext('2d');
      canvas.width=256;
      canvas.height=160;
      const scale=Math.max(canvas.width/img.width,canvas.height/img.height);
      const w=img.width*scale,h=img.height*scale;
      g.imageSmoothingQuality='high';
      g.drawImage(img,(canvas.width-w)/2,(canvas.height-h)*.54,w,h);
      return canvas.toDataURL('image/webp',.85).split(',')[1];
    },url);
    await writeFile(resolve(output,key+'.webp'),Buffer.from(preview,'base64'));
    built.add(key);
  }
  const index=Object.fromEntries(scenes.map(([,id,normal,landscape])=>[id,landscape||normal]));
  await writeFile(resolve(output,'catalogue.json'),JSON.stringify(index,null,2)+'\n');
  console.log('Packed',built.size,'landscapes for',scenes.length,'games');
}finally{await browser.close()}
