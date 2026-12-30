// SPDX-License-Identifier: MPL-2.0
const prefs=Services.prefs;
let started=false,proc=null,appId='',windows=0;
function refreshNight(){
 const mode=prefs.getStringPref('astra.night','all');
 const value=mode==='light'?1:mode==='system'?2:0;
 if(prefs.getIntPref('layout.css.prefers-color-scheme.content-override',0)!==value)
  prefs.setIntPref('layout.css.prefers-color-scheme.content-override',value);
 Services.ppmm.sharedData.set('Astra:Night',mode);
 Services.ppmm.sharedData.flush();
 for(const win of Services.wm.getEnumerator("navigator:browser")){
  for(const tab of win.gBrowser?.tabs||[]){
   if(tab.hasAttribute('pending'))continue;
   const browser=tab.linkedBrowser;
   if(!/^https?:/.test(browser?.currentURI?.spec))continue;
   try{browser.browsingContext.currentWindowGlobal?.getActor('AstraNight').sendAsyncMessage('Refresh',mode)}catch{}
  }
 }
}
const startTime=Math.floor(Date.now()/1000);
let pending;
function changed(){if(pending)return;pending=true;Promise.resolve().then(()=>{pending=false;presence()})}
export function updatePresence(){presence()}
function presence(){
 const id=prefs.getStringPref('astra.discordId','');
 const wanted=windows>0&&prefs.getBoolPref('astra.discord',false)&&/^[1-9]\d{16,19}$/.test(id);
 const field=k=>Array.from(new TextEncoder().encode(prefs.getStringPref('astra.discord'+k,'').trim()),v=>v.toString(16).padStart(2,'0')).join('')||'-';
 const args=[id,String(Services.appinfo.processID),field('Details'),field('State'),prefs.getBoolPref('astra.discordTime',false)?String(startTime):'0'];
 const config=args.join('/');
 if(proc?.isRunning&&wanted&&config===appId)return;
 if(proc?.isRunning)proc.kill();
 proc=null;
 if(!wanted)return;
 const exe=Services.dirsvc.get('XREExeF',Ci.nsIFile).parent.parent;
 exe.append('AstraPresence.exe');
 if(!exe.exists())return;
 proc=Cc['@mozilla.org/process/util;1'].createInstance(Ci.nsIProcess);
 proc.init(exe);appId=config;
 proc.runwAsync(args,args.length,null,false);
}
export function attach(win,priv){
 if(!started){
  ChromeUtils.registerWindowActor('AstraStore',{matches:['https://chromewebstore.google.com/*'],allFrames:false,messageManagerGroups:['browsers'],safeForUntrustedWebProcess:true,
   parent:{esModuleURI:'resource:///actors/AstraStoreParent.sys.mjs'},
   child:{esModuleURI:'resource:///actors/AstraStoreChild.sys.mjs',events:{DOMContentLoaded:{capture:true},pageshow:{},pagehide:{}}}
  });
  ChromeUtils.registerWindowActor('AstraNight',{matches:['https://*/*','http://*/*'],allFrames:false,messageManagerGroups:['browsers'],safeForUntrustedWebProcess:true,child:{
   esModuleURI:'resource:///actors/AstraNightChild.sys.mjs',events:{DOMContentLoaded:{capture:true},pageshow:{},pagehide:{},visibilitychange:{capture:true},load:{capture:true}}
  }});
  if(prefs.getStringPref('astra.night','all')==='native')prefs.clearUserPref('astra.night');
  started=true;refreshNight();
  prefs.addObserver('astra.night',refreshNight);
  prefs.addObserver('astra.discord',changed);
 }
 if(!priv){windows++;presence();win.addEventListener('unload',()=>{windows--;presence()},{once:true})}
}
export function brand(win,priv){
 let file=Services.dirsvc.get('XREExeF',Ci.nsIFile).parent.parent;file.append('Astra.exe');
 const group='Astra.Browser.Desktop'+(priv?'.Private':'');
 const task=Cc['@mozilla.org/windows-taskbar;1'].getService(Ci.nsIWinTaskbar);
 const ui=Cc['@mozilla.org/windows-ui-utils;1'].getService(Ci.nsIWindowsUIUtils);
 // Firefox may restore window metadata after session restore.
 let grouped=true;try{task.setGroupIdForWindow(win,group)}catch{grouped=false}
 try{ui.setWindowIconFromExe(win,file.path,0);return grouped}catch{return false}
}
export function presenceRunning(){return !!proc?.isRunning}
