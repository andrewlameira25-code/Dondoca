Set objShell = CreateObject("WScript.Shell")
Set objFSO = CreateObject("Scripting.FileSystemObject")

strRoot = objFSO.GetParentFolderName(WScript.ScriptFullName)
strScript = strRoot & "\whatsapp-worker\scripts\start-background.ps1"

strCmd = "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & strScript & """"
objShell.Run strCmd, 0, False
