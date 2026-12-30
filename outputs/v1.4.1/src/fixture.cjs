// Localhost-only test video. Stop the server automatically.
const fs=require('node:fs'),path=require('node:path');
const media=fs.readFileSync(path.resolve(__dirname,'fixture.webm'));
const html='<!doctype html><meta charset="utf-8"><title>Контрольный ролик</title><body style="background:#08090d;color:white;font:18px system-ui;margin:60px"><h2>Astra Clips　 /　 Локальный тест</h2><video controls preload="auto" muted style="width:65vw" src="/clip.webm"></video>';
const server=require('node:http').createServer((req,res)=>{
 if(req.url==='/identity'){
  res.setHeader('content-type','text/html');res.setHeader('Set-Cookie','check=1; SameSite=Lax; Path=/');
  return res.end(`<!doctype html><title>wait</title><body><script>
    async function run(){
     const w=new Worker('/worker.js');
     const worker=await new Promise(r=>w.onmessage=e=>r(e.data));w.terminate();
     const fetchUA=await (await fetch('/echo-agent')).text();
     let storage=false;try{localStorage.setItem('test','1');storage=localStorage.getItem('test')==='1';localStorage.removeItem('test')}catch{}
     const ua=${JSON.stringify(req.headers['user-agent'])};
     document.title='Result '+ JSON.stringify([ua,navigator.userAgent===ua,fetchUA===ua,worker===ua,navigator.cookieEnabled,document.cookie.includes('check=1'),storage])
    }
    run()</script>`)
 }
 if(req.url==='/echo-agent')return res.end(req.headers['user-agent']);
 if(req.url==='/worker.js'){res.setHeader('content-type','application/javascript');return res.end('postMessage(navigator.userAgent)')}
 if(req.url==='/codec'){
  res.setHeader('content-type','text/html');
  return res.end('<!doctype html><meta charset="utf-8"><title>Видео</title><body><video id="v" muted playsinline></video><script src="/probe.js"></script>')
 }
 if(req.url==='/probe.js'){
  res.setHeader('content-type','application/javascript');return res.end(fs.readFileSync(path.resolve(__dirname,'probe.js')))
 }
 if(req.url==='/sample1440.mp4'){
  res.setHeader('content-type','video/mp4');return res.end(fs.readFileSync(path.resolve(__dirname,'sample1440.mp4')))
 }
 if(req.url==='/nested'){
  res.setHeader('content-type','text/html');
  return res.end('<!doctype html><title>wait</title><body><script>window.onmessage=async e=>{const r=await fetch("/echo");document.title="Nested '+String(req.headers['user-agent'].includes('Chrome/150'))+' "+navigator.userAgent.includes("Chrome/150")+" "+await r.text()+" "+e.data}</script><iframe src="/child"></iframe>')
 }
 if(req.url==='/child'){
  res.setHeader('content-type','text/html');
  return res.end('<!doctype html><meta charset="utf-8"><script>parent.postMessage("'+String(req.headers['user-agent'].includes('Chrome/150'))+' "+navigator.userAgent.includes("Chrome/150"),"*")</script>')
 }
 if(req.url==='/echo'){return res.end(String(req.headers['user-agent'].includes('Chrome/150')))}
 if(req.url==='/agent'){res.setHeader('content-type','text/html');return res.end('<!doctype html><title>wait</title><script>document.title="UA '+String(req.headers['user-agent'].includes('Chrome/150'))+' "+navigator.userAgent.includes("Chrome/150")</script>')}
 if(req.url==='/favicon.ico'){res.setHeader('content-type','image/png');return res.end(fs.readFileSync(path.resolve(__dirname,'brand/icon256.png')))}
 if(['/native','/late','/shell'].includes(req.url)){
  res.setHeader('content-type','text/html');
  const css=req.url==='/native'?'@media (prefers-color-scheme:dark){body{background:#121b2a;color:white}}':req.url==='/shell'?'main{min-height:100vh;background:#171924;color:white}':'';
  return res.end('<!doctype html><meta charset="utf-8"><title>'+req.url+'</title><style>body{margin:0;background:white;font:18px system-ui}main{padding:10vh}'+css+'</style><body><main><h1>Тема сайта</h1><p>Проверка оформления ASTRA</p></main>'+(req.url==='/late'?'<script>setTimeout(()=>{document.body.style.cssText="background:#101820;color:white"},1700)</script>':''))
 }
 if(req.url==='/light'){res.setHeader('content-type','text/html');return res.end('<!doctype html><meta charset="utf-8"><title>Контрольная страница</title><body style="color:#101820;background:white;font:18px system-ui;margin:100px"><h1>Проверка тёмного режима</h1><p>Белая страница со стандартным текстом.</p></body>')}
 if(req.url==='/watch-stream'){res.setHeader('content-type','text/html');return res.end(html.replace('src="/clip.webm"','')+'<script>fetch("/clip.webm").then(r=>r.blob()).then(blob=>document.querySelector("video").src=URL.createObjectURL(blob))</script>')}
 if(req.url==='/watch'){res.setHeader('content-type','text/html');return res.end(html)}
 if(req.url!=='/clip.webm'){res.writeHead(404);return res.end()}
 let r=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/),i=r?+r[1]:0,j=r&&r[2]?+r[2]:media.length-1;
 if(r)res.setHeader('Content-Range','bytes '+i+'-'+j+'/'+media.length);
 res.writeHead(r?206:200,{'Content-Type':'video/webm','Accept-Ranges':'bytes','Content-Length':j-i+1});
 res.end(media.subarray(i,j+1));
}).listen(39157,'127.0.0.1');
setTimeout(()=>server.close(),290000);

