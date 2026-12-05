# Pushes this folder's changes to a new branch of the GitHub repo, ready for a Pull Request.
# This folder is a ZIP download (no git history), so the script clones the real repo,
# copies the current files over it, commits on a new branch and pushes.
# Book PDFs, databases and local secrets are never included (see .gitignore + checks below).
#
#   powershell -ExecutionPolicy Bypass -File push-to-github.ps1 -RepoUrl https://github.com/OWNER/upsc-mentorship.git
param(
    [Parameter(Mandatory)][string]$RepoUrl,
    [string]$Branch = "digital-book-store",
    [string]$Base = "main"
)
$ErrorActionPreference = "Stop"
$src  = $PSScriptRoot
$work = Join-Path $env:TEMP "upsc-push"

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Write-Host "Git is not installed. Install it from https://git-scm.com/download/win, reopen PowerShell, and run this again." -ForegroundColor Red; exit 1
}
if (-not (git config --global user.email)) {
    Write-Host 'Set your git identity first:  git config --global user.name "Your Name";  git config --global user.email "you@example.com"' -ForegroundColor Red; exit 1
}

# 1. Fresh clone of the repo
if (Test-Path $work) { Remove-Item $work -Recurse -Force }
git clone --branch $Base $RepoUrl $work
if ($LASTEXITCODE) { Write-Host "Clone failed. Check the repo URL and that you are logged in to GitHub." -ForegroundColor Red; exit 1 }
Push-Location $work
try {
    git checkout -b $Branch
    if ($LASTEXITCODE) { throw "Could not create branch $Branch" }

    # 2. Copy current files over the clone (mirror), skipping build output, PDFs, databases and secrets
    robocopy $src $work /MIR /NFL /NDL /NJH /NJS /NP `
        /XD .git node_modules .next out bin obj publish _old_publish_output .tools .vs .vscode "$src\frontend\Books" "$src\backend\src\Api\Storage\Watermarked" `
        /XF *.pdf *.db *.db-shm *.db-wal .env .env.local appsettings.Development.json appsettings.Secrets.json *.user | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "Copy failed (robocopy code $LASTEXITCODE)" }

    git add -A

    # 3. Safety checks on what is staged
    $staged = git diff --cached --name-only
    $bad = $staged | Where-Object { $_ -match '\.(pdf|db)$|\.env|appsettings\.(Development|Secrets)\.json$' }
    if ($bad) { throw "Refusing to push private files:`n$($bad -join "`n")" }
    $big = $staged | Where-Object { (Test-Path $_) -and (Get-Item $_).Length -gt 50MB }
    if ($big) { throw "Files over 50 MB:`n$($big -join "`n")" }
    if (-not $staged) { Write-Host "Nothing changed compared with $Base." -ForegroundColor Yellow; exit 0 }

    Write-Host "`nFiles in this change: $(@($staged).Count)" -ForegroundColor Cyan
    git diff --cached --stat | Select-Object -Last 1

    # 4. Commit and push
    git commit -q -m @'
Digital book store: real catalog, digital orders, admin updates

- Catalog (books-catalog.json): titles, badges, promises, features and chapters checked against each book's cover and contents; Book B pages get their own text
- Seed: refreshes a book only when its catalog entry changes, so Admin edits survive restarts; bundles refresh too
- Admin: digital order view (cancel & refund with reason), sample leads tab + CSV, PDF file check, stable slugs on rename
- Orders: customers cannot self-cancel delivered PDFs; invoice shows digital delivery; My Orders shows Download PDFs
- Store UI: combos listed under Bundles, better search, numbered chapter list, sample consent opt-in
- Policies: Delivery Policy for digital books; Terms/Privacy mention the licence mark
- .gitignore: book PDFs and frontend/Books are never committed
'@
    git push -u origin $Branch
    if ($LASTEXITCODE) { throw "Push failed. Make sure you have write access to the repo." }

    $web = $RepoUrl -replace '\.git$', '' -replace '^git@github\.com:', 'https://github.com/'
    Write-Host "`nPushed. Open this link to create the Pull Request:" -ForegroundColor Green
    Write-Host "$web/compare/$Base...$Branch`?expand=1" -ForegroundColor Green
}
finally { Pop-Location }
