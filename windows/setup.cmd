@echo off
setlocal
set PYTHONUTF8=1
set PYTHONDONTWRITEBYTECODE=1
py -3.12 -c "import sys" >nul 2>&1
if errorlevel 1 goto usepython
py -3.12 -X utf8 -B "%~dp0scripts\manage.py" %*
exit /b %errorlevel%
:usepython
python -X utf8 -B "%~dp0scripts\manage.py" %*
exit /b %errorlevel%
