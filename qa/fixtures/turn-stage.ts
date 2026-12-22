import type {Locator} from 'playwright';
import assert from 'node:assert/strict';

/** Exercise the visible hub and its cancellation threshold with pointer
 * capture. The other calls in the same runs cover touch and CTA substitutes. */
export async function turnStage(control:Locator, reverse=false, capture?:string) {
  const wheel=await control.boundingBox();
  assert.ok(wheel&&wheel.width>=44&&wheel.height>=44);
  const r=wheel.width*.39, x=wheel.x+wheel.width/2, y=wheel.y+wheel.height/2;
  const page=control.page();
  const die=await control.getAttribute('data-gesture')==='die';
  async function wind(amount:number) {
    for(let step=0;step<=9;step++){
      const t=amount*step/9;
      const angle=Math.PI*.56*t*(reverse?-1:1);
      await page.mouse.move(die?x:x+r*Math.cos(angle),die?y+49*t:y+r*Math.sin(angle));
      if(step===0)await page.mouse.down();
    }
  }
  await wind(.4);
  await page.mouse.up();
  assert.ok(await control.isVisible(),'partial turn must not submit');
  await wind(1);
  assert.equal(await control.evaluate(e=>(e as HTMLElement).style.getPropertyValue('--wind')),'1turn');
  if(capture)await page.screenshot({path:capture});
  await page.mouse.up();
}
