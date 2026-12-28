// Pure motion curves shared by the optional model baker, the light renderer and tests.
'use strict';
const LNMotion = (() => {
  const clamp = x => Math.max(0, Math.min(x, 1));
  const smooth = x => x < .5 ? 2*x*x : 1-2*(1-x)**2;
  const expo = t => t <= 0 ? 0 : t >= 1 ? 1 : t < .5 ? 2**(20*t-11) : 1-2**(9-20*t);
  // Uniform angular spacing through the fast part, extra poses near both ends.
  const steps = 144;
  const arc = p => steps*(.22*p+.78*smooth(p));
  const key = p => Math.round(arc(clamp(p)));
  function pose(i) {
    let l=0,h=1;
    for(let k=0;k<32;k++) {
      const m=(l+h)/2;
      if(arc(m)<i)l=m;
      else h=m;
    }
    const p=i<=0?0:i>=steps?1:(h+l)/2;
    const yaw=Math.PI*(1/2.2+(4-1/2.2)*smooth(p));
    const pitch=Math.PI*(-1/10+(p<=.5 ? (1/12+1/10)*(1-4*p*p) : (1/20+1/10)*(1-4*(1-p)**2)));
    return {p,yaw,pitch};
  }
  // The hero camera pans by 0.02 scene units in addition to the mesh rotation.
  const heroPose=(x,y)=>({yaw:x*.05,pitch:Math.PI*.06+y*.05,panX:x*.02,panY:-y*.02});
  function idle(seconds) {
    const t=Math.max(0,seconds)%9.5;
    const p=t<4 ? clamp(t/2.5) : 1-clamp((t-4)/2.5);
    return {x:.5-.375*Math.cos(4*Math.PI*smooth(p)),y:.5-.25*Math.cos(Math.PI*p)};
  }
  const dragIntent = (dx,dy,elapsed,width) => {
    const d=Math.abs(dx);
    const flick=d>=24 && d/Math.max(elapsed,1)>.45;
    const far=d>Math.max(36,Math.min(72,.13*width));
    return d>Math.abs(dy)*1.32 && (far||flick) ? (dx<0?1:-1) : 0;
  };
  // Match the 75° perspective camera and the two mobile zoom ranges.
  function carousel(w,h){
    const z=w>768 ? 4.5 : w>=480 ? 11-4.5*(w-480)/288 : 14-4.5*Math.max(0,w-320)/160;
    const scale=h/(2*Math.tan(75*Math.PI/360)*z);
    return {scale,offset:w>768?0:.35*h,font:scale*.8324};
  }
  const travel=(dt,velocity)=>Math.min(1/30,Math.max(0,dt))+.001*Math.abs(velocity);
  // Place text around the projected anchors in CSS pixels. Keep a stable slot as
  // the model turns. Reserve the flag and DRS before fitting the corner numbers.
  const levels=[0,1,-1,2,3];
  function trackLabels(markers,width,height,font){
    const placed=[];
    const gap=font*.48, step=font*1.45, pad=font*.19;
    const top=-height*.5+font*1.4;
    const bottom=height*.5-font*2;
    const normal=Math.max(3.5*font,height*3.3/23);
    for(const label of markers){
      const {x,y,kind}=label;
      const w=font*(kind==='drs'?2.36:kind==='start'?1.35:1.41);
      const h=font*(kind==='drs'?2.2:1.1);
      function fits(slot,margin){
        const below=slot>=10;
        const rise=normal+levels[(slot%10)>>1]*step;
        const dx=slot%2 ? -w-gap : gap;
        const l=x+dx,r=l+w,t=below ? y+rise-h : y-rise,b=t+h;
        if(l<-width*.49||r>width*.49||t<top||b>bottom||rise<h+font*.6)return false;
        // Leave the cutout for the upper-right arrow buttons clear.
        if(r>width*.35 && t<-height*.23)return false;
        if(below&&kind==='corner'){
          for(const pin of markers){
            if(pin.x>l-font && pin.x<r+font && pin.y+font*1.7>t)return false;
          }
        }
        for(const other of placed){
          if(r+margin>other.l && l-margin<other.r && b+margin>other.t && t-margin<other.b)return false;
        }
        Object.assign(label,{l,r,t,b,dx,rise,slot});
        placed.push(label);
        return true;
      }
      if(label.slot>=0 && fits(label.slot,pad*.35))continue;
      label.slot=-1;
      const limit=kind==='start'?10:20;
      for(let slot=0;slot<limit;slot++)if(fits(slot,pad))break;
    }
    return placed;
  }
  return {clamp,smooth,expo,steps,pose,key,heroPose,idle,dragIntent,carousel,travel,trackLabels};
})();
if (typeof module!=='undefined' && module.exports) module.exports=LNMotion;
