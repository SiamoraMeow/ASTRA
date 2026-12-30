 const runtime=ChromeUtils.importESModule("resource:///modules/AstraRuntime.sys.mjs");
 const importer=()=>ChromeUtils.importESModule("resource:///modules/AstraImport.sys.mjs");
 const mapping=__ASTRA_MAP__;
 function mapped(s){
  const m=s.match(/^https:\/\/(?:chromewebstore\.google\.com\/detail\/|chrome\.google\.com\/webstore\/detail\/)(?:[^/?#]+\/)?([a-p]{32})(?:\/|[?#]|$)/i);
  return m&&m[1]
 }
 function installFromStore(){
  const key=mapped(gBrowser.currentURI.spec);if(!key)return;
  open('store');
  if(mapping[key])body.querySelector('.matched.a-row')?.click()
 }
 function chromeStore(){
  const url=gBrowser.currentURI.spec,id=mapped(url);
  const a=el('input','a-field');a.placeholder='Ссылка Chrome Web Store или название';if(id)a.value=url;body.append(a);
  const results=el('div');body.append(results);
  let gen=0,timer;
  function add(k,title,tag,fn){
   const b=row(k,title,tag,fn);b.classList.add('matched');results.append(b);return b
  }
  function show(slug,name,guid,author){
   const p=el('p','matched',author?name+'   ·   '+author:'Совместимая версия · '+name);results.append(p);
   const button=add('download','Установить в ASTRA',author?'Выбрать':'',async e=>{
    const tab=gBrowser.selectedBrowser,href=tab.currentURI.spec,serial=gen;
    const valid=()=>serial===gen&&which==='store'&&!layer.hidden&&!layer.classList.contains('closing')&&tab===gBrowser.selectedBrowser&&tab.currentURI.spec===href&&button.isConnected;
    button.disabled=true;p.textContent='Проверяем пакет '+name+'…';
    try{
     if(await addons.getAddonByID(guid)){p.textContent='Уже установлено · '+name;return}
     const res=await fetch('https://addons.mozilla.org/api/v5/addons/addon/'+encodeURIComponent(guid)+'/',{credentials:'omit'});
     if(!res.ok)throw Error('catalog');
     const meta=await res.json(),f=meta.current_version.file;
     if(meta.guid.toLowerCase()!==guid.toLowerCase()||meta.type!=='extension'||!/^https:\/\/addons\.mozilla\.org\/(?:firefox\/)?downloads\//.test(f.url)||!/^sha256:[0-9a-f]{64}$/i.test(f.hash))throw Error('metadata');
     if(!valid())return;
     const ins=await addons.getInstallForURL(f.url,{hash:f.hash,telemetryInfo:{source:'amo'}});
     if(!valid())return;
     close();addons.installAddonFromAOM(tab,Services.io.newURI(f.url),ins)
    }catch(error){/* QA_START */dump(String(error)+' '+error.stack+'\n');/* QA_END */p.textContent='Не удалось получить пакет. Откройте страницу расширения и проверьте его доступность.'}
    finally{button.disabled=false}
   });
   add('info','Страница расширения','↗',()=>openTab('https://addons.mozilla.org/ru/firefox/addon/'+encodeURIComponent(slug)+'/'))
  }
  const match=async()=>{
   clearTimeout(timer);
   const serial=++gen,s=a.value.trim(),key=mapped(s);
   results.replaceChildren();
   if(!s)return;
   if(mapping[key]){show(...mapping[key]);return}
   let q=key?s.match(/detail\/([^/]+)\//)?.[1]?.replaceAll('-',' '):s;
   if(key&&mapped(gBrowser.currentURI.spec)===key)q=gBrowser.selectedBrowser.contentTitle?.replace(/\s*[-–·|]\s*(Chrome Web Store|Интернет-магазин Chrome).*$/i,'')||q;
   try{q=decodeURIComponent(q||'')}catch{}
   if(!q||q.length<2||/^https?:/i.test(q)){results.append(el('p','matched','Введите название расширения для поиска.'));return}
   const status=el('p','matched','Ищу в каталоге расширений…');results.append(status);
   timer=setTimeout(async()=>{
    try{
     const res=await fetch('https://addons.mozilla.org/api/v5/addons/search/?type=extension&app=firefox&sort=relevance&page_size=5&q='+encodeURIComponent(q.slice(0,100)),{credentials:'omit'});
     if(!res.ok)throw Error();
     const found=(await res.json()).results;
     if(!status.isConnected||gen!==serial)return;
     status.textContent=found.length?'Похожие расширения. Сверьте название, автора и разрешения перед установкой.':'Подходящих расширений в каталоге нет.';
     for(const m of found)if(m.guid&&m.slug)show(m.slug,m.name.ru||m.name['en-US']||m.slug,m.guid,m.authors?.[0]?.name||'Автор не указан')
    }catch{status.textContent='Каталог сейчас недоступен. Попробуйте открыть его в новой вкладке.'}
   },450)
  };
  a.oninput=match;match();
  row('line','Открыть Chrome Web Store','↗',()=>openTab('https://chromewebstore.google.com/'));
  row('extension','Каталог расширений','↗',()=>openTab('https://addons.mozilla.org/ru/firefox/extensions/'));
  row('settings','Мои расширения','',()=>open('extensions'));
  body.append(el('p','','В магазине нажмите «Скачать в ASTRA». Для известного расширения откроется запрос разрешений. Если точной пары нет, выберите вариант из каталога. Поддерживаются подписанные пакеты для Gecko.'))
 }

 function importPanel(){
  if(priv){body.append(el('p','','Для импорта откройте обычное окно.'));return}
  let info=el('p','','Поиск профилей…');body.append(info);
  importer().profiles().then(list=>{
   if(!info.isConnected)return;
   if(!list.length){info.textContent='Подходящие профили не найдены.';return}
   info.textContent='Источник читается без изменений. Закладки появятся в папке «Импорт». История переносится по последнему посещению каждого адреса.';
   section('Исходный профиль');let pick=el('select','a-field');for(let s of list)pick.append(el('option','',s.name));body.append(pick);
   let check=(s,d)=>{let line=el('label','a-check',s),i=el('input');i.type='checkbox';i.checked=d;line.prepend(i);body.append(line);return i};
   const marks=check('Закладки и папки',true),visits=check('История страниц',false);
   let status=el('p');
   const start=row('download','Импортировать выбранное','',async()=>{
    if(!marks.checked&&!visits.checked){status.textContent='Выберите данные для импорта.';return}
    start.disabled=pick.disabled=marks.disabled=visits.disabled=true;
    status.textContent='Читаем профиль…';
    try{
     let r=await importer().importPlaces(list[pick.selectedIndex],marks.checked,visits.checked,s=>status.textContent=s);
     status.textContent='Готово. Закладок — '+r.bookmarks+', адресов — '+r.history+', пропущено повторов — '+r.skipped+'.';
    }catch(e){status.textContent='Импорт прерван. Закройте исходный браузер и повторите. Уже добавленные записи сохранятся.'}
    finally{start.disabled=pick.disabled=marks.disabled=visits.disabled=false}
   });
   body.append(status);row('history','Показать закладки','Ctrl + B',()=>{close();SidebarController.toggle('viewBookmarksSidebar')});
   row('user','Пароли · импорт из файла','',()=>openTab('about:logins'));
   body.append(el('p','','Cookies, активные сеансы, пароли и расширения не копируются автоматически.'))
  }).catch(()=>info.textContent='Не удалось прочитать список профилей.')
 }
 function discord(){
  const field=(name,id,limit,placeholder='')=>{
   const label=el('label','a-sub',name),input=el('input','a-field');
   input.placeholder=placeholder;input.value=text('discord'+id);input.maxLength=limit;label.append(input);body.append(label);
   return input
  };
  const enabled=b('astra.discord'),status=el('p','',runtime.presenceRunning()?'Модуль запущен. Для показа статуса нужен настольный Discord.':'Статус выключен.');
  body.append(status);
  const id=field('Application ID','Id',20);id.inputMode='numeric';
  const details=field('Первая строка','Details',60,'Оставьте пустой, чтобы показывать только имя приложения');
  const state=field('Вторая строка','State',60,'Например, «В сети»');
  function option(label,key){
   const l=el('label','a-check',label),i=el('input');i.type='checkbox';i.checked=b('astra.discord'+key);
   l.prepend(i);body.append(l);return i
  }
  const time=option('Показывать время с начала сеанса','Time');
  const preview=el('p');body.append(preview);
  const updatePreview=()=>preview.textContent=['Имя приложения из Discord',details.value.trim(),state.value.trim(),time.checked?'00:00':''].filter(Boolean).join('   ·   ');
  details.oninput=state.oninput=time.onchange=updatePreview;updatePreview();
  row('chat',enabled?'Сохранить настройки':'Сохранить и включить','',()=>{
   const v=id.value.trim();
   if(!/^[1-9]\d{16,19}$/.test(v)||BigInt(v)>18446744073709551615n){status.textContent='Нужен цифровой ID, от 17 до 20 цифр.';return}
   for(let field of [details,state]){
    const len=new TextEncoder().encode(field.value.trim()).length;
    if(len===1||len>128){status.textContent='Для каждой строки нужно от 2 до 128 байт. Можно оставить её пустой.';return}
   }
   put('discordId',v);put('discordDetails',details.value.trim());put('discordState',state.value.trim());
   prefs.setBoolPref('astra.discordTime',time.checked);prefs.setBoolPref('astra.discord',true);
   runtime.updatePresence();open('discord')
  });
  row('user','Только имя приложения','',()=>{details.value=state.value='';time.checked=false;updatePreview();status.textContent='Сохраните изменения для применения.'});
  if(enabled)row('line','Выключить статус','',()=>{prefs.setBoolPref('astra.discord',false);open('discord')});
  body.append(el('p','','Строки статуса будут видны в Discord. Адреса и заголовки вкладок не передаются. Модуль останавливается, если остались только приватные окна.'));
  row('info','Discord Developer Portal','↗',()=>openTab('https://discord.com/developers/applications'))
 }

 function appearance(){
  section('Палитра панелей');
  const swatches=el('div','a-swatches');
  for(const [key,name,tone] of [['black','Ночь','#1c1e26'],['blue','Луна','#263e69'],['rose','Сакура','#743953'],['oled','OLED','#000000'],['sage','Шалфей','#275045'],['dusk','Сумерки','#4a3465']]){
   const s=btn(text('tone','black')===key?'picked':'',name,()=>{put('tone',key);apply();open('looks')});
   s.style.backgroundColor=tone;swatches.append(s)
  }
  body.append(swatches);
  let label=el('label','a-check','Акцент интерфейса'),color=el('input');color.type='color';color.value=text('accent','#dde4ff');color.oninput=()=>{put('accent',color.value);apply()};label.append(color);body.append(label);
  choice('Скругления','corner',{sharp:'Строгие',soft:'Мягкие',round:'Круглые'},'soft');
  choice('Плотность стекла','glass',{low:'Лёгкое',mid:'Матовое',solid:'Плотное'},'mid');
  choice('Расположение меню','side',{left:'Слева',right:'Справа'},'right');
  choice('Размер текста','font',{small:'Малый',normal:'Обычный',large:'Крупный'},'normal');
  toggle('Кнопка «Домой»','astra.homeButton',true,null,'home');
  toggle('Кнопка заметок','astra.noteButton',true,null,'note');
  row('history','Вернуть оформление','',()=>{for(const k of ['tone','corner','side','font','glass','accent','homeButton','noteButton'])prefs.clearUserPref('astra.'+k);apply();open('looks')})
 }
 function night(){
  section('Цветовая схема сайтов');
  for(let [v,s] of [['all','Авто · сначала тема сайта'],['site','Только тёмная тема сайта'],['light','Светлая тема сайта'],['system','Как в системе']]){
   const yes=text('night','all')===v;let r=row('moon',s,yes?'Выбрано':'',()=>{put('night',v);open('night')});r.classList.toggle('on',yes)
  }
  body.append(el('p','','В режиме «Авто» ASTRA сначала запрашивает тёмную тему сайта. Если страница остаётся светлой, браузер затемняет её сам. При появлении тёмной темы фильтр отключается.'));
 }
 function configure(){
  for(const name of ['corner','side','font','glass'])root.setAttribute('astra-'+name,text(name,''));
  root.style.setProperty('--a-accent',text('accent','#dde4ff'));
  root.toggleAttribute('astra-hide-notes',!b('astra.noteButton',true));root.toggleAttribute('astra-hide-home',!b('astra.homeButton',true))
 }
 function extensionButton(nav){
  const button=btn('a-tool','Скачать в ASTRA',installFromStore);button.id='a-store';button.hidden=true;nav.insertBefore(button,$('a-menu'));
  const progress={onLocationChange(){button.hidden=!mapped(gBrowser.currentURI.spec)}};
  gBrowser.addProgressListener(progress);progress.onLocationChange();
  window.addEventListener('unload',()=>gBrowser.removeProgressListener(progress),{once:true})
 }
