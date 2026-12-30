"""Independent headless Gecko memory test, run from outputs/v1.4.1/src."""
import os
os.environ["MOZ_HEADLESS"]="1"
import sys,zipfile,shutil,time,subprocess,statistics,json
from pathlib import Path
src=Path(__file__).parent.resolve()
work=src.parents[2]/'work'
version=sys.argv[1]
engine='AstraEngine.exe' if version in ('13','14') else 'firefox.exe'
folder=work/('measure'+version)
if version not in ['11','12','13','14']:raise ValueError(version)
fromdir=(src.parents[1]/'Astra' if version=='11' else src.parents[1]/'v1.2/Astra' if version=='12' else src.parents[1]/'v1.3/Astra' if version=='13' else src.parent/'Astra')/'runtime'
shutil.copytree(fromdir,folder,dirs_exist_ok=True)
jar=folder/'browser/omni.ja'
with zipfile.ZipFile(jar) as old, zipfile.ZipFile(jar.with_suffix('.tmp'),'w') as new:
 for n in old.namelist():
  data=old.read(n)
  if n=='chrome/browser/content/browser/browser-main.js':
   data+=b"""
window.addEventListener("load",()=>setTimeout(async()=>{
 let dir=Services.dirsvc.get("ProfD",Ci.nsIFile).path;
 for(let i=1;i<10;i++){gBrowser.selectedTab=gBrowser.addTrustedTab("about:newtab");await new Promise(r=>setTimeout(r,370))}
 await new Promise(r=>setTimeout(r,4500));
 await IOUtils.writeUTF8(PathUtils.join(dir,'ready'),String(gBrowser.tabs.length));
 setTimeout(()=>Services.startup.quit(Ci.nsIAppStartup.eForceQuit),13500)
},3000),{once:true});
"""
  new.writestr(n,data)
jar.with_suffix('.tmp').replace(jar)
p=work/('measure-prof'+version+'-'+str(time.time_ns()))
p.mkdir()
proc=subprocess.Popen([folder/engine,'-app',folder/'browser/application.ini','-headless','-no-remote','-profile',p],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,creationflags=0x08000000)
for i in range(120):
 if (p/'ready').exists():break
 time.sleep(1)
assert (p/'ready').read_text()=='10'
cmd="""1..6 | ForEach-Object { $ps=Get-Process firefox,AstraEngine -ErrorAction SilentlyContinue | Where-Object Path -eq '"""+str(folder/engine)+"""'; ($ps | Measure-Object -Property PrivateMemorySize64 -Sum).Sum;Start-Sleep -Milliseconds 900}"""
values=[round(float(i)/1048576,1) for i in subprocess.check_output(['pwsh','-NoProfile','-Command',cmd],text=True).splitlines()]
proc.wait(timeout=45)
assert min(values)>0
record={'release':version,'tabs':10,'privateMiB':values,'medianMiB':statistics.median(values)}
print(record)
(work/('metrics-'+version+'.json')).write_text(json.dumps(record))

