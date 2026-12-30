// Test-only browser chrome. Compiled exclusively into work/QA.
window.addEventListener("load",()=>setTimeout(async()=>{
 const dir=Services.dirsvc.get("ProfD",Ci.nsIFile).path;
 const report=[];
 async function snap(name){
  let canvas=document.createElementNS('http://www.w3.org/1999/xhtml','canvas');
  canvas.width=innerWidth;canvas.height=innerHeight;
  let bmp=await window.browsingContext.currentWindowGlobal.drawSnapshot(new DOMRect(0,0,innerWidth,innerHeight),1,'rgb(0,0,0)');
  canvas.getContext('2d').drawImage(bmp,0,0);bmp.close();
  let b=await new Promise(r=>canvas.toBlob(r,'image/png'));
  await IOUtils.write(PathUtils.join(dir,name+'.png'),new Uint8Array(await b.arrayBuffer()))
 }
 try{
  report.push([document.title,gBrowser.currentURI.spec,innerWidth,innerHeight,gBrowser.selectedBrowser.remoteType]);
  if(Services.env.exists('ICON_QA')){
    report.push({iconAndGroup:ChromeUtils.importESModule("resource:///modules/AstraRuntime.sys.mjs").brand(window,false)});
    return;
  }
  await snap('home');
  let wait=t=>new Promise(r=>setTimeout(r,t));
  if(Services.env.exists('TOOLBAR141')){
   window.resizeTo(1908,970);await wait(460);
   const by=id=>document.getElementById(id);
   const rect=node=>{let r=node.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};
   const mark=by('a-mark').querySelector('img');
   let icons=['downloads-button','unified-extensions-button'].map(id=>by(id));
   const state=()=>({
    word:mark.src,logo:rect(mark),button:rect(by('a-mark')),workspace:!!by('a-workspace'),menu:by('a-menu').textContent,
    icons:icons.map(n=>[n.id,n.querySelectorAll('.astra-button-symbol').length,rect(n.querySelector('.astra-button-symbol')),getComputedStyle(n.querySelector('.astra-button-symbol')).opacity]),
    offer:!!by('a-default-offer'),ready:!!window.AstraControl
   });
   const first=!!by('a-default-offer');
   report.push(state());await snap(first?'prompt':'restart');
   by('a-default-later')?.click();await wait(300);await snap('toolbar');
   if(first){
    for(const n of icons)n.querySelector('.astra-button-symbol').remove();
    const old=by('downloads-indicator-anchor')||by('downloads-button').querySelector('.toolbarbutton-icon');
    report.push(['fallback',getComputedStyle(old).opacity,getComputedStyle(by('unified-extensions-button').querySelector('.toolbarbutton-icon')).opacity]);
    await snap('fallback');window.dispatchEvent(new CustomEvent('aftercustomization'));window.dispatchEvent(new CustomEvent('aftercustomization'));
    await wait(300);report.push(state());
    AstraControl.open('settings');await wait(420);await snap('default-settings');
    report.push(['settings',by('astra-layer').textContent.includes('Выбрать в Windows')]);AstraControl.close();
    for(const density of ['normal','large','small']){
     Services.prefs.setStringPref('astra.density',density);await wait(250);report.push(state());
    }
   }
   await IOUtils.writeUTF8(PathUtils.join(dir,first?'first.json':'restart.json'),JSON.stringify(report,null,2));return;
  }
  if(window.AstraControl){
    if(Services.env.exists('LAYOUT14')){
     const prefs=Services.prefs;
     prefs.setStringPref('astra.night','system');
     const host='www.google.com';
     const views=[['home','https://www.google.com/?hl=ru'],['video','https://www.google.com/search?q=sd&hl=ru&tbm=vid']];
     try{
      for(const version of ['new','old']){
       if(version==='old')prefs.setStringPref('astra.siteAgentsV2',JSON.stringify({[host]:navigator.userAgent.replace('Firefox/162.0','Astra/162.0.2')}));
       else prefs.clearUserPref('astra.siteAgentsV2');
       for(const [key,url] of views){
        const t=gBrowser.addTrustedTab(url);gBrowser.selectedTab=t;
        for(let i=0;i<100;i++){await wait(150);if(i>10&&!t.hasAttribute('busy'))break}
        await wait(1800);
        const page=t.linkedBrowser.currentURI;
        report.push([version,key,t.label,page.prePath,page.filePath]);
        await snap('google-'+version+'-'+key);
        gBrowser.removeTab(t);
        if(page.filePath.startsWith('/sorry'))return;
       }
      }
     }finally{prefs.clearUserPref('astra.siteAgentsV2');prefs.clearUserPref('astra.night')}
     return
    }
    if(Services.env.exists('WEB14')){
      Services.prefs.setStringPref('astra.siteAgents',JSON.stringify({'127.0.0.1':'chrome','github.com':'edge'}));
      const http=Cc['@mozilla.org/network/protocol;1?name=http'].getService(Ci.nsIHttpProtocolHandler);
      report.push([Services.appinfo.name,http.userAgent,navigator.userAgent,!!WebExtensionPolicy.getByID('webcompat@mozilla.org')]);
      for(const [key,url] of [['identity','http://127.0.0.1:39157/identity'],['github','https://github.com/login'],['repo','https://github.com/github/gitignore']]){
       const t=gBrowser.addTrustedTab(url);gBrowser.selectedTab=t;
       for(let i=0;i<120;i++){await wait(150);if(key==='identity'?t.label.startsWith('Result '):i>10&&!t.hasAttribute('busy'))break}
       await wait(1800);report.push([key,t.label,t.linkedBrowser.currentURI.spec,t.linkedBrowser.browsingContext.currentWindowGlobal?.documentURI.spec]);await snap(key);if(key==='identity')gBrowser.removeTab(t);
      }
      AstraControl.open('compat');await wait(700);
      report.push(document.querySelector('.a-site-report')?.textContent);await snap('compat-github');
      Services.prefs.clearUserPref('astra.siteAgents');
      await IOUtils.writeUTF8(PathUtils.join(dir,'web.json'),JSON.stringify(report,null,2));return
    }
    if(Services.env.exists('DECK14')){
     const layer=document.getElementById('astra-layer');
     const node=id=>document.getElementById(id);
     const inspect=page=>{
       const tray=layer.querySelector('.a-tray');
       report.push([page,layer.dataset.view,!!tray,!layer.hidden,layer.querySelectorAll('.a-entry').length,layer.querySelector('.a-error')?.textContent||'',node('downloadsPanel')?.state,node('unified-extensions-panel')?.state]);
     };
     Services.prefs.setIntPref('browser.download.folderList',2);
     Services.prefs.setStringPref('browser.download.dir',dir);
     let sample=gBrowser.addTrustedTab('http://127.0.0.1:39157/watch');
     gBrowser.selectedTab=sample;
     for(let i=0;i<100&&!sample.label.startsWith('QA:');i++)await wait(150);
     report.push(sample.label);
     const t=gBrowser.addTrustedTab('about:newtab');gBrowser.selectedTab=t;
     await wait(1800);gBrowser.selectedBrowser.focus();await wait(400);
     await snap('deck');
     for(const [id,page] of [['downloads-button','downloads'],['unified-extensions-button','extensions']]){
      const target=node(id);
      const rect=target.getBoundingClientRect();
      report.push([id,rect.width,rect.height]);
      for(const type of ['mousedown','mouseup','click'])target.dispatchEvent(new MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientX:rect.x+rect.width/2,clientY:rect.y+rect.height/2,view:window}));
      await wait(750);inspect(page);await snap('fly-'+page);
      AstraControl.close();await wait(300)
     }
     DownloadsPanel.showPanel(false);await wait(350);report.push(['auto',layer.hidden,node('downloadsPanel')?.state]);
     for(const [id,page] of [['Tools:Downloads','downloads'],['Tools:Addons','extensions']]){
       node(id).doCommand();await wait(500);inspect(page);AstraControl.close();await wait(320)
     }
     gBrowser.selectedTab=sample;await wait(400);await snap('address');
     AstraControl.open('compat');node('a-video-check')?.click();await wait(2800);report.push(node('a-capability')?.textContent);node('a-capability')?.scrollIntoView({block:'end'});await wait(400);await snap('support');
     const t2=gBrowser.addTrustedTab('http://127.0.0.1:39157/nested');gBrowser.selectedTab=t2;
     for(let i=0;i<60&&!t2.label.startsWith('Nested');i++)await wait(100);
     for(const label of ['Приостановить фильтр','Включить фильтр','Google Chrome','Обычный режим']){
      AstraControl.open('compat');await wait(250);
      const item=Array.from(layer.querySelectorAll('.a-row')).find(row=>row.textContent.startsWith(label));item.click();
      await wait(600);
      for(let i=0;i<80&&(!t2.label.startsWith('Nested')||t2.hasAttribute('busy'));i++)await wait(100);
      report.push([label,t2.label,layer.hidden])
     }
     Services.prefs.clearUserPref('astra.siteAgentsV2');
     await IOUtils.writeUTF8(PathUtils.join(dir,'deck.json'),JSON.stringify(report));
     return
    }
    if(Services.env.exists('CODEC14')){
     const t=gBrowser.addTrustedTab('http://127.0.0.1:39157/codec');gBrowser.selectedTab=t;
     for(let i=0;i<130&&!t.label.startsWith('Probe');i++)await wait(120);
     report.push(t.label);
     for(const p of ['media.hevc.enabled','media.wmf.enabled','media.hardware-video-decoding.enabled','layers.acceleration.disabled','media.wmf.dxva.enabled'])report.push([p,Services.prefs.getBoolPref(p,false)]);
     report.push(Services.appinfo.isHeadless);
     return
    }
    if(Services.env.exists('MEDIA_QA')){
     Services.prefs.setIntPref('browser.download.folderList',2);
     Services.prefs.setStringPref('browser.download.dir',dir);
     Services.prefs.setStringPref('astra.siteAgentsV2',JSON.stringify({'127.0.0.1':'chrome'}));
     for(let url of ['agent','watch']){
      const t=gBrowser.addTrustedTab('http://127.0.0.1:39157/'+url);gBrowser.selectedTab=t;
      for(let i=0;i<75&&!/^(UA |QA: )/.test(t.label);i++)await wait(180);
      report.push(t.label)
     }
     try{
      const policy=WebExtensionPolicy.getByID('clips@astra.local');
      const action=gUnifiedExtensions.browserActionFor(policy);
      action.triggerAction(window);await wait(850);
      const frame=Array.from(document.querySelectorAll('browser')).find(b=>b.currentURI?.spec?.includes('/popup.html'));
      report.push({popup:!!frame,width:frame?.getBoundingClientRect().width});
      if(frame){
       const w=Math.ceil(frame.getBoundingClientRect().width),h=Math.ceil(frame.getBoundingClientRect().height);
       let c=document.createElementNS('http://www.w3.org/1999/xhtml','canvas');c.width=w;c.height=h;
       let bmp=await frame.browsingContext.currentWindowGlobal.drawSnapshot(new DOMRect(0,0,w,h),1,'rgb(0,0,0)');
       c.getContext('2d').drawImage(bmp,0,0);bmp.close();
       let blob=await new Promise(r=>c.toBlob(r,'image/png'));await IOUtils.write(PathUtils.join(dir,'popup.png'),new Uint8Array(await blob.arrayBuffer()))
      }
     }catch(e){report.push(String(e))}
     const t=gBrowser.addTrustedTab('http://127.0.0.1:39157/watch-stream');gBrowser.selectedTab=t;
     for(let i=0;i<120&&!t.label.startsWith('QA:');i++)await wait(180);
     report.push(t.label);await wait(850);
     await IOUtils.writeUTF8(PathUtils.join(dir,'media.json'),JSON.stringify(report));
     Services.prefs.clearUserPref('astra.siteAgentsV2');return
    }
    if(Services.env.exists('PANEL_QA')){
     for(let page of ['bookmarks','history','extensions']){
      AstraControl.open(page);await wait(600);report.push(document.querySelector('.a-results')?.textContent?.slice(0,100))
     }
     return
    }
    if(!Services.env.exists('FAST_QA')){
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyK',ctrlKey:true,bubbles:true,cancelable:true}));
    report.push('Ctrl+K '+!document.getElementById('astra-layer').hidden);await wait(600);await snap('control');AstraControl.close();
    AstraControl.open('notes');await wait(450);await snap('notes');AstraControl.close();
    AstraControl.open('settings');await wait(450);await snap('settings');AstraControl.close();
    report.push(await AstraControl.test());
    AstraControl.open('about');await wait(500);await snap('about');AstraControl.close();
    for(let hash of ['persist','check']){
     let t=gBrowser.addTrustedTab('about:newtab');t.linkedBrowser.setAttribute('astra-start',hash);gBrowser.selectedTab=t;
     for(let i=0;i<240&&!/^(SAVED|SIZE=)/.test(t.label);i++)await wait(100);report.push(t.label);
     gBrowser.removeTab(gBrowser.selectedTab,{animate:false})
    }
    let tab=gBrowser.addTrustedTab('about:newtab');tab.linkedBrowser.setAttribute('astra-start','themes');gBrowser.selectedTab=tab;
    await wait(1400);await snap('themes');
    Services.prefs.setIntPref('browser.download.folderList',2);
    Services.prefs.setStringPref('browser.download.dir',dir);
    gBrowser.selectedTab=gBrowser.addTrustedTab('http://127.0.0.1:39157/watch');
    for(let i=0;i<175&&!gBrowser.selectedTab.label.startsWith('QA:');i++)await wait(200);
    report.push(gBrowser.selectedTab.label);
    await wait(950);await snap('clips');}
    if(!Services.env.exists('FAST_QA')){
    for(let page of ['looks','discord','store','night']){
     AstraControl.open(page);
     if(page==='store'){
      let input=document.querySelector('#astra-layer input');input.value='https://chromewebstore.google.com/detail/dark-reader/eimadpbcbfnmbkopoojfekhnkhdbieeh';input.dispatchEvent(new Event('input'));
     }
     await wait(500);await snap(page);AstraControl.close();
    }
    const imp=ChromeUtils.importESModule("resource:///modules/AstraImport.sys.mjs");
    const {Sqlite}=ChromeUtils.importESModule('resource://gre/modules/Sqlite.sys.mjs');
    let dbpath=PathUtils.join(dir,'sample.sqlite'),db=await Sqlite.openConnection({path:dbpath});
    let id=Date.now();
    await db.execute("CREATE TABLE IF NOT EXISTS moz_places(id INTEGER PRIMARY KEY,url TEXT,title TEXT,last_visit_date INTEGER,hidden INTEGER,visit_count INTEGER)");
    await db.execute("CREATE TABLE IF NOT EXISTS moz_bookmarks(id INTEGER PRIMARY KEY,parent INTEGER,type INTEGER,title TEXT,fk INTEGER,guid TEXT,position INTEGER)");
    await db.execute("INSERT OR REPLACE INTO moz_places VALUES(1,'https://example.org/"+id+"','Sample',1700000000000000,0,2)");
    await db.execute("INSERT OR REPLACE INTO moz_bookmarks VALUES(1,0,2,'Toolbar',NULL,'toolbar_____',0),(2,1,1,'Sample',1,'unique______',0)");
    await db.close();
    try{
     let profiles=await imp.profiles();report.push({profilesDetected:profiles.length>0});
     let testSource={name:'Sample',path:dbpath};
     report.push(await imp.importPlaces(testSource,true,true));
     report.push(await imp.importPlaces(testSource,true,true))
    }catch(e){report.push(String(e)+' '+e.stack)}
    }
    Services.prefs.setStringPref('astra.night','site');
    gBrowser.selectedTab=gBrowser.addTrustedTab('http://127.0.0.1:39157/light');
    for(let i=0;i<60&&gBrowser.selectedTab.label!=='Контрольная страница';i++)await wait(150);
    await wait(350);await snap('day');
    Services.prefs.setStringPref('astra.night','all');
    await wait(900);await snap('dark');
    try{report.push(await gBrowser.selectedBrowser.browsingContext.currentWindowGlobal.getActor("AstraNight").sendQuery("Inspect"))}catch(e){report.push(String(e))}
    Services.prefs.setStringPref('astra.night','site');
    const inspect=()=>gBrowser.selectedBrowser.browsingContext.currentWindowGlobal.getActor("AstraNight").sendQuery("Inspect");
    Services.prefs.setStringPref('astra.night','all');
    let cases={};
    for(let path of ['native','late','shell']){
     gBrowser.selectedTab=gBrowser.addTrustedTab('http://127.0.0.1:39157/'+path);
     for(let i=0;i<60&&gBrowser.selectedTab.label!=='/'+path;i++)await wait(100);
     await wait(800);
     if(path==='late'){cases.early=await inspect();await wait(1650)}
     cases[path]=await inspect();await snap(path);
    }
    Services.prefs.setStringPref('astra.night','light');await wait(500);cases.off=await inspect();
    Services.prefs.clearUserPref('astra.night');
    report.push(cases);
    let tile=gBrowser.addTrustedTab('about:newtab');tile.linkedBrowser.setAttribute('astra-start','icon');gBrowser.selectedTab=tile;
    for(let i=0;i<60&&!tile.label.startsWith('ICON:');i++)await wait(180);
    report.push(tile.label);await wait(650);await snap('icon');
    report.push(Services.prefs.getStringPref('astra.discordId'));
    const extButton=document.querySelector('toolbar [id*="clips_astra"]');
    dump('CLIPS '+extButton?.id+' '+extButton?.closest('toolbar')?.id+' '+extButton?.getBoundingClientRect().width+'\\n');
    const pages={};
    for(let page of ['settings','looks','bookmarks','history','downloads','extensions','about','night','discord']){
     AstraControl.open(page);await wait(520);
     let box=document.querySelector('#astra-layer .a-body');
     pages[page]={rows:box.querySelectorAll('.a-entry').length,brand:/firefox/i.test(box.textContent),error:/временно недоступ|Не удалось/.test(box.textContent)};
     await snap('panel-'+page)
    }
    AstraControl.close();report.push(pages);
    for(let [page,uri] of [['advanced','about:preferences'],['addons','about:addons'],['passwords','about:logins']]){
     gBrowser.selectedTab=gBrowser.addTrustedTab(uri);await wait(2100);await snap(page)
    }
    Services.prefs.setStringPref('astra.siteAgentsV2',JSON.stringify({'127.0.0.1':'chrome'}));
    let uaTab=gBrowser.addTrustedTab('http://127.0.0.1:39157/agent');gBrowser.selectedTab=uaTab;
    for(let i=0;i<60&&!uaTab.label.startsWith('UA ');i++)await wait(100);
    report.push(uaTab.label);AstraControl.open('compat');await wait(600);await snap('compat');AstraControl.close();
    Services.prefs.clearUserPref('astra.siteAgentsV2');
    if(Services.env.exists('STORE_QA')){
     let seen=[];
     const listener=(_,topic)=>seen.push(topic);
     for(const topic of ['addon-install-failed','addon-install-started','webextension-permission-prompt','addon-install-blocked'])Services.obs.addObserver(listener,topic);
     const storeUrl='https://chromewebstore.google.com/detail/dark-reader/eimadpbcbfnmbkopoojfekhnkhdbieeh';
     gBrowser.selectedTab=gBrowser.addTrustedTab(storeUrl);
     for(let i=0;i<80&&(gBrowser.selectedTab.hasAttribute('busy')||document.getElementById('a-store').hidden);i++)await wait(180);
     await wait(1300);
     await snap('chrome-store');
     const toolbar=document.getElementById('a-store');report.push({storeButton:!toolbar.hidden,site:gBrowser.selectedBrowser.currentURI.host});
     toolbar.click();
     for(let i=0;i<60&&!seen.includes('webextension-permission-prompt');i++)await wait(300);
     await wait(600);
     report.push({seen,button:extButton?.getBoundingClientRect().width,status:document.querySelector('#astra-layer .matched')?.textContent});await snap('install');
    }
    if(Services.env.get('ASTRA_YT_TEST')==='1'){
     gBrowser.selectedTab=gBrowser.addTrustedTab('https://www.youtube.com/watch?v=aqz-KE-bpKQ');
     for(let i=0;i<80&&!gBrowser.selectedTab.label.startsWith('QA:');i++)await wait(250);
     report.push(gBrowser.selectedTab.label)
    }
  }
 }catch(e){report.push(String(e)+' '+e.stack)}
 finally{
  for(let m of Services.console.getMessageArray())if(m instanceof Ci.nsIScriptError&&!m.isWarning)report.push(m.message.slice(0,500));
  await IOUtils.writeUTF8(PathUtils.join(dir,'report.json'),JSON.stringify(report,null,2));
  Services.startup.quit(Ci.nsIAppStartup.eForceQuit)
 }
},4800),{once:true})
