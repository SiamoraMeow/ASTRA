const $=id=>document.getElementById(id);
let tab;
async function call(action,params={}){
 try{
  const result=await browser.tabs.sendMessage(tab.id,{action,...params});
  if(!result)throw Error();
  if(result.message)$('info').textContent=result.message;
  $('cancel').hidden=!result.busy;
  for(let b of document.querySelectorAll('button:not(#cancel),select,input'))b.disabled=result.busy;
  $('loop').textContent=result.loop?'Отключить повтор':'Повторять отрезок';
  return result
 }catch{$('info').textContent='Откройте видео или Shorts на YouTube. Если вкладка уже открыта, перезагрузите её.'}
}
(async()=>{
 [tab]=await browser.tabs.query({currentWindow:true,active:true});
 const state=await call('status');
 if(!state?.ok)return;
 document.querySelector('main').hidden=false;
 $('quality').textContent=state.quality;
 for(let id of ['start','end','speed','shape'])$(id).value=state[id];
 for(let id of ['pause','frame','loop','gif','cancel','full','stamp'])$(id).onclick=async()=>{
  const params=Object.fromEntries(['start','end','shape','size','fps','pos'].map(k=>[k,$(k).value]));
  if(['gif','full'].includes(id))$('cancel').hidden=false;
  let result=await call(id,params);
  if(result?.stamp){try{await navigator.clipboard.writeText(result.stamp);$('info').textContent='Ссылка скопирована'}catch{$('info').textContent=result.stamp}}
 };
 $('speed').onchange=()=>call('speed',{speed:+$('speed').value});
 for(let b of document.querySelectorAll('[data-now]'))b.onclick=async()=>{let r=await call('status');if(r?.ok)$(b.dataset.now).value=r.now};
 setInterval(()=>{if(!$('cancel').hidden)call('status')},800)
})();
