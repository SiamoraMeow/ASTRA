// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Diagnostics;
using System.Windows.Forms;
using System.Reflection;
[assembly: AssemblyTitle("Astra Browser")]
[assembly: AssemblyProduct("Astra Browser")]
[assembly: AssemblyVersion("1.4.1.0")]
static class Astra {
 internal static string Target(string arg) {
  Uri u;
  if(arg.IndexOfAny(new[]{'"','\r','\n','\0'})>=0||!Uri.TryCreate(arg,UriKind.Absolute,out u))return null;
  if(u.Scheme=="http"||u.Scheme=="https")return u.AbsoluteUri;
  if(u.IsFile && !u.IsUnc && u.IsLoopback && File.Exists(u.LocalPath)){
   string ext=Path.GetExtension(u.LocalPath).ToLowerInvariant();
   if(ext==".htm"||ext==".html")return u.AbsoluteUri;
  }
  return null;
 }
 [STAThread] static int Main(string[] args) {
  try {
   string dir=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"runtime");
   string ini=Path.Combine(dir,@"browser\application.ini");
   string profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),@"Astra\Profile");
   string tail="";
#if ASTRA_QA
      Guid run;
   if(!Guid.TryParseExact(Environment.GetEnvironmentVariable("ASTRA_UPGRADE_ID"),"N",out run))return 4;
   profile=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"upgrade-"+run.ToString("N"));
   tail=" -no-remote -headless";
#else
   if(args.Length==1&&args[0]=="--default-browser"){
    DefaultBrowser.Choose(Application.ExecutablePath);return 0;
   }
#endif
   bool external=args.Length>0 && args[0]=="--open";
   if(external && args.Length!=2)return 2;
   for(int i=external?1:0;i<args.Length;i++){
    string value=Target(args[i]);
    if(value!=null)tail+=" -url \""+value+"\"";
    else if(!external&&args[i]=="--private")tail+=" -private-window";
    else if(external)return 2;
   }
   Directory.CreateDirectory(profile);
   var versionFile=Path.Combine(profile,"astra-build.txt");
   var stamp="141-"+File.GetLastWriteTimeUtc(Path.Combine(dir,@"browser\omni.ja")).Ticks.ToString();
   bool changed=!File.Exists(versionFile)||File.ReadAllText(versionFile)!=stamp;
   var info=new ProcessStartInfo(Path.Combine(dir,"AstraEngine.exe"),"-app \""+ini+"\" -profile \""+Path.GetFullPath(profile)+"\""+tail);
   info.WorkingDirectory=dir;
   info.UseShellExecute=false;
   info.EnvironmentVariables["MOZ_APP_REMOTINGNAME"]="astra";
   info.EnvironmentVariables["ASTRA_IS_DEFAULT"]=DefaultBrowser.Current(Application.ExecutablePath)?"1":"0";
   if(changed){
    // Gecko invalidates its own startup cache after locking this profile.
    // The new UI acknowledges the release only after successful startup.
    info.EnvironmentVariables["MOZ_PURGE_CACHES"]="1";
    info.EnvironmentVariables["ASTRA_PENDING_BUILD"]=stamp;
   }else{
    info.EnvironmentVariables.Remove("ASTRA_PENDING_BUILD");
   }
   Process child=Process.Start(info);
#if ASTRA_QA
   if(!child.WaitForExit(90000))return 3;
   return child.ExitCode;
#else
   child.Dispose();
   return 0;
#endif
  } catch(Exception e){
#if ASTRA_QA
   Console.Error.WriteLine(e.Message);
#else
   MessageBox.Show(e.Message,"Astra Browser",MessageBoxButtons.OK,MessageBoxIcon.Error);
#endif
   return 1;
  }
 }
}
