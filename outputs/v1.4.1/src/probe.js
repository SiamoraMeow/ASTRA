(async()=>{
 let tests={};
 const v=document.getElementById('v');
 for(const codec of ['hvc1.1.6.L150.B0','hev1.1.6.L150.B0','avc1.640033']){
  const contentType='video/mp4; codecs="'+codec+'"';
  const config={type:'media-source',video:{contentType,width:2560,height:1440,bitrate:9000000,framerate:60}};
  let state=[v.canPlayType(contentType),MediaSource.isTypeSupported(contentType)];
  try{const c=await navigator.mediaCapabilities.decodingInfo(config);state.push(c.supported,c.smooth,c.powerEfficient)}catch(e){state.push(e.message)}
  tests[codec]=state
 }
 tests.actual=await new Promise(r=>{
  v.onerror=()=>r('error '+v.error?.code+' '+v.error?.message);
  v.onloadeddata=()=>r(v.videoWidth+'x'+v.videoHeight);
  v.src='/sample1440.mp4';v.load();setTimeout(()=>r('timeout'),6000)
 });
 document.title='Probe '+JSON.stringify(tests)
})().catch(e=>{document.title='Probe '+e.message})
