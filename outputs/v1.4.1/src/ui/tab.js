// SPDX-License-Identifier: MPL-2.0
'use strict';
const $=id=>document.getElementById(id), root=document.documentElement;
const themes={'Astra Black':['#030406','#ffffff'],Midnight:['#14244b','#bcd3ff'],Sakura:['#512337','#ffc7df'],Cyberpunk:['#302058','#66ffed'],'Frost Glass':['#4b687f','#e0faff'],'OLED Black':['#000000','#ffffff']};
const engines={'Яндекс':'https://ya.ru/search/?text=',Google:'https://www.google.com/search?q=',DuckDuckGo:'https://duckduckgo.com/?q=',Bing:'https://www.bing.com/search?q='};
const initial=[['YouTube','https://www.youtube.com/'],['Telegram','https://web.telegram.org/'],['VK','https://vk.com/'],['GitHub','https://github.com/']];
const defaults={theme:'Astra Black',accent:'#ffffff',wall:'sky',blur:22,alpha:13,particles:130,parallax:6,pace:100,size:76,placement:'right',engine:'Яндекс',clock:true,links:true,logo:true,effects:true,hour12:false,search:true};
let config,links,tip,edit,drag,active=-1,choices=[],media='',db;
const cache=new Map();
function read(k,f){return cache.has(k)?cache.get(k):f}
function save(k,v){
 cache.set(k,v);
 if(!db){message('Хранилище ещё открывается');return}
 let t=db.transaction('wall','readwrite');t.objectStore('wall').put(v,k);
 t.onabort=()=>message('Не удалось записать настройки профиля');return t
}
function message(s){clearTimeout(tip);$('hint').textContent=s;$('hint').hidden=false;tip=setTimeout(()=>$('hint').hidden=true,4200)}
function make(tag,cls='',text=''){let e=document.createElement(tag);e.className=cls;e.textContent=text;return e}
function addr(s){
 s=s.trim();if(!s||/\s/.test(s))return '';
 if(!/^https?:\/\//i.test(s)){if(!/^(?:localhost|\[[a-f0-9:]+\]|[^/:?#]+\.[^/:?#]+)(?::\d+)?(?:[/?#]|$)/i.test(s))return '';s='https://'+s}
 try{let u=new URL(s);return !u.username&&!u.password&&['http:','https:'].includes(u.protocol)?u.href:''}catch{return ''}
}
function go(s){s=s.trim();if(!s)return;location.assign(addr(s)||engines[config.engine]+encodeURIComponent(s))}
function suggestions(){
 const s=$('q').value.trim(),box=$('suggest');box.replaceChildren();active=-1;
 choices=s?[[addr(s)?'Перейти на '+s:'Искать в '+config.engine+' · '+s,s],...links.filter(a=>a.join(' ').toLowerCase().includes(s.toLowerCase())).map(([n,u])=>[n+'  ·  '+u,u])]:[];
 box.hidden=!choices.length;
 for(let [label,v] of choices.slice(0,5)){let b=make('button','',label);b.onmousedown=e=>e.preventDefault();b.onclick=()=>go(v);box.append(b)}
}
$('q').oninput=$('q').onfocus=suggestions;
$('search').onfocusout=e=>{if(!$('search').contains(e.relatedTarget))$('suggest').hidden=true};
$('q').onkeydown=e=>{
 if(e.key==='Escape'){$('suggest').hidden=true;active=-1}
 const n=$('suggest').childElementCount;
 if(n&&['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();active=(active+(e.key==='ArrowDown'?1:-1)+n)%n;$('suggest').hidden=false;[...$('suggest').children].forEach((b,i)=>b.classList.toggle('selected',active===i))}
};
$('query').onsubmit=e=>{e.preventDefault();go(choices[active]?.[1]||$('q').value)};
const icons=[
'M23 7a3 3 0 0 0-2-2C18 4 6 4 3 5a3 3 0 0 0-2 2q-1 5 0 10a3 3 0 0 0 2 2q9 1 18 0a3 3 0 0 0 2-2q1-5 0-10M10 8.6l6 3.4-6 3.4Z',
'M2 10.7 21 3c1.1-.4 1.7.1 1.5 1.5l-3.2 15c-.3 1.5-1 1.8-2.3.9L11 16c-.8-.6-.7-1.1 0-1.8l7-6.5c.4-.5.1-.7-.5-.3l-9.3 6c-.6.4-1.2.5-2 .3L2 12.4c-1.5-.4-1.6-1.1 0-1.7',
'M1 6h4c.7 3.7 2.5 6.5 4.8 7.5V6h3.8v4.4C16 10.1 18 8.1 19 6h4c-.9 3-3.1 5.4-5 6.5 2 1 4.4 3.3 5.3 6.2h-4.4c-1-2.6-3.1-4.4-5.3-4.6v4.6h-1C6 18.7 2.1 14.4 1 6Z',
'M12 1a11 11 0 0 0-3.48 21.44c.55.1.75-.24.75-.53v-2.05c-3.06.66-3.7-1.3-3.7-1.3-.5-1.27-1.23-1.61-1.23-1.61-1-.68.08-.67.08-.67 1.1.08 1.69 1.13 1.69 1.13.98 1.68 2.57 1.2 3.2.92.1-.71.38-1.2.7-1.48-2.44-.28-5.01-1.22-5.01-5.44 0-1.2.43-2.19 1.13-2.96-.11-.28-.49-1.4.11-2.92 0 0 .93-.3 3.03 1.13a10.5 10.5 0 0 1 5.51 0c2.1-1.43 3.03-1.13 3.03-1.13.6 1.52.22 2.64.11 2.92.7.77 1.13 1.76 1.13 2.96 0 4.23-2.58 5.16-5.03 5.43.4.34.75 1 .75 2.03v3.04c0 .3.2.64.76.53A11 11 0 0 0 12 1Z',
'M12 4V20M4 12H20'];
function icon(i){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
 svg.setAttribute('viewBox','0 0 24 24');p.setAttribute('d',icons[i]);
 if(i!==4){p.setAttribute('fill','currentColor');p.setAttribute('fill-rule','evenodd');p.setAttribute('stroke','none')}
 svg.append(p);return svg;
}
function editor(i){
 edit=i;$('caption').value=links[i]?.[0]||'';$('url').value=links[i]?.[1]||'';$('remove').hidden=!links[i];$('edit').showModal();$('caption').focus()
}
function tiles(){
 const box=$('links');box.replaceChildren();
 for(let [i,pair] of [...links,null].entries()){
  let d=make('div','tile'),a=make(pair?'a':'button'),[name,url]=pair||['Добавить',''];
  d.style.setProperty('--i',i);a.title=name;d.append(a,make('span','',name));box.append(d);
  if(!pair){a.id='add';a.append(icon(4));a.onclick=()=>editor(i);continue}
  const idx=initial.findIndex(l=>l[1]===url);
  if(!addr(url))continue;
  a.href=addr(url);a.append(idx<0?name[0].toUpperCase():icon(idx));
  if(idx<0){
   a.dataset.icon='fetch';
   a.dispatchEvent(new Event('AstraTile',{bubbles:true}))
  }
  let more=make('button','more','···');more.title='Изменить '+name;d.append(more);more.onclick=()=>editor(i);
  d.oncontextmenu=e=>{e.preventDefault();editor(i)};
  a.ondragstart=()=>drag=i;a.ondragend=()=>drag=null;
  d.ondragover=e=>{if(drag!=null)e.preventDefault()};
  d.ondrop=e=>{e.preventDefault();if(drag==null)return;links.splice(i,0,links.splice(drag,1)[0]);drag=null;storeLinks()};
 }
}
function storeLinks(){save('astra.links',links);tiles();$('edit').close()}
$('editor').onsubmit=e=>{e.preventDefault();const u=addr($('url').value),n=$('caption').value.trim();if(!u||!n){$('url').setCustomValidity('Укажите название и полный адрес HTTP или HTTPS');$('url').reportValidity();$('url').setCustomValidity('');return}links[edit]=[n,u];storeLinks()};
$('remove').onclick=()=>{links.splice(edit,1);storeLinks()};
function clock(){
 let now=new Date();document.querySelector('time').textContent=now.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',hour12:config.hour12});
 let s=now.toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'});$('date').textContent=s[0].toUpperCase()+s.slice(1)
}
const motion=matchMedia('(prefers-reduced-motion: reduce)');
let raf,prev=0,tx=0,ty=0,px=0,py=0,comet=0,origin=0;
const field=$('stars'),ctx=field.getContext('2d'),points=Array.from({length:400},()=>[Math.random(),Math.random(),Math.random(),Math.random()*7]);
function moving(){return config.effects&&!motion.matches&&!document.hidden}
function resize(){start()}
onresize=resize;
onpointermove=e=>{tx=(e.clientX/innerWidth-.5)*config.parallax;ty=(e.clientY/innerHeight-.5)*config.parallax};
function frame(t){
 const run=moving(),w=field.width,h=field.height;
 if(run&&(config.particles||config.parallax))raf=requestAnimationFrame(frame);
 if(run&&t-prev<1000/65)return;prev=t;
 const u=run?t*.001*config.pace/100:0;px=run?px+(tx-px)*.09:0;py=run?py+(ty-py)*.09:0;
 $('scene').style.transform='translate3d('+px+'px,'+py+'px,0)';
 ctx.clearRect(0,0,w,h);ctx.fillStyle='white';
 for(let i=0;i<config.particles;i++){
  let [x,y,z,a]=points[i];x=(x*w+u*(1+2*z)+px*z*3+w)%w;y=(h+y*h-u*z*.75+py*z*3)%h;
  ctx.globalAlpha=.15+.65*(.5+.5*Math.sin(a+u*(.38+z)));let r=.5+z*z*1.4;ctx.fillRect(x,y,r,r)
 }
 if(!run||!config.particles)return;
 if(!comet){comet=u+6;origin=.55+Math.random()*.45}
 if(u>comet){let dt=u-comet,x=origin*w-420*dt,y=h*.08+210*dt;
 let g=ctx.createLinearGradient(x,y,x+150,y-75);g.addColorStop(0,'white');g.addColorStop(1,'transparent');
 ctx.globalAlpha=Math.max(0,Math.sin(dt*Math.PI/1.3))*.8;ctx.strokeStyle=g;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+150,y-75);ctx.stroke();if(dt>1.3){comet=0;prev=t-40;comet=u+11+Math.random()*18;origin=.62+Math.random()*.38}}
}
function start(){
 cancelAnimationFrame(raf);comet=0;prev=0;
 if(!$('film').hidden&&moving())$('film').play().catch(()=>{});else $('film').pause();
 if(document.hidden){field.width=field.height=0;$('dust').width=0;return}
 const scale=Math.min(1,1440/innerWidth);
 let w=Math.round(innerWidth*scale),h=Math.round(innerHeight*scale);
 if(field.width!==w||field.height!==h){field.width=w;field.height=h}
 frame(performance.now())
}
function particles(){
 if(!moving())return;
 const c=$('dust'),g=c.getContext('2d'),img=$('logo').firstElementChild;
 c.width=624;c.height=198;g.drawImage(img,52,54,520,90);
 try{
 const data=g.getImageData(0,0,624,198).data,pts=[];
 for(let y=55;y<144;y+=3)for(let x=52;x<572;x+=3)if(data[(y*624+x)*4+3]>100)pts.push([x,y,Math.random()*98-49,Math.random()*96-48,Math.random()]);
 let t0=performance.now();g.fillStyle='white';
 function tick(t){g.clearRect(0,0,624,198);let f=(t-t0)/920*config.pace/100;if(f>=1||!moving()){c.width=c.height=0;return}
 for(let [x,y,a,b,k] of pts){let d=Math.pow(1-f,3);g.globalAlpha=(1-f)*k;g.fillRect(x+a*d,y+b*d,1.8,1.8)}requestAnimationFrame(tick)}
 requestAnimationFrame(tick)
 }catch{g.clearRect(0,0,624,198)}
}
function apply(){
 root.classList.toggle('off',!config.effects||motion.matches);
 for(let [k,v] of Object.entries(config)){let el=$(k);if(!el)continue;if(el.type==='checkbox')el.checked=v;else if(el.matches('input,select'))el.value=v}
 document.body.className=config.placement;
 for(let [key,val] of Object.entries({tone:themes[config.theme][0],accent:config.accent,blur:config.blur+'px',alpha:config.alpha/100,size:config.size+'%',pace:100/config.pace}))root.style.setProperty('--'+key,val);
 for(let b of $('themes').children)b.classList.toggle('chosen',b.textContent===config.theme);
 for(let k of ['clock','logo','search','links'])$(k).hidden=!config[k];
 const custom=config.wall==='custom'&&media;
 $('sky').hidden=config.wall==='black'||(custom&&media.video);
 $('film').hidden=!(custom&&media.video);
 $('sky').src=custom&&!media.video?media.url:'chrome://browser/content/astra/sky.png';
 clock();start()
}
function update(){save('astra.style',config);apply();
 if(config.wall==='custom'&&!media&&db){let r=db.transaction('wall').objectStore('wall').get(1);r.onsuccess=()=>setMedia(r.result)}
}
for(let name of Object.keys(themes)){
 let b=make('button','',name);b.style.backgroundColor=themes[name][0];b.onclick=()=>{config.theme=name;config.accent=themes[name][1];config.wall=name==='OLED Black'?'black':'sky';update()};$('themes').append(b)
}
for(let [k,label,min,max] of [['alpha','Плотность стекла',3,48],['blur','Размытие',0,44],['size','Размер логотипа',40,95],['pace','Скорость Astra Flow',40,200],['parallax','Параллакс',0,12],['particles','Звёзды',0,400],['effects','Astra Flow'],['hour12','12-часовой формат'],['clock','Часы'],['links','Быстрый доступ'],['logo','Логотип'],['search','Astra Search']]){
 let l=make('label','',label),i=make('input');i.id=max?k:'check-'+k;i.type=max?'range':'checkbox';if(max){i.min=min;i.max=max}
 i.dataset.key=k;l.append(i);$(max?'sliders':'checks').append(l)
}
for(let i of document.querySelectorAll('#options input:not([type=file]),#options select'))i.oninput=()=>{config[i.dataset.key||i.id]=i.type==='checkbox'?i.checked:i.type==='range'?+i.value:i.value;update()};
$('theme').onclick=()=>{for(let b of $('checks').querySelectorAll('input'))b.checked=config[b.dataset.key];$('settings').showModal()};
$('reset').onclick=()=>{config={...defaults};update();$('settings').close()};
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
for(let d of document.querySelectorAll('dialog'))d.onclick=e=>{if(e.target===d&&!d.matches(':hover'))d.close()};
function setMedia(f){if(!f)return;if(media)URL.revokeObjectURL(media.url);media={url:URL.createObjectURL(f),video:f.type.startsWith('video/')};$('wall').lastElementChild.disabled=false;if(media.video){$('film').muted=true;$('film').src=media.url}apply()}
$('upload').onclick=()=>$('file').click();
$('file').onchange=()=>{
 let f=$('file').files[0];if(!f||!db||!['image/png','image/webp','image/jpeg','video/mp4','video/webm'].includes(f.type)){message('Хранилище недоступно или формат не поддерживается');return}
 let tx=db.transaction('wall','readwrite');tx.objectStore('wall').put(f,1);
 tx.oncomplete=()=>{config.wall='custom';setMedia(f);update()};tx.onabort=()=>message('Недостаточно места для обоев')
};
function load(){config={...defaults,...read('astra.style',{})};links=read('astra.links',initial.map(x=>x.slice()));tiles();apply()}
load();resize();let clockTimer;
function schedule(){clearTimeout(clockTimer);if(!document.hidden){clock();clockTimer=setTimeout(schedule,60040-Date.now()%60000)}}
schedule();
motion.onchange=apply;
document.addEventListener('visibilitychange',()=>{schedule();start();if(db&&!document.hidden)restore();
 if(document.hidden&&media){$('film').removeAttribute('src');$('film').load();URL.revokeObjectURL(media.url);media=''}
});
let im=$('logo').firstElementChild;if(im.complete)particles();else im.onload=particles;
function restore(first=false){
 let tx=db.transaction('wall'),store=tx.objectStore('wall');
 for(let k of ['astra.style','astra.links','astra.welcome']){
  let r=store.get(k);r.onsuccess=()=>{if(r.result!==undefined)cache.set(k,r.result)}
 }
 let file=store.get(1);
 tx.oncomplete=()=>{
  load();
  if(file.result){$('wall').lastElementChild.disabled=false;if(config.wall==='custom')setMedia(file.result)}
  if(!first)return;
  if(!read('astra.welcome',false)){message('Добро пожаловать в ASTRA   ·   Ctrl + K открывает Astra Control');save('astra.welcome',true)}
  launchAction()
 }
}
let started=false;
function launchAction(){
 if(!started&&db&&root.dataset.astraStart==='themes'){started=true;$('theme').click()}
}
addEventListener('AstraStartup',launchAction);
const req=indexedDB.open('astra-media',1);
req.onupgradeneeded=()=>req.result.createObjectStore('wall');
req.onsuccess=()=>{db=req.result;restore(true)};
req.onerror=()=>message('Хранилище профиля недоступно');
