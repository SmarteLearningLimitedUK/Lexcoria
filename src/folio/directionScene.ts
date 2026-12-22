import {
  Box3, DirectionalLight, HemisphereLight, OrthographicCamera, Scene, Vector3,
} from 'three/webgpu';
import type { Signals, View } from './direction';
import { bell, linkage, smooth, unit, type Action } from './mechanisms';
import { placeCast } from './company';
import { performer } from './performer';
import { loadSculpture, type Sculpture } from './sculpture';
import { stageLight } from './stageLight';

type Lead = NonNullable<Awaited<ReturnType<typeof performer>>>;
const shoulderHeight = { barratt: 3.0173, bran: 3.0049, mochi: 2.71, vex: 2.9627 };
const ice = new Set(['power', 'arch', 'orrery', 'lock', 'spyglass', 'sigil', 'steps', 'codex', 'evidence']);

/** Coordinates are CSS points. A change of orientation never changes the
 * model's proportions, the game clock, or the progress of a mechanism. */
export async function makeScene(view: View, host: HTMLElement, signal: AbortSignal) {
  const {kind, model, hero, scene: key} = view;
  const intro = kind === 'greeting';
  const map = kind === 'island';
  const battle = model === 'tower';
  const voyage = model === 'galleon';
  const crossing = model === 'span';
  const stairs = model === 'steps';
  const wall = model === 'battlement';
  const onStage = kind === 'game' && !voyage && !stairs && !crossing && !wall && model !== 'sigil';
  let gallery: Sculpture | undefined;
  const cast = kind === 'game' || key==='reading' ? placeCast(host, hero, key) : null;
  let art: Sculpture | undefined, lead: Lead | undefined;
  const scene = new Scene();
  const cam = new OrthographicCamera(0, 1, 1, 0, 1, 12000);
  cam.position.z = 5000;
  const light = stageLight(scene, ice.has(model) || map, model);
  let disposed = false;
  function dispose(): undefined {
    if (disposed) return;
    disposed = true;
    lead?.dispose();
    art?.dispose();
    gallery?.dispose();
    light.dispose();
    scene.clear();
  }
  try {
    if (!intro) {
      art = await loadSculpture(model, signal);
      if (!art || signal.aborted) return dispose();
      scene.add(art.box);
    }
    if (onStage) {
      gallery = await loadSculpture('causeway', signal);
      if (!gallery || signal.aborted) return dispose();
      gallery.box.rotation.x=.194;
      scene.add(gallery.box);
    }
    if (intro && !cast) {
      lead = await performer(hero, signal);
      if (!lead || signal.aborted) return dispose();
      scene.add(lead.root);
    }
  } catch (error) {
    dispose();
    throw error;
  }

  scene.add(new HemisphereLight(0xe4f6ff, 0x658cca, 1.39));
  const ray = (colour: number, watts: number, x: number, y: number, z: number) => {
    const source = new DirectionalLight(colour, watts);
    source.position.set(x, y, z);
    scene.add(source);
  };
  ray(0xffdeb0, 3.05, 3, 4, 5);
  ray(0x89e2ff, 2.65, -3, 3, -2.5);
  ray(0xffc160, .71, -2, -1, 1);

  const pitch = model === 'lily' || model === 'pond' ? .834 : map ? .21 : model === 'codex' ? .48 : model === 'sigil' ? .34 : .115;
  if (art) art.box.rotation.x = pitch;
  const bounds = art ? new Box3().setFromObject(art.box, true) : new Box3();
  const dimensions = bounds.getSize(new Vector3());
  const centre = bounds.getCenter(new Vector3());
  const move = art && linkage(model, art);
  const parts = [...(lead || cast ? [hero] : []), ...(battle ? ['sentinel'] : []), ...(art ? [model, ...art.parts.keys()] : [])];

  let w = 1, h = 1, duel = false;
  function resize(width: number, height: number) {
    w = width; h = height;
    duel = model==='sigil' && getComputedStyle(host).getPropertyValue('--arena-wings').trim()==='1';
    cam.right = width; cam.top = height;
    cam.updateProjectionMatrix();
  }
  resize(host.clientWidth, host.clientHeight);

  let prev: Signals | undefined, age = 7, progress = 0, load = 0, touch = 7;
  function render(t: number, dt: number, state: Signals, dx: number, dy: number, orbit: number) {
    if (!prev) {
      progress = state.progress; load = state.load;
    } else {
      if (state.tone !== prev.tone || state.count !== prev.count) age = 0;
      if (state.load !== prev.load || state.choice !== prev.choice) touch = 0;
      const f = 1 - Math.exp(-dt * 8);
      progress += (state.progress - progress) * f;
      load += (state.load - load) * f;
    }
    prev = state;
    age += dt; touch += dt;
    const win = state.tone === 'reward' && age < .96 ? bell(age / .96) : 0;
    const miss = state.tone === 'error' && age < .58 ? bell(age / .58) : 0;
    const tap = touch < .47 ? bell(touch / .47) : 0;
    const action: Action = { state, t, dt, age, load, progress, win, miss, tap };
    const floor = h * (intro ? .019 : onStage ? .137 : crossing ? -.055 : .049);
    const group = Math.min(w, h * (battle ? 2.96 : 2.36));
    if (gallery) {
      // Project the front lip past the bottom edge of the playfield. The
      // stone top is the contact point shared by the actor and the machinery.
      const scale = group / 6.046;
      gallery.box.scale.set(scale, Math.max(h*.199,scale), scale);
      gallery.box.position.set(w/2, floor, -Math.max(800,scale*4));
    }
    let x = w / 2, y = floor;
    let muzzle: number|undefined;
    let lx = intro ? w / 2 : x - group * .286, ly = floor;
    let size = intro ? Math.min(h * .944, w * 1.28) : Math.min(h * .804, group * .463);
    if (onStage) size*=.97;
    let width = 0, height = 0;
    if (art) {
      const {box} = art;
      let frameW = group * .566, frameH = h * .796;
      if (map || kind === 'grove') {
        frameW = w * .928; frameH = h * .88;
      } else if (crossing || stairs || wall || voyage) {
        frameW = w * (crossing ? 1.043 : .946);
        frameH = h * (crossing ? .722 : stairs ? .805 : .889);
      } else if (battle) {
        frameW = group * .41;
        lx = x - group * .335;
        size = Math.min(size, group * .369);
      } else if (model === 'sigil') {
        // On a shallow portrait stage the health meter sits between the
        // characters. Match the two 34% wings of the compact duel layout.
        const wings = w >= 230 && w >= h * 1.65;
        x = wings ? w * .83 : x + group * .235;
        lx = wings ? w * .17 : w / 2 - group * .29;
        if (wings) size = Math.min(size, w * .325);
        frameH = h * .357;
        frameW = wings ? w * .34 : group * .51;
        if(duel) {
          x = w*.892; lx=w*.108;
          size = Math.min(h*.86,w*.206);
          frameW = w*.207; frameH = Math.min(w*.09,h*.34);
        }
      } else {
        x += group * .182;
        if (model === 'coffer') frameH *= .75;
        if (model === 'balance' || model === 'keep') frameH *= .94;
      }
      const scale = Math.min(frameW / dimensions.x, frameH / dimensions.y);
      width = dimensions.x * scale; height = dimensions.y * scale;
      // Constrain travel to a contact surface modelled into each asset.
      if (crossing || stairs || wall) {
        const u = stairs ? smooth(unit(progress * 1.025)) : progress;
        const step = u * 5;
        lx = wall ? x - width * .13 : x + (stairs ? (step - 2.5) * .684 : 4 * u - 2) * scale;
        const deck = wall ? .235 : stairs ? .618 + .32 * step : 1.175;
        ly = y + (deck - bounds.min.y) * scale;
        size = Math.min(height * (wall ? .918 : stairs ? .499 : .924), h - ly - h * .058,
          Math.min(lx, w - lx) * 2.02);
      }
      if (map || kind === 'grove') y = (h - height) * .5 + Math.sin(t * 1.29) * h * .021;
      if (voyage) {
        x += (progress - .5) * Math.min(w - width, w * .26);
        lx = x;
        ly = y + (1.19 - bounds.min.y) * scale;
        size = Math.min(h - ly - h * .05, scale * 1.71);
      }
      box.scale.setScalar(scale);
      box.rotation.y = map ? orbit + .16 * Math.sin(t * .63) :
        (crossing || stairs || wall) ? 0 : dx * .046 + .034 * Math.sin(t * .759);
      box.rotation.z = voyage ? .025 * Math.sin(t * 2.7) : 0;
      box.position.set(x - centre.x * scale, y - bounds.min.y * scale, 0);
      move?.(action);
      light.shadow(light.seat, x, y + height * .027, map || kind === 'grove' ? 0 : width * 1.13);
    }
    if (lead) {
      lead.root.scale.setScalar(size / shoulderHeight[hero]);
      lead.root.position.set(lx, ly, voyage ? 0 : 310);
      const pose = win || key === 'victory' ? 'dance' : miss ? 'brace' : tap ? 'signal' : load > .05 ? 'lift' : intro ? 'look' : 'watch';
      lead.act(t, dt, pose, intro ? dx : .66 + dx * .29, dy, load);
      light.shadow(light.foot, lx, ly, size * .78);
    } else if (cast) {
      // The action stays inside the measured art slot, away from answer targets.
      const stride = Math.min(size * .06, group * .024);
      lx += stride * (tap + win - .85 * miss);
      size = Math.min(h - ly - 1, size * (wall || model === 'forge' ? 1.12 : 1.025), Math.min(lx, w - lx) * 2.04);
      cast.target(model==='sigil' ? lx : wall ? x + width*.128 : x,
        model==='sigil' ? h-ly-size*.46 : h-y-height*(wall?.36:battle?.77:crossing?.65:.46));
      cast.draw(lx,ly,size,tap,win,miss,state.progress >= 1 && state.tone==='reward');
      light.shadow(light.foot,lx,ly,size*.79);
      if (wall || stairs || crossing || voyage) light.foot.position.z = voyage ? 1 : 205;
      if (onStage) light.foot.position.z = 144;
    } else light.foot.visible = false;
    if (battle && cast) {
      muzzle=x+width*.29;
      x = w / 2 + group * (.297 + progress * .061 + win * .032 - miss * .065 - (state.peril?.031:0));
      const reach = Math.min(size, h * .728, group * .288);
      cast.enemy(x, floor, reach, miss, win);
      light.shadow(light.rival,x,floor,size*.84);
      light.rival.position.z=131;
    }
    light.glow(action, w, h, muzzle??(lx + size * .27),
      battle ? y+height*.73 : ly+size*(model==='sigil'?.678:.52), x,
      model==='sigil' ? h*.45 : art ? y+height*.52 : h*.54);
  }
  return { scene, cam, parts, resize, render, dispose };
}
export type SceneRig = NonNullable<Awaited<ReturnType<typeof makeScene>>>;
