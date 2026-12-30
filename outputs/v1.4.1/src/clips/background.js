// SPDX-License-Identifier: MPL-2.0
const active=new Map();
function release(id){
 const uri=active.get(id);
 if(uri){URL.revokeObjectURL(uri);active.delete(id)}
}
browser.downloads.onChanged.addListener(d=>{
 if(d.state&&['complete','interrupted'].includes(d.state.current))release(d.id)
});
browser.runtime.onMessage.addListener((msg,sender)=>{
 if(sender.id!==browser.runtime.id||!sender.tab||msg.action!=='export')return;
 return (async()=>{
  if(!/^Astra-[\w.-]{1,60}\.(gif|png|webm|mp4)$/.test(msg.filename))throw Error('Неверное имя');
  let uri;
  if(msg.blob instanceof Blob&&msg.blob.size>0&&msg.blob.size<420*1024*1024){
   uri=URL.createObjectURL(msg.blob)
  }else if(msg.url&&/^https?:/.test(msg.url)&&new URL(sender.url).origin===new URL(msg.url).origin){
   uri=msg.url
  }else throw Error('Нет доступа к файлу');
  try{
   const id=await browser.downloads.download({url:uri,filename:msg.filename,conflictAction:'uniquify'});
   if(uri.startsWith('blob:'))active.set(id,uri);
   return id
  }catch(e){if(uri.startsWith('blob:'))URL.revokeObjectURL(uri);throw e}
 })()
});
