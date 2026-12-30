// SPDX-License-Identifier: MPL-2.0
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using Microsoft.Win32;

internal static class DefaultBrowser {
 const string Name="Astra Browser";
 const string Client=@"Software\Clients\StartMenuInternet\AstraBrowser";
 const string Cap=Client+@"\Capabilities";
 const string Url="AstraBrowser.URL", Html="AstraBrowser.HTML";
 [DllImport("shell32.dll")] static extern void SHChangeNotify(uint ev,uint flags,IntPtr item1,IntPtr item2);
 [DllImport("shlwapi.dll",CharSet=CharSet.Unicode)]
 static extern int AssocQueryStringW(uint flags,uint type,string assoc,string extra,StringBuilder result,ref uint size);
 static bool Handles(string protocol,string exe){
  uint size=32768;
  var result=new StringBuilder((int)size);
  return AssocQueryStringW(0x1000,2,protocol,"open",result,ref size)==0 &&
     String.Equals(result.ToString(),exe,StringComparison.OrdinalIgnoreCase);
 }
 public static bool Current(string exe){
  try{return Handles("https",exe)&&Handles("http",exe);}catch{return false;}
 }
 // Write only our own registration. Windows owns the user's associations.
 internal static void Entries(string exe,Action<string,string,string> set){
  string quoted="\""+exe+"\"",icon=quoted+",0";
  set(Client,"",Name);
  set(Client+@"\DefaultIcon","",icon);
  set(Client+@"\shell\open\command","",quoted);
  set(Cap,"ApplicationName",Name);
  set(Cap,"ApplicationDescription","Открывает сайты, ссылки и HTML-документы в ASTRA.");
  set(Cap,"ApplicationIcon",icon);
  set(Cap+@"\Startmenu","StartMenuInternet","AstraBrowser");
  foreach(string id in new[]{Url,Html}){
   string key=@"Software\Classes\"+id;
   set(key,"",id==Url?"Ссылка ASTRA":"HTML-документ ASTRA");
   if(id==Url)set(key,"URL Protocol","");
   set(key+@"\Application","ApplicationName",Name);
   set(key+@"\Application","ApplicationIcon",icon);
   set(key+@"\DefaultIcon","",icon);
   set(key+@"\shell\open\command","",quoted+" --open \"%1\"");
  }
  foreach(string s in new[]{"http","https"})set(Cap+@"\URLAssociations",s,Url);
  foreach(string s in new[]{".htm",".html"})set(Cap+@"\FileAssociations",s,Html);
  set(@"Software\RegisteredApplications",Name,Cap);
 }
 internal static string Page {get{return "ms-settings:defaultapps?registeredAppUser="+Uri.EscapeDataString(Name);}}
 public static void Register(string exe){
  Entries(exe,delegate(string key,string name,string value){
   using(var k=Registry.CurrentUser.CreateSubKey(key))k.SetValue(name,value,RegistryValueKind.String);
  });
  SHChangeNotify(0x08000000,0,IntPtr.Zero,IntPtr.Zero);
 }
 public static void Choose(string exe){
  Register(exe);
  try{Process.Start(new ProcessStartInfo(Page){UseShellExecute=true});}
  catch{Process.Start(new ProcessStartInfo("ms-settings:defaultapps"){UseShellExecute=true});}
 }
}
