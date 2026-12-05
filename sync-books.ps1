# Copies all 44 books from the Eshwar package into the project.
#   PDFs  -> backend\src\Api\Storage\Books\NN_key\   (private, never public)
#   JPGs  -> frontend\public\books\NN_key\           (gallery 1..5)
# Then verifies every file by size.
param([string]$Package = "$env:USERPROFILE\Downloads\UPSCwithEshwar_FINAL_Website_Package\UPSCwithEshwar_FINAL_Website_Package")
$root = $PSScriptRoot
$storage = "$root\backend\src\Api\Storage\Books"
$public  = "$root\frontend\public\books"

foreach ($d in Get-ChildItem $Package -Directory) {
    New-Item -ItemType Directory -Force -Path "$storage\$($d.Name)", "$public\$($d.Name)" | Out-Null
    Copy-Item "$($d.FullName)\*.pdf" "$storage\$($d.Name)" -Force
    Copy-Item "$($d.FullName)\*.jpg" "$public\$($d.Name)" -Force
    Write-Host "copied $($d.Name)"
}

$bad = 0
foreach ($d in Get-ChildItem $Package -Directory) {
    foreach ($f in Get-ChildItem $d.FullName -File) {
        $t = if ($f.Extension -eq '.pdf') { "$storage\$($d.Name)\$($f.Name)" } else { "$public\$($d.Name)\$($f.Name)" }
        if (-not (Test-Path $t) -or (Get-Item $t).Length -ne $f.Length) { $bad++; Write-Host "MISSING: $t" -ForegroundColor Red }
    }
}
$pdf = (Get-ChildItem $storage -Recurse -Filter *.pdf).Count
$jpg = (Get-ChildItem $public -Recurse -Filter *.jpg).Count
Write-Host "PDFs: $pdf / 88   Images: $jpg / 220   Problems: $bad" -ForegroundColor $(if ($bad) { 'Red' } else { 'Green' })
