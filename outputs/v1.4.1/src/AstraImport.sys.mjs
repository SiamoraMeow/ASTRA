// SPDX-License-Identifier: MPL-2.0
import {Sqlite} from "resource://gre/modules/Sqlite.sys.mjs";
import {PlacesUtils} from "resource://gre/modules/PlacesUtils.sys.mjs";

export async function profiles(){
 const root=PathUtils.join(Services.dirsvc.get("AppData",Ci.nsIFile).path,'Mozilla','Firefox');
 const file=PathUtils.join(root,'profiles.ini');
 if(!await IOUtils.exists(file))return [];
 const ini=await IOUtils.readUTF8(file),out=[];
 for(const sec of ini.split(/^\[/m)){
  if(!/^Profile\d+\]/i.test(sec))continue;
  const get=k=>sec.match(new RegExp('^'+k+'=(.*)$','mi'))?.[1].trim();
  let dir=get('Path')?.replaceAll('/','\\');
  if(!dir||dir.startsWith('\\\\'))continue;
  if(get('IsRelative')==='1')dir=PathUtils.join(root,...dir.split('\\'));
  if(!/^[A-Za-z]:\\/.test(dir))continue;
  dir=PathUtils.normalize(dir);
  if(dir.toLowerCase()===PathUtils.profileDir.toLowerCase())continue;
  const path=PathUtils.join(dir,'places.sqlite');
  if(await IOUtils.exists(path))out.push({name:get('Name')||PathUtils.filename(dir),path});
 }
 return out
}
function web(url){
 if(!/^https?:\/\//i.test(url))return false;
 try{const u=new URL(url);return !u.username&&!u.password}catch{return false}
}
let busy=false;
export async function importPlaces(source,marks,visits,onStatus=()=>{}){
 if(busy)throw new Error('Импорт уже идёт');
 busy=true;
 let db,bookmarks=0,history=0,skipped=0;
 try{
  db=await Sqlite.openConnection({path:source.path,readOnly:true,sharedMemoryCache:false});
  if(marks){
   const b=PlacesUtils.bookmarks;
   const rows=await db.execute("SELECT b.id,b.parent,b.type,b.title,p.url,b.guid FROM moz_bookmarks b LEFT JOIN moz_places p ON b.fk=p.id WHERE b.type IN (1,2) ORDER BY b.parent,b.position");
   let tree=new Map(),top=[];
   for(let r of rows){
    const [id,parent,type,title,url,guid]=['id','parent','type','title','url','guid'].map(k=>r.getResultByName(k));
    if(['menu________','toolbar_____','unfiled_____','mobile______'].includes(guid))top.push({id,guid});
    if(!tree.has(parent))tree.set(parent,[]);
    tree.get(parent).push({id,type,title,url});
   }
   const folders={menu________:'Меню',toolbar_____:'Панель',unfiled_____:'Другие',mobile______:'Мобильные'};
   const addFolder=async(parentGuid,title)=>(await b.insert({parentGuid,title,type:b.TYPE_FOLDER})).guid;
   let seen=new Set();
   function deferred(make){let made;return ()=>made??=make()}
   const parent=deferred(()=>addFolder(b.toolbarGuid,'Импорт · '+source.name));
   async function walk(id,to,depth){
    if(depth>64||seen.has(id))return;seen.add(id);
    for(let item of tree.get(id)||[]){
     if(item.type===2){
      await walk(item.id,deferred(async()=>addFolder(await to(),item.title||'Папка')),depth+1);
     }else if(web(item.url)){
      if(await b.fetch({url:item.url})){skipped++;continue}
      await b.insert({parentGuid:await to(),url:item.url,title:item.title||item.url});
      if(++bookmarks%50===0)onStatus('Закладок добавлено — '+bookmarks)
     }
    }
   }
   for(let {id,guid} of top){
    if(!tree.get(id)?.length)continue;
    await walk(id,deferred(async()=>addFolder(await parent(),folders[guid])),0)
   }
  }
  if(visits){
   let last=Number.MAX_SAFE_INTEGER;
   for(;;){
    let rows=await db.execute("SELECT id,url,title,last_visit_date FROM moz_places WHERE hidden=0 AND visit_count>0 AND last_visit_date>0 AND id<:last ORDER BY id DESC LIMIT 200",{last});
    if(!rows.length)break;
    let batch=[];
    for(const row of rows){
     last=row.getResultByName('id');
     const url=row.getResultByName('url');
     if(!web(url))continue;
     const date=new Date(Math.min(Date.now(),Math.floor(row.getResultByName('last_visit_date')/1000)));
     let current=await PlacesUtils.history.fetch(url,{includeVisits:true});
     if(current?.visits?.some(x=>x.date>=date)){skipped++;continue}
     batch.push({url,title:row.getResultByName('title')||'',visits:[{date,transition:PlacesUtils.history.TRANSITIONS.LINK}]})
    }
    if(batch.length)await PlacesUtils.history.insertMany(batch,()=>history++);
    onStatus('Адресов добавлено — '+history)
   }
  }
  return {bookmarks,history,skipped}
 }finally{busy=false;if(db)await db.close()}
}
