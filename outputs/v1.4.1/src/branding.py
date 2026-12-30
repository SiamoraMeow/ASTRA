# SPDX-License-Identifier: MPL-2.0
"""Customize UI resources in both Gecko archives without altering protocol identifiers."""
import re
from pathlib import Path
src=Path(__file__).parent
brand=src/'brand'
internal=(src/'internal.css').read_bytes()
badge=(brand/'orbit.svg').read_bytes()
symbol=(brand/'icon.svg').read_bytes()
styles={'preferences.css','aboutaddons.css','aboutLogins.css','aboutPrivateBrowsing.css','aboutSupport.css','aboutProfiles.css','aboutProcesses.css','aboutDialog.css','places.css','aboutconfig.css','aboutDownloads.css','aboutSessionRestore.css','aboutKeyboard.css','aboutPolicies.css','aboutpermissions.css','aboutThirdParty.css','aboutNetworking.css','aboutPerformance.css','aboutUnloads.css','aboutWindowsMessages.css','aboutServiceWorkers.css','aboutGlean.css','aboutTelemetry.css','aboutMemory.css','aboutDebugging.css','sidebar-panel-header.css','sidebar-panel-switcher.css','aboutWelcome.css','aboutNewInstall.css','aboutRights.css','aboutDialog-appUpdater.css','aboutHttpsOnlyError.css','aboutCache.css','aboutReader.css'}
styles.discard('aboutReader.css') # respect the user's reader palette
def transform(name,data):
    if '/devtools/' in name or '/builtin-addons/' in name:return data
    leaf=name.split('/')[-1]
    if leaf=='default-bookmarks.html':
        return data.split(b'<dl>')[0]+b'<dl></dl></body></html>'
    if leaf=='aboutaddons-utils.mjs':return re.sub(rb'export function isDiscoverEnabled\(\) \{.*?\n\}',b'export function isDiscoverEnabled() { return false; }',data,count=1,flags=re.S)
    if leaf=='places.css':return data+b'\n@-moz-document url("chrome://browser/content/places/places.xhtml"){\n'+internal+b'\n}'
    if leaf in styles:
        return data+b'\n'+(internal.split(b'\n',1)[1] if leaf in ('aboutLogins.css','aboutaddons.css') else internal)
    if name.endswith('/preferences/preferences.js'):
        data=data.replace(b'? "paneSync"',b'? "paneHome"').replace(b'redesignEnabled ? "sync" : "general"',b'redesignEnabled ? "home" : "general"')
    if leaf=='utilityOverlay.js':
        data=data.replace(b'function openAboutDialog() {',b'function openAboutDialog() {\n  if(window.AstraControl){window.AstraControl.open("about");return;}')
    if leaf.endswith('.svg'):
        if leaf in {'firefox.svg','window-firefox.svg','firefox-view.svg','share-firefox.svg','fox-tail.svg','firefox-enterprise.svg'}:return symbol
        if re.search(r'(^kit-|^br-.*(?:fox|kit)-|^fox-|^firefox-mascot-|^sync-illustration|cpm-fox-|^puzzle-fox|^smiling-fox-|^firefox-motion-)',leaf):return badge
    if '/branding/' in name and leaf in ('about-logo-private.png','about-logo-private@2x.png','about.png'):return (brand/'icon256.png').read_bytes()
    if name.endswith('/branding/document.ico'):return (brand/'Astra.ico').read_bytes()
    if leaf.endswith(('.ftl','.properties')) and ('localization/' in name or '/locale/' in name):
        if b'Firefox' not in data:return data
        def display(line):
            if line.lstrip().startswith(('#','trademarkInfo','!')):return line
            if '=' in line:
                key,sep,value=line.partition('=')
                if value.lstrip().startswith(('http://','https://','chrome://','resource://')):return line
                prefix=key+sep
            else:prefix='';value=line
            value=value.replace('Firefox Monitor','Monitor').replace('Firefox Relay','Relay').replace('Firefox Profiler','Profiler').replace('Firefox Send','Send')
            value=value.replace('Mozilla Firefox','Astra Browser').replace('Firefox View','Astra Space').replace('Firefox Suggest','Astra Search').replace('Firefox Labs','ASTRA Labs')
            return prefix+re.sub(r'(?<![\w./-])Firefox\b','ASTRA',value)
        data=''.join(display(l) for l in data.decode('utf8').splitlines(keepends=True)).encode('utf8')
    return data
