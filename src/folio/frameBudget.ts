/**
 * Only the decorative Three layer has an adaptive budget. Measure the
 * interval between *presented* frames, not every animation frame callback.
 * A scene always starts at full detail. Sampling stops while it is hidden.
 */
export function sceneryBudget(){
  let rate=30,area=1,frames=0,late=0,severe=0;
  function reset(){frames=late=severe=0;}
  function sample(ms:number){
    if(area===.3)return false;
    if(ms<=0||ms>=1000){reset();return false;}
    // Ignore shader startup and any backing-store resize. One expensive
    // answer animation must not permanently lower quality for the scene.
    if(++frames<=4)return false;
    if(ms>(rate===30?58:86))late++;
    if(ms>100)severe++;

    // Avoid spending 132 slow frames at the usual high pixel budget when
    // the GPU is sustaining less than ten frames per second.
    if(frames===14&&severe>=8){
      const lowest=area<=.48;
      area=lowest ? .3 : .48;
      rate=lowest?15:20;
      reset();
      return true;
    }
    if(frames<38)return false;
    const struggling=late>10;
    reset();
    if(!struggling||rate===15)return false;
    if(area===1)area=.68;
    else if(rate===30)rate=20;
    else {rate=15;area=.48;}
    return true;
  }
  return {get area(){return area;},get rate(){return rate;},reset,sample};
}
