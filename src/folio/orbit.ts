/** Rotate the selected map miniature without interfering with the vertical atlas
 * scroll, the explicit Explore button or assistive activation. */
export function bindOrbit(node:HTMLElement, signal:AbortSignal) {
  const button=node.closest<HTMLElement>('.lexcoria-atlas-detail-art');
  if(!button)return ()=>0;
  let id=-1,x=0,y=0,start=0,target=0,angle=0,drag=false,cancelClick=false;
  const passive={signal,passive:true};
  function end(){
    id=-1;
    drag=false;
    delete button!.dataset.turning;
  }
  button.addEventListener('pointerdown',event=>{
    if(!event.isPrimary||event.button!==0)return;
    cancelClick=false;
    if(!node.dataset.realmReady)return;
    x=event.clientX;y=event.clientY;start=target=angle;
    id=event.pointerId;
  },passive);
  window.addEventListener('pointermove',e=>{
    if(id!==e.pointerId)return;
    const dx=e.clientX-x,dy=e.clientY-y;
    if(!drag){
      if(Math.abs(dy)>9&&Math.abs(dy)>Math.abs(dx)){end();return;}
      if(Math.abs(dx)<10||Math.abs(dx)<1.2*Math.abs(dy))return;
      drag=cancelClick=true;
      button.dataset.turning='true';
    }
    target=start+dx*4.5/Math.max(1,button.clientWidth);
  },passive);
  const release=(e:PointerEvent)=>{if(e.pointerId===id)end()};
  window.addEventListener('pointercancel',release,passive);
  window.addEventListener('pointerup',release,passive);
  window.addEventListener('blur',end,passive);
  button.addEventListener('click',e=>{
    if(!cancelClick||e.detail===0)return;
    e.preventDefault();
    e.stopPropagation();
    cancelClick=false;
  },{capture:true,signal});
  signal.addEventListener('abort',end,{once:true});
  return (dt:number)=>{
    if(id<0)target*=Math.exp(-dt*1.18);
    angle+=(target-angle)*(1-Math.exp(-dt*17));
    return angle;
  };
}
