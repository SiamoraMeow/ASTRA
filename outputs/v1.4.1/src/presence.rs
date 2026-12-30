// SPDX-License-Identifier: MPL-2.0
// Local Discord IPC. This helper has no access to the browser's tab list.
#![windows_subsystem = "windows"]
use std::{env,fs::{File,OpenOptions},io::{self,Read,Write},time::Instant,os::windows::io::AsRawHandle};
use std::ffi::c_void;
type Handle=*mut c_void;
#[link(name="kernel32")]
extern "system" {
 fn OpenProcess(access:u32,inherit:i32,pid:u32)->Handle;
 fn WaitForSingleObject(h:Handle,millis:u32)->u32;
 fn PeekNamedPipe(h:Handle,buf:*mut u8,len:u32,n:*mut u32,avail:*mut u32,left:*mut u32)->i32;
 fn CloseHandle(h:Handle)->i32;
}
struct Parent(Handle);
impl Drop for Parent {fn drop(&mut self){unsafe{CloseHandle(self.0);}}}
impl Parent {fn alive(&self,ms:u32)->bool{unsafe{WaitForSingleObject(self.0,ms)==258}}}
fn valid(id:&str)->bool{(17..=20).contains(&id.len())&&id.as_bytes().iter().all(|c|c.is_ascii_digit())&&id.parse::<u64>().unwrap_or(0)>0}
fn handshake(id:&str)->String{format!(r#"{{"v":1,"client_id":"{}"}}"#,id)}
fn field(raw:&str)->Option<String>{
 if raw=="-"{return None}
 if raw.len()>256||raw.len()%2!=0||!raw.is_ascii(){return None}
 let bytes=(0..raw.len()).step_by(2).map(|i|u8::from_str_radix(&raw[i..i+2],16)).collect::<Result<Vec<_>,_>>().ok()?;
 let text=String::from_utf8(bytes).ok()?;
 if text.is_empty()||text.chars().any(|c|c.is_control()){return None}
 Some(text.replace('\\',"\\\\").replace('"',"\\\""))
}
fn details(args:&[String])->String{
 let mut value=String::from(r#"{"type":0"#);
 for (i,key) in [(3,"details"),(4,"state")]{
  if let Some(text)=args.get(i).and_then(|x|field(x)){value.push_str(&format!(r#","{}":"{}""#,key,text))}
 }
 if let Some(start)=args.get(5).and_then(|x|x.parse::<u64>().ok()).filter(|n|*n>0){
  value.push_str(&format!(r#","timestamps":{{"start":{}}}"#,start))
 }
 value.push('}');value
}
fn activity(pid:u32,on:bool,settings:&str)->String{
 let value=if on{settings}else{"null"};
 format!(r#"{{"cmd":"SET_ACTIVITY","args":{{"pid":{},"activity":{}}},"nonce":"astra-{}"}}"#,pid,value,on)
}
fn packet(w:&mut impl Write,op:u32,buf:&[u8])->io::Result<()>{
 let mut frame=Vec::with_capacity(buf.len()+8);
 frame.extend_from_slice(&op.to_le_bytes());frame.extend_from_slice(&(buf.len() as u32).to_le_bytes());frame.extend_from_slice(buf);
 w.write_all(&frame)
}
fn available(pipe:&File)->io::Result<u32>{
 let mut n=0;let null=std::ptr::null_mut();
 if unsafe{PeekNamedPipe(pipe.as_raw_handle(),std::ptr::null_mut(),0,null,&mut n,null)}==0{return Err(io::Error::last_os_error())}Ok(n)
}
fn communicate(p:&Parent,pid:u32,id:&str,settings:&str,mut pipe:File)->io::Result<()>{
 packet(&mut pipe,0,handshake(id).as_bytes())?;
 let start=Instant::now();let mut sent=false;let mut ok=false;
 while p.alive(if ok{1500}else{120}){
  if !ok&&start.elapsed().as_secs()>12{break}
  if available(&pipe)?<8{continue}
  let mut hdr=[0;8];pipe.read_exact(&mut hdr)?;
  let op=u32::from_le_bytes(hdr[..4].try_into().unwrap());
  let n=u32::from_le_bytes(hdr[4..].try_into().unwrap());
  if n>131072{break}
  let wait=Instant::now();
  while available(&pipe)?<n{if wait.elapsed().as_secs()>3||!p.alive(30){return Ok(())}}
  let mut body=vec![0;n as usize];pipe.read_exact(&mut body)?;
  if op==3{packet(&mut pipe,4,&body)?;continue}
  let msg=String::from_utf8_lossy(&body);
  if op==2||msg.contains("\"ERROR\""){break}
  if op==1&&!sent&&msg.contains("\"READY\""){packet(&mut pipe,1,activity(pid,true,settings).as_bytes())?;sent=true}
  else if sent&&msg.contains("astra-true"){ok=true}
 }
 if sent{let _=packet(&mut pipe,1,activity(pid,false,settings).as_bytes());}
 Ok(())
}
fn main(){
 let args:Vec<_>=env::args().collect();
 if ![3,6].contains(&args.len())||!valid(&args[1]){return}
 let Ok(pid)=args[2].parse::<u32>() else{return};
 let p=Parent(unsafe{OpenProcess(0x00100000,0,pid)});
 if p.0.is_null(){return}
 while p.alive(0){
  for n in 0..10{
   if let Ok(pipe)=OpenOptions::new().read(true).write(true).open(format!(r"\\.\pipe\discord-ipc-{}",n)){
    let _=communicate(&p,pid,&args[1],&details(&args),pipe);break
   }
  }
  if !p.alive(20000){break}
 }
}
#[test]
fn minimal_payload(){
 assert!(!valid("abc"));assert!(!valid("12345678901234567\""));assert!(valid("123456789012345678"));
 assert_eq!(activity(7,true,&details(&[])),r#"{"cmd":"SET_ACTIVITY","args":{"pid":7,"activity":{"type":0}},"nonce":"astra-true"}"#);
 let mut v=vec![];packet(&mut v,0,b"abc").unwrap();assert_eq!(&v[..],b"\0\0\0\0\x03\0\0\0abc");
}

#[test]
fn optional_status(){
 let args=["a","b","c","414222","d094d0b0","777"].map(String::from);
 assert_eq!(details(&args),r#"{"type":0,"details":"AB\"","state":"Да","timestamps":{"start":777}}"#);
 assert!(field("0a").is_none())
}
