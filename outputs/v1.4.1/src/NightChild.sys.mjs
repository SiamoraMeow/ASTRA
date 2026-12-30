// SPDX-License-Identifier: MPL-2.0
// Top-level only. Embedded frames inherit the visual filter exactly once.
const key='Astra:Night', type=Ci.nsIDOMWindowUtils.USER_SHEET;
const url='data:text/css;charset=utf-8,'+encodeURIComponent(`
 @media screen and (forced-colors:none) {
  :root:not(:fullscreen){color-scheme:light!important; background-color:#fff!important;filter:invert(.93) hue-rotate(180deg)!important}
  :root:not(:fullscreen) :is(img,video,canvas,object,embed,[role="img"],[style*="background-image:"]){filter:hue-rotate(180deg) invert(1)!important}
  :root:not(:fullscreen) :is(img,video,canvas):is([role="img"] *){filter:none!important}
 }`);

function isLight(w,d){
 const root=d.documentElement,body=d.body,colors=new Map();
 function tone(node){
  if(colors.has(node))return colors.get(node);
  const c=w.getComputedStyle(node).backgroundColor;
  const rgb=c.startsWith('rgb')?c.match(/[\d.]+/g)?.map(Number):null;
  const l=rgb?.length>=3&&(rgb.length===3||rgb[3]>.65)?rgb[0]*.299+rgb[1]*.587+rgb[2]*.114:null;
  colors.set(node,l);return l
 }
 // Check the painted surface, including single-page apps with transparent roots.
 let scheme=w.getComputedStyle(root).colorScheme;
 if(scheme==='normal')scheme=d.querySelector('meta[name="color-scheme" i]')?.content||'';
 const base=tone(body)??tone(root)??(/(^|\s)dark(\s|$)/.test(scheme)&&w.matchMedia('(prefers-color-scheme: dark)').matches?18:255);
 let light=0;
 for(const [x,y] of [[.17,.23],[.5,.32],[.82,.38],[.28,.72],[.72,.8]]){
  let node=d.elementFromPoint(Math.floor(x*w.innerWidth),Math.floor(y*w.innerHeight)),value=null;
  for(let n=node;n&&n!==root&&n!==body;n=n.parentElement){
   if(/^(?:IMG|SVG|CANVAS|VIDEO|BUTTON|INPUT|IFRAME)$/.test(n.tagName))continue;
   if(n.clientWidth<w.innerWidth*.28||n.clientHeight<w.innerHeight*.18)continue;
   value=tone(n);if(value!==null)break
  }
  if((value??base)>141)light++
 }
 return light>=3;
}
export class AstraNightChild extends JSWindowActorChild {
 applied=false;
 actorCreated(){Services.cpmm.sharedData.addEventListener('change',this)}
 didDestroy(){Services.cpmm.sharedData.removeEventListener('change',this);this.stop()}
 stop(){
  // A fast reload may have destroyed the inner window before didDestroy runs.
  const {observer,media,win,timers,pending}=this;
  this.observer=null;this.media=null;this.pending=0;this.timers=[];this.win=null;
  if(observer&&!Cu.isDeadWrapper(observer))observer.disconnect();
  if(media&&!Cu.isDeadWrapper(media))media.removeEventListener('change',this);
  if(win&&!Cu.isDeadWrapper(win)){
   for(const id of timers||[])win.clearTimeout(id);
   win.clearTimeout(pending)
  }
 }
 receiveMessage(m){
  if(m.name==='SiteStatus'){
   const w=this.contentWindow;
   let storage=false;try{storage=!!w.localStorage}catch{}
   return {cookies:w.navigator.cookieEnabled,storage}
  }
  /* QA_START */
  if(m.name==='Inspect'){let w=this.contentWindow;return [Services.cpmm.sharedData.get(key),this.applied,w.getComputedStyle(this.document.documentElement).filter,w.getComputedStyle(this.document.body).backgroundColor,w.matchMedia('(prefers-color-scheme: dark)').matches]}
  /* QA_END */
  if(m.name==='Refresh')this.refresh(m.data)
 }
 handleEvent(e){
  if(e.type==='change'&&e.changedKeys&&!e.changedKeys.includes(key))return;
  if(e.type==='pagehide'){this.stop();return}
  if(e.type==='load'&&e.target!==this.document&&e.target?.localName!=='link')return;
  this.refresh()
 }
 remove(){
  if(!this.applied)return;
  this.contentWindow.windowUtils.removeSheetUsingURIString(url,type);this.applied=false
 }
 check(){
  let w=this.win,d=this.document;
  if(!w||!d?.body||d.hidden)return;
  // Measure native styling without our white backing, within the same frame.
  this.remove();
  if(w.matchMedia('screen and (forced-colors:none)').matches&&isLight(w,d)){
   w.windowUtils.loadSheetUsingURIString(url,type);this.applied=true
  }
 }
 refresh(override){
  const w=this.contentWindow,d=this.document;
  if(!w||!d?.body||d.contentType!=='text/html')return;
  const mode=override||Services.cpmm.sharedData.get(key)||'all';
  if(mode!=='all'){this.stop();this.remove();return}
  if(!this.win){
   this.win=w;
   this.media=w.matchMedia('(prefers-color-scheme: dark)');this.media.addEventListener('change',this);
   this.observer=new w.MutationObserver(()=>this.schedule());
   const opts={attributes:true,attributeFilter:['class','style','data-theme','data-color-mode','data-color-scheme','theme','dark','data-dark'],childList:true};
   this.observer.observe(d.documentElement,opts);this.observer.observe(d.body,opts);
   if(d.head)this.observer.observe(d.head,{childList:true});
   this.timers=[850,2300,5500].map(t=>w.setTimeout(()=>this.check(),t))
  }
  this.schedule()
 }
 schedule(){
  if(!this.win||this.pending)return;
  this.pending=this.win.setTimeout(()=>{this.pending=0;this.check()},this.applied?110:320)
 }
}
