@echo off
setlocal
if exist frontend-dev.log del /q frontend-dev.log
if exist frontend-dev.err.log del /q frontend-dev.err.log
start "lab-meeting-frontend-dev" /b cmd /c "npm run dev -- --host 127.0.0.1 --port 5173 1>frontend-dev.log 2>frontend-dev.err.log"
