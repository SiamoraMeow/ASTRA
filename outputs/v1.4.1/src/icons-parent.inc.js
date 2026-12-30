      if(message.name==="AstraIcon"){
        if(this.browsingContext.parent||!/^about:(?:newtab|home)(?:[?#]|$)/.test(this.manager.documentURI?.spec))return null;
        const {href,download}=message.data;
        if(typeof href!=="string"||href.length>4096||!/^https?:\/\//i.test(href))return null;
        try{
          const uri=Services.io.newURI(href);
          if(uri.userPass)return null;
          const {PlacesUtils}=ChromeUtils.importESModule("resource://gre/modules/PlacesUtils.sys.mjs");
          const cached=await PlacesUtils.favicons.getFaviconForPage(uri,64).catch(()=>null);
          const supported=/^image\/(?:png|x-icon|vnd\.microsoft\.icon|jpeg|webp|gif|svg\+xml|avif)$/i;
          const max=262144;
          if(cached?.rawData?.length&&cached.rawData.length<=max&&supported.test(cached.mimeType))
            return {bytes:new Uint8Array(cached.rawData),type:cached.mimeType,places:true};
          if(!download||this.browsingContext.usePrivateBrowsing)return null;
          // Only the origin's standard favicon path. No URL path, cookies, referrer or redirect.
          const last=astraIcons.get(uri.prePath);
          if(last&&Date.now()-last.time<3600000)return last.data;
          if(astraIcons.size>=96)astraIcons.delete(astraIcons.keys().next().value);
          const rec={time:Date.now(),data:null};astraIcons.set(uri.prePath,rec);
          const response=await fetch(uri.prePath+"/favicon.ico",{credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(4500)});
          if(!response.ok||Number(response.headers.get("content-length"))>max)return null;
          let type=response.headers.get("content-type")?.split(";")[0].trim();
          if(!type||type==="application/octet-stream")type="image/x-icon";
          if(!supported.test(type))return null;
          const reader=response.body.getReader(),data=new Uint8Array(max);
          let size=0;
          while(true){
            const {value,done}=await reader.read();
            if(done)break;
            if(size+value.length>max){await reader.cancel();return null}
            data.set(value,size);size+=value.length
          }
          rec.data=size?{bytes:data.slice(0,size),type}:null;return rec.data
        }catch{return null}
      }
