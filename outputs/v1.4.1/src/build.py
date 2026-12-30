"""Astra Browser | MPL-2.0 | Windows x64. Assemble Gecko + Firefox front end from release sources."""
from pathlib import Path
import sys,subprocess,tarfile,hashlib,shutil,zipfile,os,json,re
from omni import read_jar
from branding import transform
root=Path(__file__).resolve().parent
work=root.parents[2]/'work'
engine=root/'engine'
ver='162.0.2'
src=work/'source'/('firefox-'+ver)
test='--smoke' in sys.argv
target=work/'Test141' if test else root.parent/'Astra'
out=target/'runtime'
base=work/'clean'/'core'
brand=root/'brand'
ui=root/'ui'
def check(file,rel):
    sums=(engine/'SHA512SUMS').read_text().splitlines()
    with file.open('rb') as f: sha=hashlib.file_digest(f,'sha512').hexdigest()
    if f'{sha}  {rel}' not in sums: raise ValueError(rel)
def prepare():
    work.mkdir(exist_ok=True)
    tar=engine/f'firefox-{ver}.source.tar.xz'
    setup=engine/f'FirefoxSetup-{ver}-ru.exe'
    check(tar, f'source/firefox-{ver}.source.tar.xz')
    check(setup, f'win64/ru/Firefox Setup {ver}.exe')
    if not (work/'7zr.exe').exists() and not shutil.which('7z'):
        raise SystemExit('Put 7zr.exe in work or add 7z to PATH')
    subprocess.run([shutil.which('7z') or work/'7zr.exe','x',setup,'-o'+str(work/'clean'),'-y'],check=True)
    src.parent.mkdir(exist_ok=True)
    subprocess.run(['tar.exe','-xf',tar,'-C',src.parent,*['firefox-'+ver+'/'+p for p in ['browser/base/content/browser-main.js','browser/components/newtab/AboutNewTabRedirector.sys.mjs','LICENSE']]],check=True)
def edit(s,a,b):
    if s.count(a)!=1: raise ValueError('Check upstream change: '+a[:120])
    return s.replace(a,b)
def assemble():
    if not out.exists() or '--quick' not in sys.argv and not test:
        shutil.copytree(base,out,dirs_exist_ok=True,ignore=shutil.ignore_patterns('uninstall','maintenanceservice*','default-browser-agent.exe','desktop-launcher','private_browsing.exe','*.VisualElementsManifest.xml'))
    for ext in ('.exe','.exe.sig'):
        original=out/('firefox'+ext)
        if original.exists():original.replace(out/('AstraEngine'+ext))
    (target/'Astra.release').write_text('1.4.1 / '+ver)
    # Keep Gecko's product identifier for HTTP, DOM and workers. Brand only the UI.
    ini=(base/'application.ini').read_text().replace('Vendor=Mozilla','Vendor=Astra').replace('RemotingName=firefox','RemotingName=astra')
    (out/'browser/application.ini').write_text(ini)
    (out/'distribution').mkdir(exist_ok=True)
    (out/'distribution/policies.json').write_text(json.dumps({'policies':{'DisableAppUpdate':True,'DontCheckDefaultBrowser':True,'DisableTelemetry':True,'DisableFirefoxStudies':True}}))
    (out/'browser/chrome/icons/default').mkdir(parents=True,exist_ok=True)
    shutil.copy(brand/'Astra.ico',out/'browser/chrome/icons/default/main-window.ico')
    shutil.copy(root/'LICENSE',target/'LICENSE.txt')
    shutil.copy(root/'MPL-2.0.txt',target/'MPL-2.0.txt')
    shutil.copy(ui/'OFL.txt',target/'Manrope-OFL.txt')
    if (root/'NOTICE.txt').exists(): shutil.copy(root/'NOTICE.txt',target)
    jar='browser/omni.ja'
    z=read_jar(base/jar)
    changes={}
    content='chrome/browser/content/browser/'
    def string(name):return z.read(name).decode('utf-8')
    def upstream(name,rel):
        s=(src/'browser'/rel).read_text(encoding='utf8')
        if s.strip()!=string(name).replace('\r\n','\n').strip():raise ValueError('Different source! '+name)
        return s
    name='modules/AboutNewTabRedirector.sys.mjs'
    redir=upstream(name,'components/newtab/AboutNewTabRedirector.sys.mjs')
    changes[name]=redir[:redir.index('  get defaultURL()')]+'''  get defaultURL() {
    return "chrome://browser/content/astra/tab.html";
  }

'''+redir[redir.index('  newChannel()'):]
    # The unlocalized Astra new tab does not need the legacy Activity Stream translation observer.
    changes[name]=edit(changes[name],'observers: ["intl:l10n-sources-changed"],','observers: [],')
    name=content+'browser-main.js'
    changes[name]=upstream(name,'base/content/browser-main.js')+'\nServices.scriptloader.loadSubScript("chrome://browser/content/astra/control-141.js", this);\n'
    if test:changes[name]+=chr(10)+(root/'smoke.js').read_text(encoding='utf8')
    name='actors/AboutNewTabChild.sys.mjs'
    changes[name]=edit(string(name),'async handleEvent(event) {','''async handleEvent(event) {
    if (/^about:(newtab|home)(?:[?#]|$)/.test(this.document.documentURI)) {
      if (event.type === "DOMContentLoaded") {
'''+(root/'icons-child.inc.js').read_text(encoding="utf8")+'''
        const action=await this.sendQuery("AstraStartup");
        if (action && this.document) {
          this.document.documentElement.setAttribute("data-astra-start", action);
          this.contentWindow.dispatchEvent(new this.contentWindow.Event("AstraStartup"));
        }
      }
      return; // Astra ships its own local document, no Activity Stream.
    }''')
    name='actors/AboutNewTabParent.sys.mjs'
    changes[name]=edit(string(name),'async receiveMessage(message) {',"""async receiveMessage(message) {
"""+(root/'icons-parent.inc.js').read_text(encoding='utf8')+"""
      if (message.name === "AstraStartup") {
        const tab=this.browsingContext.top.embedderElement;
        if(!tab)return "";
        const action=tab.getAttribute("astra-start");
        tab.removeAttribute("astra-start");
        return action || "";
      }""")
    changes[name]="const astraIcons=new Map();\n"+changes[name]
    # Route native commands before XUL opens a popup or falls back to about:addons.
    name=content+'downloads/downloads.js'
    changes[name]=edit(string(name),'showPanel(openedManually = false, isKeyPress = false) {',"""showPanel(openedManually = false, isKeyPress = false) {
    if (window.AstraControl) {
      if (openedManually) window.AstraControl.tray("downloads");
      return;
    }""")
    name=content+'browser-addons.js'
    changes[name]=edit(string(name),'async togglePanel(aEvent, reason) {',"""async togglePanel(aEvent, reason) {
    if (window.AstraControl && !CustomizationHandler.isCustomizing() && reason !== "extension_browser_action_popup") {
      if (aEvent?.type==="mousedown" && aEvent.button!==0) return;
      if (aEvent?.type==="keypress" && ![" ","Enter"].includes(aEvent.key)) return;
      window.AstraControl.tray("extensions");
      return;
    }""")
    name=content+'browser-sets.js'
    data=string(name)
    for cmd,page in [('Tools:Downloads','downloads'),('Tools:Addons','extensions'),('cmd_openUnifiedExtensionsPanel','extensions')]:
        case='case "'+cmd+'":'
        data=edit(data,case,case+'\n            if(window.AstraControl){window.AstraControl.tray("'+page+'");break;}')
    changes[name]=data
    name=content+'browser.xhtml'   
    changes[name]=edit(string(name),'</head>','<link rel="stylesheet" href="chrome://browser/content/astra/chrome.css" />\n</head>')
    changes[content+'astra/sample1440.mp4']=(root/'sample1440.mp4').read_bytes()
    name='chrome/browser/skin/classic/browser/urlbar.css'
    changes[name]=string(name)+'\n'+(root/'address.css').read_text(encoding='utf8')
    for f in ui.iterdir():
        if f.is_file():changes[content+'astra/'+f.name]=f.read_bytes()
    changes['actors/AstraNightChild.sys.mjs']=(root/'NightChild.sys.mjs').read_bytes()
    for side in ['Child','Parent']:
        changes['actors/AstraStore'+side+'.sys.mjs']=(root/('StoreBridge'+side+'.sys.mjs')).read_bytes()
    for module in ('AstraImport','AstraRuntime'):
        changes['modules/'+module+'.sys.mjs']=(root/(module+'.sys.mjs')).read_bytes()
    js=(root/'controls.inc.js').read_text(encoding='utf8').replace('__ASTRA_MAP__',(root/'mappings.json').read_text(encoding='utf8'))
    js+="\n"+(root/'panels.inc.js').read_text(encoding='utf8')+"\n"+(root/'compat.inc.js').read_text(encoding='utf8')+'\n'+(root/'deck.inc.js').read_text(encoding='utf8')
    changes[content+'astra/control.js']=changes[content+'astra/control.js'].replace(b'/* ASTRA_CONTROLS */',js.encode('utf8'))
    changes[content+'astra/chrome.css']+=(root/'chrome-extra.css').read_bytes()+b'\n'+(root/'panels.css').read_bytes()+b'\n'+(root/'deck.css').read_bytes()
    if not test:
        night='actors/AstraNightChild.sys.mjs'
        changes[night]=re.sub(rb'/\* QA_START \*/.*?/\* QA_END \*/',b'',changes[night],flags=re.S)
        script=content+'astra/control.js'
        changes[script]=re.sub(rb'/\* QA_START \*/.*?/\* QA_END \*/',b'',changes[script],flags=re.S)
    else:
        changes[content+'astra/tab.js']+=b'''
async function runPersistenceQA(){
 for(let i=0;i<180&&(!db||!root.dataset.astraStart||!cache.has('astra.style')&&!cache.has('astra.welcome'));i++)await new Promise(r=>setTimeout(r,100));
 if(root.dataset.astraStart==='persist'){
  config.size=82;save('astra.style',config).oncomplete=()=>document.title='SAVED'
 }else if(root.dataset.astraStart==='check'){
  document.title='SIZE='+config.size;config.size=76;update()
 }
}
runPersistenceQA();
'''
        changes[content+'astra/tab.js']+=(root/'tile_test.js').read_bytes()
    # Version script cache keys across UI releases on the same Gecko version.
    changes[content+'astra/control-141.js']=changes[content+'astra/control.js']
    for name in z.namelist():
        if name.endswith(('/branding/brand.ftl','/branding/brand.properties')):
            changes[name]='\n'.join(x.replace('Mozilla Firefox','Astra Browser').replace('Firefox','Astra').replace('= Mozilla','= Astra') if not x.startswith(('trademarkInfo','#')) else x for x in string(name).splitlines())+'\n'
        if name.startswith('chrome/browser/content/branding/'):
            fn=name.split('/')[-1]
            if (brand/fn).exists():changes[name]=(brand/fn).read_bytes()
            if fn in ['about-logo.png','about-logo@2x.png']:changes[name]=(brand/'icon256.png').read_bytes()
            if fn=='about-logo.svg':changes[name]=(brand/'icon.svg').read_bytes()
            if 'wordmark.svg' in fn:changes[name]=(ui/'astra.svg').read_bytes()
    # Ship Astra Clips through Firefox's compiled-in extension registry.
    clips=root/'clips'
    name=content+'built_in_addons.json'
    registry=json.loads(string(name))
    ext=json.loads((clips/'manifest.json').read_text(encoding='utf8'))
    prefix='chrome/browser/builtin-addons/astra-clips/'
    registry['builtins'].append(dict(addon_id=ext['browser_specific_settings']['gecko']['id'],addon_version=ext['version'],res_url='resource://builtin-addons/astra-clips/'))
    changes[name]=json.dumps(registry)
    code=(clips/'clips.js').read_text(encoding='utf8')
    if test:
        ext['content_scripts'][0]['matches'].append('http://127.0.0.1/watch*')
        code=code.rsplit('})();',1)[0]+(root/'clip_test.js').read_text(encoding='utf8')+'\n})();'
    for asset in ('popup.html','popup.js','popup.css','clip.svg','background.js'):
        changes[prefix+asset]=(clips/asset).read_bytes()
    changes[prefix+'manifest.json']=json.dumps(ext)
    changes[prefix+'clips.js']=code
    js=(clips/'gifenc.mjs').read_text(encoding='utf8')
    if 'ct as GIFEncoder' not in js:raise ValueError('check gifenc exports')
    changes[prefix+'encoder.js']='var AstraEncoder=(()=>{'+js.rsplit('export{',1)[0]+';return {GIFEncoder:ct,applyPalette:nt,quantize:H}})();'
    changes[prefix+'LICENSE.md']=(clips/'LICENSE.md').read_bytes()
    shutil.copy(clips/'LICENSE.md',target/'gifenc-LICENSE.md')
    name='defaults/preferences/firefox-branding.js'
    changes[name]=string(name).replace('"about:welcome"','""')+'\n'+(root/'prefs.js').read_text(encoding='utf8')
    with zipfile.ZipFile(out/jar,'w') as dest:
        for name in z.namelist():
            if name not in changes:dest.writestr(name,transform(name,z.read(name)))
        for name,d in changes.items():dest.writestr(name,d)
    jar='omni.ja'
    z=read_jar(base/jar)
    with zipfile.ZipFile(out/jar,'w') as dest:
        for name in z.namelist():
            data=z.read(name)
            if name.endswith('/aboutNetError.css'): data+=b'\n'+(ui/'error.css').read_bytes()
            dest.writestr(name,transform(name,data))
    print('Astra | Gecko',ver,'|',out)
def compile_cs(source,path,extra=[]):
    compiler=Path(os.environ['WINDIR'])/'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
    subprocess.run([compiler,'/nologo','/target:winexe','/platform:x64','/codepage:65001','/optimize+','/win32icon:'+str(brand/'Astra.ico'),'/out:'+str(path),'/r:System.IO.Compression.dll','/r:System.IO.Compression.FileSystem.dll',root/'DefaultBrowser.cs',*extra,root/source],check=True)
def package():
    pack=work/'payload141.zip'
    with zipfile.ZipFile(pack,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        for f in target.rglob('*'):
            if f.is_file():z.write(f,f.relative_to(target))
    compile_cs('Setup.cs',target.parent/'AstraSetup.exe',[str(root/'ShellIdentity.cs'),'/resource:'+str(pack)+',Astra.zip'])
if __name__=='__main__':
    if '--package-only' not in sys.argv:
        if not test and '--quick' not in sys.argv:prepare()
        assemble()
        compile_cs('Launcher.cs',target/'Astra.exe',['/define:ASTRA_QA'] if test else [])
        rust=shutil.which('rustc') or work/'rust/bin/rustc.exe'
        subprocess.run([rust,'--edition=2021','-C','opt-level=z','-C','strip=symbols','-C','panic=abort',root/'presence.rs','-o',target/'AstraPresence.exe'],check=True)
    if not test and '--quick' not in sys.argv:package()


