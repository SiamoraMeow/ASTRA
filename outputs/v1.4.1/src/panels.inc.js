 const library=['bookmarks','history','downloads','extensions'];
 const panels=[
  ['settings','settings','Основные'],['looks','space','Внешний вид'],['night','moon','Тема сайтов'],
  ['shield','shield','Защита'],['compat','line','Совместимость'],['transfer','transfer','Импорт данных'],['discord','chat','Статус Discord'],
  ['bookmarks','bookmark','Закладки'],['history','history','История'],['downloads','download','Загрузки'],
  ['extensions','extension','Расширения'],['store','plus','Chrome Web Store'],['about','info','Об ASTRA']
 ];
 let releaseView;
 function leavePanel(){releaseView?.();releaseView=null;for(const b of document.querySelectorAll('[astra-open]'))b.removeAttribute('astra-open')}
 function decorate(page){
  const expanded=!card.classList.contains('a-tray')&&panels.some(p=>p[0]===page);
  card.classList.toggle('a-wide',expanded);
  layer.dataset.view=page;
  if(!expanded)return;
  const rail=el('nav','a-rail'),brand=el('img');
  brand.src='chrome://browser/content/astra/astra.svg';brand.alt='ASTRA';rail.append(brand);
  for(const [id,k,name] of panels){
   if(id==='bookmarks'||id==='about')rail.append(el('div','a-divider'));
   const item=btn(id===page?'a-nav active':'a-nav','',()=>open(id));
   item.append(icon(k),el('span','',name));
   item.title=name;item.setAttribute('aria-label',name);item.setAttribute('aria-current',id===page?'page':'false');rail.append(item);
   if(id===page)item.tabIndex=-1
  }
  card.prepend(rail);
  const selected=rail.querySelector('.active');
  if(selected.offsetTop>rail.clientHeight)rail.scrollTop=selected.offsetTop-rail.clientHeight*.65;
 }
 function listItem(label,desc,k,action){
  let r=btn('a-entry','',action),col=el('div');
  col.append(el('strong','',label),el('small','',desc));
  r.append(icon(k),col,icon('line'));return r
 }
 function libraryPanel(page){
  const list=el('div','a-results'),query=el('input','a-field');
  query.placeholder='Поиск по названию или адресу';query.type='search';
  const empty=msg=>list.replaceChildren(el('p','',msg));
  const live=()=>list.isConnected&&which===page&&!layer.hidden;
  if(page==='history'||page==='bookmarks'){
   const marks=page==='bookmarks';
   if(priv&&!marks){body.append(el('p','','В этом окне история не сохраняется.'));return}
   if(marks)row('plus','Добавить эту страницу','Ctrl + D',()=>{close();PlacesCommandHook.bookmarkPage()});
   row('settings',marks?'Управление папками':'Управление историей','',()=>{close();PlacesCommandHook.showPlacesOrganizer(marks?'AllBookmarks':'History')});
   body.append(query,list);
   let seq=0,timer;
   async function search(){
    const n=++seq,q=query.value.trim();
    try{
     const {PlacesUtils}=ChromeUtils.importESModule("resource://gre/modules/PlacesUtils.sys.mjs");
     const db=await PlacesUtils.promiseDBConnection();
     const sql=marks?"SELECT COALESCE(NULLIF(b.title,''),p.title,p.url),p.url,b.dateAdded FROM moz_bookmarks b JOIN moz_places p ON b.fk=p.id WHERE b.type=1":"SELECT COALESCE(p.title,p.url),p.url,p.last_visit_date FROM moz_places p WHERE p.hidden=0 AND p.last_visit_date IS NOT NULL";
     const result=await db.executeCached(sql+" AND (p.url LIKE :tls OR p.url LIKE :plain) AND (p.url LIKE :q OR "+(marks?"COALESCE(b.title,p.title)":"p.title")+" LIKE :q) ORDER BY 3 DESC LIMIT 150",{q:'%'+q+'%',tls:'https://%',plain:'http://%'});
     if(!live()||n!==seq)return;
     if(!result.length){empty(q?'Совпадений нет.':marks?'Здесь появятся сохранённые сайты.':'Здесь появятся посещённые сайты.');return}
     list.replaceChildren();
     for(const entry of result){
      let [name,href,time]=[0,1,2].map(i=>entry.getResultByIndex(i));
      const date=new Date(time/1000).toLocaleDateString('ru-RU',{day:'numeric',month:'short'});
      list.append(listItem(name||href,date+'   ·   '+href,marks?'bookmark':'history',()=>{close();openWebLinkIn(href,'tab')}))
     }
    }catch(e){if(live())empty('Список временно недоступен.');/* QA_START */dump(String(e)+' '+e.stack+'\n');/* QA_END */}
   }
   query.oninput=()=>{clearTimeout(timer);timer=setTimeout(search,150)};
   releaseView=()=>{clearTimeout(timer);seq++};
   search();return
  }
  if(page==='extensions')return extensionsView(list,live);
  filesView(list,live)
 }
 function menus(){
  const intercept=(e,page)=>{e.preventDefault();e.stopImmediatePropagation();open(page)};
  window.addEventListener('keydown',e=>{
   if(!e.ctrlKey||e.altKey||e.metaKey)return;
   const page=e.shiftKey?(e.code==='KeyA'?'extensions':''):({KeyB:'bookmarks',KeyH:'history',KeyJ:'downloads'})[e.code];
   if(page){e.preventDefault();e.stopImmediatePropagation();if(library.includes(page)&&!['history','bookmarks'].includes(page))tray(page);else open(page)}
  },true);
  const routes={menu_preferences:'settings',menu_settings:'settings',menu_openAddons:'extensions',menu_openDownloads:'downloads',aboutName:'about',menu_openFirefoxView:'history'};
  window.addEventListener('command',e=>{
   const page=routes[e.target.id];if(page){e.preventDefault();e.stopImmediatePropagation();if(library.includes(page)&&!['history','bookmarks'].includes(page))tray(page);else open(page)}
  },true);
  window.addEventListener('popupshowing',e=>{
   const menu=e.target;
   if(menu.id==='appMenu-popup'){e.preventDefault();setTimeout(()=>open(),0);return}
   if(!['tabContextMenu','contentAreaContextMenu','toolbar-context-menu'].includes(menu.id)||menu.querySelector('.a-context'))return;
   const action=(label,page)=>{
    const item=document.createXULElement('menuitem');
    item.setAttribute('label',label);item.classList.add('a-context');
    item.addEventListener('command',()=>setTimeout(()=>open(page),0));menu.append(item)
   };
   menu.append(document.createXULElement('menuseparator'));
   if(menu.id==='contentAreaContextMenu'){action('Тема сайта','night');action('Astra Notes','notes')}
   else if(menu.id==='tabContextMenu'){action('Astra Space','spaces');action('Закладки','bookmarks')}
   else{action('Оформление ASTRA','looks');action('Astra Control','main')}
  },true);
  window.addEventListener('unload',leavePanel,{once:true})
 }
