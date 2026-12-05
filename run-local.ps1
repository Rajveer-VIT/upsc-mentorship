# Starts backend (http://localhost:5126) and frontend (http://localhost:3000) for local testing.
# Local backend uses a SQLite file (backend/src/Api/local-dev.db) — the live database is never touched.
$root = $PSScriptRoot
$env:Path = "C:\Program Files\nodejs;C:\Program Files\dotnet;" + $env:Path

# Stop anything left over from earlier runs.
Get-Process Api -ErrorAction SilentlyContinue | Stop-Process -Force

$backend = @"
`$env:Path = 'C:\Program Files\dotnet;' + `$env:Path
Remove-Item Env:ConnectionStrings__DefaultConnection, Env:JwtSettings__SecretKey -ErrorAction SilentlyContinue
Set-Location '$root\backend\src\Api'
dotnet run --launch-profile http
"@
$frontend = @"
`$env:Path = 'C:\Program Files\nodejs;' + `$env:Path
Set-Location '$root\frontend'
npm.cmd run dev
"@

Start-Process powershell -ArgumentList '-NoExit', '-Command', $backend
Start-Process powershell -ArgumentList '-NoExit', '-Command', $frontend
Write-Host "Backend and frontend are starting in two new windows."
Write-Host "Wait ~1 minute, then open http://localhost:3000/books"
