        const doc=this.document,win=this.contentWindow;
        const pending=new WeakSet();
        const update=async a=>{
          if(!a?.matches?.('#links a[data-icon]')||pending.has(a))return;
          pending.add(a);
          try{
            const icon=await this.sendQuery("AstraIcon",{href:a.href,download:a.dataset.icon==="fetch"});
            if(!a.isConnected||!icon?.bytes?.length)return;
            let file=new win.Blob([Cu.cloneInto(icon.bytes,win)],{type:icon.type});
            let url=win.URL.createObjectURL(file),img=doc.createElement("img");
            img.alt="";img.className="site-icon";
            img.onload=()=>{win.URL.revokeObjectURL(url);if(a.isConnected)a.replaceChildren(img)};
            img.onerror=()=>win.URL.revokeObjectURL(url);
            img.src=url
          }catch{}
        };
        doc.addEventListener("AstraTile",e=>update(e.target),{capture:true,wantsUntrusted:true});
        doc.querySelectorAll('#links a[data-icon]').forEach(update);
