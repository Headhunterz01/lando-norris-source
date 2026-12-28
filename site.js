// Local shell for the OFF+BRAND layout and motion runtime.
(() => {
  "use strict";
  const root = document.documentElement;
  const route = () => document.querySelector('[data-taxi-view]')?.dataset.page || "home";
  const hrefs = new Map([['#/', '/lando-norris-source/'], ['#/calendar', '/lando-norris-source/calendar/'], ['#/on-track', '/lando-norris-source/on-track/'],
    ['#/off-track', '/lando-norris-source/off-track/'], ['#/partners', '/lando-norris-source/partnerships/']]);
  function resolveOldLink() {
    if (hrefs.has(location.hash)) location.replace(hrefs.get(location.hash));
  }
  resolveOldLink();
  window.addEventListener('hashchange', resolveOldLink);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const mode = new URLSearchParams(location.search).get('mode');
  const lite = () => '/lando-norris-source/lite/#/' + ({home:'', partnerships:'partners'}[route()] ?? route());
  function fail(error) {
    if (error) console.warn('LN4: simplified view',error);
    if (document.hidden) document.addEventListener('visibilitychange', () => fail(), {once:true});
    else location.replace(lite());
  }
  if (mode === 'lite' || (motion.matches && !mode)) fail();

  // Reuse one WebGL context. Spinning up multiple contexts stalls some drivers.
  let prev = -Infinity, frameIndex = 0, wasDrawing = false;
  const timing = new URLSearchParams(location.search).has('timing');
  const trace = stage => {if(timing) console.debug(stage,Math.round(performance.now()))};
  // Scope a decoded resource to one loader. Never share a texture across contexts.
  const decoded = new WeakMap();
  function readAsset(loader,url,timeout) {
    let cache=decoded.get(loader);
    if(!cache)decoded.set(loader,cache=new Map());
    if(cache.has(url))return cache.get(url);
    let timer;
    const pending=new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(new Error('Loading timed out: '+url)),timeout);
      loader.load(url,resolve,undefined,reject);
    }).finally(()=>clearTimeout(timer));
    cache.set(url,pending);
    pending.catch(()=>cache.delete(url));
    return pending;
  }
  const calendarWipes=new WeakMap();
  // The original runtime rebuilds the page when crossing 992px. Only carry
  // the circuit through that particular reload, never a normal return visit.
  const resumeKey='ln4:resize-circuit';
  let resizeRace;
  try {
    const record=sessionStorage.getItem(resumeKey);
    if(record){
      sessionStorage.removeItem(resumeKey);
      const saved=JSON.parse(record);
      if(saved.page===route() && Date.now()-saved.at<30000)resizeRace=saved;
    }
  } catch {} // Storage can be unavailable in private browsing.
  function rememberRace(){
    const map=document.querySelector('.calendar-track-gl-target');
    const panel=map?.closest('[data-cal-track-wrap]');
    if(!panel||!map.dataset.course)return;
    const rect=panel.getBoundingClientRect();
    const visible=scrollY>80 && rect.top<innerHeight*.6 && rect.bottom>80;
    const id=window.landoGL?.params.tracksScene?.CURRENT || map.dataset.course;
    try {
      sessionStorage.setItem(resumeKey,JSON.stringify({id,page:route(),at:Date.now(),visible}));
    } catch {}
  }
  function raceIndex(items,initial){
    if(!resizeRace || resizeRace.page!==route())return initial;
    const index=items.findIndex(item=>item.element.querySelector('[data-cal-list="circuit-id"]')?.textContent.trim()===resizeRace.id);
    if(index<0){resizeRace=null;return initial}
    return index;
  }
  const phoneMap=matchMedia('(max-width:479px)');
  function arrangeMarks(track,nodes,bounds){
    if(!phoneMap.matches||!bounds.width||!bounds.height)return;
    const font=Math.max(8.5,Math.min(11,innerWidth*.0165));
    let layout=track._lnLayout;
    if(!layout || layout.nodes!==nodes || layout.width!==bounds.width || layout.height!==bounds.height){
      const priority={start:0,drs:1,corner:2};
      const labels=nodes.map((node,i)=>({kind:node.userData.type,point:track.points[i],slot:-1}));
      labels.sort((a,b)=>priority[a.kind]-priority[b.kind]);
      layout=track._lnLayout={nodes,labels,width:bounds.width,height:bounds.height};
    }
    // Projection already happened in WebGL. Don't measure DOM geometry in this loop.
    for(const item of layout.labels){
      item.x=item.point._lnX;
      item.y=item.point._lnY;
    }
    LNMotion.trackLabels(layout.labels,bounds.width,bounds.height,font);
    for(const item of layout.labels){
      if(item.shown===item.slot)continue;
      item.shown=item.slot;
      const el=item.point.dom;
      el.classList.toggle('ln-pin-only',item.slot<0);
      el.classList.toggle('ln-below',item.slot>=10);
      if(item.slot>=0){
        el.style.setProperty('--mark-rise',item.rise+'px');
        el.style.setProperty('--mark-left',item.dx+'px');
      }
    }
  }
  trace('DOM');
  const runtime = window.lnStudyRuntime = {
    fail, staticMode: mode === 'static', software: mode === 'eco', passScale: 1,
    arrangeMarks,rememberRace,raceIndex,
    bindCalendar(panel,current){calendarWipes.set(panel,current)},
    async asset(owner,type,url,assign) {
      const compressed=type==='ktx2TextureLoader' && url.endsWith('.ktx2');
      const deadline=['full','eco'].includes(mode) ? 75000 : 25000;
      let value;
      try {
        value=await readAsset(owner[type],url,compressed ? 12000 : deadline);
      } catch(error) {
        if(!compressed)throw error;
        const backup=url.replace('/ktx2/','/webp/').replace(/\.ktx2$/,'.webp');
        trace('WebP recovery '+backup);
        value=await readAsset(owner.textureLoader,backup,deadline);
      }
      assign(value);
    },
    fallback(error,target) {
      if(error)console.warn('LN4: switching to layered rendering',error);
      this.staticMode=true;
      const canvas=target || this.canvas || document.querySelector('canvas.gl');
      if(canvas)canvas.hidden=true;
      root.classList.add('gl-fallback','ln-gpu-reset');
      setupLayers(document.querySelector('[data-taxi-view]'));
    },
    listenDisco(owner,handler) {
      owner.localDisco=handler;
      document.addEventListener('disco',handler);
    },
    releaseScene(scene) {
      // The renderer and its texture cache survive a Taxi navigation.
      for(const part of [scene,scene.helmet]){
        if(part?.localDisco)document.removeEventListener('disco',part.localDisco);
        part?.disco?.stopListening?.();
      }
      scene.tracks?.disposeTransition?.();
      scene.controls?.dispose?.();
      scene.helmet?.renderTarget?.dispose?.();
      scene.defaultRenderTarget?.dispose?.();
      scene.bloomPass?.dispose?.();
      scene.composer?.dispose?.();
    },
    start() {
      if (this.staticMode || !window.WebGL2RenderingContext) return false;
      try {
        this.canvas=document.createElement('canvas');
        this.context=this.canvas.getContext('webgl2',{alpha:true,powerPreference:'high-performance'});
        if(!this.context)return false;
        const gl=this.context;
        this.halfOnly=!gl.getExtension('EXT_color_buffer_float');
        if(this.halfOnly && !gl.getExtension('EXT_color_buffer_half_float'))return false;
        trace('Graphics context');
        const ext=this.context.getExtension('WEBGL_debug_renderer_info');
        const device=this.context.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : this.context.RENDERER);
        this.software ||= mode !== 'full' && /SwiftShader|llvmpipe|softpipe|software|swrast/i.test(device);
        this.passScale=this.software ? .46 : 1;
        return true;
      } catch {return false}
    },
    ratio(w,h) {
      return this.software ? Math.min(1, Math.sqrt(390000/(w*h))) : Math.min(devicePixelRatio, w > 768 ? 1.25 : 2);
    },
    frame(engine) {
      if (this.staticMode || document.hidden || !engine.world.scenes.length || paused()) return false;
      // Allow one final draw after the last scene leaves, then sleep.
      const visible=engine.world.scenes.some(scene=>scene.isRendering);
      if(!visible && !wasDrawing)return false;
      const now = performance.now();
      if (this.software && visible && now-prev<32)return false;
      wasDrawing=visible;
      // The controls accept elapsed seconds. Keep the orbit speed independent of display Hz.
      this.orbitStep=Math.max(0,Math.min(.06,(now-prev)*.001));
      if(this.software)engine.time.delta=this.orbitStep*100;
      if(timing && frameIndex++<5) trace('GL draw');
      prev = now;
      return true;
    }
  };
  // Probe off the main thread. Users can force either path with ?mode=full or ?mode=static.
  runtime.graphicsReady = new Promise(done => {
    if (mode==='full' || mode==='eco' || runtime.staticMode || !window.Worker || !window.OffscreenCanvas) return done();
    let worker;
    try { worker=new Worker('/lando-norris-source/graphics-check.js'); }
    catch { return done(); }
    let settled=false;
    const finish = available => {
      if(settled)return;
      settled=true;
      clearTimeout(deadline);
      worker.terminate();
      runtime.staticMode = !available;
      trace(available ? 'Hardware' : 'Layered');
      done();
    };
    // A slow initial driver compile isn't proof of absent WebGL. Allow it
    // to finish alongside the Rive intro on a first visit.
    const deadline = setTimeout(()=>finish(false),2200);
    worker.onmessage = e => finish(e.data!==false);
    worker.onerror = () => finish(true);
  });
  const clamp = n => Math.max(0,Math.min(1,n));
  const layers = new WeakMap();
  const cleanup = new WeakMap();
  // Reuse the same two cubic curves and responsive anchors as the 3D renderer.
  // The layout script moves the placeholder under the track before measuring it.
  runtime.pose=(slot,bounds,progress)=>{
    if (!root.classList.contains('gl-fallback') || !slot.isConnected)return;
    const {left,top,width}=bounds;
    const height=width;
    // Let the heading read clearly while the helmet passes behind its letters.
    const overlap=clamp((progress-.27)*5)*clamp((.93-progress)*6);
    Object.assign(slot.style,{left:left+'px',top:top+'px',width:width+'px',
      height:height+'px',opacity:1-.13*overlap});
    slot.dispatchEvent(new Event("ln4pose"));
  };
  function spin(page,signal) {
    const slot=page.querySelector('.on-t-helm-scroll-object');
    const track=page.querySelector('[data-heroflip="track"]');
    if (!slot || !track) return;
    slot.setAttribute('role','img');
    slot.setAttribute('aria-label','Gold racing helmet');
    const bounds=window.landoGL?.bounds.helmetScroll;
    if (bounds?.width && slot.parentElement===track)
      runtime.pose(slot,bounds,window.landoGL.params.helmetScrollScene.PROGRESS);
    const frames=new Map();
    let index=-1, pending=0, presented=-1, queued=0;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    function present(){
      if(signal.aborted||index<0)return;
      // During fast scrubbing a late decode must never move us backwards.
      let best=presented,dist=presented<0?Infinity:Math.abs(index-presented);
      for(const [n,img] of frames){
        if(img.complete&&img.naturalWidth&&Math.abs(index-n)<dist){
          best=n;dist=Math.abs(index-n);
        }
      }
      if(best!==presented){
        slot.style.backgroundImage='url("'+frames.get(best).src+'")';
        presented=best;
      }
    }
    function load(key){
      if(key<0||key>LNMotion.steps||frames.has(key))return;
      const img=new Image();
      img.decoding='async';
      img.onload=present;
      frames.set(key,img);
      img.src='/lando-norris-source/renders/turn-'+key+'.webp?v=motion';
    }
    function update(){
      pending=0;
      if(signal.aborted||document.hidden||paused())return;
      const box=track.getBoundingClientRect();
      if(box.bottom<0 || box.top>innerHeight)return;
      const progress=window.landoGL?.params.helmetScrollScene.PROGRESS ??
        clamp(-box.top/Math.max(1,box.height-innerHeight*.25));
      const next=reduced.matches?0:LNMotion.key(progress+.001);
      if(next===index)return;
      const dir=next>index?1:-1;
      index=next;
      for(const [k,img] of frames)if(Math.abs(k-index)>6){
        img.onload=null;frames.delete(k);
      }
      load(index);
      present();
      cancelAnimationFrame(queued);
      if(!reduced.matches)queued=requestAnimationFrame(()=>{
        if(signal.aborted||document.hidden)return;
        for(const step of [dir,-dir,2*dir])load(index+step);
      });
    }
    const queue=()=>{if(!pending)pending=requestAnimationFrame(update)};
    for(const type of ['scroll','resize','pageshow'])window.addEventListener(type,queue,{passive:true,signal});
    for(const type of ['visibilitychange','ln4resume'])document.addEventListener(type,queue,{signal});
    reduced.addEventListener('change',queue,{signal});
    slot.addEventListener('ln4pose',queue,{signal});
    signal.addEventListener('abort',()=>{
      cancelAnimationFrame(pending);cancelAnimationFrame(queued);
      for(const img of frames.values())img.onload=null;
      frames.clear();
    });
    update();
  }
  // The two strings have different widths but travel at the same world speed.
  function signature(container,signal) {
    const strip=container.querySelector('.gl-carousel');
    const lettering=window.landoGL?.params.carouselScene;
    if(!strip || !lettering)return;
    const options={passive:true,signal};
    strip.replaceChildren();
    const rows=[lettering.TEXT_TOP,lettering.TEXT_BOTTOM].map(line=>{
      const row=document.createElement('div');
      row.className='study-row';
      const span=document.createElement('span');
      span.textContent=line;
      row.append(span);
      strip.append(row);
      return {row,span,width:0};
    });
    let scale,phase=0,frame=0,last=null,visible=false,active=false;
    function paint(){
      rows.forEach(({row,width},i)=>{
        if(!width)return;
        const x=(phase*scale)%width;
        row.style.transform='translate3d('+(i?x-width:-x)+'px,0,0)';
      });
    }
    function measure(){
      if(signal.aborted)return;
      const {font,offset,scale:unit}=LNMotion.carousel(innerWidth,innerHeight);
      scale=unit;
      strip.style.setProperty('--study-size',font+'px');
      strip.style.setProperty('--study-offset',offset+'px');
      for(const entry of rows){
        const {row,span}=entry;
        entry.width=span.getBoundingClientRect().width;
        if(!entry.width)continue;
        const copies=Math.ceil(innerWidth/entry.width)+1;
        while(row.childElementCount<copies){
          const copy=span.cloneNode(true);
          copy.setAttribute('aria-hidden','true');
          row.append(copy);
        }
        while(row.childElementCount>copies)row.lastElementChild.remove();
      }
      paint();
    }
    const playing=()=>active&&visible&&!signal.aborted&&!motion.matches&&!document.hidden&&!paused();
    function tick(now){
      frame=0;
      if(!playing()){last=null;return}
      if(last!==null)phase+=LNMotion.travel((now-last)/1000,window.lenis?.velocity||0);
      last=now;
      paint();
      frame=requestAnimationFrame(tick);
    }
    function sync(){
      if(playing()){
        if(!frame)frame=requestAnimationFrame(tick);
      }else{
        cancelAnimationFrame(frame);
        frame=0;last=null;
      }
    }
    const watch=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()});
    watch.observe(strip);
    const sizes=new ResizeObserver(measure);
    for(const {span} of rows)sizes.observe(span);
    window.addEventListener('resize',measure,options);
    document.addEventListener('visibilitychange',sync,options);
    document.addEventListener('ln4resume',sync,options);
    motion.addEventListener('change',sync,options);
    signal.addEventListener('abort',()=>{
      watch.disconnect();
      sizes.disconnect();
      cancelAnimationFrame(frame);
    },{once:true});
    measure();
    return show=>{active=show;sync()};
  }
  function setupLayers(page) {
    if(!page || layers.has(page))return;
    const ctl=new AbortController();
    layers.set(page,ctl);
    spin(page,ctl.signal);

    const container=page.querySelector('.sticky-track.home-hero');
    const canvas=page.querySelector('.gl-canvas');
    if (container && canvas){
      canvas.setAttribute('aria-hidden','true');
      canvas.innerHTML='<div class="study-contour"></div><canvas class="study-trail"></canvas><div class="study-face"></div><div class="study-wire"></div><canvas class="study-helmet"></canvas>';
      const scrollText=signature(container,ctl.signal);
      let visible;
      const target=container.querySelector('[data-sticky-hero="target"]');
      const fade=canvas.querySelector('.study-helmet');
      const options={passive:true,signal:ctl.signal};
      const update=()=>{
        if (!container.isConnected) return ctl.abort();
        const box=container.getBoundingClientRect(),h=canvas.clientHeight||innerHeight;
        const p=clamp(-box.top/h),e=LNMotion.smooth(p);
        const offscreen=box.bottom<=0 || box.top>innerHeight;
        container.style.setProperty('--heading-in',clamp((p-.09)*1.6));
        scrollText?.(p>0&&!offscreen);
        // Shrink to the measured signature frame. Insets, mask and opacity
        // all follow scroll, including a reversed swipe.
        const insetX=Math.max(0,(canvas.clientWidth-(target?.offsetWidth||0))*.5*e);
        const insetY=Math.max(0,(h-(target?.offsetHeight||0))*.5*e);
        canvas.style.clipPath=e ? 'inset('+insetY+'px '+insetX+'px)' : 'none';
        canvas.style.opacity=String(1-LNMotion.smooth(clamp((p-.33)/.56)));
        fade.style.opacity=String(clamp((.56-p)*8));
        canvas.style.setProperty('--fade-ink',fade.style.opacity);
        visible?.(p<.56&&!offscreen);
      };
      update();
      import('/lando-norris-source/helmet-view.js').then(module=>{
        visible=module.mount(container,canvas,ctl.signal,paused,LNMotion);
        if(!ctl.signal.aborted)update();
      }).catch(error=>console.warn('LN4: helmet overlay unavailable',error));
      document.addEventListener('ln4resume',update,options);
      window.addEventListener('scroll',update,options);
      window.addEventListener('resize',update,options);
    }
    const track=page.querySelector('.calendar-track-gl-target');
    if (track) {
      if(track.dataset.course)track.style.setProperty('--layout-map','url(/lando-norris-source/courses/'+track.dataset.course+'.svg)');
      import('/lando-norris-source/track-view.js').then(module=>module.mount(track,ctl.signal))
        .catch(error=>console.warn('LN4: using the SVG course line',error));
    }
  }
  const observeFallback=new MutationObserver(()=>{
    if(root.classList.contains('gl-fallback')){
      observeFallback.disconnect();
      setupLayers(document.querySelector('[data-taxi-view]'));
    }
  });
  observeFallback.observe(root,{attributes:true,attributeFilter:['class']});


  const nav=document.querySelector('.nav-ham');
  const rotatePrompt=document.querySelector('[data-mob-landscape]');
  const rotating=()=>rotatePrompt?.style.display==='flex';
  function paused(){return rotating()||dialog.open||nav?.getAttribute('aria-expanded')==='true'}
  function resume(){if(!paused())document.dispatchEvent(new Event('ln4resume'))}
  const curtain=document.querySelector('.transition-w');
  const ready = new MutationObserver(() => {
    if (curtain.style.visibility === 'hidden') {
      trace('Page ready');
      clearTimeout(timer);
      ready.disconnect();
      if(resizeRace?.visible && scrollY<5){
        const panel=document.querySelector('[data-cal-track-wrap]');
        if(panel){
          const top=panel.getBoundingClientRect().top+scrollY-8*parseFloat(getComputedStyle(root).fontSize);
          if(window.lenis)window.lenis.scrollTo(top,{immediate:true,force:true});
          else window.scrollTo(0,top);
        }
      }
      resizeRace=null;
    }
  });
  ready.observe(curtain,{attributes:true,attributeFilter:['style']});
  const timer=setTimeout(() => {
    if (curtain.style.visibility !== 'hidden' && !document.querySelector('canvas.gl')) fail();
  }, ['full','eco'].includes(mode) ? 150000 : 45000);
  document.addEventListener('webglcontextlost', e => {
    if(!e.target.matches?.('canvas.gl'))return;
    // A live driver reset can happen when the phone returns from standby.
    // Preserve the current route, selection and scroll position.
    runtime.fallback(null,e.target);
  }, true);


  // Keep the persistent menu matched to the newly mounted page.
  const syncTheme=()=>{
    if (nav?.getAttribute('aria-expanded')==='true') return;
    const darkPage = ['on-track','calendar'].includes(route());
    if (!darkPage && scrollY>40) return;
    const ink=darkPage ? 'light' : 'dark';
    const header=document.querySelector('[data-nav-wrap]');
    if (header.dataset.navTheme!==ink) header.dataset.navTheme=ink;
    runtime.syncInk?.(ink);
  };
  new MutationObserver(syncTheme).observe(curtain,{attributes:true,attributeFilter:['style']});
  new MutationObserver(syncTheme).observe(document.querySelector('[data-nav-wrap]'),{attributes:true,attributeFilter:['data-nav-theme']});
  const dialog = document.createElement('dialog');
  dialog.className='study-detail';
  dialog.setAttribute('aria-labelledby','study-title');
  dialog.setAttribute('data-lenis-prevent','');
  dialog.innerHTML=`
    <div class="study-panel">
      <div class="study-tools">
        <span class="study-category"></span>
        <span class="study-count"></span>
        <button class="study-close" aria-label="Close" autofocus></button>
      </div>
      <div class="study-art"><img alt="" draggable="false"></div>
      <div class="study-caption" aria-live="polite" aria-atomic="true">
        <h2 id="study-title"></h2>
      </div>
      <div class="study-controls">
        <button class="study-prev" aria-label="Previous item"></button>
        <button class="study-flip">Change view <span></span></button>
        <button class="study-next" aria-label="Next item"></button>
      </div>
    </div>`;
  document.body.append(dialog);
  const art=dialog.querySelector('img');
  const flip=dialog.querySelector('.study-flip');
  const number=n=>String(n).padStart(2,'0');
  let previous, entries=[], entryIndex=0, angle=0, startPoint, lastSwipe=-Infinity, paintId=0;
  function renderDetail(direction=0) {
    const entry=entries[entryIndex];
    const {files,title,helmet,alt}=entry;
    const id=++paintId;
    const image=new Image();
    image.src=files[angle];
    const present=()=>{
      if (id!==paintId || !dialog.open) return;
      art.classList.toggle('cutout',helmet && angle===0);
      art.alt=helmet ? title+(angle?' on track':' helmet') : (alt || title);
      art.src=image.src;
      art.style.visibility='visible';
      if(!motion.matches && helmet && angle===0) art.animate([
        {opacity:.35,transform:'translateX('+direction*14+'px) scale(.982)'},
        {opacity:1,transform:'none'}
      ],{duration:220,easing:'ease-out'});
    };
    if(!art.src)art.style.visibility='hidden';
    image.decode().then(present,present);
    dialog.classList.toggle('photo',!helmet);
    dialog.querySelector('.study-category').textContent=helmet ? 'Helmet archive':'Photo archive';
    dialog.querySelector('.study-count').textContent=number(entryIndex+1)+' / '+number(entries.length);
    const heading=dialog.querySelector('h2');
    const [name,year]=title.split(' · ');
    heading.textContent=name;
    if(year){
      const span=document.createElement('span');
      span.textContent=' '+year;
      heading.append(span);
    }
    flip.hidden=files.length<2;
    flip.querySelector('span').textContent=(angle+1)+' / '+files.length;
    for(const step of [-1,1]){
      const preload=new Image();
      preload.fetchPriority='low';
      preload.src=entries[(entryIndex+entries.length+step)%entries.length].files[0];
    }
  }
  function browse(step) {
    entryIndex=(entryIndex+entries.length+step)%entries.length;
    angle=0;
    renderDetail(step);
  }
  function changeAngle() {
    if(flip.hidden)return;
    angle=(angle+1)%entries[entryIndex].files.length;
    renderDetail();
  }
  dialog.addEventListener('click',e=>{
    if(e.detail && stage.contains(e.target) && performance.now()-lastSwipe<310)return;
    if(e.target.closest('.study-close') || e.target===dialog) dialog.close();
    else if(e.target.closest('.study-prev'))browse(-1);
    else if(e.target.closest('.study-next'))browse(1);
    else if(e.target.closest('.study-flip,.study-art'))changeAngle();
  });
  dialog.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft' || e.key==='ArrowRight'){
      e.preventDefault();
      browse(e.key==='ArrowLeft'?-1:1);
    }
  });
  // Native vertical pan and pinch stay with the browser. Horizontal swipes
  // are tracked only on the artwork, never across the modal's buttons.
  const stage=dialog.querySelector('.study-art');
  function cancelDrag(){
    const pointer=startPoint?.id;
    startPoint=null;
    if(pointer!=null && stage.hasPointerCapture?.(pointer))stage.releasePointerCapture(pointer);
    stage.classList.remove('is-dragging');
    stage.style.removeProperty('--pull');
  }
  dialog.addEventListener('pointerdown',event=>{
    if(event.isPrimary===false){cancelDrag();return}
    if(event.button!==0||!stage.contains(event.target)||entries.length<2)return;
    lastSwipe=-Infinity;
    startPoint={id:event.pointerId,x:event.clientX,y:event.clientY,when:event.timeStamp,rolling:false};
  });
  stage.addEventListener('pointermove',event=>{
    const start=startPoint;
    if(!start || event.pointerId!==start.id)return;
    const dx=event.clientX-start.x, dy=event.clientY-start.y;
    if(!start.rolling) {
      if(Math.max(Math.abs(dx),Math.abs(dy))<8)return;
      if(Math.abs(dx)<=Math.abs(dy)*1.18){lastSwipe=performance.now();cancelDrag();return}
      start.rolling=true;
      if(stage.hasPointerCapture && !stage.hasPointerCapture(event.pointerId)) {
        try{stage.setPointerCapture(event.pointerId)}catch{}
      }
      stage.classList.add('is-dragging');
    }
    if(!motion.matches)stage.style.setProperty('--pull',Math.tanh(dx/180)*82+'px');
  });
  dialog.addEventListener('pointerup',event=>{
    const start=startPoint;
    if(!start||event.pointerId!==start.id)return;
    const step=LNMotion.dragIntent(event.clientX-start.x,event.clientY-start.y,
      event.timeStamp-start.when,stage.clientWidth);
    cancelDrag();
    if(start.rolling||step||Math.abs(event.clientY-start.y)>8)lastSwipe=performance.now();
    if(step&&dialog.open)browse(step);
  });
  for(const type of ['pointercancel','lostpointercapture'])stage.addEventListener(type,cancelDrag);
  window.addEventListener('blur',cancelDrag);
  window.addEventListener('resize',cancelDrag);
  dialog.addEventListener('close',()=>{
    cancelDrag();
    paintId++;
    art.removeAttribute('src');
    entries=[];
    if(!document.querySelector('[data-scroll-disabled="true"]'))window.lenisStart?.();
    if(previous?.isConnected)previous.focus({preventScroll:true});
    previous=null;
    resume();
  });
  function show(button,collection,index) {
    previous=button;
    entries=collection;
    entryIndex=index;
    angle=0;
    lastSwipe=-Infinity;
    releaseLock();
    window.lenisStop?.();
    dialog.showModal();
    renderDetail();
  }

  function gallery(page) {
    const helmets=[], photos=[];
    for (const item of page.querySelectorAll('[data-helmet-item],.horizontal-item-img-w')) {
      if (item.closest('a[href]'))continue;
      const helmet=item.hasAttribute('data-helmet-item');
      const images=[...item.querySelectorAll(helmet ? '.helmet-grid-item-img-helmet, .helmet-grid-item-reveal-img' : 'img')];
      if (!images.length)continue;
      const alt=images[0].alt.trim();
      const text=item.parentElement.querySelector('.text-eyebrow')?.textContent || item.parentElement.textContent;
      const title=helmet ? item.parentElement.textContent.trim().replace(/(20\d{2})$/, ' · $1') :
        (text.trim() || alt).replace(/^(?:Personal\s*Projects)+$/i,'Personal Projects').replace(/^[a-z]/,c=>c.toUpperCase()).replace(/,?\s+(20\d{2})\d?$/, ' · $1');
      const collection=helmet ? helmets : photos;
      const files=[...new Set(images.map(img=>img.src))];
      const index=collection.push({helmet,files,title,alt})-1;
      item.setAttribute('role','button');
      item.setAttribute('aria-haspopup','dialog');
      item.setAttribute('aria-label','View '+title+(helmet?'':' (photo '+(index+1)+')'));
      item.tabIndex=0;
      let start;
      item.addEventListener('pointerdown',e=>{start=e},{passive:true});
      item.addEventListener('click',e=>{
        if(e.detail && start && Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)>10)return;
        show(item,collection,index);
      });
    }
  }

  function wireCalendar(page) {
    const panel=page.querySelector('[data-cal-track-wrap]');
    const map=page.querySelector('.calendar-track-gl-target');
    if(!panel || !map)return;
    const items=[...page.querySelectorAll('[data-cal-item]')];
    if(!items.length)return;
    const get=(item,key)=>item.querySelector('[data-cal-list="'+key+'"]')?.textContent.trim();
    const live=document.createElement('div');
    live.className='study-announcement';
    live.setAttribute('role','status');
    live.setAttribute('aria-atomic','true');
    page.append(live);
    const arrows=[...panel.querySelectorAll('[data-cal-control] a')];
    const list=items[0].parentElement;
    list.setAttribute('role','group');
    list.setAttribute('aria-label','Choose a race');
    panel.id ||= 'race-details';
    for(const arrow of arrows)arrow.setAttribute('aria-controls',panel.id);
    for (const item of items) {
      const fields=[...item.querySelectorAll(':scope > .f1-highlight-grid-item')].map(field=>field.textContent.trim());
      const name=get(item,'circuit-name');
      const country=fields[1];
      const result=page.dataset.page==='calendar' ? fields[3] : '';
      const date=[get(item,'date-from-to-num'),get(item,'date-from-to-month')].join(' ');
      item.setAttribute('role','button');
      item.setAttribute('aria-label',[country,name,date,result && 'Finish '+result].filter(Boolean).join(', '));
      item.setAttribute('aria-controls',panel.id);
      item.tabIndex=0;
      item.addEventListener('keydown',event=>{
        if (event.key==='Enter' || event.key===' ') {
          event.preventDefault();
          if(event.repeat)return;
          item.click();
          arrows[0]?.focus({preventScroll:true});
        }
      });
    }
    let last='';
    function sync(){
      const active=items.find(item=>item.classList.contains('is-active'));
      if(!active)return;
      const id=get(active,'circuit-id');
      if(!id || !/^[a-z-]+$/.test(id) || last===id)return;
      const name=get(active,'circuit-name');
      const country=active.querySelectorAll(':scope > .f1-highlight-grid-item')[1]?.textContent.trim();
      const flag=panel.querySelector('img[data-cal-target="circuit-flag"]');
      // These flags identify the venue, not the driver's nationality.
      if(flag)flag.alt=country ? country+' Grand Prix flag' : '';
      for(const item of items){
        if(item===active)item.setAttribute('aria-current','true');
        else item.removeAttribute('aria-current');
      }
      if(last)live.textContent=active.getAttribute('aria-label');
      last=id;
      map.dataset.course=id;
      if(root.classList.contains('gl-fallback')){
        map.style.setProperty('--layout-map','url("/lando-norris-source/courses/'+id+'.svg")');
        if(!motion.matches && typeof map.animate==='function'){
          map.getAnimations().forEach(anim=>{if(anim.id==='course-transition')anim.cancel()});
          map.animate([{opacity:.08,transform:'translateY(5px) scale(.98)'},{opacity:1,transform:'none'}],
            {id:'course-transition',duration:480,easing:'cubic-bezier(.18,.8,.2,1)'});
        }
      }
      map.setAttribute('role','img');
      map.setAttribute('aria-label',name+' circuit');
    }
    const observer=new MutationObserver(sync);
    for (const item of items) observer.observe(item,{attributeFilter:['class']});
    cleanup.set(page,()=>{
      observer.disconnect();
      const wipe=calendarWipes.get(panel)?.();
      wipe?.scrollTrigger?.kill();
      wipe?.kill();
      calendarWipes.delete(panel);
    });
    sync();
  }

  function releaseLock(){
    const locked=document.querySelector('[data-home-swipe-toggle][data-scroll-disabled="true"]');
    if(locked)locked.click();
  }
  if(rotatePrompt)new MutationObserver(()=>{
    if(rotating()){
      releaseLock();
      cancelDrag();
    }else resume();
  }).observe(rotatePrompt,{attributeFilter:['style']});
  const desktop=matchMedia('(min-width:992px)');
  desktop.addEventListener('change',()=>{
    if(desktop.matches)releaseLock();
    runtime.refreshTouch?.();
  });
  window.addEventListener('pagehide',releaseLock);
  window.addEventListener('pageshow',resume);
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!dialog.open&&!expanded())releaseLock();
  });
  function enhance(page) {
    if (root.classList.contains('gl-fallback')) setupLayers(page);
    for (const action of page.querySelectorAll('[data-cal-control] a')) {
      const next=action.parentElement.dataset.calControl==='next-item';
      action.removeAttribute('href');
      action.setAttribute('role','button');
      action.tabIndex=0;
      action.setAttribute('aria-label',next ? 'Next circuit':'Previous circuit');
      action.addEventListener('keydown',event=>{
        if (event.key==='Enter' || event.key===' ') {event.preventDefault();action.click()}
      });
    }
    wireCalendar(page);
    const swipe = page.querySelector('[data-home-swipe-toggle]');
    if (swipe) {
      swipe.tabIndex=0;
      swipe.type='button';
      const label=page.querySelector('.home-hero-touch-desc-w');
      label?.addEventListener('click',()=>swipe.click());
      if(!swipe.hasAttribute('aria-label'))swipe.setAttribute('aria-label','Lock scrolling');
      const observe=new MutationObserver(()=>{
        // Toggling native touch action must occur before the next pointerdown.
        root.classList.toggle('ln-touch-locked',swipe.dataset.scrollDisabled==='true');
      });
      observe.observe(swipe,{attributeFilter:['data-scroll-disabled']});
      const previousCleanup=cleanup.get(page);
      cleanup.set(page,()=>{previousCleanup?.();observe.disconnect();root.classList.remove('ln-touch-locked')});
    }
    gallery(page);
  }
  document.addEventListener('keydown',e=>{
    if (e.key==='Escape' && dialog.open) return;
    if ((e.key===' '||e.key==='Enter') && e.target.matches('[data-helmet-item],.horizontal-item-img-w')) {
      e.preventDefault();
      e.target.click();
    }
  });
  const main = document.querySelector('main[data-taxi]');
  const menu=document.querySelector('[data-nav-m]');
  const menuLinks=[...menu.querySelectorAll('.nav-menu-link-w')];
  menu.id='study-menu';
  nav.setAttribute('aria-controls',menu.id);
  const expanded=()=>nav.getAttribute('aria-expanded')==='true';
  function syncMenu() {
    const isOpen=expanded();
    main.inert=isOpen;
    menu.inert=!isOpen;
    const current=route()==='home' ? '/lando-norris-source/' : '/lando-norris-source/'+route()+'/';
    for (const link of document.querySelectorAll('a[aria-current="page"]')) {
      if(link.getAttribute('href')!==current)link.removeAttribute('aria-current');
    }
    const active=menuLinks.findIndex(a=>a.getAttribute('href')===current);
    menuLinks.forEach((a,i)=>{
      a.classList.toggle('w--current',i===active);
      if(i===active)a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    });
    if(isOpen){
      releaseLock();
      window.lenisStop?.();
      runtime.menuImage?.(active);
    } else resume();
    if(!isOpen && menu.contains(document.activeElement)) nav.focus({preventScroll:true});
  }
  function closeMenu(){
    window.closeNavigation?.();
    nav.focus({preventScroll:true});
  }
  new MutationObserver(syncMenu).observe(nav,{attributes:true,attributeFilter:['aria-expanded']});
  menu.addEventListener('click',event=>{
    if(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
    if(event.target.closest('.nav-menu-link-w[aria-current="page"]')){
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
      if(window.lenis)window.lenis.scrollTo(0,{force:true});
      else window.scrollTo(0,0);
    }
  },true);
  document.addEventListener('keydown',event=>{
    if(!expanded() || dialog.open)return;
    if(event.key==='Escape'){event.preventDefault();closeMenu()}
    if(event.key==='Tab'){
      const controls=[nav,...menu.querySelectorAll('a[href],button,[tabindex="0"]')].filter(el=>el.getClientRects().length);
      const step=event.shiftKey?-1:1;
      const i=controls.indexOf(document.activeElement);
      event.preventDefault();
      controls[(i+step+controls.length)%controls.length]?.focus({preventScroll:true});
    }
  });
  syncMenu();

  enhance(main.querySelector('[data-taxi-view]'));
  new MutationObserver(records=>{
    for(const m of records) for(const el of m.removedNodes) {layers.get(el)?.abort();cleanup.get(el)?.()}
    for(const m of records) for(const el of m.addedNodes) if(el.nodeType===1 && el.matches('[data-taxi-view]')) enhance(el);
    if(dialog.open) dialog.close();
    syncMenu();
    syncTheme();
  }).observe(main,{childList:true});
})();
