$ErrorActionPreference = "Stop"
Write-Host "Blender bridge: requires Python 3.10+, GitHub CLI and Blender."
$blender = Read-Host "Full path to blender.exe (without quotes)"
py -3 "$PSScriptRoot\agent.py" --blender $blender --watch
