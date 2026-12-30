 const baseAgent='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36';
 const agents={chrome:baseAgent,edge:baseAgent+' Edg/150.0.0.0'};
 const overrides=new WeakSet();
 let temporary={};
 function profiles(){
  if(priv)return temporary;
  try{
   const data=JSON.parse(text('siteAgentsV2','{}'));
   return data&&typeof data==='object'&&!Array.isArray(data)?data:{}
  }catch{return {}}
 }
 // 1.3 overrides assumed an unrecognised product. Preserve them as inactive settings.
 let rules=profiles(),customized=false;
 function readRules(){rules=profiles();customized=Object.keys(rules).length>0}
 function setRule(host,value){
  let map=profiles();
  host=siteKey(host);
  if(host==='twitch.tv')for(const sub of ['www','player','m'])delete map[sub+'.twitch.tv'];
  if(value)Object.defineProperty(map,host,{value,enumerable:true,configurable:true});else delete map[host];
  if(priv)temporary=map;else put('siteAgentsV2',JSON.stringify(map));readRules()
 }
 function testQuality(){
  const box=el('section');box.id='a-capability';
  const title=el('strong','','Twitch   ·   1440p / 60'),result=el('p','','Проверяю декодирование HEVC…');
  const video=el('video');video.muted=true;video.preload='auto';video.hidden=true;
  const retry=btn('','Повторить проверку',()=>open('compat'));
  box.append(title,result,video);body.append(box);
  let timer,finished=false,blobURL;
  const accel=!b('layers.acceleration.disabled')&&b('media.hardware-video-decoding.enabled',true)&&b('media.wmf.enabled',true)&&b('media.hevc.enabled',true);
  function finish(ok){
   if(finished)return;
   finished=true;clearTimeout(timer);video.onloadeddata=video.onerror=null;video.removeAttribute('src');video.load();if(blobURL)URL.revokeObjectURL(blobURL);
   if(!box.isConnected)return;
   if(ok)result.textContent='Тестовый кадр HEVC 2560 × 1440 декодирован. Доступность 2K зависит также от трансляции и плеера.';
   else if(!accel){
    result.textContent='Ускорение видео или поддержка HEVC отключены. После включения перезапустите ASTRA.';
    box.append(btn('','Включить ускорение и HEVC',()=>{
     prefs.setBoolPref('layers.acceleration.disabled',false);
     for(const k of ['media.hardware-video-decoding.enabled','media.wmf.enabled','media.hevc.enabled'])prefs.setBoolPref(k,true);
     result.textContent='Закройте все окна ASTRA, затем откройте браузер и повторите тест.'
    }))
   }else{
    result.textContent='Видео HEVC не воспроизводится. Проверьте кодек в Microsoft Store и драйвер видеокарты. После установки перезапустите ASTRA.';
    box.append(btn('','Расширения HEVC в Microsoft Store ↗',()=>openTab('https://apps.microsoft.com/detail/9nmzlz57r3t7?hl=ru-RU')))
   }
   box.append(retry)
  }
  video.onloadeddata=()=>finish(video.videoWidth===2560&&video.videoHeight===1440);
  video.onerror=()=>finish(false);timer=setTimeout(()=>finish(false),7500);
  fetch('chrome://browser/content/astra/sample1440.mp4').then(r=>r.arrayBuffer()).then(buf=>{
   if(finished)return;
   blobURL=URL.createObjectURL(new Blob([buf],{type:'video/mp4'}));
   video.src=blobURL;video.load()
  }).catch(()=>finish(false));
  releaseView=()=>{finished=true;clearTimeout(timer);video.onloadeddata=video.onerror=null;video.removeAttribute('src');video.load();if(blobURL)URL.revokeObjectURL(blobURL)}
 }
 function siteKey(host){
  return /^(?:(?:www|player|m)\.)?twitch\.tv$/.test(host)?'twitch.tv':host
 }
 function ruleFor(host){
  const k=siteKey(host);
  if(k==='twitch.tv')return rules[k]||rules[host]||rules['www.twitch.tv']||rules['player.twitch.tv']||'';
  return Object.hasOwn(rules,k)?rules[k]:''
 }
 function userAgent(ch){
  const ctx=ch.loadInfo.targetBrowsingContext||ch.loadInfo.browsingContext;
  if(!ctx||ctx.top.embedderElement?.ownerDocument!==document||!/^https?$/.test(ch.URI.scheme))return;
  if(!customized&&!overrides.has(ctx))return;
  const top=ctx===ctx.top&&ch.loadInfo.externalContentPolicyType===Ci.nsIContentPolicy.TYPE_DOCUMENT;
  const page=top?ch.URI:ctx.top.currentWindowGlobal?.documentURI;
  if(!page||!/^https?$/.test(page.scheme))return;
  const rule=ruleFor(page.asciiHost);
  const value=agents[rule]||rule;
  if(value&&typeof value==='string'&&/^[\x20-\x7e]{8,400}$/.test(value)){
   if(top){ctx.customUserAgent=value;overrides.add(ctx)}
   ch.setRequestHeader('User-Agent',value,false)
  }else if(top&&overrides.has(ctx)){
   ctx.customUserAgent='';overrides.delete(ctx);
   ch.setRequestHeader('User-Agent',Cc['@mozilla.org/network/protocol;1?name=http'].getService(Ci.nsIHttpProtocolHandler).userAgent,false)
  }
 }

 function compatibility(){
  let host='';
  try{const u=gBrowser.currentURI;if(/^https?$/.test(u.scheme))host=u.asciiHost}catch{}
  const field=el('input','a-field');field.placeholder='Домен, например www.twitch.tv';field.value=host;
  const current=gBrowser.selectedBrowser,origin=current.currentURI.prePath;
  const refresh=()=>{
   if(current!==gBrowser.selectedBrowser||current.currentURI.prePath!==origin)return open('compat');
   close();current.reloadWithFlags(Ci.nsIWebNavigation.LOAD_FLAGS_BYPASS_CACHE)
  };
  const status=el('p','','Для входа в аккаунт рекомендуем обычный режим. Имитация меняет только User-Agent и может вызвать дополнительные проверки.');
  const active=ruleFor(host);
  const heading=el('strong','',host||'Настройки сайтов');
  const box=el('section','a-site-report');
  const mode=el('span','',active?'Ручной режим':'Обычный режим');
  box.append(heading,mode);
  const info=el('p','','Gecko '+Services.appinfo.platformVersion+'   ·   JavaScript '+(b('javascript.enabled',true)?'включён':'отключён'));
  box.append(info);body.append(box);
  if(host){
   const win=current.browsingContext.currentWindowGlobal;
   try{win.getActor('AstraNight').sendQuery('SiteStatus').then(d=>{
    if(!box.isConnected||!d||current.browsingContext.currentWindowGlobal!==win)return;
    info.textContent+='   ·   Cookies '+(d.cookies?'включены':'отключены')+'   ·   Хранилище '+(d.storage?'доступно':'недоступно')
   }).catch(()=>{})}catch{}
   if(active)row('reset','Вернуть обычный режим','Перезагрузить',()=>{setRule(host,'');refresh()});
   if(b('astra.shield',true)){
    const paused=pausedAds.get(current)===origin;
    row('shield',paused?'Включить фильтр рекламы':'Приостановить фильтр рекламы','В этой вкладке',()=>{
     if(paused)pausedAds.delete(current);else pausedAds.set(current,origin);refresh()
    })
   }
  }
  if(siteKey(host)==='twitch.tv')testQuality();
  section('Режим для сайта');
  body.append(field,status);
  function save(value){
   try{
    const u=new URL(/^https?:\/\//i.test(field.value)?field.value:'https://'+field.value.trim());
    if(!/^https?:$/.test(u.protocol)||!u.hostname||u.password||u.username)throw Error();
    setRule(u.hostname,value);
    if(siteKey(u.hostname)===siteKey(host))refresh();
    else open('compat')
   }catch{status.textContent='Укажите домен сайта.'}
  }
  const modes=[];
  for(const [key,name] of [['','Обычный режим'],['chrome','Google Chrome · Windows'],['edge','Microsoft Edge · Windows']]){
   modes.push([key,row('line',name,'',()=>save(key))])
  }
  let custom=el('input','a-field');custom.placeholder='Свой User-Agent';custom.maxLength=400;
  field.oninput=()=>{
   let selection='';
   try{selection=ruleFor(new URL(/^https?:\/\//i.test(field.value)?field.value:'https://'+field.value.trim()).hostname)}catch{}
   for(const [key,item] of modes){
    item.lastChild.textContent=selection===key?'Выбрано':'';
    item.classList.toggle('on',selection===key)
   }
   custom.value=agents[selection]?'':selection
  };
  field.oninput();
  body.append(custom);
  row('settings','Применить свой User-Agent','',()=>{
   if(!/^[\x20-\x7e]{8,400}$/.test(custom.value.trim())){status.textContent='Допустимо от 8 до 400 печатных символов ASCII.';return}
   save(custom.value.trim())
  });
  body.append(el('p','','У Twitch один режим для основного сайта и плеера. Выбор браузера не добавляет видеокодеки.'));
  if(siteKey(host)!=='twitch.tv'){
   const probe=row('play','Проверить видео для Twitch','1440p · HEVC',()=>{
    probe.remove();testQuality();$('a-capability').scrollIntoView({block:'end'})
   });probe.id='a-video-check'
  }
  if(!priv&&text('siteAgents','{}')!=='{}')body.append(el('p','','Правила имитации из прошлой версии отключены. При необходимости задайте их заново для отдельных сайтов.'));
  if(Object.keys(rules).length)section('Исключения · нажмите для удаления');
  for(const [site,rule] of Object.entries(rules))row('back',site,agents[rule]?rule:'Свой',()=>{setRule(site,'');if(siteKey(site)===siteKey(host)){close();gBrowser.selectedBrowser.reloadWithFlags(Ci.nsIWebNavigation.LOAD_FLAGS_BYPASS_CACHE)}else open('compat')})
 }
