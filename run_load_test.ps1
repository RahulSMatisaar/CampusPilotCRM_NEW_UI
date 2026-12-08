<#
.SYNOPSIS
  Runs the CRM mobile k6 test (crm_mobile_load_test.js) against STAGING and saves a report.

.DESCRIPTION
  Safe by default: smoke mode, one user, one pass, read-only.
  Load mode climbs in steps (10%, 25%, 50%, 75%, 100% of -Vus) and stops itself if more
  than 20% of requests fail for a minute.
  Communication (SMS / WhatsApp / email) is not part of this test.

  Every run saves a folder under .\reports\<time>\ with:
    summary.json            all k6 metrics
    endpoints.csv           per endpoint: requests, avg, median, p90, p95, max, failure %
    roles.csv               the same per role (counsellor / rm / admin)
    dashboard.html          charts over time (needs a recent k6)
    console.txt             everything printed in the window
    raw.csv                 every single request (only with -RawCsv, can be large)

.EXAMPLE
  # 1) First run: smoke, read-only
  .\run_load_test.ps1 -AuthUrl http://HOST:9097 -LeadUrl http://HOST:9098

.EXAMPLE
  # 2) Warm-up: up to 20 users
  .\run_load_test.ps1 -AuthUrl http://HOST:9097 -LeadUrl http://HOST:9098 -Mode load -Vus 20

.EXAMPLE
  # 3) Up to 300 users
  .\run_load_test.ps1 -AuthUrl http://HOST:9097 -LeadUrl http://HOST:9098 -Mode load -Vus 300
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$AuthUrl,

    [Parameter(Mandatory = $true)]
    [string]$LeadUrl,

    [ValidateSet('smoke', 'load')]
    [string]$Mode = 'smoke',

    # Peak number of virtual users in load mode
    [int]$Vus = 20,

    # How long each step is held, like 2m
    [ValidatePattern('^\d+m$')]
    [string]$StepHold = '2m',

    # Multiplies the pauses between actions. 1 = very busy users, 3 = closer to real use
    [double]$ThinkScale = 3,

    # The k6 script, in the same folder as this file
    [string]$ScriptName = 'crm_mobile_load_test.js',

    # Optional read settings. Leave empty unless you know the real values.
    [string]$LeadIds = '',
    [string]$DropdownKeys = '',
    [string]$FollowupStatus = '',

    # Writes: status update, note, follow-up, call details
    [switch]$EnableWrites,
    [int]$StatusId = 0,
    [int]$SubStatusId = 0,

    # Registers fake devices and sends heartbeats
    [switch]$EnableHeartbeat,

    # Also save every single request to raw.csv (large for big runs)
    [switch]$RawCsv
)

$ErrorActionPreference = 'Stop'

# ---------- Checks ----------
if (-not (Get-Command k6 -ErrorAction SilentlyContinue)) {
    throw 'k6 was not found. Install it with: winget install k6'
}

$k6Script = Join-Path -Path $PSScriptRoot -ChildPath $ScriptName
if (-not (Test-Path $k6Script)) {
    throw "k6 script not found: $k6Script (use -ScriptName if the file has a different name)"
}

$usersFile = Join-Path -Path (Split-Path -Parent $k6Script) -ChildPath 'users.json'
if (-not (Test-Path $usersFile)) {
    throw "users.json not found next to the script: $usersFile"
}

$usersList = Get-Content -Path $usersFile -Raw | ConvertFrom-Json
if ($null -eq $usersList) {
    throw 'users.json is empty or is not valid JSON.'
}
foreach ($u in $usersList) {
    if (@('counsellor', 'rm', 'admin') -notcontains $u.role) {
        throw 'users.json: every login needs "role" set to counsellor, rm or admin.'
    }
}

if ($EnableWrites -and ($StatusId -le 0 -or $SubStatusId -le 0)) {
    throw 'With -EnableWrites you must pass the real -StatusId and -SubStatusId from your CRM.'
}

# ---------- Build the k6 arguments (each flag and value is a separate item) ----------
$envArgs = New-Object System.Collections.Generic.List[string]

function Add-Env([string]$Name, [string]$Value) {
    $envArgs.Add('-e')
    $envArgs.Add("$Name=$Value")
}

Add-Env 'AUTH_URL' $AuthUrl
Add-Env 'LEAD_URL' $LeadUrl
Add-Env 'PROFILE' $Mode
Add-Env 'THINK_SCALE' "$ThinkScale"

if ($Mode -eq 'load') {
    Add-Env 'TARGET_VUS' "$Vus"
    Add-Env 'STEP_HOLD' $StepHold
}
if ($LeadIds)        { Add-Env 'LEAD_IDS' $LeadIds }
if ($DropdownKeys)   { Add-Env 'DROPDOWN_KEYS' $DropdownKeys }
if ($FollowupStatus) { Add-Env 'FOLLOWUP_STATUS' $FollowupStatus }

if ($EnableWrites) {
    Add-Env 'ENABLE_WRITES' 'true'
    Add-Env 'STATUS_ID' "$StatusId"
    Add-Env 'SUB_STATUS_ID' "$SubStatusId"
}
if ($EnableHeartbeat) { Add-Env 'ENABLE_HEARTBEAT' 'true' }

# ---------- Plan and confirmation ----------
$risky = @()
$ladderText = ''
if ($Mode -eq 'load') {
    $fractions = @(0.1, 0.25, 0.5, 0.75, 1)
    $ladder = @()
    foreach ($f in $fractions) {
        $n = [math]::Round($Vus * $f, [MidpointRounding]::AwayFromZero)
        if ($n -lt 1) { $n = 1 }
        $ladder += [int]$n
    }
    $holdMinutes = [int]($StepHold -replace 'm', '')
    $totalMinutes = ($fractions.Count * (1 + $holdMinutes)) + 1
    $ladderText = ($ladder -join ' -> ')
    $risky += "LOAD: users climb $ladderText (about $totalMinutes minutes). Staging is shared."
}
if ($EnableWrites)    { $risky += 'WRITES: status updates, notes, follow-ups and call records' }
if ($EnableHeartbeat) { $risky += 'HEARTBEAT: registers fake devices under the test logins' }
if ($LeadIds -and $EnableWrites) {
    $risky += "LEAD_IDS is set: writes may hit these leads if a list returns none ($LeadIds)"
}

if ($risky.Count -gt 0) {
    Write-Host ''
    Write-Host 'This run will do the following:' -ForegroundColor Yellow
    $risky | ForEach-Object { Write-Host "  - $_" -ForegroundColor Yellow }
    Write-Host "Auth: $AuthUrl"
    Write-Host "Lead: $LeadUrl"
    Write-Host ''
    if ($Mode -eq 'load' -and $Vus -ge 100) {
        $peak = Read-Host "Type $Vus to confirm the peak number of users"
        if ($peak -ne "$Vus") {
            Write-Host 'Cancelled.'
            exit 0
        }
    }
    $answer = Read-Host 'Type STAGING to confirm this is the staging server and the team has been told'
    if ($answer -ne 'STAGING') {
        Write-Host 'Cancelled.'
        exit 0
    }
}

# ---------- Report folder ----------
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$reportDir = Join-Path -Path $PSScriptRoot -ChildPath "reports\$stamp"
New-Item -ItemType Directory -Force -Path $reportDir | Out-Null

$summaryFile   = Join-Path $reportDir 'summary.json'
$dashboardFile = Join-Path $reportDir 'dashboard.html'
$rawFile       = Join-Path $reportDir 'raw.csv'
$consoleFile   = Join-Path $reportDir 'console.txt'

# Live charts while the test runs, and an HTML copy at the end (ignored by old k6 versions)
$env:K6_WEB_DASHBOARD = 'true'
$env:K6_WEB_DASHBOARD_EXPORT = $dashboardFile

$runArgs = @('run') + $envArgs.ToArray() + @('--summary-export', $summaryFile)
if ($RawCsv) { $runArgs += @('--out', "csv=$rawFile") }
$runArgs += $k6Script

# ---------- Run ----------
$startTime = Get-Date
$transcribing = $false
try {
    Start-Transcript -Path $consoleFile | Out-Null
    $transcribing = $true
}
catch {
    Write-Host 'Could not start console recording; continuing without console.txt.'
}

Write-Host ''
Write-Host "Test start time: $($startTime.ToString('yyyy-MM-dd HH:mm:ss'))  (use this to match phone and server logs)" -ForegroundColor Cyan
if ($Mode -eq 'load') { Write-Host "Live charts: http://localhost:5665" -ForegroundColor Cyan }
Write-Host "Running: k6 $($runArgs -join ' ')"

& k6 @runArgs
$code = $LASTEXITCODE

$endTime = Get-Date
Write-Host ''
Write-Host "Test end time:   $($endTime.ToString('yyyy-MM-dd HH:mm:ss'))" -ForegroundColor Cyan

Remove-Item Env:K6_WEB_DASHBOARD -ErrorAction SilentlyContinue
Remove-Item Env:K6_WEB_DASHBOARD_EXPORT -ErrorAction SilentlyContinue

# ---------- Build the CSV reports from summary.json ----------
function Get-Metric($Metrics, [string]$Name) {
    $prop = $Metrics.PSObject.Properties[$Name]
    if ($null -eq $prop) { return $null }
    return $prop.Value
}

function Build-Rows($Metrics, [string]$Tag, [string]$Pattern) {
    $rows = @()
    foreach ($p in $Metrics.PSObject.Properties) {
        if ($p.Name -match $Pattern) {
            $label = $Matches[1]
            $d = $p.Value
            $reqs = Get-Metric $Metrics "http_reqs{${Tag}:$label}"
            $fail = Get-Metric $Metrics "http_req_failed{${Tag}:$label}"
            $failRate = $null
            if ($null -ne $fail) {
                if ($null -ne $fail.value) { $failRate = $fail.value }
                elseif ($null -ne $fail.rate) { $failRate = $fail.rate }
            }
            if ($null -eq $d.avg) { continue }
            $rows += [pscustomobject]@{
                Name        = $label
                Requests    = $(if ($null -ne $reqs) { $reqs.count } else { '' })
                Avg_ms      = [math]::Round($d.avg, 1)
                Median_ms   = [math]::Round($d.med, 1)
                P90_ms      = [math]::Round($d.'p(90)', 1)
                P95_ms      = [math]::Round($d.'p(95)', 1)
                Max_ms      = [math]::Round($d.max, 1)
                FailPercent = $(if ($null -ne $failRate) { [math]::Round($failRate * 100, 2) } else { '' })
            }
        }
    }
    return $rows | Sort-Object Name
}

try {
    $summary = Get-Content -Path $summaryFile -Raw | ConvertFrom-Json
    $metrics = $summary.metrics

    $endpointRows = Build-Rows $metrics 'name' '^http_req_duration\{name:(.+)\}$'
    $roleRows     = Build-Rows $metrics 'role' '^http_req_duration\{role:(.+)\}$'

    if ($endpointRows) {
        $endpointRows | Export-Csv -Path (Join-Path $reportDir 'endpoints.csv') -NoTypeInformation
        Write-Host ''
        Write-Host 'Per endpoint:' -ForegroundColor Green
        $endpointRows | Format-Table -AutoSize | Out-String | Write-Host
    }
    if ($roleRows) {
        $roleRows | Export-Csv -Path (Join-Path $reportDir 'roles.csv') -NoTypeInformation
        Write-Host 'Per role:' -ForegroundColor Green
        $roleRows | Format-Table -AutoSize | Out-String | Write-Host
    }
}
catch {
    Write-Host "Could not build the CSV tables from summary.json: $($_.Exception.Message)"
}

Write-Host ''
Write-Host "Report folder: $reportDir" -ForegroundColor Green

if ($transcribing) {
    try { Stop-Transcript | Out-Null } catch { }
}
exit $code
