$env:ASTRA_YT_TEST='0'
$env:MOZ_HEADLESS='1'
$ErrorActionPreference='Stop'
Set-Location -LiteralPath (Resolve-Path "$PSScriptRoot/../../..")
if(!(Test-Path work/clip.webm)){Copy-Item outputs/v1.4.1/src/fixture.webm work/clip.webm}
py -3.14 -B -X utf8 outputs/v1.4.1/src/build.py --smoke
if($LASTEXITCODE){throw 'build failed'}
$profileName=if($env:LAYOUT14){'layout141-final'}elseif($env:WEB14){'web141-final'}elseif($env:DECK14){'deck141-final'}else{'suite141-final'}
$p=(New-Item -ItemType Directory -Force work/$profileName).FullName
@"
user_pref("browser.dom.window.dump.enabled", true);
user_pref("devtools.console.stdout.chrome", true);
user_pref("devtools.console.stdout.content", true);
user_pref("javascript.options.showInConsole", true);
user_pref("browser.sessionstore.resume_from_crash", false);
"@ | Set-Content work/$profileName/user.js
$fixture=Start-Process -FilePath (Get-Command node).Source -ArgumentList 'outputs/v1.4.1/src/fixture.cjs' -PassThru -WindowStyle Hidden
$ini=(Resolve-Path work/Test141/runtime/browser/application.ini).Path
$run=Start-Process -FilePath .\work\Test141\runtime\AstraEngine.exe -ArgumentList "-app `"$ini`" -headless -purgecaches -no-remote -profile `"$p`"" -WindowStyle Hidden -PassThru -RedirectStandardError work/${profileName}-err.log -RedirectStandardOutput work/${profileName}-out.log
$run.WaitForExit(270000)
if(!$fixture.HasExited){$fixture.Kill()}
Get-Content work/$profileName/report.json -Tail 16
if(!$run.HasExited){throw "Timeout"}
if($env:WEB14 -or $env:DECK14){
 $checks=Get-Content work/$profileName/report.json -Raw -Encoding utf8 | ConvertFrom-Json
 if($env:WEB14){
  $info=$checks[2][1].Substring(7) | ConvertFrom-Json
  if($info[0] -notmatch 'Gecko/20100101 Firefox/162\.0$' -or ($info[1..6] -contains $false) -or $checks[3][1] -notmatch 'Sign in to GitHub' -or $checks[4][1] -notmatch 'github/gitignore' -or $checks[5] -notlike '*Обычный режим*Хранилище доступно*'){throw 'Check GitHub / identity'}
 }else{
  foreach($n in 3,5,7,8){
    $item=$checks[$n]
    if($item[0] -ne $item[1] -or !$item[2] -or !$item[3] -or !$item[4] -or $item[5] -or $item[6] -eq 'open' -or $item[7] -eq 'open'){throw 'Check native panels'}
  }
  if($checks[12][1] -ne 'Nested true true true true true' -or $checks[13][1] -ne 'Nested false false false false false'){throw 'Check site profiles'}
 }
 return
}
if($env:FAST_QA -or $env:LAYOUT14){return}
$r=Get-Content work/$profileName/report.json -Raw -Encoding utf8 | ConvertFrom-Json
if(($r -notcontains "Ctrl+K true") -or ($r -notcontains "SIZE=82") -or !$r[2].extension -or !$r[5].StartsWith("QA: 320")){throw "Test failed"}
if($r[7].bookmarks -ne 1 -or $r[7].history -ne 1 -or $r[8].skipped -ne 2 -or !$r[9][1]){throw 'Import / night failed'}
if($r[10].native[1] -or !$r[10].native[4] -or !$r[10].early[1] -or $r[10].late[1] -or $r[10].shell[1] -or $r[10].off[4]){throw 'Theme precedence'}
if($r[11] -notmatch '^ICON:[1-9]' -or $r[12] -ne '1587890718360473682'){throw 'Tile or discord'}
if(!$r[13].bookmarks.rows -or !$r[13].history.rows -or !$r[13].extensions.rows){throw 'Lists'}
foreach($panel in $r[13].PSObject.Properties.Value){if($panel.brand -or $panel.error){throw 'Panel regression'}}
if($r[14] -ne 'UA true true'){throw 'User agent'}
if($env:STORE_QA -and (!$r[15].storeButton -or $r[16].seen -notcontains 'webextension-permission-prompt')){throw 'Store'}
if(!(Get-ChildItem work/$profileName/Astra-*.gif)){throw "No GIF"}


