$ErrorActionPreference='Stop'
Set-Location -LiteralPath (Resolve-Path "$PSScriptRoot/../../..")
$env:MOZ_HEADLESS='1'
$env:MOZ_HEADLESS_WIDTH='1908'
$env:MOZ_HEADLESS_HEIGHT='970'
$env:TOOLBAR141='1'
py -3.14 -B -X utf8 outputs/v1.4.1/src/build.py --smoke
if($LASTEXITCODE){throw 'build failed'}
$target=(Resolve-Path work/Test141).Path
$env:ASTRA_UPGRADE_ID=[Guid]::NewGuid().ToString('N')
$p=(New-Item -ItemType Directory "$target/upgrade-$env:ASTRA_UPGRADE_ID").FullName
$p | Set-Content work/last141-test.txt -Encoding utf8NoBOM
@"
user_pref("astra.density","small");
user_pref("astra.tone","oled");
user_pref("astra.glass","low");
user_pref("astra.corner","soft");
user_pref("browser.toolbars.bookmarks.visibility","always");
user_pref("browser.sessionstore.resume_from_crash", false);
"@ | Set-Content "$p/user.js" -Encoding utf8NoBOM
& {
 '6390000000000'|Set-Content "$p/astra-build.txt" -NoNewline
 New-Item "$p/startupCache" -ItemType Directory -Force|Out-Null
 if(Test-Path 'work/profile13-release/startupCache/scriptCache.bin'){
  Copy-Item 'work/profile13-release/startupCache/*' -Destination "$p/startupCache"
  (Get-Content 'work/profile13-release/compatibility.ini' -Raw).Replace('QA13','Test141')|Set-Content "$p/compatibility.ini" -Encoding utf8NoBOM
 }
 'previous'|Set-Content "$p/startupCache/old-version.test"
}
for($i=0;$i -lt 2;$i++){
 $proc=Start-Process -FilePath "$target/Astra.exe" -WindowStyle Hidden -PassThru -Wait
 if($proc.ExitCode -ne 0){throw "launcher $($proc.ExitCode)"}
 if(Test-Path "$p/startupCache/old-version.test"){throw 'stale startup cache'}
 if((Get-Content "$p/astra-build.txt" -Raw) -notmatch '^141-[0-9]+$'){throw 'no acknowledgement'}
 if(!$i){'preserve'|Set-Content "$p/startupCache/warm.test"}
}
if(!(Test-Path "$p/startupCache/warm.test")){throw 'unexpected second purge'}
$tests=Get-Content "$p/first.json" -Raw|ConvertFrom-Json
$second=Get-Content "$p/restart.json" -Raw|ConvertFrom-Json
if(!$tests[1].offer -or $second[1].offer -or !$tests[4][1]){throw 'default offer'}
if($tests[2][1] -eq '0' -or $tests[2][2] -eq '0'){throw 'no fallback'}
foreach($s in @($tests[1],$tests[3],$tests[5],$tests[6],$tests[7],$second[1])){
 if(!$s.ready -or !$s.workspace -or $s.menu -ne 'Меню' -or $s.word -notlike '*/astra.svg'){throw 'toolbar'}
 if($s.logo[1] -lt $s.button[1] -or $s.logo[1]+$s.logo[3] -gt $s.button[1]+$s.button[3] -or $s.logo[2] -le 0){throw 'logo'}
 foreach($ic in $s.icons){if($ic[1] -ne 1 -or $ic[2][2] -lt 15 -or $ic[3] -ne '1'){throw 'icon'}}
}
'Toolbar, cache refresh, warm restart, fallback, three densities and prompt passed.'
