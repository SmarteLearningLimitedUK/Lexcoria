/** Inspect the actual Vite payload. Catch missing GLB files, deferred
 * external texture requests and moving parts renamed by an art export. */
import {readdir,readFile,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,basename} from 'node:path';
import assert from 'node:assert/strict';

const bundle=process.env.BUNDLE||'dist-ios';
const out=process.env.DEST||'qa-artifacts/folio/art-check';
const digest=(b:Buffer)=>createHash('sha256').update(b).digest('hex');
const assetDir=join(bundle,'assets');
const deployed=new Map<string,string>();
for(const f of await readdir(assetDir)){
  if(f.endsWith('.glb'))deployed.set(digest(await readFile(join(assetDir,f))),f);
}
const code=await readFile('src/folio/mechanisms.ts','utf8');
const models=[];
const modelPath='src/folio/models';
const animationNodes:Record<string,string[]>={
  press:['Screw','Stamp','Crank','Sheet'],power:['Rotor','Pipe0','Pipe1','Pipe2'],
  orrery:['Timewheel','Hand'],galleon:['SailA','SailB','Crate0','Crate1','Crate2','Crate3','Wake'],coffer:['Lid','Letter'],
  scriptor:['Nib','Carriage'],battlement:['Mallet'],span:['Span0','Span8'],
  spyglass:['Loupe'],arch:['West','East','Wreath'],sigil:['Spell'],
  lock:['Bolt0','Bolt1','Bolt2','Dial','Key'],balance:['Beam','Port','Starboard'],
  tower:['Cannon','Power'],steps:['Stone0','Stone5','Beacon'],forge:['Blank','Hammer'],
  evidence:['Record0','Record1','Record2','Warrant'],keep:['Wing0','Wing1','Wing2'],
  codex:['Quill','Bookmark'],reliquary:['Bloom0','Bloom1','Bloom2']
};
for(const file of (await readdir(modelPath)).filter(f=>f.endsWith('.glb')).sort()){
  const id=basename(file,'.glb');
  const buf=await readFile(join(modelPath,file));
  const hash=digest(buf);
  assert.ok(deployed.has(hash),file+' missing from the iOS payload');
  assert.equal(buf.toString('ascii',0,4),'glTF');
  assert.equal(buf.readUInt32LE(4),2);
  assert.equal(buf.readUInt32LE(8),buf.length);
  assert.equal(buf.toString('ascii',16,20),'JSON');
  const json=JSON.parse(buf.toString('utf8',20,20+buf.readUInt32LE(12)));
  assert.ok(json.nodes.length>0 && json.meshes.length>0);
  assert.ok([...(json.images||[]),...json.buffers].every(item=>!item.uri||item.uri.startsWith('data:')),file+' depends on an external asset');
  const names=json.nodes.map((n:{name:string})=>n.name);
  for(const node of animationNodes[id]||[])assert.ok(names.includes(node),id+' missing '+node);
  let triangles=0,primitives=0;
  for (const mesh of json.meshes) for (const prim of mesh.primitives) {
    const position=json.accessors[prim.attributes.POSITION];
    assert.ok(position.min.every(Number.isFinite)&&position.max.every(Number.isFinite));
    assert.ok(prim.mode===undefined||prim.mode===4);
    const count=prim.indices===undefined?position.count:json.accessors[prim.indices].count;
    assert.ok(count>0&&count%3===0);
    triangles+=count/3;
    primitives++;
  }
  models.push({id,file:deployed.get(hash),bytes:buf.length,hash,triangles,primitives,names});
}
assert.equal(models.length,37);
assert.equal(deployed.size,models.length);
for(const [,id] of code.matchAll(/case '([a-z]+)'/g))assert.ok(models.some(model=>model.id===id),'No model for '+id);
const stills=(await readdir('src/folio/stills')).filter(f=>f.endsWith('.webp'));
for(const {id} of models) {
  if(['barratt','bran','mochi','vex'].includes(id)) {
    const png=(await readdir(assetDir)).find(f=>f.startsWith(id+'-v2-')&&f.endsWith('.png'));
    assert.ok(png,'Missing painted hero '+id);
    assert.equal(digest(await readFile(join(assetDir,png))),digest(await readFile('variants/matharia-shell/assets/heroes/'+id+'-v2.png')));
    continue;
  }
  const poster=['pathstar','streamer'].includes(id)?'haven-'+id:id;
  assert.ok(stills.includes(poster+'.webp'),'Missing still for '+id);
}
await mkdir(out,{recursive:true});
await writeFile(join(out,'models.json'),JSON.stringify(models,null,2));
console.log('PASS',models.length,'self-contained GLBs in compiled assets,',stills.length,'fallbacks and gameplay renders.');
