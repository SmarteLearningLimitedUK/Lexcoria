import type { Champion } from './direction';
import { groundInset, roleFor, type Role } from './cast';

// A painted actor uses the same orthographic coordinates and frame clock as
// the prop. This keeps native-resolution fur and costume detail even when the
// GPU has to reduce its resolution. Only move the layer if its pose changed.
export function placeCast(host: HTMLElement, hero:Champion, scene:string) {
  const star = host.querySelector<HTMLElement>('.folio-star');
  const rival = host.querySelector<HTMLElement>('.folio-rival');
  const pose = roleFor(scene);
  function actor(node:HTMLElement|null) {
    let last = '', foot = '', oldSize = -1;
    return (x:number, y:number, size:number, action:Role, turn:number) => {
      if(!node)return;
      const height = Math.max(0, Math.round(size));
      if (height !== oldSize) {
        oldSize = height;
        node.style.height = height+'px';
        node.style.width = height+'px';
      }
      if (foot !== action) {
        node.dataset.pose = action;
        foot = action;
      }
      const position = 'translate3d('+Math.round(x - height/2)+'px,'+
        Math.round(-y + height*groundInset(hero, action))+'px,0) rotate('+(Math.round(turn * 4) / 4)+'deg)';
      if(last !== position){ node.style.transform = position; last = position; }
    };
  }
  const draw = actor(star);
  const enemy = actor(rival);
  let aim='';
  return {
    // Touch area follows the model, even in a narrow landscape column.
    target(x:number,y:number) {
      const next = Math.round(x)+' '+Math.round(y);
      if (aim===next) return;
      aim=next;
      host.style.setProperty('--stage-aim-x',Math.round(x)+'px');
      host.style.setProperty('--stage-aim-y',Math.round(y)+'px');
    },
    draw(x:number, y:number, h:number, tap:number, hit:number, recoil:number, done:boolean) {
      const swing = pose === 'mining_ready' && (tap > .37 || hit > .4);
      const frame = done ? 'victory' : swing ? 'mining_contact' : pose;
      draw(x, y, h, frame, tap * 3.2 + hit * 5 - recoil * 8);
    },
    enemy(x:number, y:number, h:number, strike:number, recoil:number) {
      enemy(x, y, h, 'host', recoil * 9 - strike * 7);
    },
  };
}
