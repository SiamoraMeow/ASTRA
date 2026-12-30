// SPDX-License-Identifier: MPL-2.0
export class AstraStoreChild extends JSWindowActorChild {
 handleEvent(e){
  if(e.type==='pagehide'){this.stop();return}
  const doc=this.document,w=this.contentWindow;
  if(!doc?.body||this.obs)return;
  const refresh=()=>{
   const active=/^\/detail\/(?:[^/]+\/)?[a-p]{32}\/?$/i.test(doc.location.pathname);
   if(!active){this.node?.remove();return}
   if(this.node?.isConnected)return;
   const node=doc.createElement('div'),root=node.attachShadow({mode:'closed'});
   node.style.cssText='all:initial!important;position:fixed!important;z-index:2147483645!important;right:26px!important;bottom:26px!important';
   const button=doc.createElement('button');button.textContent='✦   Скачать в ASTRA';
   button.style.cssText='background:#10141e;color:#f4f6ff;font:600 15px system-ui;cursor:pointer;border:1px solid #ffffff42;box-shadow:0 6px 24px #0004;padding:14px 23px;border-radius:24px';
   button.addEventListener('click',e=>{if(e.isTrusted)this.sendAsyncMessage('Install')});
   root.append(button);doc.body.append(node);this.node=node;
  };
  this.obs=new w.MutationObserver(refresh);
  this.obs.observe(doc.head||doc.documentElement,{subtree:true,childList:true,characterData:true});
  this.obs.observe(doc.body,{childList:true});refresh()
 }
 stop(){this.obs?.disconnect();this.obs=null;this.node?.remove();this.node=null}
 didDestroy(){this.stop()}
}
