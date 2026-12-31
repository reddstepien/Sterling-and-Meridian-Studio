@echo off
if not exist "%~dp0.env" (
  >"%~dp0.env" echo TELEGRAM_USERNAME=ZanxPapi
  >>"%~dp0.env" echo TELEGRAM_BOT_TOKEN=
)
start "" notepad "%~dp0.env"
