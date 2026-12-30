
setTimeout(async()=>{
 if(root.dataset.astraStart!=='icon')return;
 editor(links.length);
 $('caption').value='Пример';$('url').value='http://127.0.0.1:39157/light';
 $('editor').dispatchEvent(new Event('submit',{cancelable:true}));
 for(let i=0;i<35&&!document.querySelector('.site-icon');i++)await new Promise(r=>setTimeout(r,180));
 document.title='ICON:'+document.querySelector('.site-icon')?.naturalWidth;
 save('astra.links',initial);
},900);
