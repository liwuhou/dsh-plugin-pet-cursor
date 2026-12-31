@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0"

if not defined VCToolsInstallDir (
  set "VCVARS="
  if exist "%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe" (
    for /f "usebackq tokens=*" %%i in (`"%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe" -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath`) do (
      if exist "%%i\VC\Auxiliary\Build\vcvars64.bat" set "VCVARS=%%i\VC\Auxiliary\Build\vcvars64.bat"
    )
  )
)
if not defined VCToolsInstallDir if not defined VCVARS if exist "%ProgramFiles%\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat" set "VCVARS=%ProgramFiles%\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat"
if not defined VCToolsInstallDir if not defined VCVARS if exist "%ProgramFiles%\Microsoft Visual Studio\2022\Professional\VC\Auxiliary\Build\vcvars64.bat" set "VCVARS=%ProgramFiles%\Microsoft Visual Studio\2022\Professional\VC\Auxiliary\Build\vcvars64.bat"
if not defined VCToolsInstallDir if not defined VCVARS if exist "%ProgramFiles%\Microsoft Visual Studio\2022\Enterprise\VC\Auxiliary\Build\vcvars64.bat" set "VCVARS=%ProgramFiles%\Microsoft Visual Studio\2022\Enterprise\VC\Auxiliary\Build\vcvars64.bat"
if not defined VCToolsInstallDir if not defined VCVARS if exist "%ProgramFiles%\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat" set "VCVARS=%ProgramFiles%\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat"
if not defined VCToolsInstallDir (
  if not defined VCVARS (
    echo ERROR: Visual Studio 2022 vcvars64.bat not found.
    exit /b 1
  )
  call "%VCVARS%" || exit /b 1
)

where cl >nul 2>nul || (echo ERROR: cl.exe not found in PATH.& exit /b 1)
where rc >nul 2>nul || (echo ERROR: rc.exe not found in PATH.& exit /b 1)

set "OUT=..\..\dist\native"
if not exist "%OUT%" mkdir "%OUT%" || exit /b 1

if /i not "%~1"=="quick" (
  set "NEED_NPM=1"
  if exist "node_modules\@napi-rs\canvas" set "NEED_NPM=0"
  if defined CATCURSOR_BROWSER if exist "%CATCURSOR_BROWSER%" set "NEED_NPM=0"
  if defined CHROME_PATH if exist "%CHROME_PATH%" set "NEED_NPM=0"
  if defined EDGE_PATH if exist "%EDGE_PATH%" set "NEED_NPM=0"
  if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "NEED_NPM=0"
  if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "NEED_NPM=0"
  if exist "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe" set "NEED_NPM=0"
  if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "NEED_NPM=0"
  if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "NEED_NPM=0"
  if exist "%LOCALAPPDATA%\Microsoft\Edge\Application\msedge.exe" set "NEED_NPM=0"
  if "!NEED_NPM!"=="1" (
    call npm ci --no-audit --no-fund || exit /b 1
  ) else (
    echo Skipping npm ci ^(local canvas or system Chrome/Edge detected^).
  )
  node bake.cjs "%OUT%" || exit /b 1
)

if not exist "%OUT%\accessories.bin" (echo ERROR: Run full bake first.& exit /b 1)
rc /nologo /fo "%OUT%\app.res" app.rc || exit /b 1
cl /nologo /O2 /std:c++17 /utf-8 /W4 /EHsc /MT /DUNICODE /D_UNICODE /I"%OUT%" /Fo"%OUT%\main.obj" /Fe"%OUT%\CatCursor.exe" main.cpp "%OUT%\app.res" user32.lib gdi32.lib shell32.lib ole32.lib windowscodecs.lib shcore.lib /link /SUBSYSTEM:WINDOWS /MANIFEST:NO /OPT:REF /OPT:ICF || exit /b 1

for %%F in ("%OUT%\CatCursor.exe") do echo Built %%~fF ^(%%~zF bytes^)
