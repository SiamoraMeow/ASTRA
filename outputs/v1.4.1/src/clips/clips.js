// SPDX-License-Identifier: MPL-2.0
(() => {
 'use strict';
 let video,link,abort=false,running=false,source;
 const [start,end,shape,pos,size,fps,status,render]=Array.from({length:8},()=>({}));
 const preview=document.createElement('img'),save=document.createElement('a');
 const pick=()=>Array.from(document.querySelectorAll('video')).filter(v=>v.videoWidth&&v.readyState>=2).map(v=>{let r=v.getBoundingClientRect();return [v,Math.max(0,Math.min(innerWidth,r.right)-Math.max(0,r.left))*Math.max(0,Math.min(innerHeight,r.bottom)-Math.max(0,r.top))]}).sort((a,b)=>b[1]-a[1]).find(p=>p[1]>20000)?.[0];
 function reset(){if(link)URL.revokeObjectURL(link);link=null;preview.hidden=save.hidden=true;preview.removeAttribute('src');save.removeAttribute('href')}
 function seek(v,t){
  if(Math.abs(v.currentTime-t)<.008&&v.readyState>=2&&!v.seeking)return Promise.resolve();
  return new Promise((ok,fail)=>{
   let timer=setTimeout(()=>{v.removeEventListener('seeked',done);fail(Error('Не удалось загрузить кадр. Подождите загрузки видео.'))},6500);
   function done(){clearTimeout(timer);ok()}
   v.addEventListener('seeked',done,{once:true});v.currentTime=t
  })
 }
 render.onclick=async()=>{
  if(running){abort=true;return}
  reset();let v=video,a=+start.value,z=+end.value,hz=+fps.value,r=+shape.value||v.videoWidth/v.videoHeight,max=+size.value;
  if(!v.isConnected||source!==location.href||!Number.isFinite(v.duration)||v.mediaKeys||document.querySelector('.ad-showing')){status.textContent='Нужно обычное видео без рекламы, прямого эфира и DRM.';return}
  if(!start.value||!end.value||!(a>=0&&z<=v.duration+.01&&z-a>=.2&&z-a<=8.001)){status.textContent='Проверьте границы. Допустимо от 0,2 до 8 секунд внутри видео.';return}
  reset();running=true;abort=false;render.textContent='Остановить';
  const prev=v.currentTime,playing=!v.paused,url=v.currentSrc;v.pause();
  try{
   const c=document.createElement('canvas'),w=c.width=Math.round(max*Math.min(1,r)),h=c.height=Math.round(max*Math.min(1,1/r)),g=c.getContext('2d',{willReadFrequently:true});
   const {GIFEncoder,quantize,applyPalette}=AstraEncoder;let gif=GIFEncoder(),count=Math.ceil((z-a)*hz-.0001),align=+pos.value;
   for(let i=0;i<count;i++){
    status.textContent='Подготовка кадров   '+(i+1)+' / '+count;
    await seek(v,a+i/hz);
    if(abort||v.currentSrc!==url||!v.isConnected||source!==location.href||v.mediaKeys||document.querySelector('.ad-showing'))throw Error('Создание GIF остановлено.');
    let sw=Math.min(v.videoWidth,v.videoHeight*r),sh=sw/r;
    g.drawImage(v,(v.videoWidth-sw)*align,(v.videoHeight-sh)*align,sw,sh,0,0,w,h);
    const data=g.getImageData(0,0,w,h).data,palette=quantize(data,128,{format:'rgb565'}),indices=applyPalette(data,palette,'rgb565');
    gif.writeFrame(indices,w,h,{palette,delay:10*(Math.round((i+1)*100/hz)-Math.round(i*100/hz)),repeat:0});
    await new Promise(resolve=>setTimeout(resolve,0))
   }
   if(abort)throw Error('Отменено');
   gif.finish();let blob=new Blob([gif.bytes()],{type:'image/gif'});
   link=URL.createObjectURL(blob);preview.src=save.href=link;save.download='Astra-'+a.toFixed(1)+'-'+z.toFixed(1)+'.gif';save.hidden=preview.hidden=false;
   status.textContent=w+' × '+h+'   ·   '+count+' кадров   ·   '+(blob.size/1048576).toFixed(2)+' МБ';
  }catch(e){status.textContent=e.name==='SecurityError'?'Этот источник запрещает чтение кадров. Выберите другое видео.':e.message}
  finally{running=false;render.textContent='Создать GIF';if(v.isConnected&&url===v.currentSrc&&source===location.href){v.currentTime=prev;if(playing)v.play().catch(()=>{})}}
 };
 let loop=null,record=null,last='',activeUrl='';
 function saveFile(blob,name,url){
  return browser.runtime.sendMessage({action:'export',filename:'Astra-'+name,blob,url})
 }
 function stopLoop(){
  loop?.v.removeEventListener('timeupdate',loop.check);loop=null
 }
 function bounds(v,p){
  const a=+p.start,b=+p.end;
  if(!p.start||!p.end||!Number.isFinite(b)||!(a>=0&&b<=v.duration+.02&&b-a>=.2))throw Error('Проверьте начало и конец отрезка.');
  return [a,b]
 }
 async function full(v){
  const src=v.currentSrc;
  if(v.mediaKeys||!Number.isFinite(v.duration)||v.duration<=0||document.querySelector('.ad-showing'))throw Error('Прямые эфиры, реклама и защищённые видео не поддерживаются.');
  if(/^https?:/.test(src)&&new URL(src).origin===location.origin){
   await saveFile(null,'video.'+(src.includes('.webm')?'webm':'mp4'),src);
   last='Видео отправлено в загрузки.';return
  }
  const capture=v.captureStream||v.mozCaptureStreamUntilEnded||v.mozCaptureStream;
  if(!capture||!window.MediaRecorder)throw Error('Запись недоступна для этого источника.');
  const at=v.currentTime,rate=v.playbackRate,play=!v.paused,page=location.href;
  let recorder,stream,chunks=[],size=0,ended=false,reason='',timer;
  const restore=()=>{
   clearInterval(timer);v.removeEventListener('ended',finish);v.removeEventListener('seeking',interrupt);
   if(stream)for(const track of stream.getTracks())track.stop();
   record=null;
   if(v.currentSrc===src&&page===location.href&&v.isConnected){
    v.pause();v.playbackRate=rate;v.currentTime=at;if(play)v.play().catch(()=>{})
   }
  };
  function stop(msg){
   reason=msg;
   if(recorder&&recorder.state!=='inactive')recorder.stop()
  }
  function finish(){ended=true;stop('')}
  function interrupt(){stop('Запись прервана перемоткой.')}
  try{
   v.pause();v.playbackRate=1;await seek(v,0);
   stream=capture.call(v);
   if(!stream.getVideoTracks().length)throw Error('Не удалось получить видеодорожку.');
   recorder=new MediaRecorder(stream,{mimeType:'video/webm',videoBitsPerSecond:2600000});
   recorder.ondataavailable=e=>{
    if(e.data.size){chunks.push(e.data);size+=e.data.size}
    if(size>400*1024*1024)stop('Превышен лимит записи 400 МБ.')
   };
   recorder.onerror=()=>stop('Браузер не разрешил захват этого видео.');
   recorder.onstop=()=>{
    if(!reason&&size&&(ended||v.ended||v.currentTime>=v.duration-.3)&&page===location.href){
     saveFile(new Blob(chunks,{type:'video/webm'}),'video.webm');last='Запись сохранена в WebM.'
    }else last=reason||'Поток остановился до окончания видео.';
    chunks=[];restore()
   };
   v.addEventListener('ended',finish);v.addEventListener('seeking',interrupt);
   record={stop};last='Начинаю запись…';recorder.start(1000);
   timer=setInterval(()=>{
    if(v.currentSrc!==src||page!==location.href||!v.isConnected||v.mediaKeys||document.querySelector('.ad-showing')){stop('Видео сменилось или прервалось.');return}
    last='Запись WebM · '+Math.floor(100*v.currentTime/v.duration)+'% · '+(size/1048576).toFixed(1)+' МБ'
   },500);
   await v.play()
  }catch(e){if(recorder&&recorder.state!=='inactive')stop(e.message);else restore();throw e}
 }
 async function command(p){
  let v=pick(),out={};
  if(activeUrl!==location.href){stopLoop();activeUrl=location.href;last=''}
  if(p.action==='cancel'){abort=true;record?.stop('Запись остановлена.');last='Остановлено.'}
  if(!v)return {ok:false,busy:!!record||running,message:'Дождитесь загрузки видео.'};
  try{
   if(!running&&!record){
    switch(p.action){
     case 'pause':if(v.paused)await v.play();else v.pause();break;
     case 'speed':v.playbackRate=p.speed;break;
     case 'frame':{
      if(v.mediaKeys||document.querySelector('.ad-showing'))throw Error('Кадр недоступен.');
      const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;
      c.getContext('2d').drawImage(v,0,0);
      const blob=await new Promise(r=>c.toBlob(r,'image/png'));if(!blob)throw Error('Кадр недоступен.');
      await saveFile(blob,'frame-'+Math.round(v.currentTime)+'.png');last='Снимок сохранён.';break
     }
     case 'stamp':{
      const url=new URL(location.href);url.searchParams.set('t',Math.floor(v.currentTime)+'s');out.stamp=url.href;break
     }
     case 'loop':{
      if(loop){stopLoop();last='Повтор выключен.';break}
      const [a,b]=bounds(v,p);
      const page=location.href;
      loop={v,a,b,check:()=>{if(page!==location.href||!v.isConnected){stopLoop();return}if(v.currentTime>=b)v.currentTime=a}};
      v.currentTime=a;v.addEventListener('timeupdate',loop.check);await v.play();last='Повтор включён.';break
     }
     case 'full':stopLoop();await full(v);break;
     case 'gif':{
      stopLoop();bounds(v,p);video=v;source=location.href;
      for(let [id,item] of Object.entries({start,end,shape,pos,size,fps}))item.value=p[id];
      await render.onclick();
      if(link){await saveFile(await (await fetch(link)).blob(),save.download.slice(6));setTimeout(()=>{if(!running)reset()},10000)}
      last=status.textContent;break
     }
    }
   }
  }catch(e){last=e.name==='SecurityError'?'Источник не разрешает запись.':e.message}
  return {...out,ok:true,busy:running||!!record,loop:!!loop,now:v.currentTime.toFixed(2),quality:v.videoWidth+' × '+v.videoHeight,
   start:(loop?.a??v.currentTime).toFixed(2),end:(loop?.b??Math.min(v.duration,v.currentTime+3)).toFixed(2),
   shape:v.videoHeight>v.videoWidth?'.5625':'0',speed:String(v.playbackRate),
   message:running?status.textContent:last||'Инструменты для текущего видео'}
 }
 browser.runtime.onMessage.addListener((p,sender)=>sender.id===browser.runtime.id?command(p):undefined);

})();
