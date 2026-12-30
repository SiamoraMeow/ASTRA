// SPDX-License-Identifier: MPL-2.0
export class AstraStoreParent extends JSWindowActorParent {
 receiveMessage(m){
  if(m.name!=='Install'||this.browsingContext.parent)return;
  const tab=this.browsingContext.top.embedderElement,win=tab?.ownerGlobal;
  if(!win||tab!==win.gBrowser?.selectedBrowser||this.manager!==this.browsingContext.currentWindowGlobal)return;
  if(!/^https:\/\/chromewebstore\.google\.com\/detail\//.test(tab.currentURI.spec))return;
  win.AstraControl?.installFromStore()
 }
}
