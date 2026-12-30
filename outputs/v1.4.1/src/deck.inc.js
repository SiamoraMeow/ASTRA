 // Browser chrome entry points. Keep native controls for drag, notifications and site identity.
 function deck(){
  Object.assign(paths,{
   stack:'M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4',
   tray:'M4 13v5q0 2 2 2h12q2 0 2-2v-5M12 3v12m-5-5 5 5 5-5',
   cube:'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M8 5l9 5',
   sparkle:'M12 2Q12 11 22 12Q12 13 12 22Q12 13 2 12Q12 11 12 2Z',
   folder:'M3 18V6q0-2 2-2h5l2 3h7q2 0 2 2v9q0 2-2 2H5q-2 0-2-2Z M3 10h18',
   pin:'M15 3l6 6-4 1-4 5-1 4-7-7 4-1 5-4z M8 16l-5 5',
   pause:'M8 5v14m8-14v14',play:'M6 4l13 8-13 8Z',stop:'M6 6l12 12M6 18 18 6',
   reset:'M4 9a8 8 0 1 1 1 8M4 4v5h5', check:'M4 12l5 5L20 6',
   down:'M6 9l6 6 6-6', expand:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6'
  });
  const mark=$('a-mark');
  const spacesButton=btn('a-tool','',()=>open('spaces'));spacesButton.id='a-workspace';
  spacesButton.title='Astra Space';spacesButton.setAttribute('aria-label','Astra Space');
  spacesButton.append(icon('stack'),el('span','',space),icon('down'));
  mark.after(spacesButton);
  const refresh=()=>spacesButton.querySelector('span').textContent=space;
  gBrowser.tabContainer.addEventListener('TabSelect',()=>queueMicrotask(refresh));
  $('a-menu').replaceChildren(icon('sparkle'));
  $('a-menu').append(el('span','','Меню'));
  function mountSymbols(){
   for(const [id,path] of [['downloads-button','tray'],['unified-extensions-button','cube']]){
    const native=$(id);if(!native||native.querySelector(':scope > .astra-button-symbol'))continue;
    const vector=icon(path);vector.classList.add('astra-button-symbol');
    vector.setAttribute('aria-hidden','true');native.append(vector)
   }
  }
  mountSymbols();
  window.addEventListener('aftercustomization',mountSymbols);
  window.gBrowserInit?.delayedStartupPromise?.then(()=>{if(!window.closed)mountSymbols()});
  $('nav-bar').setAttribute('astra-deck','');
 }
 function tray(page){
  if(!layer.hidden&&which===page&&card.classList.contains('a-tray')&&!layer.classList.contains('closing'))return close();
  open(page,true)
 }
 function trayFrame(page){
  const button=$(page==='downloads'?'downloads-button':'unified-extensions-button');
  const r=button?.getBoundingClientRect();
  if(r?.width){
   card.style.setProperty('--anchor-y',Math.max(4,r.bottom+10)+'px');
   card.style.setProperty('--anchor-x',Math.max(10,Math.min(innerWidth-430,innerWidth-r.right-62))+'px')
  }
  const header=card.querySelector('.a-head');
  const more=btn('a-icon','',()=>open(page));more.title='Открыть в Astra Control';more.setAttribute('aria-label',more.title);
  more.append(icon('expand'));header.firstChild.replaceWith(icon(page==='downloads'?'tray':'cube'));
  header.lastChild.before(more);
  card.setAttribute('aria-label',header.querySelector('strong').textContent);
  button?.setAttribute('astra-open','true')
 }
 function actionButton(k,label,fn){
  const item=btn('a-mini','',async e=>{
   e.stopPropagation();
   try{await fn(item)}catch(e){if(!body.isConnected||layer.hidden)return;let p=body.querySelector('.a-error');if(!p){p=el('p','a-error');body.prepend(p)}p.textContent='Действие недоступно. Проверьте файл или разрешения.'}
  });
  item.title=label;item.setAttribute('aria-label',label);item.append(icon(k));return item
 }
 function entry(label,desc,k,action){
  let r=el('div','a-entry a-file'),main=btn('a-file-main','',action),col=el('div','a-name'),glyph=el('div','a-tile');
  glyph.append(icon(k));main.title=label;col.append(el('strong','',label),el('small','',desc));
  main.append(glyph,col);r.append(main);return r
 }
 function prettyBytes(n){
  if(n<1024)return n+' Б';
  const unit=Math.min(3,Math.floor(Math.log(n)/Math.log(1024)));
  return (n/1024**unit).toLocaleString('ru-RU',{maximumFractionDigits:1})+' '+['Б','КБ','МБ','ГБ'][unit]
 }
 function filesView(list,live){
  const {Downloads}=ChromeUtils.importESModule('resource://gre/modules/Downloads.sys.mjs');
  const tabs=el('div','a-filters'),count=el('span','a-count'),query=el('input','a-field');
  query.placeholder='Поиск по имени файла';query.type='search';
  let done=false,src,view,timer,filter=0,sequence=0;
  const showEmpty=msg=>{const box=el('div','a-empty');box.append(icon('tray'),el('p','',msg));list.replaceChildren(box)};
  for(const [i,name] of ['Все','В процессе','Готовые'].entries()){
   const tab=btn(i?'':'active',name,()=>{filter=i;for(const b of tabs.children)b.classList.toggle('active',b===tab);queue(true)});
   tabs.append(tab)
  }
  tabs.append(count);body.append(tabs);
  if(!card.classList.contains('a-tray'))body.append(query);
  body.append(list);
  const footer=el('div','a-foot'),folder=btn('','',async()=>{
   try{const dir=await Downloads.getPreferredDownloadsDirectory();const f=Cc['@mozilla.org/file/local;1'].createInstance(Ci.nsIFile);f.initWithPath(dir);if(f.isDirectory()){f.launch();close()}}
   catch{folder.lastChild.textContent='Папка недоступна'}
  });
  folder.append(icon('folder'),el('span','','Папка загрузок'));footer.append(folder);
  if(card.classList.contains('a-tray'))footer.append(btn('','Все загрузки',()=>open('downloads')));
  body.append(footer);
  releaseView=()=>{done=true;clearTimeout(timer);if(src&&view)src.removeView(view)};
  async function render(){
   const n=++sequence,files=await src.getAll();
   if(done||!live()||n!==sequence)return;
   const selected=files.filter(f=>(!filter||(filter===1?!f.stopped||f.hasPartialData:f.succeeded))&&PathUtils.filename(f.target.path).toLowerCase().includes(query.value.toLowerCase()));
   count.textContent=String(selected.length);
   if(!selected.length){showEmpty(filter===1?'Сейчас ничего не скачивается':filter||query.value?'Файлы не найдены':'Здесь появятся ваши загрузки');return}
   const fragment=document.createDocumentFragment();
   for(const f of selected.slice(card.classList.contains('a-tray')?-6:0).reverse()){
    const name=PathUtils.filename(f.target.path),blocked=f.error?.becauseBlocked;
    const state=f.succeeded?'Готово':blocked?'Заблокировано':f.error?'Ошибка':f.canceled?(f.hasPartialData?'Приостановлено':'Отменено'):f.hasProgress?f.progress+'%':'Загрузка';
    const info=state+'   ·   '+prettyBytes(f.currentBytes||f.target.size||0)+(!f.stopped&&f.totalBytes?' из '+prettyBytes(f.totalBytes):'');
    async function reveal(){try{await f.showContainingDirectory();close()}catch{r.querySelector('small').textContent='Файл перемещён или удалён'}}
    async function launch(){
     if(blocked){openTab('about:downloads');return}
     if(!f.succeeded)return;
     try{await f.refresh();if(!f.target.exists)throw Error();await f.launch();close()}catch{if(r.isConnected)r.querySelector('small').textContent='Не удалось открыть файл'}
    }
    const r=entry(name,info,f.succeeded?'check':'tray',launch);
    r.querySelector('button').title=blocked?'Проверить предупреждение':f.succeeded?'Открыть · '+name:name;
    if(f.succeeded)r.append(actionButton('folder','Показать в папке',reveal));
    else if(blocked)r.append(actionButton('shield','Посмотреть предупреждение',launch));
    else{
     if(!f.stopped){
      const bar=el('div','a-meter'),fill=el('div');fill.style.width=f.hasProgress?f.progress+'%':'28%';bar.append(fill);r.append(bar);
      if(f.tryToKeepPartialData)r.append(actionButton('pause','Приостановить',()=>f.cancel()))
     }else r.append(actionButton(f.hasPartialData?'play':'reset',f.hasPartialData?'Продолжить':'Повторить',()=>{f.start().catch(()=>{});queue()}));
     if(!f.stopped||f.hasPartialData)r.append(actionButton('stop','Отменить загрузку',async()=>{await f.cancel();await f.removePartialData();queue()}))
    }
    fragment.append(r)
   }
   list.replaceChildren(fragment)
  }
  function queue(immediate=false){if(done||!src)return;if(timer&&!immediate)return;clearTimeout(timer);timer=setTimeout(()=>{timer=0;render().catch(()=>showEmpty('Не удалось обновить список.'))},immediate===true?0:280)}
  query.oninput=()=>queue(true);
  Downloads.getList(priv?Downloads.PRIVATE:Downloads.PUBLIC).then(async l=>{
   if(done)return;
   src=l;view={onDownloadAdded:()=>queue(),onDownloadChanged:()=>queue(),onDownloadRemoved:()=>queue()};
   await src.addView(view);if(!done)await render()
  }).catch(()=>showEmpty('Список загрузок временно недоступен.'))
 }
 function extensionsView(list,live){
  const quick=card.classList.contains('a-tray');
  const find=el('input','a-field');find.type='search';find.placeholder='Найти расширение';
  body.append(find,list);
  const foot=el('div','a-foot'),add=btn('','',()=>open('store'));add.append(icon('plus'),el('span','','Добавить'));
  foot.append(add,btn('','Каталог',()=>openTab('https://addons.mozilla.org/ru/firefox/extensions/')));
  body.append(foot);
  if(!quick)row('settings','Разрешения и обновления','',()=>openTab('about:addons'));
  let seq=0;
  async function render(){
   let n=++seq;
   const found=await addons.getAddonsByTypes(['extension']);
   if(n!==seq||!live())return;
   const items=found.filter(a=>(!a.hidden||a.id===addonsID)&&a.name.toLowerCase().includes(find.value.toLowerCase()));
   list.replaceChildren();
   if(!items.length)list.append(el('p','','Нет подходящих расширений.'));
   for(const a of items){
    const builtin=a.id===addonsID,policy=WebExtensionPolicy.getByID(a.id);
    const action=policy&&(!priv||policy.privateBrowsingAllowed)&&gUnifiedExtensions.browserActionFor(policy);
    const widget=action?.widget,pinned=widget?.areaType===CustomizableUI.TYPE_TOOLBAR;
    const details=()=>{if(builtin){open('clips');return}close();BrowserAddonUI.manageAddon(a.id,'unifiedExtensions')};
    const run=()=>{
     if(!action||!a.isActive)return details();
     close();action.triggerAction(window)
    };
    const r=entry(a.name,(a.isActive?'Включено':'Выключено')+'  ·  '+a.version,builtin?'clips':'cube',run);
    if(a.iconURL&&/^(?:moz-extension|resource|chrome):/.test(a.iconURL)){
     const img=el('img');img.alt='';img.onload=()=>r.querySelector('.a-tile')?.replaceChildren(img);img.src=a.iconURL
    }
    if(widget?.id)r.append(actionButton('pin',pinned?'Открепить от панели':'Закрепить на панели',async()=>{gUnifiedExtensions.pinToToolbar(widget.id,!pinned);await render()}));
    if(widget?.id&&pinned)r.lastChild.classList.add('selected');
    if(!builtin&&(a.permissions&(a.userDisabled?addons.PERM_CAN_ENABLE:addons.PERM_CAN_DISABLE))){
      const button=actionButton(a.userDisabled?'play':'pause',a.userDisabled?'Включить':'Выключить',async()=>{if(a.userDisabled)await a.enable();else await a.disable();await render()});r.append(button)
    }
    r.append(actionButton('settings',builtin?'Об Astra Clips':'Управление расширением',details));
    list.append(r)
   }
  }
  find.oninput=()=>render();render().catch(()=>list.replaceChildren(el('p','','Не удалось получить список расширений.')))
 }
