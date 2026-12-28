// A bounded, CPU-only transport field for the non-WebGL path.
// Values are expressed in grid cells. Input is in normalized screen coordinates.
const clamp = x => Math.max(0,Math.min(1,x));
export class Flow {
  constructor(width,height) {
    const scale=156/Math.max(width,height);
    this.w=Math.max(40,Math.round(scale*width));
    this.h=Math.max(40,Math.round(scale*height));
    this.ink=new Float32Array(this.w*this.h);
    this.buffer=new Float32Array(this.ink.length);
    this.u=new Float32Array(this.ink.length);
    this.v=new Float32Array(this.ink.length);
    this.last=null;
    this.time=0;
  }
  step(seconds,cursor) {
    const {w,h,ink,buffer,u,v}=this;
    const dt=Math.min(.064,seconds);
    this.time+=dt;
    const x=cursor ? cursor.x*w : 0, y=cursor ? cursor.y*h : 0;
    const old=cursor&&this.last ? this.last : {x,y};
    const dx=x-old.x,dy=y-old.y,ds=dx*dx+dy*dy;
    this.last=cursor ? {x,y} : null;
    const speed=Math.sqrt(ds)/Math.max(.01,dt);
    const size=Math.min(w,h)*(.087+.054*clamp(speed/110));
    const loss=Math.exp(-dt*2.45),friction=Math.exp(-dt*3.6);
    const strength=cursor ? (cursor.touch?1:clamp(speed/26)) : 0;
    const impulse=Math.min(.55,8/Math.max(speed,1));
    for(let j=1;j<h-1;j++) {
      const wave=1.38*Math.sin(j*.27+this.time*2.15);
      for(let i=1;i<w-1;i++) {
        const k=j*w+i;
        let a=u[k]*friction,b=v[k]*friction,deposit=0;
        if(strength>0){
          const p=ds>0 ? clamp(((i-old.x)*dx+(j-old.y)*dy)/ds) : 1;
          const ex=i-old.x-p*dx,ey=j-old.y-p*dy;
          const r=(ex*ex+ey*ey)/(size*size);
          if(r<1.8) {
            const f=clamp(1-r*.56);
            const curl=(.8+wave)*f*dt*2.9;
            a+=f*dx*impulse*9-ey*curl;
            b+=f*dy*impulse*9+ex*curl;
            deposit=strength*clamp(1-r*.83);
          }
        }
        u[k]=a;v[k]=b;
        // Backtrace the flow and bilinearly sample the preceding density.
        const px=Math.min(w-1.001,Math.max(0,i-dt*(a+wave*2)));
        const py=Math.min(h-1.001,Math.max(0,j-dt*(b+3*Math.sin(.32*i+this.time*1.4))));
        const l=px|0,t=py|0,s=px-l,q=py-t,m=t*w+l;
        const base=(ink[m]*(1-s)+ink[m+1]*s)*(1-q)+(ink[m+w]*(1-s)+ink[m+w+1]*s)*q;
        buffer[k]=Math.max(deposit,loss*base);
      }
    }
    this.ink=buffer;
    this.buffer=ink;
  }
  // Subpixel intersections, no per-frame pixel readback. Full rows are batched.
  path(cover) {
    const {w,h,ink}=this, cut=.19, path=new Path2D();
    const at=(a,b)=>(cut-a)/(b-a);
    for(let j=0;j<h-1;j++){
      let run=-1;
      for(let i=0;i<w-1;i++){
        const k=j*w+i,a=ink[k],b=ink[k+1],c=ink[k+w+1],d=ink[k+w];
        if(Math.min(a,b,c,d)>=cut){
          if(run===-1)run=i;
          continue;
        }
        if(run!==-1){path.rect(run/w,j/h,(i-run)/w,1/h);run=-1}
        if(Math.max(a,b,c,d)<cut)continue;
        const x=i/w,y=j/h,X=(i+1)/w,Y=(j+1)/h;
        let first=true;
        const add=(p,q)=>{if(first)path.moveTo(p,q);else path.lineTo(p,q);first=false};
        if(a>=cut)add(x,y);
        if((a>=cut)!==(b>=cut))add((i+at(a,b))/w,y);
        if(b>=cut)add(X,y);
        if((b>=cut)!==(c>=cut))add(X,(j+at(b,c))/h);
        if(c>=cut)add(X,Y);
        if((c>=cut)!==(d>=cut))add((i+at(d,c))/w,Y);
        if(d>=cut)add(x,Y);
        if((a>=cut)!==(d>=cut))add(x,(j+at(a,d))/h);
        path.closePath();
      }
      if(run!==-1)path.rect(run/w,j/h,(w-1-run)/w,1/h);
    }
    if(cover>0) {
      path.moveTo(0,0);path.lineTo(1,0);
      for(let i=48;i>=0;i--)path.lineTo(i/48,cover+.2*Math.sin(i/48*Math.PI)*Math.sin(cover*Math.PI));
      path.closePath();
    }
    return path;
  }
}

export function mount(container, wrap, signal, paused, curves) {
  if(signal.aborted)return;
  const canvas=wrap.querySelector('.study-helmet'), trail=wrap.querySelector('.study-trail');
  const ctx=canvas.getContext('2d'),bg=trail.getContext('2d');
  if(!ctx||!bg)return;
  const hit=container.querySelector('[data-gl-helmet="hover"]');
  const lock=container.querySelector('[data-home-swipe-toggle]');
  const opts={signal,passive:true};
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const memo=new Map(), base=new Image();
  let flow,width,height,side,top,left,raf=0,last=0,active=true,lastInput=0;
  let cursor=null,idle=false,targetX=0,targetY=0,rotX=0,rotY=0,hover=false,cover=0;
  let current=base, lastKey='', lastSwap=0;
  function requestPose(ix,iy,now){
    const key=ix===0&&iy===0 ? 'gold' : 'hero-'+(ix+4)+'-'+(iy+2);
    if(key===lastKey || now-lastSwap<55)return;
    let pic=memo.get(key);
    if(!pic){
      pic=new Image();pic.decoding='async';pic.src='/lando-norris-source/renders/'+key+'.webp';
      memo.set(key,pic);
      if(memo.size>8)memo.delete(memo.keys().next().value);
    }
    if(pic.complete && pic.naturalWidth){
      lastKey=key;lastSwap=now;current=pic;
    }
  }
  function wake(){
    if(!signal.aborted && !raf && !document.hidden && active && width && base.naturalWidth)
      raf=requestAnimationFrame(draw);
  }
  function resize(){
    width=wrap.clientWidth;height=wrap.clientHeight;
    side=canvas.clientWidth;
    if(!width||!height||!side)return;
    left=(width-side)*.5;top=canvas.offsetTop;
    const scale=Math.min(1.6,devicePixelRatio,1152/side);
    canvas.width=canvas.height=Math.round(side*scale);
    trail.width=Math.round(width*.65);trail.height=Math.round(height*.65);
    flow=new Flow(width,height);last=0;wake();
  }
  function draw(now){
    raf=0;
    if(signal.aborted || !active || !width || !height || !side || document.hidden)return;
    if(paused())return;
    const dt=Math.min(.064,(now-last)/1000);
    if(dt<.022){wake();return}
    last=now;
    if(!lastInput)lastInput=now+500;
    const auto=!reduce.matches && !cursor?.touch && now-lastInput>=2000;
    if(auto!==idle){flow.last=null;idle=auto}
    const p=auto?curves.idle((now-lastInput-2000)/1000):cursor;
    const hi=hover?1:0;
    cover=clamp(cover+(hi?1:-1)*dt/(hi?1.5:1));
    if(reduce.matches)cover=hi;
    const reveal=curves.expo(cover);
    const follow=1-Math.exp(-2.55*dt);
    rotX+=((hover?0:targetX)-rotX)*follow;
    rotY+=((hover||width<=768?0:targetY)-rotY)*follow;
    requestPose(Math.round(rotX*4),Math.round(rotY*2),now);
    flow.step(dt,p);
    const mask=flow.path(reveal);
    bg.setTransform(trail.width,0,0,trail.height,0,0);
    bg.clearRect(0,0,1,1);bg.fillStyle='#e9eae3';bg.fill(mask);
    const k=canvas.width/side;
    ctx.save();
    ctx.setTransform(k*width,0,0,k*height,-left*k,-top*k);
    ctx.clearRect(left/width,top/height,side/width,side/height);
    ctx.clip(mask);
    ctx.setTransform(canvas.width,0,0,canvas.height,0,0);
    ctx.drawImage(current,0,0,1,1);
    ctx.restore();
    if(!reduce.matches)wake();
  }
  function move(e){
    if(e.isPrimary===false || e.target.closest?.('button,a,[data-home-swipe-wrap]'))return;
    const touch=e.pointerType==='touch';
    if(touch && lock?.dataset.scrollDisabled!=='true')return;
    if(!active||!width||!height||paused())return;
    const box=wrap.getBoundingClientRect();
    const x=clamp((e.clientX-box.left)/box.width),y=clamp((e.clientY-box.top)/box.height);
    cursor={x,y,touch:touch||reduce.matches};
    targetX=x*2-1;targetY=y*2-1;
    lastInput=performance.now();
    wrap.style.setProperty('--shift-x',targetX*17+'px');
    wrap.style.setProperty('--shift-y',targetY*12+'px');
    wake();
  }
  function reset(){
    cursor=null;targetX=targetY=0;
    if(flow)flow.last=null;
    lastInput=performance.now();
    wake();
  }
  function resume(){if(!document.hidden&&!paused()){last=0;wake()}}
  for(const type of ['pointerdown','pointermove'])container.addEventListener(type,move,opts);
  for(const type of ['pointerleave','pointercancel'])container.addEventListener(type,reset,opts);
  container.addEventListener('pointerup',e=>{if(e.pointerType==='touch')reset()},opts);
  lock?.addEventListener('click',reset,opts);
  for(const type of ['pointerenter','pointerleave'])hit?.addEventListener(type,e=>{
    if(e.pointerType!=='touch'){hover=type==='pointerenter';wake()}
  },opts);
  document.addEventListener('visibilitychange',resume,opts);
  document.addEventListener('ln4resume',resume,opts);
  reduce.addEventListener('change',resume,opts);
  const observer=new ResizeObserver(resize);
  observer.observe(wrap);observer.observe(canvas);
  signal.addEventListener('abort',()=>{
    cancelAnimationFrame(raf);observer.disconnect();memo.clear();base.onload=null;
  },{once:true});
  base.onload=resize;base.src='/lando-norris-source/renders/gold.webp?v=motion';memo.set('gold',base);
  resize();
  return enabled=>{
    if(enabled===active)return;
    active=enabled;
    if(active)resume();
    else{reset();hover=false;cover=0}
  };
}
