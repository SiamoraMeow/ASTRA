// SPDX-License-Identifier: MPL-2.0
(() => {
 const prefs=Services.prefs, $=id=>document.getElementById(id),root=document.documentElement;
 const b=(key,f=false)=>prefs.getBoolPref(key,f);
 const text=(key,f='')=>prefs.getStringPref('astra.'+key,f);
 const put=(key,v)=>prefs.setStringPref('astra.'+key,v);
 const ns='http://www.w3.org/1999/xhtml';
 function el(tag,cl='',s=''){const e=document.createElementNS(ns,tag);e.className=cl;e.textContent=s;return e}
 function btn(cl,label,fn){const e=el('button',cl,label);e.onclick=fn;return e}
 const {SessionStore:store}=ChromeUtils.importESModule("moz-src:///browser/components/sessionstore/SessionStore.sys.mjs");
 const {PrivateBrowsingUtils:pb}=ChromeUtils.importESModule("resource://gre/modules/PrivateBrowsingUtils.sys.mjs");
 const {AddonManager:addons}=ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
 const addonsID='clips@astra.local';
 let layer,card,body,priv,notes='',space='Личное',spaces=['Личное','Работа','Отдых'],which,blocked=0;
 const setSpace=(t,s)=>store.setCustomTabValue(t,'astraWorkspace',s);
 const getSpace=t=>store.getCustomTabValue(t,'astraWorkspace')||'Личное';
 function switchSpace(s){
   if(!spaces.includes(s))return;
   space=s;if($('a-workspace'))$('a-workspace').querySelector('span').textContent=s;
   const tabs=Array.from(gBrowser.tabs);
   let first=tabs.find(t=>!t.pinned&&getSpace(t)===s&&!t.closing);
   if(!first){first=gBrowser.addTrustedTab('about:newtab');setSpace(first,s)}
   gBrowser.showTab(first);gBrowser.selectedTab=first;
   for(let t of tabs){
    if(t.pinned||getSpace(t)===s){if(t.getAttribute('astra-hidden')||store.getCustomTabValue(t,'hiddenBy')==='astra'){gBrowser.showTab(t);t.removeAttribute('astra-hidden')}}
    else if(!t.hidden){gBrowser.hideTab(t,'astra');if(t.hidden)t.setAttribute('astra-hidden','1')}
   }
   close()
 }
 function apply(){
   configure();
   root.setAttribute('astra-density',text('density','normal'));
   root.setAttribute('astra-tone',text('tone','black'));
   root.toggleAttribute('astra-still',!b('astra.flow',true));
   root.toggleAttribute('astra-low',b('astra.bottom'));
   root.style.setProperty('--a-speed',text('speed','1'));
 }
 const adHost=/(^|\.)(doubleclick\.net|googlesyndication\.com|googleadservices\.com|adservice\.google\.com|ads\.yahoo\.com|ads\.twitter\.com|adnxs\.com|criteo\.com|criteo\.net|taboola\.com|outbrain\.com|ads\.vk\.com|an\.yandex\.ru|adfox\.ru|adsrvr\.org|amazon-adsystem\.com|rubiconproject\.com|adform\.net|casalemedia\.com|pubmatic\.com)$/i;
 const pausedAds=new WeakMap();
 const shield={observe(req){
   try{
    if(!b('astra.shield',true))return;
    const ch=req.QueryInterface(Ci.nsIHttpChannel);
    if(ch.loadInfo.externalContentPolicyType===Ci.nsIContentPolicy.TYPE_DOCUMENT)return;
    const ctx=ch.loadInfo.browsingContext;
    if(ctx?.top.embedderElement?.ownerDocument!==document||!adHost.test(ch.URI.asciiHost))return;
    const paused=pausedAds.get(ctx.top.embedderElement);
    if(paused&&paused===ctx.top.currentWindowGlobal?.documentURI?.prePath)return;
    ch.cancel(Cr.NS_ERROR_ABORT);blocked++
   }catch{}
 }};
 function openTab(u,action=''){close();let t=gBrowser.addTrustedTab(u);if(action)t.linkedBrowser.setAttribute('astra-start',action);gBrowser.selectedTab=t}
 let hideTimer;
 function smooth(){return b('astra.flow',true)&&!matchMedia('(prefers-reduced-motion: reduce)').matches}
 function close(){
  if(!layer||layer.hidden||layer.classList.contains('closing'))return;
  leavePanel();
  const done=()=>{layer.hidden=true;layer.classList.remove('closing');body.replaceChildren()};
  if(smooth()){layer.classList.add('closing');hideTimer=setTimeout(done,Math.round(170*Number(text('speed','1'))))}
  else done();
  gBrowser.selectedBrowser.focus()
 }
 /* ASTRA_CONTROLS */
 const paths={
  bookmark:'M6 4Q6 3 7 3H17Q18 3 18 4V21L12 17L6 21Z',
  transfer:'M3 17v3h18v-3 M12 2v13m-5-5 5 5 5-5',
  chat:'M4 5q8-4 16 0l2 12-6 3-2-3h-4l-2 3-6-3z M9 10v2m6-2v2',
  extension:'M4 4h6a2.5 2.5 0 1 1 5 0h5v6a2.5 2.5 0 1 0 0 5v5h-6a2.5 2.5 0 1 0-5 0H4v-6a2.5 2.5 0 1 0 0-5z',
  moon:'M20 15a9 9 0 0 1-11-12A9.5 9.5 0 1 0 20 15z',
  space:'M3 4h7v7H3z M14 4h7v7h-7z M3 15h7v6H3z M14 15h7v6h-7z',
  note:'M5 3h14v13l-5 5H5z M14 21v-5h5 M9 8h6 M9 12h4',
  focus:'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5 M12 9a3 3 0 1 1-0.01 0',
  split:'M3 4h18v16H3z M12 4v16', shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5z M8 11l3 3 5-6',
  settings:'M3 7h3m5 0h10M3 17h10m5 0h3 M6 7a2.5 2.5 0 1 1 5 0 2.5 2.5 0 1 1-5 0 M13 17a2.5 2.5 0 1 1 5 0 2.5 2.5 0 1 1-5 0',
  boost:'M13 2 4 14h7l-1 8 10-13h-8z',history:'M4 10a8 8 0 1 1 2 8 M4 4v6h6 M12 7v5l3 2',
  download:'M12 3v12m-5-5 5 5 5-5 M4 16v4h16v-4',plus:'M4 12h16M12 4v16',
  home:'M3 10 12 3l9 7v10h-6v-6H9v6H3z',clips:'M3 5h18v14H3z M10 9l5 3-5 3z',
  info:'M12 3a9 9 0 1 0 .01 0 M12 11v5m0-9v.5',user:'M12 3a4 4 0 1 0 .01 0 M4 21q0-7 8-7t8 7',
  menu:'M3 7h18M3 12h18M3 17h18',line:'M5 12h14m-5-5 5 5-5 5',back:'M19 12H5l5 5m-5-5 5-5'
 };
 function icon(k){
   let svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),p=document.createElementNS(svg.namespaceURI,'path');
   svg.setAttribute('viewBox','0 0 24 24');p.setAttribute('d',paths[k]||paths.line);svg.append(p);return svg
 }
 function row(k,label,desc,fn){
  const r=btn('a-row','',fn);r.append(icon(k),el('span','',label),el('small','',desc||''));body.append(r);return r
 }
 function section(s){body.append(el('div','a-sub',s))}
 function toggle(label,key,def,cb,k='settings'){
  const enabled=b(key,def);let r=row(k,label,enabled?'Вкл':'Выкл',()=>{let scroll=body.scrollTop;prefs.setBoolPref(key,!enabled);cb?.(!enabled);apply();open(which);body.scrollTop=scroll});
  r.classList.toggle('on',enabled);r.classList.add('a-switch');r.setAttribute('role','switch');r.setAttribute('aria-checked',String(enabled));
 }
 function choice(label,key,options,def){
  section(label);const group=el('div','a-pills');body.append(group);
  for(let [v,s] of Object.entries(options))group.append(btn(text(key,def)===v?'chosen':'',s,()=>{put(key,v);apply();open(which)}))
 }
 function chooseDefault(){
  try{
   const file=Services.dirsvc.get('XREExeF',Ci.nsIFile).parent.parent;
   file.append('Astra.exe');
   const proc=Cc['@mozilla.org/process/util;1'].createInstance(Ci.nsIProcess);
   proc.init(file);
   proc.runwAsync(['--default-browser'],1,null,false)
  }catch{Services.prompt.alert(window,'Astra Browser','Откройте Параметры Windows → Приложения → Приложения по умолчанию → Astra Browser.')}
 }
 function offerDefault(){
  if(priv||window.closed||!layer.hidden||window.fullScreen||b('astra.defaultOffered')||Services.env.get('ASTRA_IS_DEFAULT')!=='0'||!window.toolbar.visible)return;
  const panel=el('section');panel.id='a-default-offer';
  panel.setAttribute('role','region');panel.setAttribute('aria-labelledby','a-default-title');
  const mark=el('img');mark.src='chrome://browser/content/astra/mark.svg';mark.alt='';
  const title=el('strong','','Сделать ASTRA браузером по умолчанию?');title.id='a-default-title';
  const actions=el('div');
  const done=()=>panel.remove();
  const later=btn('','Не сейчас',done);later.id='a-default-later';
  const accept=btn('','Выбрать в Windows',()=>{done();chooseDefault()});
  actions.append(later,accept);
  panel.append(mark,title,el('p','','Ссылки из других приложений будут открываться в ASTRA. Подтвердите выбор в параметрах Windows.'),actions);
  root.append(panel);
  prefs.setBoolPref('astra.defaultOffered',true)
 }
 function open(page='main',compact=false){
  $('a-default-offer')?.remove();
  if(!layer)return;
  clearTimeout(hideTimer);layer.classList.remove('closing');
  if(!layer.hidden&&page!==which&&smooth())body.animate([{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:270*Number(text('speed','1')),easing:'cubic-bezier(.16,1,.3,1)'});
  leavePanel();which=page;card.classList.toggle('a-tray',compact);card.removeAttribute('aria-label');layer.hidden=false;body.replaceChildren();card.replaceChildren();
  let head=el('div','a-head');
  if(page!=='main'){let back=btn('a-icon','',()=>open());back.append(icon('back'));head.append(back)}
  else{let m=el('img');m.src='chrome://browser/content/astra/mark.svg';head.append(m)}
  const titles={compat:'Совместимость',bookmarks:'Закладки',history:'История',downloads:'Загрузки',extensions:'Расширения',transfer:'Импорт данных',looks:'Внешний вид',night:'Тёмный режим',discord:'Статус Discord',store:'Chrome Web Store',main:'Astra Control',tools:'Инструменты',notes:'Astra Notes',spaces:'Astra Space',settings:'Настройки ASTRA',about:'Об ASTRA',clips:'Astra Clips',shield:'Astra Shield'};
  head.append(el('strong','',titles[page]),btn('a-icon','×',close));card.append(head,body);body.scrollTop=0;decorate(page);if(compact)trayFrame(page);if(library.includes(page))return libraryPanel(page);
  if(page==='compat')return compatibility();
  if(page==='looks')return appearance();
  if(page==='transfer')return importPanel();
  if(page==='store')return chromeStore();
  if(page==='discord')return discord();
  if(page==='night')return night();
  if(page==='main'){
   let q=el('input','a-field');q.placeholder='Найти команду или вкладку';q.setAttribute('aria-label',q.placeholder);body.append(q);
   let quick=el('div','a-quick');body.append(quick);
   for(let [k,n,fn] of [['space','Пространства',()=>open('spaces')],['note','Заметки',()=>open('notes')],['focus','Фокус',()=>{root.toggleAttribute('astra-focus');close()}],['split','Экран',()=>{close();if(gBrowser.selectedTab.splitview)BrowserCommands.separateTabSplitView();else if(!gBrowser.selectedTab.pinned)BrowserCommands.addTabSplitView();else openTab('about:opentabs')}]]){let t=btn('',n,fn);t.prepend(icon(k));quick.append(t)}
   const commands=[
    ['settings','Настройки ASTRA','',()=>open('settings')],
    ['moon','Тёмный режим',text('night','all')==='all'?'Авто':'',()=>open('night')],
    ['transfer','Импорт данных','',()=>open('transfer')],
    ['plus','Chrome Web Store','',()=>open('store')],['clips','Astra Clips','YouTube',()=>open('clips')],
    ['shield','Astra Shield',b('astra.shield',true)?'Включено':'Выключено',()=>open('shield')],
    ['bookmark','Закладки','Ctrl + B',()=>open('bookmarks')],['history','История','Ctrl + H',()=>open('history')],
    ['line','Совместимость','Сайты и видео',()=>open('compat')],['download','Загрузки','Ctrl + J',()=>open('downloads')],['extension','Расширения','Ctrl + Shift + A',()=>open('extensions')],
    ['user','Приватное окно','Ctrl + Shift + P',()=>{close();OpenBrowserWindow({private:true})}],
    ['info','Об ASTRA','1.4.1',()=>open('about')],
    ['menu','Все инструменты','',()=>open('tools')],
    ['user','Статус Discord','',()=>open('discord')],['settings','Внешний вид','',()=>open('looks')],['plus','Новая вкладка','Ctrl + T',()=>{close();BrowserCommands.openTab()}],
    ['note','Заметки','',()=>open('notes')],['space','Рабочие пространства','',()=>open('spaces')],
    ['boost','Выгрузить фоновые вкладки','',boost],
    ['user','Пароли','',()=>openTab('about:logins')],['line','Полный экран','F11',()=>{close();window.fullScreen=!window.fullScreen}],
    ['settings','Горячие клавиши','',()=>openTab('about:keyboard')],['history','Открыть закрытую вкладку','',()=>{close();undoCloseTab()}],
    ...Array.from(gBrowser.visibleTabs,t=>['line',t.label,'Вкладка',()=>{close();gBrowser.selectedTab=t}])
   ];
   function render(){
    let s=q.value.toLowerCase().trim();quick.hidden=!!s;
    body.querySelectorAll('.a-row').forEach(e=>e.remove());
    for(let c of (s?commands.filter(c=>c[1].toLowerCase().includes(s)):commands.slice(0,14)))row(...c);
   }
   render();q.oninput=render;q.onkeydown=e=>{if(e.key==='Enter')body.querySelector('.a-row')?.click()};q.focus()
  } else if(page==='tools'){
   for(let [k,label,shortcut,command] of [['plus','Новая вкладка','Ctrl + T','cmd_newNavigatorTabNoEvent'],['plus','Новое окно','Ctrl + N','cmd_newNavigator'],['line','Найти на странице','Ctrl + F','cmd_find'],['line','Печать','Ctrl + P','cmd_print'],['history','Вернуть вкладку','Ctrl + Shift + T','History:UndoCloseTab']]){
    row(k,label,shortcut,()=>{close();$(command).doCommand()})
   }
   row('history','Закладки','Ctrl + B',()=>open('bookmarks'));
   row('split','Разделить экран','',()=>{close();BrowserCommands.addTabSplitView()});
   row('focus','Полный экран','F11',()=>{close();window.fullScreen=!window.fullScreen});
   row('settings','Управление расширениями','',()=>open('extensions'));
   row('user','Профили','',()=>openTab('about:profiles'));
   row('info','Диспетчер процессов','',()=>openTab('about:processes'))
  } else if(page==='settings'){
   section('Windows');
   row('home','Браузер по умолчанию','Выбрать в Windows ↗',chooseDefault);
   section('Интерфейс');
   row('home','Новая вкладка','Astra Themes',()=>openTab('about:newtab','themes'));
   choice('Вкладки','density',{small:'Узкие',normal:'Обычные',large:'Крупные'},'normal');
   choice('Скорость переходов','speed',{'1.4':'Плавно','1':'Обычно','0.65':'Быстро'},'1');
   toggle('Анимации панелей · Astra Flow','astra.flow',true);
   section('Сеанс и производительность');
   toggle('Вкладки под адресной строкой','astra.bottom',false);
   toggle('Вертикальные вкладки','sidebar.verticalTabs',false,on=>prefs.setStringPref('sidebar.visibility',on?'always-show':'hide-sidebar'),'split');
   row('history','Восстанавливать сеанс',prefs.getIntPref('browser.startup.page')===3?'Вкл':'Выкл',()=>{prefs.setIntPref('browser.startup.page',prefs.getIntPref('browser.startup.page')===3?1:3);open(page)});
   toggle('Спящие вкладки · Astra Boost','astra.boost',true,null,'boost');
   if(b('astra.boost',true))choice('Выгружать после простоя','idle',{'5':'5 мин','15':'15 мин','30':'30 мин','60':'1 ч'},'15');
   row('boost','Освободить память сейчас','',e=>e.currentTarget.lastChild.textContent='Выгружено '+boost());
   section('Управление');
   row('settings','Горячие клавиши','',()=>openTab('about:keyboard'));
   row('user','Пароли','',()=>openTab('about:logins'));
   row('download','Папка загрузок','',()=>openTab('about:preferences#downloads'));
   row('settings','Дополнительные настройки','',()=>openTab('about:preferences'))
  } else if(page==='shield'){
   toggle('Фильтр рекламы','astra.shield',true,null,'shield');
   toggle('Защита от отслеживания','privacy.trackingprotection.enabled',true,null,'shield');
   body.append(el('p','','Фильтр блокирует запросы к 20 рекламным доменам и их поддоменам. Заблокировано в этом окне — '+blocked+'. После изменения перезагрузите сайт.'));
   row('settings','Приватность и защита','',()=>openTab('about:preferences#privacy'))
  } else if(page==='notes'){
   let a=el('textarea','a-field');a.maxLength=12000;a.placeholder='Запишите мысль…';a.value=priv?notes:text('notes');
   a.oninput=()=>{if(priv)notes=a.value;else put('notes',a.value)};
   body.append(a,el('p','',priv?'Только до закрытия приватного окна.':'Автосохранение в этом профиле. Текст хранится без шифрования.'));a.focus()
  } else if(page==='spaces'){
   section('Выберите рабочее пространство');
   for(let s of spaces)row('space',s,s===space?'Активно':String(Array.from(gBrowser.tabs).filter(t=>getSpace(t)===s).length),()=>switchSpace(s));
   const a=el('input','a-field');a.maxLength=30;a.placeholder='Новое пространство';body.append(a);
   const create=()=>{let s=a.value.trim();if(s&&!spaces.includes(s)&&spaces.length<20){spaces.push(s);if(!priv)put('spaces',JSON.stringify(spaces));switchSpace(s)}};
   a.onkeydown=e=>{if(e.key==='Enter')create()};row('plus','Создать','',create);body.append(el('p','','Закреплённые вкладки общие. Пространства разделяют вкладки внутри окна, cookies остаются общими.'))
  } else if(page==='clips'){
   body.append(el('p','','Откройте видео или Shorts и нажмите значок Astra Clips на панели расширений. Доступны GIF, снимок кадра, видео, скорость и повтор отрезка.'));
   row('clips','Открыть инструменты','',()=>{close();setTimeout(()=>{const policy=WebExtensionPolicy.getByID(addonsID);if(policy)gUnifiedExtensions.browserActionFor(policy)?.triggerAction(window)},220)});
   row('clips','Открыть YouTube','',()=>openTab('https://www.youtube.com/'))
  } else if(page==='about'){
   let m=el('img','a-word');m.src='chrome://browser/content/astra/astra.svg';body.append(m,el('p','','Astra Browser 1.4.1  ·  Gecko '+Services.appinfo.version+'  ·  x64'),el('p','','Браузер ASTRA для Windows. Чтобы обновить движок, установите новую сборку. Автоматическое обновление отключено.'));
   row('download','Проверить версию Gecko','',async e=>{let out=e.currentTarget.lastChild;out.textContent='Проверяю…';try{let r=await fetch('https://product-details.mozilla.org/1.0/firefox_versions.json',{credentials:'omit'});let v=(await r.json()).LATEST_FIREFOX_VERSION;out.textContent=v===Services.appinfo.version?'Актуально':'Доступна '+v}catch{out.textContent='Нет связи'}});
   row('info','Лицензии','MPL 2.0',()=>openTab('about:license'));row('info','Диагностика','',()=>openTab('about:support'))
  }
 }
 function boost(idle=false){
  let n=0;
  for(let t of Array.from(gBrowser.tabs)){
   if(t.selected||t.pinned||t.soundPlaying||t.hasAttribute('soundplaying')||t.hasAttribute('pictureinpicture')||t.hasAttribute('pending')||t.hasAttribute('attention')||t.linkedBrowser?._sharingState?.webRTC?.sharing||t.splitview||t.hasAttribute('busy')||t.hasAttribute('sharing')||(idle&&Date.now()-t.lastAccessed<Number(text('idle','15'))*60000))continue;
   if(gBrowser.discardBrowser(t))n++;
  }return n
 }
 function setup(){
   if(!$('TabsToolbar')||!gBrowser)return;
   priv=pb.isWindowPrivate(window);
   if(!priv)spaces=JSON.parse(text('spaces',JSON.stringify(spaces)));
   space=getSpace(gBrowser.selectedTab);
   apply();layer=el('div');layer.id='astra-layer';layer.hidden=true;
   card=el('div','a-card');body=el('div','a-body');layer.append(card);root.append(layer);
   layer.onmousedown=e=>{if(e.target===layer)close()};
   function tool(id,k,title,fn,parent,ref){
    const t=btn('a-tool','',fn);t.id=id;t.title=title;t.setAttribute('aria-label',title);
    if(k)t.append(icon(k));else{
     const word=el('img');word.width=84;word.height=16;word.alt='ASTRA';
     word.src='chrome://browser/content/astra/astra.svg';t.append(word)
    }
    parent.insertBefore(t,ref)
   }
   const tabs=$('TabsToolbar'),nav=$('nav-bar');
   tool('a-mark',null,'Astra Control · Ctrl + K',()=>open(),tabs,tabs.firstChild);
   tool('a-menu','menu','Astra Control · Ctrl + K',()=>open(),nav,$('PanelUI-button'));
   tool('a-notes','note','Astra Notes',()=>open('notes'),nav,$('a-menu'));
   tool('a-home','home','Новая вкладка ASTRA',()=>{gBrowser.loadURI(Services.io.newURI('about:newtab'),{triggeringPrincipal:Services.scriptSecurityManager.getSystemPrincipal()})},$('nav-bar-customization-target'),$('stop-reload-button').nextSibling);
   tool('a-library','bookmark','Закладки · Ctrl + B',()=>open('bookmarks'),nav,$('a-notes'));
   deck();
   root.setAttribute('astra-ready','');
   runtime.attach(window,priv);readRules();
   const requestAgent={observe(subject){try{userAgent(subject.QueryInterface(Ci.nsIHttpChannel))}catch(e){/* QA_START */if(subject.URI?.spec.includes('39157/agent'))dump('agent error '+e+'\\n');/* QA_END */}}};
   Services.obs.addObserver(requestAgent,'http-on-modify-request');
   prefs.addObserver('astra.siteAgentsV2',readRules);
   window.addEventListener('unload',()=>{Services.obs.removeObserver(requestAgent,'http-on-modify-request');prefs.removeObserver('astra.siteAgentsV2',readRules)},{once:true});
   menus();extensionButton(nav);
   if(!Services.appinfo.isHeadless&&!Services.env.exists('MOZ_HEADLESS'))setTimeout(()=>{if(!window.closed)runtime.brand(window,priv)},550);
   const appearanceObserver=()=>apply();prefs.addObserver('astra.',appearanceObserver);
   window.addEventListener('unload',()=>prefs.removeObserver('astra.',appearanceObserver),{once:true});
   window.addEventListener('keydown',e=>{
    if(e.ctrlKey&&!e.altKey&&!e.shiftKey&&e.code==='KeyK'){e.preventDefault();e.stopImmediatePropagation();if(layer.hidden||layer.classList.contains('closing'))open();else close()}
    if(e.key==='Escape'&&$('a-default-offer')){$('a-default-offer').remove();return}
    if(e.key==='Escape'){if(!layer.hidden){e.preventDefault();close()}else root.removeAttribute('astra-focus')}
   },true);
   gBrowser.tabContainer.addEventListener('TabOpen',e=>{if(space!=='Личное'&&!e.detail?.isSessionRestore)setSpace(e.target,space)});
   gBrowser.tabContainer.addEventListener('TabSelect',()=>{close();if(!gBrowser.selectedTab.pinned)space=getSpace(gBrowser.selectedTab)});
   let previous=gBrowser.selectedTab;
   gBrowser.tabContainer.addEventListener('TabSelect',e=>{
    const current=e.target,from=previous;previous=current;
    if(!from?.isConnected||!b('astra.flow',true)||matchMedia('(prefers-reduced-motion: reduce)').matches||b('sidebar.verticalTabs'))return;
    const dx=from.getBoundingClientRect().x-current.getBoundingClientRect().x;
    const bg=current.querySelector('.tab-background');
    if(bg&&dx&&Math.abs(dx)<innerWidth)bg.animate([{transform:'translateX('+dx+'px)',opacity:.5},{transform:'translateX(0)',opacity:1}],{duration:225*Number(text('speed','1')),easing:'cubic-bezier(.22,1,.36,1)'});
   });
   Services.obs.addObserver(shield,'http-on-modify-request');
   const timer=setInterval(()=>{if(b('astra.boost',true))boost(true)},60000);
   window.addEventListener('unload',()=>{clearInterval(timer);Services.obs.removeObserver(shield,'http-on-modify-request')},{once:true});
   window.AstraControl={open,close,tray,installFromStore};
   const stamp=Services.env.get('ASTRA_PENDING_BUILD');
   if(/^141-[0-9]+$/.test(stamp)){
    const profile=Services.dirsvc.get('ProfD',Ci.nsIFile).path;
    IOUtils.writeUTF8(PathUtils.join(profile,'astra-build.txt'),stamp).then(()=>{
     Services.env.set('ASTRA_PENDING_BUILD','');Services.env.set('MOZ_PURGE_CACHES','')
    }).catch(e=>console.warn('ASTRA: startup cache will refresh again',e))
   }
   if(!priv)setTimeout(offerDefault,1400);
   /* QA_START */ window.AstraControl={open,close,tray,installFromStore,async test(){
     let result={};for(let page of ['settings','spaces','shield','about','clips','tools','looks','night','discord','store']){open(page);result[page]=body.children.length;close()}
     result.darkReader=mapping[mapped('https://chromewebstore.google.com/detail/dark-reader/eimadpbcbfnmbkopoojfekhnkhdbieeh')][0];result.extension=(await addons.getAddonByID(addonsID))?.isActive||false;
     switchSpace('Работа');result.workspace=gBrowser.visibleTabs.length;switchSpace('Личное');result.back=gBrowser.visibleTabs.length;return result
   }}; /* QA_END */
 }
 window.addEventListener('load',setup,{once:true})
})();
