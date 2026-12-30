// Compiled into QA only. The fixture provides a seekable sample.
(async()=>{
 for(let n=0;n<135&&!pick();n++)await new Promise(r=>setTimeout(r,100));
 if(!pick()){document.title='QA: нет видео';return}
 if(location.pathname==='/watch-stream'){
  await command({action:'full'});
  for(let i=0;i<80&&record;i++)await new Promise(r=>setTimeout(r,150));
  await new Promise(r=>setTimeout(r,950));document.title='QA: '+last;return
 }
 await command({action:'gif',start:'0.1',end:'0.9',shape:'3',size:'320',fps:'10',pos:'.5'});
 if(link){await preview.decode();if(location.hostname==='127.0.0.1'){let img=await command({action:'frame'}),media=await command({action:'full'});status.textContent+=' · '+img.message+' · '+media.message}document.title='QA: '+preview.naturalWidth+' × '+preview.naturalHeight+' | '+status.textContent;return}
 document.title='QA: '+status.textContent
})().catch(e=>document.title='QA: '+e.message);
