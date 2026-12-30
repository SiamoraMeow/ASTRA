// No registry changes. Test the registration plan and input routing in memory.
using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using System.Reflection;
static class AssociationTest {
 static void Check(bool ok){if(!ok)throw new Exception("Invalid registration or target");}
 static void Main(){
  var keys=new Dictionary<string,string>();
  string exe=@"C:\Users\Тест профиля\Astra Browser\Astra.exe";
  DefaultBrowser.Entries(exe,(path,name,value)=>keys.Add(path+"|"+name,value));
  var cap=keys[@"Software\RegisteredApplications|Astra Browser"];
  foreach(string type in new[]{"http","https",".htm",".html"}){
   string id=keys[cap+(type.StartsWith(".")?@"\FileAssociations|":@"\URLAssociations|")+type];
   Check(keys[@"Software\Classes\"+id+@"\shell\open\command|"]=="\""+exe+"\" --open \"%1\"");
  }
  Check(DefaultBrowser.Page=="ms-settings:defaultapps?registeredAppUser=Astra%20Browser");
  Check(Astra.Target("https://example.org/a?x=1&b=2")=="https://example.org/a?x=1&b=2");
  Check(Astra.Target("http://example.org/проверка").StartsWith("http://example.org/"));
  Check(Astra.Target(Path.GetFullPath("outputs/v1.4.1/src/ui/tab.html")).StartsWith("file:///"));
  foreach(string bad in new[]{"--default-browser","about:config","javascript:void(0)","data:text/html,test","https://example.com/\" --private",Path.GetFullPath("outputs/v1.4.1/src/Setup.cs")})Check(Astra.Target(bad)==null);
  var query=typeof(DefaultBrowser).GetMethod("AssocQueryStringW",BindingFlags.NonPublic|BindingFlags.Static);
  foreach(string protocol in new[]{"http","https"}){
    var output=new StringBuilder(32768);
    int status=(int)query.Invoke(null,new object[]{(uint)0x1000,(uint)2,protocol,"open",output,(uint)32768});
    Console.WriteLine("OS handler query "+protocol+" status "+status);
    Check(status==0&&output.Length>0);
  }
  Console.WriteLine("Registration, settings URI and target validation passed");
 }
}
