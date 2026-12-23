# Only on the ephemeral GitHub Actions runner.
$ErrorActionPreference = "Stop"
if ($env:GITHUB_ACTIONS -ne "true") { throw "Run this workflow on GitHub Actions." }
if (!(Get-Command ffmpeg -ErrorAction SilentlyContinue)) {
  choco install ffmpeg --yes --no-progress --limit-output
  if ($LASTEXITCODE) { throw "ffmpeg unavailable" }
}
Set-Location (Join-Path $PSScriptRoot '..\windows')
$P = Join-Path $env:RUNNER_TEMP '测试 30sec'
.\setup.cmd new "$P"
if ($LASTEXITCODE) { throw "new failed" }
$env:JIANYING_DRAFTS_ROOT = (New-Item -ItemType Directory "$P\scratch").FullName
.\setup.cmd qc ".\demo\参考成片.mp4"
if ($LASTEXITCODE) { throw "qc failed" }
$shots = Import-Csv "$P\00_plan\shots.csv" -Encoding UTF8
foreach ($s in $shots) {
  $id = $s.镜头
  New-Item -ItemType Directory "$P\03_frames\$id" | Out-Null
  ffmpeg -v error -f lavfi -i "color=c=blue:s=320x180:r=30" -frames:v $($s.帧数_30fps) "$P\03_frames\$id\%04d.png"
  if ($LASTEXITCODE) { throw "sample failed" }
  .\setup.cmd frames "$P\03_frames\$id" $($s.帧数_30fps) "$P\04_clips\$id.mp4"
  if ($LASTEXITCODE) { throw "Check $id" }
}
.\setup.cmd assemble "$P"
if ($LASTEXITCODE) { throw "offline assembly failed" }
$file = "$P\06_edit\rough-cut.json"
$plan = Get-Content $file -Encoding UTF8 -Raw | ConvertFrom-Json
if ($plan.projectId -or $plan.operations.Count -ne 7) {throw "invalid offline plan"}
Move-Item $file "$P\06_edit\offline.json"
.\setup.cmd assemble "$P" "fixture-only"
if ($LASTEXITCODE) { throw "Plus assembly failed" }
$plan = Get-Content $file -Encoding UTF8 -Raw | ConvertFrom-Json
if ($plan.projectId -ne 'fixture-only' -or $plan.openAfter -or $plan.operations.Count -ne 7) {throw "invalid Plus plan"}
Write-Host "Verified 900 frames and both rough-cut plans."
