'use strict';

const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const A = 'assets/';
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const main = $('#main');
const header = $('#header');
const menu = $('#menu');
const menuToggle = $('#menu-toggle');
const detail = $('#detail-dialog');
const SOURCE_DATE = '17 October 2026';
const SOURCE_DAY = '2026-10-17';
let currentPage = '';
let cleanup = [];
let galleryFilter = 'all';
let galleryExpanded = false;
let lastDetailTrigger = null;

const helmets = [
  ['Season', '2025', 'In-helm-2025-Season', 'The unmistakable lime-and-black identity. A signature look, built for race day.'],
  ['Discoball', '2025', 'In-helm-2025-Discoball', 'A mirrored finish that turns every angle into a different reflection.'],
  ['Dark Glitter', '2025', 'In-helm-2025-DarkGlitter', 'Dark tones, glittering details, and a flash of lime.'],
  ['Season', '2024', 'In-helm-2024-Season', 'A familiar palette with flowing graphics that stand out at speed.'],
  ['Porcelain', '2024', 'In-helm-2024-Porcelain', 'Intricate blue details meet a crisp white base.'],
  ['Japan', '2024', 'In-helm-2024-Japan', 'A special-edition design from the helmet archive.'],
  ['GIF', '2024', 'In-helm-2024-GIF-Helmet', 'Playful graphics and a character all of its own.'],
  ['Dark Mode', '2024', 'In-helm-2024-DarkMode', 'The signature design with the lights turned down.'],
  ['Race 100', '2023', 'In-helm-2023-Race-100', 'A helmet marking a milestone on the Formula 1 journey.'],
  ['Las Vegas', '2023', 'In-helm-2023-Las-Vegas', 'A special edition with a little extra after-dark energy.'],
  ['Chrome', '2023', 'In-helm-2023-Chrome', 'Reflective surfaces. Bright accents. A different kind of shine.'],
  ['Beachball', '2023', 'In-helm-2023-Beach-Ball', 'A playful, colour-filled take on the racing helmet.'],
  ['Basketball', '2022', 'In-helm-2022-Basketball', 'A sporting crossover, with texture taking centre stage.'],
  ['Season', '2021', 'ln-helm-2021', 'A look back through the early McLaren years.'],
  ['Silverstone', '2020', 'In-helm-2020-Silverstone', 'A special design for a very special home circuit.'],
  ['Season', '2019', 'In-helm-2019', 'Back to the beginning: the first Formula 1 season.']
].map(([name, year, file, description], id) => ({id, name, year, file, description}));

const photos = [
  ['ln-home-horiz-1.webp', 'Qatar, 2024', 'Around the paddock'],
  ['ln-home-horiz-2.webp', 'FIA Prize Giving, 2024', 'A season to remember'],
  ['ln-home-horiz-3.webp', 'Miami, 2024', 'That first-win feeling'],
  ['ln-home-horiz-4.webp', 'Monaco, 2023', 'Away from the circuit'],
  ['Britain-25--1-.webp', 'Britain, 2025', 'Home race energy'],
  ['ln-home-horiz-6.webp', 'Battersea, 2024', 'A different kind of teammate'],
  ['ln-home-horiz-8.webp', 'Barcelona, 2024', 'A view from above'],
  ['ln-home-horiz-10.webp', 'United States, 2024', 'Every moment counts']
];
const partners = [
  ['Quadrant','ln4-ln4-collab-logo-quadrant.svg','https://quadrant.gg/'],
  ['TUMI','ln4-ln4-collab-logo-tumi.svg','https://www.tumi.com/'],
  ['Ralph Lauren','ln4-ln4-collab-logo-ralph.svg','https://www.ralphlauren.com/'],
  ['Hilton','ln4-ln4-collab-logo-hilton.svg','https://www.hilton.com/'],
  ['PlayStation','ln4-ln4-collab-logo-ps4.svg','https://www.playstation.com/'],
  ['Mind','ln4-ln4-collab-logo-mind.svg','https://www.mind.org.uk/'],
  ['Google','ln4-ln4-collab-google.svg','https://www.google.com/'],
  ['Uber','ln4-ln4-collab-logo-uber.svg','https://www.uber.com/'],
  ['Bell Helmets','ln4-ln4-collab-bell-helmets.svg','https://bellracing.com/']
];
const socialUrls = {
  Instagram:'https://www.instagram.com/lando/',
  TikTok:'https://www.tiktok.com/@landonorris',
  YouTube:'https://www.youtube.com/@LandoNorris',
  Twitch:'https://www.twitch.tv/landonorris'
};
const countryNames = {
  melbourne:'Australia',shanghai:'China',suzuka:'Japan',sakhir:'Bahrain',bahrain:'Bahrain',jeddah:'Saudi Arabia',miami:'Miami',montreal:'Canada',monaco:'Monaco',barcelona:'Catalunya',speilberg:'Austria',spielberg:'Austria',silverstone:'Britain','spa-francorchamps':'Belgium',budapest:'Hungary',mogyorod:'Hungary',hungaroring:'Hungary',zandvoort:'Netherlands',monza:'Italy',madrid:'Madrid',baku:'Azerbaijan',singapore:'Singapore',austin:'United States','mexico-city':'Mexico','sao-paulo':'Brazil','las-vegas':'Las Vegas',lusail:'Qatar','yas-marina':'Abu Dhabi','abu-dhabi':'Abu Dhabi'
};
const races = (window.RACE_DATA || []).map((r,i) => ({...r, country:countryNames[r.id] || r['circuit-name'], index:i}));
const escapeHTML = (s) => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const external = (url, content, className = '') => `<a href="${url}" target="_blank" rel="noopener noreferrer" class="${className}">${content}</a>`;
const arrowLink = (href, text) => `<a class="pill-link" href="${href}">${text}<b aria-hidden="true">↗</b></a>`;

function contourMarkup() {
  return `<svg class="hero-bg" viewBox="0 0 1500 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g>
  <path d="M-120 50C120-75 190 210 360 90S590-90 750 90s-100 230 65 340 390-120 290-230S1290-5 1600 85"/>
  <path d="M-90 155C120-10 185 295 360 180S600-30 700 130s-140 250 55 370 380-80 365-210S1420 80 1630 160"/>
  <path d="M-100 320C95 200 130 440 300 340S550 130 625 260s-120 230 105 360 390-140 530-100 150-100 280-220"/>
  <path d="M-70 475C170 350 120 560 320 500S490 380 570 390s-80 270 195 350 405-100 500-95 180-100 320-140"/>
  <path d="M-120 660C80 520 270 635 295 745S400 990 590 900s260-20 340 40 370 80 450-75 90-100 240-160"/>
  <path d="M-80 780C70 640 180 705 185 850s220 230 350 130 280-50 380 25 350 70 420-75 180-160 270-125"/>
  <path d="M-100 920C10 750 100 830 95 955s260 185 430 80 340-10 455 60 350-10 400-130 170-65 250-60"/>
  <path d="M-20-10C80 50 30 170 100 190s70-60 0-110S80-10 180-50M1190-25c-90 150 210 40 280 120s-310 150-320 45 240-30 400 20"/>
  </g></svg>`;
}
function circuitHTML(r, className = 'circuit') {
  if(['madrid','sao-paulo'].includes(r.id)) return `<div class="${className} circuit-wordmark" aria-label="${escapeHTML(r['circuit-name'])} circuit">${escapeHTML(r['circuit-name'])}<span>GRAND PRIX</span></div>`;
  return `<img class="${className}" src="${A}circuit-${escapeHTML(r.id)}.svg" alt="${escapeHTML(r['circuit-name'])} Grand Prix artwork" loading="lazy">`;
}
function storyMarkup() {
  return `<section class="photo-story" aria-labelledby="story-title"><div class="story-heading"><h2 id="story-title" class="reveal">A life in motion.</h2><div class="round-buttons"><button class="round-button" data-rail="-1" aria-label="Previous photos">←</button><button class="round-button" data-rail="1" aria-label="Next photos">→</button></div></div><div class="story-rail" tabindex="0" aria-label="Photo gallery, scroll horizontally">${photos.map((p,i)=>`<figure class="story-card"><button data-photo="${i}" aria-label="View ${p[1]}"><img src="${A+p[0]}" alt="${p[2]}" loading="lazy"></button><figcaption><span>${p[1]}</span><span>${String(i+1).padStart(2,'0')}</span></figcaption></figure>`).join('')}</div></section>`;
}
function helmetsMarkup() {
  return `<section class="helmets" id="helmets" aria-labelledby="helmets-title"><div class="section-top"><h2 class="reveal" id="helmets-title">Helmets<em>Hall of fame</em></h2><p class="reveal">A collection of colour, character and race-day memories. Explore the designs, then take a closer look at your favourites.</p></div><div class="filter-row" role="group" aria-label="Filter helmets by year">${[['all','All helmets'],['2025','2025'],['2024','2024'],['archive','Archive']].map(([v,l])=>`<button class="filter-btn ${v===galleryFilter?'active':''}" data-filter="${v}" aria-pressed="${v===galleryFilter}">${l}</button>`).join('')}<span class="micro" id="helmet-count" aria-live="polite"></span></div><div class="helmet-grid" id="helmet-grid"></div><div class="gallery-bottom"><p>Different designs. The same driver.</p><button class="text-link" id="more-helmets">View all helmets <span>↗</span></button></div></section>`;
}
function socialMarkup() {
  const images=['Lando-6-on-track.webp','ln-social-img-2.webp','Lando-4-off-track.webp','Lando-5-off-track.webp','Lano-5-on-track.webp','ln-social-img-6.webp'];
  return `<section class="social-section"><div class="social-heading"><div><h2 class="reveal">What's up<br>on socials</h2><p>Keep up with life in and out of the car.</p></div><div class="social-links">${Object.entries(socialUrls).map(([name,url])=>external(url,name+' ↗')).join('')}</div></div><div class="social-images">${images.map((im,i)=>external(socialUrls.Instagram,`<img src="${A+im}" alt="Lando Norris, social photo ${i+1}" loading="lazy">`)).join('')}</div></section>`;
}
function partnerMarkup() {
  return `<section class="partners-section"><h2 class="reveal">Partners<br><span>& campaigns</span></h2><div class="partners-copy"><p>Shared ideas, new perspectives and collaborations beyond the race weekend.</p><a class="text-link" href="#/partners">Explore partnerships <span>↗</span></a></div><div class="partner-marquee" aria-label="Featured partners"><div class="partner-marquee-inner">${[...partners.slice(0,6),...partners.slice(0,6)].map(([n,im],i)=>`<img src="${A+im}" alt="${i<6?n:''}" ${i>=6?'aria-hidden="true"':''} loading="lazy">`).join('')}</div></div></section>`;
}
function homePage() {
  return `<section class="hero" id="hero" aria-label="Interactive portrait of Lando Norris">${contourMarkup()}<div class="hero-portrait-wrap"><img class="hero-portrait" id="portrait" src="${A}lando-hero.png" alt="Lando Norris in his signature patterned fleece" fetchpriority="high"><img class="hero-image-fallback" src="${A}In-helm-2025-Season-base.webp" alt="Lando's lime racing helmet"></div><canvas class="hero-effects" aria-hidden="true"></canvas><a class="race-badge" href="#/calendar"><span class="micro">Race calendar</span><svg viewBox="0 0 110 50" aria-hidden="true"><path d="m8 27 7-10 8 5 8-6 7 3 3-8 8 4 5 12 5-2 4 7 12-2 10 7 15 1-1 5-20-1-14-10-6 3-4-5-8 2-6-4-4 3-7-3-8 2-8 1Z"/></svg><p>Austin GP<br>23–25 Oct</p><div class="badge-separator"></div><div class="wreath" aria-hidden="true">❧<small>4</small>❧</div><p>McLaren F1<br>Since 2019</p></a><div class="portrait-hint"><span>Move your cursor. Have a little fun.</span><button class="mode-toggle" id="mode-toggle" aria-pressed="false">Race mode ↗</button></div><div class="hero-caption"><span class="micro">A racer.<br>On and off<br>the track.</span><button class="scroll-cue" data-scroll="intro" aria-label="Scroll to introduction">↓</button></div></section>
  <section class="intro" id="intro"><p class="micro reveal">McLaren Formula 1 · Since 2019</p><h1 class="reveal">A racer at heart.<br><em>All in</em> on the track.<br>Always himself off it.</h1><img class="signature reveal" src="${A}ln4-hw-signature2.svg" alt="Lando's signature" loading="lazy"><p class="intro-note reveal">From the first lap to the final flag. Step inside Lando's world: the racing, the designs, and the moments in between.</p></section>
  ${storyMarkup()}
  <section class="track-split" aria-label="Explore on and off track"><div class="split-halves" aria-hidden="true"><div class="split-half"><img class="split-person left" src="${A}ln4-hp-lando-helmet.webp" alt="" loading="lazy"></div><div class="split-half"><img class="split-person right" src="${A}ln4-hp-lando-head.webp" alt="" loading="lazy"></div></div><div class="split-copy left"><h2>On<br>track</h2><p>Race weekends, career milestones, and a closer look inside the helmet.</p>${arrowLink('#/on-track','Explore')}</div><div class="split-copy right"><h2>Off<br>track</h2><p>Away from the cockpit. A different side of Lando's world.</p>${arrowLink('#/off-track','Explore')}</div><span class="split-number">LN4</span></section>
  <section class="feature-photo" aria-label="Lando with his racing helmet"><img src="${A}ln-home-helm-large.webp" alt="Lando Norris seated alongside his bright lime racing helmet" loading="lazy"><span class="micro">One driver. Many sides.</span></section>
  ${helmetsMarkup()}
  <section class="shop-section"><div class="shop-images reveal"><img src="${A}lando-store-gold-2.webp" alt="Lando championship collection" loading="lazy"><img src="${A}lando-store-gold-1.webp" alt="Lando store collection detail" loading="lazy"></div><div class="shop-copy reveal"><div class="micro">Lando Store / The collection</div><h2>A moment.<br>A memory.<br>Yours.</h2><p>Explore the collection at Lando's official store. For the fans, the race weekends, and everything after.</p>${external('https://store.landonorris.com/','Visit the store <b aria-hidden="true">↗</b>','pill-link')}</div></section>
  ${partnerMarkup()}${socialMarkup()}`;
}
function onTrackPage() {
  galleryExpanded = true;
  return `<section class="page-hero track-hero"><div class="hero-copy"><div class="micro">McLaren Formula 1 driver</div><h1>On<br><span>track</span></h1><p>Every lap is another chance. Explore the milestones, the circuits and the designs behind the driver.</p></div><img class="track-hero-helmet" src="${A}In-helm-2025-Season-base.webp" alt="Lando's signature lime helmet"><div class="track-hero-bottom"><span>LANDO NORRIS · BRISTOL, UK</span><a href="#/calendar">Explore the calendar ↗</a></div></section><section class="milestones"><div class="section-label micro"><span>The journey in Formula 1</span><span>Source snapshot / ${SOURCE_DATE}</span></div><div class="milestone-grid"><article class="milestone-item reveal"><span class="micro">01 / Podiums</span><strong>49</strong><p>Race weekends ending on the podium.</p></article><article class="milestone-item reveal"><span class="micro">02 / Victories</span><strong>13</strong><p>First across the line in Formula 1.</p></article><article class="milestone-item reveal"><span class="micro">03 / Pole positions</span><strong>19</strong><p>Starting from the very front of the grid.</p></article></div></section><section class="racing-feature"><img src="${A}ln-home-horiz-3.webp" alt="Lando celebrating his first win in Miami" loading="lazy"><div class="reveal"><span class="micro">Miami / 05 May 2024</span><h2>The first<br>of many.</h2><p>A first Grand Prix victory. A moment years in the making. Miami 2024 will always have its own place in the story.</p>${arrowLink('#/calendar','Follow the racing')}</div></section>${helmetsMarkup()}${socialMarkup()}`;
}
function offTrackPage() {
  const cards = [
    ['ln4-off-t-hero-img.webp','Beyond the circuit','A little competition follows you everywhere.'],
    ['ln-home-horiz-4.webp','A different game','Time out, with a club in hand.'],
    ['ln-home-horiz-8.webp','New perspectives','Finding a different view of the world.'],
    ['ln-home-horiz-6.webp','Good company','Some teammates have four legs.'],
    ['ln-home-horiz-2.webp','After the flag','The moments that make a season.'],
    ['ln-home-horiz-1.webp','Between races','The other side of a race weekend.']
  ];
  return `<section class="page-hero off-hero"><div class="hero-copy"><div class="micro">Away from the cockpit</div><h1>Off<br>track</h1><p>The pace changes. The personality doesn't. A look at life beyond the starting grid.</p><button class="pill-link" data-scroll="off-gallery">Take a look <b>↓</b></button></div><img class="off-photo" src="${A}ln4-off-t-hero-img.webp" alt="Lando playing padel"></section><section class="off-gallery" id="off-gallery"><div class="section-label micro"><span>Outside the racing line</span><span>Life / Travel / Play</span></div><h2 class="reveal">Still Lando.</h2><div class="off-grid">${cards.map(([im,title,desc])=>`<article class="off-card reveal"><button data-custom-photo="${im}" data-caption="${title}" aria-label="View ${title}"><img src="${A+im}" alt="${title}" loading="lazy"></button><h3>${title}</h3><p>${desc}</p></article>`).join('')}</div></section>${partnerMarkup()}${socialMarkup()}`;
}
function calendarPage() {
  return `<section class="page-hero calendar-hero"><div class="micro">Around the world. One race at a time.</div><h1>The calendar</h1><div class="calendar-intro"><p>Explore the circuits and race weekends from the original site's 2026 schedule. Select a race for the details.</p><span class="calendar-year">2026</span></div></section><section class="calendar-section"><div class="calendar-toolbar"><span class="micro">Schedule snapshot · ${SOURCE_DATE}</span><label for="race-status">Show</label><select id="race-status"><option value="all">All races</option><option value="upcoming">Upcoming</option><option value="past">Past dates</option></select><label for="race-month">Month</label><select id="race-month"><option value="all">All months</option>${[...new Set(races.map(r=>r['date-from-to-month']))].map(m=>`<option value="${m}">${m}</option>`).join('')}</select></div><div class="calendar-grid" id="calendar-grid"></div><p class="micro" style="margin-top:30px;line-height:1.6">Schedule reproduced from the reference site on ${SOURCE_DATE}. This recreation does not receive live updates. ${external('https://landonorris.com/calendar','Check the official calendar ↗')}</p></section>`;
}
function partnersPage() {
  return `<section class="page-hero partners-page"><div class="micro" style="margin-bottom:25px">Ideas without limits</div><h1 style="font-size:clamp(62px,12vw,180px)">Partners<br>& campaigns</h1><p>A selection of the brands and projects featured on Lando's website. Explore their worlds.</p><div class="partners-grid">${partners.map(([n,im,url])=>external(url,`<img src="${A+im}" alt="${n}" loading="lazy"><div><span>${n}</span><span aria-hidden="true">↗</span></div>`,'partner-card reveal')).join('')}</div></section>${socialMarkup()}`;
}
function footerMarkup() {
  return `<div class="footer-shell"><div class="footer-inner"><div class="footer-top"><div class="footer-nav"><div><span class="micro">Explore</span><a href="#/">Home</a><a href="#/on-track">On track</a><a href="#/off-track">Off track</a><a href="#/calendar">Calendar</a><a href="#/partners">Partners</a></div><div><span class="micro">Follow along</span>${Object.entries(socialUrls).map(([n,u])=>external(u,n+' ↗')).join('')}${external('https://store.landonorris.com/','Official store ↗')}</div></div><img class="footer-signature" src="${A}ln4-hw-signature2.svg" alt="Lando's signature" loading="lazy"></div><div class="footer-statement">Always<br>bringing<br><span>the fight.</span></div><img class="footer-helmet" src="${A}ln-360-helm-1.webp" alt="" loading="lazy" aria-hidden="true"><div class="footer-bottom"><span>Independent design recreation.<br>Not affiliated with Lando Norris or McLaren.</span>${external('https://landonorris.com/','View the original website ↗')}<button class="text-link" data-scroll="top">Back to top ↑</button></div></div><div class="sponsor-strip">${['google','ralph-lauren','android','pap','monster','hilton'].map(n=>`<img src="${A}ln4-footer-logo-${n}.svg" alt="${n.replaceAll('-',' ')}" loading="lazy">`).join('')}</div></div>`;
}

function renderHelmets() {
  const grid = $('#helmet-grid');
  if (!grid) return;
  const filtered = helmets.filter(h => galleryFilter==='all' || (galleryFilter==='archive' ? Number(h.year)<2024 : h.year===galleryFilter));
  const shown = galleryExpanded ? filtered : filtered.slice(0,8);
  grid.innerHTML = shown.map(h=>`<button class="helmet-card" data-helmet="${h.id}" aria-label="Explore ${h.name} helmet, ${h.year}"><div class="helmet-image"><img src="${A+h.file}-base.webp" alt="${h.name}, ${h.year}" loading="lazy"><img class="helmet-hover" src="${A+h.file}-hover.webp" alt="" loading="lazy" aria-hidden="true"></div><div class="helmet-meta"><h3>${h.name}</h3><span>${h.year} ↗</span></div></button>`).join('');
  $('#helmet-count').textContent = `${shown.length} / ${filtered.length} designs`;
  const more = $('#more-helmets');
  more.hidden = filtered.length <= 8;
  more.style.display = more.hidden ? 'none' : '';
  more.innerHTML = galleryExpanded ? 'Show fewer <span>↑</span>' : 'View all helmets <span>↗</span>';
  $$('.filter-btn').forEach(b=>{b.classList.toggle('active',b.dataset.filter===galleryFilter);b.setAttribute('aria-pressed',String(b.dataset.filter===galleryFilter));});
}
function renderRaces() {
  const grid = $('#calendar-grid');
  if (!grid) return;
  const status = $('#race-status').value;
  const month = $('#race-month').value;
  const filtered = races.filter(r=>(month==='all'||r['date-from-to-month']===month) && (status==='all'||(status==='upcoming'?r.date>=SOURCE_DAY:r.date<SOURCE_DAY)));
  grid.innerHTML = filtered.length ? filtered.map(r=>`<button class="race-card" data-race="${r.index}" aria-label="View ${escapeHTML(r.country)} Grand Prix details"><div class="race-card-top"><span>${escapeHTML(r['date-from-to-month'])} ${r.date.slice(0,4)}</span><span>${r.date<SOURCE_DAY?'Past date':'Upcoming'}</span></div>${circuitHTML(r)}<h2>${escapeHTML(r.country)}</h2><div class="race-card-bottom"><span>${escapeHTML(r['date-from-to-num'])} ${escapeHTML(r['date-from-to-month'])}</span><b aria-hidden="true">↗</b></div></button>`).join('') : '<p class="empty-gallery">No races match these filters. Choose a different month or status.</p>';
}

function openDetail(content, trigger) {
  if (!detail.open) lastDetailTrigger = trigger || document.activeElement;
  $('#detail-content').innerHTML = content;
  if (!detail.open) detail.showModal();
  document.body.classList.add('locked');
  $('.dialog-close',detail).focus();
}
function closeDetail() {if(detail.open) detail.close();}
detail.addEventListener('close',()=>{document.body.classList.remove('locked');lastDetailTrigger?.focus?.();});
detail.addEventListener('click',event=>{if(event.target===detail){const r=detail.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeDetail();}});
$('.dialog-close',detail).addEventListener('click',closeDetail);
function showHelmet(id,trigger) {
  const h=helmets[id]; if(!h)return;
  openDetail(`<div class="detail-helmet"><div class="detail-helmet-visual"><img id="helmet-detail-image" src="${A+h.file}-base.webp" alt="${h.name} ${h.year}"></div><div class="detail-helmet-copy"><span class="micro">Helmet archive / ${h.year}</span><h2 id="detail-title">${h.name}</h2><p>${h.description}</p><div class="detail-controls" role="group" aria-label="Helmet appearance"><button class="active" data-helmet-view="base" data-file="${h.file}" aria-pressed="true">Studio view</button><button data-helmet-view="hover" data-file="${h.file}" aria-pressed="false">Alternate view</button></div><div class="detail-controls"><button data-helmet="${(id+helmets.length-1)%helmets.length}">← Previous</button><button data-helmet="${(id+1)%helmets.length}">Next →</button></div></div></div>`,trigger);
}
function showPhoto(file,caption,description,trigger) {
  openDetail(`<img class="detail-fullphoto" src="${A+file}" alt="${escapeHTML(caption)}"><div class="detail-caption"><h2 id="detail-title">${escapeHTML(caption)}</h2><p>${escapeHTML(description||'From the Lando Norris photo archive.')}</p></div>`,trigger);
}
function showRace(index,trigger) {
  const r = races[index];if(!r)return;
  openDetail(`<div class="race-detail"><span class="micro">2026 Formula 1 / ${r.date<SOURCE_DAY?'Past date':'Upcoming'}</span>${circuitHTML(r)}<h2 id="detail-title">${escapeHTML(r.country)}</h2><p>${escapeHTML(r['circuit-name'])} · ${escapeHTML(r['date-from-to-num'])} ${escapeHTML(r['date-from-to-month'])} 2026</p><dl><div><dt>Lap length</dt><dd>${escapeHTML(r['circuit-lap-length'])} km</dd></div><div><dt>Race distance</dt><dd>${escapeHTML(r['circuit-distance'])} km</dd></div><div><dt>Laps</dt><dd>${escapeHTML(r['circuit-lap-amount'])}</dd></div><div><dt>Lando first competed</dt><dd>${escapeHTML(r['first-competed-date'])}</dd></div></dl><p class="micro">Source schedule snapshot: ${SOURCE_DATE}. Session times and race updates are available on the official site.</p><div style="margin-top:25px">${external('https://landonorris.com/calendar','Official schedule ↗','text-link')}</div></div>`,trigger);
}

function openMenu() {
  menu.showModal();document.body.classList.add('locked');
  menuToggle.setAttribute('aria-expanded','true');menuToggle.setAttribute('aria-label','Close navigation menu');
  header.classList.add('dark');
  // The menu's own close control stays inside the modal focus boundary.
  if(!$('.menu-close',menu)){
    const b=document.createElement('button');b.className='menu-close dialog-close';b.type='button';b.setAttribute('aria-label','Close navigation menu');b.textContent='×';b.style.cssText='position:fixed;top:18px;right:20px;width:60px;height:60px;border:2px solid #f4f4ed;color:#f4f4ed;background:#282c20;border-radius:11px;';b.addEventListener('click',closeMenu);menu.append(b);
  }
  $('.menu-close',menu).focus();
}
function closeMenu() {if(menu.open)menu.close();}
menu.addEventListener('close',()=>{document.body.classList.remove('locked');menuToggle.setAttribute('aria-expanded','false');menuToggle.setAttribute('aria-label','Open navigation menu');updateHeader();menuToggle.focus();});
menuToggle.addEventListener('click',()=>menu.open?closeMenu():openMenu());
$$('[data-menu-image]').forEach(a=>{const preview=()=>{const im=$('#menu-photo');im.src=A+a.dataset.menuImage;im.alt='Lando Norris — '+a.textContent.replace(/\d+|↗/g,'').trim();};a.addEventListener('pointerenter',preview);a.addEventListener('focus',preview);});

document.addEventListener('click',event=>{
  const target=event.target.closest('button,a');if(!target)return;
  if(target.classList.contains('skip-link')){event.preventDefault();main.focus({preventScroll:true});return;}
  if(target.closest('.menu-links')){closeMenu();if(target.getAttribute('href')===location.hash)window.scrollTo({top:0,behavior:'smooth'});}
  if(target.dataset.scroll){const id=target.dataset.scroll;id==='top'?window.scrollTo({top:0,behavior:motionQuery.matches?'instant':'smooth'}):document.getElementById(id)?.scrollIntoView({behavior:motionQuery.matches?'instant':'smooth'});}
  if(target.dataset.rail){const rail=$('.story-rail');rail?.scrollBy({left:Number(target.dataset.rail)*rail.clientWidth*.7,behavior:motionQuery.matches?'instant':'smooth'});}
  if(target.dataset.filter){galleryFilter=target.dataset.filter;renderHelmets();}
  if(target.id==='more-helmets'){galleryExpanded=!galleryExpanded;renderHelmets();if(!galleryExpanded)$('#helmets').scrollIntoView({behavior:motionQuery.matches?'instant':'smooth'});}
  if(target.dataset.helmet!==undefined)showHelmet(Number(target.dataset.helmet),target);
  if(target.dataset.helmetView){$('#helmet-detail-image').src=A+target.dataset.file+'-'+target.dataset.helmetView+'.webp';$$('[data-helmet-view]').forEach(b=>{b.classList.toggle('active',b===target);b.setAttribute('aria-pressed',String(b===target));});}
  if(target.dataset.photo!==undefined){const p=photos[Number(target.dataset.photo)];showPhoto(p[0],p[1],p[2],target);}
  if(target.dataset.customPhoto)showPhoto(target.dataset.customPhoto,target.dataset.caption,'',target);
  if(target.dataset.race!==undefined)showRace(Number(target.dataset.race),target);
});
document.addEventListener('change',e=>{if(e.target.id==='race-status'||e.target.id==='race-month')renderRaces();});

function updateHeader(){
  header.classList.toggle('scrolled',window.scrollY>70);
  const isTrackTop=currentPage==='on-track'&&window.scrollY<(window.innerHeight*.75);
  const sections=$$('main section');
  let dark=isTrackTop;
  for(const s of sections){const r=s.getBoundingClientRect();if(r.top<=70&&r.bottom>70)dark=s.classList.contains('helmets')||s.classList.contains('track-hero');}
  const footerRect=$('#footer').getBoundingClientRect();if(footerRect.top<=70)dark=true;
  header.classList.toggle('dark',menu.open||dark);
}
let scrollScheduled=false;
window.addEventListener('scroll',()=>{if(!scrollScheduled){requestAnimationFrame(()=>{updateHeader();scrollScheduled=false;});scrollScheduled=true;}},{passive:true});

function initReveals() {
  if(motionQuery.matches)return;
  document.documentElement.classList.add('js-motion');
  const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');observer.unobserve(e.target);}}),{threshold:.07});
  $$('.reveal').forEach(el=>observer.observe(el));cleanup.push(()=>observer.disconnect());
}
function initHero() {
  const hero=$('#hero');if(!hero)return;
  const portrait=$('#portrait');const canvas=$('.hero-effects');const context=canvas.getContext('2d');
  let width=0,height=0,frame=0,active=true,mouseX=0,mouseY=0,targetX=0,targetY=0,dragging=false,raceMode=false,pointerInside=false;
  const bg=$('.hero-bg');
  function resize(){width=hero.clientWidth;height=hero.clientHeight;const dpr=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);context?.setTransform(dpr,0,0,dpr,0,0);mouseX=targetX=width/2;mouseY=targetY=height/2;}
  resize();
  const onMove=(event)=>{const r=hero.getBoundingClientRect();targetX=event.clientX-r.left;targetY=event.clientY-r.top;pointerInside=true;};
  const onLeave=()=>{pointerInside=false;dragging=false;targetX=width/2;targetY=height/2;};
  const onDown=(e)=>{if(e.target.closest('a,button'))return;dragging=true;};
  const onUp=()=>dragging=false;
  hero.addEventListener('pointermove',onMove);hero.addEventListener('pointerleave',onLeave);hero.addEventListener('pointerdown',onDown);window.addEventListener('pointerup',onUp);window.addEventListener('resize',resize);
  const onMode=()=>{raceMode=!raceMode;hero.classList.toggle('helmet-mode',raceMode);$('#mode-toggle').textContent=raceMode?'Meet Lando ↗':'Race mode ↗';$('#mode-toggle').setAttribute('aria-pressed',String(raceMode));canvas.style.visibility=raceMode?'hidden':'visible';};
  $('#mode-toggle').addEventListener('click',onMode);
  let ready=false;
  const prepare=()=>{ready=true;if(!motionQuery.matches&&context){canvas.classList.add('ready');portrait.style.opacity='0';}};
  portrait.complete&&portrait.naturalWidth?prepare():portrait.addEventListener('load',prepare,{once:true});
  const visibleObserver=new IntersectionObserver(([e])=>{active=e.isIntersecting;});visibleObserver.observe(hero);
  function draw(){
    frame=requestAnimationFrame(draw);
    if(!active||!ready||!context||raceMode||motionQuery.matches)return;
    mouseX+=(targetX-mouseX)*.07;mouseY+=(targetY-mouseY)*.07;
    context.clearRect(0,0,width,height);
    const mobile=width<761;
    const ih=(height-(mobile?95:85))*(mobile?.99:1.1);
    const iw=ih*portrait.naturalWidth/portrait.naturalHeight;
    const x=(width-iw)/2+(mouseX-width/2)*.013,y=height-ih+18;
    const pull=(targetX-mouseX)*(dragging?.36:.13);
    const rows=100;
    for(let row=0;row<rows;row++){
      const sy=row*portrait.naturalHeight/rows;
      const dy=y+row*ih/rows;
      const influence=Math.exp(-Math.pow((dy-mouseY)/(height*.16),2));
      const distortion=pointerInside?influence*Math.max(-30,Math.min(30,pull)):0;
      context.drawImage(portrait,0,sy,portrait.naturalWidth,portrait.naturalHeight/rows+1,x+distortion,dy,iw,ih/rows+1);
    }
    bg.style.transform=`translate(${(mouseX-width/2)*-.008}px,${(mouseY-height/2)*-.008}px)`;
  }
  if(!motionQuery.matches)frame=requestAnimationFrame(draw);
  cleanup.push(()=>{cancelAnimationFrame(frame);visibleObserver.disconnect();window.removeEventListener('resize',resize);window.removeEventListener('pointerup',onUp);});
}
function initStoryDrag(){
  const rail=$('.story-rail');if(!rail)return;
  let start=0,scroll=0,down=false,moved=false;
  const onDown=e=>{if(e.pointerType==='touch')return;down=true;start=e.clientX;scroll=rail.scrollLeft;moved=false;};
  const onMove=e=>{if(!down)return;const dx=e.clientX-start;if(Math.abs(dx)>6){moved=true;rail.style.scrollSnapType='none';}rail.scrollLeft=scroll-dx;};
  const onUp=()=>{down=false;rail.style.scrollSnapType='';};
  rail.addEventListener('pointerdown',onDown);rail.addEventListener('pointermove',onMove);window.addEventListener('pointerup',onUp);rail.addEventListener('pointerleave',onUp);
  rail.addEventListener('click',e=>{if(moved){e.stopPropagation();e.preventDefault();moved=false;}},true);
  rail.addEventListener('dragstart',e=>e.preventDefault());
  cleanup.push(()=>window.removeEventListener('pointerup',onUp));
}
function renderPage() {
  cleanup.forEach(f=>f());cleanup=[];
  const route=location.hash.replace(/^#\/?/,'').split('?')[0].replace(/\/$/,'');
  const pages={'':homePage,'on-track':onTrackPage,'off-track':offTrackPage,'calendar':calendarPage,'partners':partnersPage};
  currentPage=Object.hasOwn(pages,route)?route:'';
  galleryFilter='all';galleryExpanded=false;
  main.innerHTML=pages[currentPage]();$('#footer').innerHTML=footerMarkup();
  document.title=(currentPage?currentPage.replace('-',' ').replace(/\b\w/g,c=>c.toUpperCase())+' — ':'')+'Lando Norris · Design Recreation';
  window.scrollTo({top:0,behavior:'instant'});
  renderHelmets();renderRaces();initReveals();initHero();initStoryDrag();updateHeader();
  const split=$('.track-split');if(split)split.addEventListener('pointermove',e=>{split.dataset.side=e.clientX<window.innerWidth/2?'left':'right';});
}
window.addEventListener('hashchange',()=>{
  if(detail.open)closeDetail();if(menu.open)closeMenu();
  const wipe=$('.page-wipe');
  if(!motionQuery.matches){wipe.classList.remove('play');void wipe.offsetWidth;wipe.classList.add('play');setTimeout(()=>{renderPage();main.focus({preventScroll:true});},280);setTimeout(()=>wipe.classList.remove('play'),700);}
  else{renderPage();main.focus({preventScroll:true});}
});
renderPage();
