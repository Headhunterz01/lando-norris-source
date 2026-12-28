// A light projection of the same GLB boundaries used in the WebGL calendar.
// The original SVG stays visible until the first canvas frame is ready.
let circuits;
export async function mount(target, signal) {
  circuits ??= fetch('/lando-norris-source/courses/projection.json').then(r=>{
    if (!r.ok)throw new Error('Missing local circuit geometry');
    return r.json();
  });
  const data=await circuits;
  if(signal.aborted)return;
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const narrow=matchMedia('(max-width:991px)');
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  const wrapper=target.closest('.calendar-track-w');
  const rotatePrompt=document.querySelector('[data-mob-landscape]');
  const opts={signal,passive:true};
  let shape, labels, width, height, visible=false, frame=0, last=0, phase=0;
  let yaw=0,pitch=0,desiredYaw=0,desiredPitch=0,drag=null,spin=0,hand=0,holdUntil=0;
  function resize(){
    width=target.clientWidth;
    height=target.clientHeight;
    if (!width || !height)return;
    const ratio=Math.min(2,Math.max(1.25,devicePixelRatio));
    canvas.width=Math.round(width*ratio);
    canvas.height=Math.round(height*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    if(shape) draw();
  }
  function draw(){
    if(!width || !height || !shape)return;
    const phone=width<570, tilt=(phone ? .5 : .36)+pitch;
    const angle=yaw+phase+hand;
    const c=Math.cos(angle),s=Math.sin(angle);
    const project=([x,z])=>{
      x-=360;z-=225;
      const depth=z*c+x*s;
      const perspective=1/(1-depth*.00053);
      return [(x*c-z*s)*perspective,depth*tilt*perspective];
    };
    const loops=shape.chains.map(loop=>loop.map(project));
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
    for(const loop of loops)for(const [x,y]of loop){
      x0=Math.min(x0,x);x1=Math.max(x1,x);
      y0=Math.min(y0,y);y1=Math.max(y1,y);
    }
    const scale=Math.min(width*(phone ? .91 : .84)/(x1-x0),height*(phone ? .6 : .44)/(y1-y0));
    const left=width*.5-(x0+x1)*scale*.5;
    const top=height*(phone ? .535 : .553)-(y0+y1)*scale*.5;
    const thickness=Math.min(5,Math.max(2,width*.0044)), depth=thickness*5.6;
    ctx.clearRect(0,0,width,height);
    const path=new Path2D();
    for(const loop of loops) {
      loop.forEach(([x,y],i)=>{
        if(!i)path.moveTo(left+x*scale,top+y*scale);
        else path.lineTo(left+x*scale,top+y*scale);
      });
    }
    ctx.lineJoin='round';
    ctx.lineCap='round';
    function line(y,w,color) {
      ctx.save();
      ctx.translate(0,y);
      ctx.lineWidth=w;ctx.strokeStyle=color;
      ctx.stroke(path);ctx.restore();
    }
    // A stack of fine strokes forms vertical walls. Highlights stay on the rim.
    line(depth,1,'#b4c73266');
    const wall=ctx.createLinearGradient(0,0,width,0);
    for(const [x,color]of [[0,'#78891621'],[.28,'#d0ec392e'],[.5,'#819d0f0c'],[.82,'#a2bd0e21'],[1,'#e0f22335']])wall.addColorStop(x,color);
    for(let i=14;i>=1;i--)line(i*depth/14,thickness*.97,wall);
    const light=ctx.createLinearGradient(width*.1,height*.18,width*.91,height*.67);
    for(const [x,col] of [[0,'#e7ff55'],[.24,'#ffff86'],[.48,'#becb28'],[.7,'#f7ff50'],[1,'#e7fb2f']])light.addColorStop(x,col);
    ctx.shadowBlur=thickness*4.7;ctx.shadowColor='#e2ff09';
    line(0,thickness*1.34,'#d8ed3080');
    ctx.shadowBlur=thickness*1.35;
    line(0,thickness,light);
    ctx.shadowBlur=0;
    line(-thickness*.28,Math.max(.78,thickness*.23),'#ffffae');
    // Reserve space for the start flag and DRS first. Never draw overlapping labels.
    const taken=[];
    const label=(text,x,y)=>{
      ctx.lineWidth=2.7;
      ctx.strokeStyle='#12140ee8';
      ctx.strokeText(text,x,y);
      ctx.fillText(text,x,y);
    };
    const font=Math.max(9.5,Math.min(13,width*.01));
    ctx.font='600 '+font+'px "Mona Sans Variable",sans-serif';
    ctx.textAlign='center';ctx.textBaseline='bottom';
    for (const [px,py,type,id] of labels) {
      const [a,b]=project([px,py]);
      const x=left+scale*a,y=top+scale*b;
      const flag=type==='start',drs=type==='drs';
      const span=flag?12:drs?font*2.4:font*1.7;
      const textHeight=drs?font*2.2:font*1.25;
      const lx=Math.max(span/2+1,Math.min(width-span/2-1,x));
      const base=Math.max(font*2.1,Math.min(42,width*.036));
      let ly;
      for(const offset of [0,1,-.72,2,3,-1.4,4]){
        const by=Math.round(y-base-textHeight*offset);
        if(by-textHeight<3 || by>y-7)continue;
        if(taken.some(r=>Math.abs(r.x-lx)<(r.w+span)*.5+2 && by>=r.y-r.h-1 && by-textHeight<=r.y+1))continue;
        if (narrow.matches && by<font*2.5 && (lx>width*.9 || lx<width*.36))continue;
        ly=by;break;
      }
      ctx.fillStyle='#e2f35e';ctx.beginPath();ctx.arc(x,y,phone?1:1.35,0,Math.PI*2);ctx.fill();
      if(ly===undefined)continue;
      taken.push({x:lx,y:ly,w:span,h:textHeight});
      ctx.beginPath();ctx.moveTo(x,y-2);ctx.lineTo(lx,ly+1);ctx.strokeStyle='#d4e64b88';ctx.lineWidth=.85;ctx.stroke();
      if(flag){
        const size=phone?2:2.6;
        for(let i=0;i<5;i++)for(let j=0;j<3;j++){
          ctx.fillStyle=(i+j)%2?'#151514':'#f4f4ed';
          ctx.fillRect(lx+(i-2.5)*size,ly+(j-3)*size,size,size);
        }
      }else{
        ctx.fillStyle=drs?'#ebfa80':'#ccd37a';
        if(drs)label('DRS',lx,ly-font);
        label(String(id).padStart(2,'0'),lx,ly);
      }
    }
  }
  function wake(){
    if(!frame && visible && !signal.aborted && !document.hidden && !still.matches)
      frame=requestAnimationFrame(tick);
  }
  function tick(now){
    frame=0;
    if(!visible || signal.aborted || document.hidden || still.matches)return;
    if(rotatePrompt?.style.display==='flex' || document.querySelector('.nav-ham[aria-expanded="true"],dialog[open]'))return;
    const interactive=drag || Math.abs(spin)>.06 || Math.abs(desiredYaw-yaw)>.005;
    if(now-last>=(interactive?24:narrow.matches?60:44)){
      const dt=Math.min(.08,(now-last)*.001);
      if(!drag){
        if(now>holdUntil)phase+=dt*(2*Math.PI/60)*.2;
        hand+=spin*dt;
        spin*=Math.exp(-dt*6);
      }
      const follow=1-Math.exp(-dt*6);
      yaw+=(desiredYaw-yaw)*follow;
      pitch+=(desiredPitch-pitch)*follow;
      draw();
      last=now;
    }
    wake();
  }
  function update(){
    const id=target.dataset.course;
    if(!data[id]){target.classList.remove('projected');return}
    shape=data[id];
    const priority={start:0,drs:1,corner:2};
    labels=shape.marks.slice().sort((a,b)=>priority[a[2]]-priority[b[2]]);
    release();
    phase=yaw=pitch=desiredYaw=desiredPitch=spin=hand=0;
    draw();
    target.classList.add('projected');
    wake();
  }
  // Hold azimuth while the user inspects the map. Lock onto horizontal
  // motion only after the browser has had a chance to claim a vertical pan.
  function release(){
    const id=drag?.id;
    drag=null;
    if(id!=null && target.hasPointerCapture?.(id))target.releasePointerCapture(id);
    target.classList.remove('turning');
    holdUntil=performance.now()+820;
  }
  target.addEventListener('pointerdown',e=>{
    if(e.isPrimary===false){release();spin=0;return}
    if(e.button!==0)return;
    spin=0;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,angle:hand,prevX:e.clientX,t:e.timeStamp};
  },opts);
  wrapper.addEventListener('pointermove',e=>{
    if(drag && drag.id===e.pointerId){
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moving){
        if(Math.max(Math.abs(dx),Math.abs(dy))<7)return;
        if(Math.abs(dy)>Math.abs(dx)){release();return}
        drag.moving=true;
        try{target.setPointerCapture(e.pointerId)}catch{}
        target.classList.add('turning');
      }
      const scale=2*Math.PI/Math.max(width,height,1);
      hand=drag.angle+dx*scale;
      const speed=(e.clientX-drag.prevX)*scale*1000/Math.max(e.timeStamp-drag.t,8);
      spin=still.matches?0:Math.max(-3,Math.min(3,speed));
      drag.prevX=e.clientX;drag.t=e.timeStamp;
      if(still.matches)draw();
      else wake();
      return;
    }
    if(e.pointerType==='touch'||drag||still.matches)return;
    const rect=wrapper.getBoundingClientRect();
    desiredYaw=((e.clientX-rect.left)/rect.width-.5)*.34;
    desiredPitch=((e.clientY-rect.top)/rect.height-.5)*.1;
  },opts);
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    window.addEventListener(type,e=>{
      if(drag?.id!==e.pointerId)return;
      if(type!=='pointerup'||e.timeStamp-drag.t>90)spin=0;
      release();
    },opts);
  }
  wrapper.addEventListener('pointerleave',()=>{desiredYaw=desiredPitch=0},opts);
  window.addEventListener('blur',()=>{release();spin=0},opts);
  document.addEventListener('ln4resume',wake,opts);
  const camera=new ResizeObserver(resize);
  const viewport=new IntersectionObserver(([e])=>{visible=e.isIntersecting;wake()});
  const course=new MutationObserver(update);
  target.append(canvas);
  resize();update();
  course.observe(target,{attributeFilter:['data-course']});
  camera.observe(target);
  viewport.observe(target);
  document.addEventListener('visibilitychange',wake,opts);
  still.addEventListener('change',wake,opts);
  signal.addEventListener('abort',()=>{
    release();camera.disconnect();viewport.disconnect();course.disconnect();
    cancelAnimationFrame(frame);
    canvas.remove();
  },{once:true});
}
