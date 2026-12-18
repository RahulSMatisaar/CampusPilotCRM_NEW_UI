<#
.SYNOPSIS
  Runs the CRM mobile BREAK test (crm_mobile_load_test.js) against STAGING and saves a report.

.DESCRIPTION
  Safe by default: smoke mode = 3 users (admin, rm, counsellor), one tour of every action, READ-ONLY.
  Add -EnableWrites to also create leads, follow-ups, status changes, edits and reassigns.
  Load mode climbs through -Levels (default 80,200,400,600,800,1000,1200,1500), holds each level
  for -StepHold (default 2 minutes) and keeps going until the end or until the abort rule fires
  (overall failures above -AbortRate, default 20%). Use -NoAbort to push until you stop it.

  A "failure" is a 5xx, no answer in 10 seconds, a connection error, or a 401 that survives a token refresh.
  Validation and permission rejections (4xx) are counted separately and are NOT failures.
  Calling, SMS, WhatsApp, e-mail and team assign are not part of this test.

  Every run saves a folder under .\reports\<time>\ with:
    summary.json   all k6 metrics            levels.csv     one row per level (last minute of each hold)
    endpoints.csv  per endpoint              roles.csv      per role
    failures.txt   failures by type          run-info.txt   start/end time, test-data tag, phone range (for cleanup)
    dashboard.html charts over time          console.txt    everything printed
    raw.csv        every request (only with -RawCsv, can be very large)

.EXAMPLE
  # 1) Smoke, read-only
  .\run_load_test.ps1 -AuthUrl http://HOST:9097 -LeadUrl http://HOST:9098

.EXAMPLE
  # 2) Smoke with writes (creates a few tagged test leads)
  .\run_load_test.ps1 -AuthUrl http://HOST:9097 -LeadUrl http://HOST:9098 -EnableWrites -SeedLeads 2

.EXAMPLE
  # 3) Small load with writes
  .\run_load_test.ps1 -AuthUrl http://HOST:9097 -LeadUrl http://HOST:9098 -Mode load -Levels 10,25,50 -EnableWrites

.EXAMPLE
  # 4) The break test
  .\run_load_test.ps1 -AuthUrl http://HOST:9097 -LeadUrl http://HOST:9098 -Mode load -EnableWrites -NoAbort
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$AuthUrl,

    [Parameter(Mandatory = $true)]
    [string]$LeadUrl,

    [ValidateSet('smoke', 'load')]
    [string]$Mode = 'smoke',

    # Users at each level, comma separated
    [string]$Levels = '80,200,400,600,800,1000,1200,1500',

    # How long each level is held, and how long the climb to it takes
    [ValidatePattern('^\d+m$')]
    [string]$StepHold = '2m',
    [ValidatePattern('^\d+s$')]
    [string]$Climb = '30s',

    # Multiplies the 1-3 s pause between actions. 1 = busy users, 3 = relaxed users
    [double]$ThinkScale = 1,

    # Writes: create leads, follow-ups, status changes, edits, reassign (all tagged "LoadTest by Developer")
    [switch]$EnableWrites,

    # Test leads each user creates when it starts
    [int]$SeedLeads = 5,

    # First digit(s) of the generated 10-digit phone numbers
    [string]$PhonePrefix = '6',

    # Login ids the admin may reassign test leads to (test accounts only, never real staff)
    [string]$ReassignTargets = '1405,1406',

    [int]$FollowupCommType = 4,
    [string]$CampaignId = '76',

    # Stop the test when overall failures pass this share. -NoAbort turns the rule off.
    [double]$AbortRate = 0.2,
    [switch]$NoAbort,

    # Print the first rejected requests of every user (validation / permission errors)
    [switch]$LogErrors,

    # Also save every request to raw.csv (large for big runs)
    [switch]$RawCsv,

    [string]$ScriptName = 'crm_mobile_load_test.js'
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

$parsed = Get-Content -Path $usersFile -Raw | ConvertFrom-Json
$usersList = @($parsed)
if ($usersList.Count -eq 0) {
    throw 'users.json is empty or is not valid JSON.'
}
foreach ($u in $usersList) {
    if (@('counsellor', 'rm', 'admin') -notcontains $u.role) {
        throw "users.json: every login needs role counsellor, rm or admin (bad entry: $($u.username))"
    }
}
$nAdmin = @($usersList | Where-Object { $_.role -eq 'admin' }).Count
$nRm = @($usersList | Where-Object { $_.role -eq 'rm' }).Count
$nCoun = @($usersList | Where-Object { $_.role -eq 'counsellor' }).Count
if ($nAdmin -lt 1) { throw 'users.json needs at least one admin login.' }

$levelList = @($Levels.Split(',') | ForEach-Object { [int]($_.Trim()) })
if ($levelList.Count -eq 0 -or ($levelList | Where-Object { $_ -lt 1 })) {
    throw '-Levels must be a comma separated list of positive numbers, e.g. 80,200,400'
}
$peak = ($levelList | Measure-Object -Maximum).Maximum

# ---------- Build the k6 arguments ----------
$runId = (Get-Date).ToString('MMddHHmm')
$abort = if ($NoAbort) { 1 } else { $AbortRate }

$envArgs = New-Object System.Collections.Generic.List[string]
function Add-Env([string]$Name, [string]$Value) {
    $envArgs.Add('-e')
    $envArgs.Add("$Name=$Value")
}

Add-Env 'AUTH_URL' $AuthUrl
Add-Env 'LEAD_URL' $LeadUrl
Add-Env 'PROFILE' $Mode
Add-Env 'LEVELS' ($levelList -join ',')
Add-Env 'STEP_HOLD' $StepHold
Add-Env 'CLIMB' $Climb
Add-Env 'THINK_SCALE' "$ThinkScale"
Add-Env 'SEED_LEADS' "$SeedLeads"
Add-Env 'PHONE_PREFIX' $PhonePrefix
Add-Env 'REASSIGN_TARGETS' $ReassignTargets
Add-Env 'FOLLOWUP_COMM_TYPE' "$FollowupCommType"
Add-Env 'CAMPAIGN_ID' $CampaignId
Add-Env 'ABORT_RATE' "$abort"
Add-Env 'RUN_ID' $runId
if ($EnableWrites) { Add-Env 'ENABLE_WRITES' 'true' }
if ($LogErrors)    { Add-Env 'LOG_ERRORS' 'true' }

# ---------- Plan and confirmation ----------
$holdMin = [int]($StepHold -replace 'm', '')
$climbSec = [int]($Climb -replace 's', '')
$totalMin = [math]::Round($levelList.Count * ($holdMin + $climbSec / 60.0) + 0.5, 1)

$risky = @()
if ($Mode -eq 'load') {
    $risky += "LOAD: users climb $($levelList -join ' -> '), $StepHold per level, about $totalMin minutes in total."
    $risky += "Logins in users.json: $nCoun counsellor, $nRm rm, $nAdmin admin. Above that many users some logins are shared."
    $risky += 'Shared staging: other people may see slow or failing pages while this runs.'
}
if ($EnableWrites) {
    $risky += 'WRITES: creates leads, follow-ups, status changes, edits and reassigns, all named "LoadTest by Developer ...".'
    $risky += "Phone numbers start with $PhonePrefix. Ask the backend developer to clean the test leads up afterwards."
}
if ($NoAbort) { $risky += 'NO ABORT RULE: the test will not stop by itself when the server fails.' }

if ($risky.Count -gt 0) {
    Write-Host ''
    Write-Host 'This run will do the following:' -ForegroundColor Yellow
    $risky | ForEach-Object { Write-Host "  - $_" -ForegroundColor Yellow }
    Write-Host "Auth: $AuthUrl"
    Write-Host "Lead: $LeadUrl"
    Write-Host 'Open Task Manager now: if this laptop CPU stays above about 80%, the results are not valid.' -ForegroundColor Yellow
    Write-Host ''
    if ($Mode -eq 'load' -and $peak -ge 100) {
        $p = Read-Host "Type $peak to confirm the peak number of users"
        if ($p -ne "$peak") {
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
if ($Mode -eq 'load') { Write-Host 'Live charts: http://localhost:5665' -ForegroundColor Cyan }
Write-Host "Running: k6 $($runArgs -join ' ')"

& k6 @runArgs
$code = $LASTEXITCODE

$endTime = Get-Date
Write-Host ''
Write-Host "Test end time:   $($endTime.ToString('yyyy-MM-dd HH:mm:ss'))" -ForegroundColor Cyan
if ($code -eq 99) {
    Write-Host 'k6 stopped the test: the abort rule or a threshold fired (see the report).' -ForegroundColor Yellow
}

Remove-Item Env:K6_WEB_DASHBOARD -ErrorAction SilentlyContinue
Remove-Item Env:K6_WEB_DASHBOARD_EXPORT -ErrorAction SilentlyContinue

# ---------- Info for the backend developer (cleanup) ----------
@(
    "Run id:        $runId",
    "Started:       $($startTime.ToString('yyyy-MM-dd HH:mm:ss'))",
    "Ended:         $($endTime.ToString('yyyy-MM-dd HH:mm:ss'))",
    "Mode:          $Mode   Levels: $($levelList -join ',')   Writes: $([bool]$EnableWrites)",
    'Test leads:    student name starts with "LoadTest by Developer", remarks/notes contain the same text',
    "Phone numbers: 10 digits starting with $PhonePrefix",
    'Follow-ups:    remark "LoadTest by Developer", created for those leads',
    "Admin reassigned test leads to login ids: $ReassignTargets",
    "Auth: $AuthUrl   Lead: $LeadUrl"
) | Set-Content -Path (Join-Path $reportDir 'run-info.txt')

# ---------- Build the reports from summary.json ----------
function Get-Metric($Metrics, [string]$Name) {
    $prop = $Metrics.PSObject.Properties[$Name]
    if ($null -eq $prop) { return $null }
    return $prop.Value
}

function Get-MetricRows($Metrics, [string]$Tag, [string]$Pattern) {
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
    return $rows
}

function Get-MetricCount($Metrics, [string]$Name) {
    $m = Get-Metric $Metrics $Name
    if ($null -eq $m -or $null -eq $m.count) { return 0 }
    return [int]$m.count
}

try {
    $summary = Get-Content -Path $summaryFile -Raw | ConvertFrom-Json
    $metrics = $summary.metrics

    $endpointRows = Get-MetricRows $metrics 'name' '^http_req_duration\{name:(.+)\}$' | Sort-Object Name
    $roleRows     = Get-MetricRows $metrics 'role' '^http_req_duration\{role:(.+)\}$' | Sort-Object Name
    $levelRows    = Get-MetricRows $metrics 'lvl'  '^http_req_duration\{lvl:(L\d+_\d+)\}$' |
                    Where-Object { $_.Requests -ne '' -and [int]$_.Requests -gt 0 } |
                    Sort-Object { [int]($_.Name -replace '^L(\d+)_.*$', '$1') }

    if ($levelRows) {
        $levelRows | ForEach-Object {
            $_ | Add-Member -NotePropertyName Users -NotePropertyValue ([int]($_.Name -replace '^L\d+_', '')) -PassThru
        } | Export-Csv -Path (Join-Path $reportDir 'levels.csv') -NoTypeInformation
        Write-Host ''
        Write-Host 'Per level (last minute of each hold; this is the table for the report):' -ForegroundColor Green
        $levelRows | Format-Table -AutoSize | Out-String | Write-Host
    }
    if ($endpointRows) {
        $endpointRows | Export-Csv -Path (Join-Path $reportDir 'endpoints.csv') -NoTypeInformation
        Write-Host 'Per endpoint:' -ForegroundColor Green
        $endpointRows | Format-Table -AutoSize | Out-String | Write-Host
    }
    if ($roleRows) {
        $roleRows | Export-Csv -Path (Join-Path $reportDir 'roles.csv') -NoTypeInformation
        Write-Host 'Per role:' -ForegroundColor Green
        $roleRows | Format-Table -AutoSize | Out-String | Write-Host
    }

    $failLines = @(
        'Real failures (these count as failed requests):',
        "  5xx server errors ................ $(Get-MetricCount $metrics 'lt_5xx')",
        "  no answer in 10 seconds .......... $(Get-MetricCount $metrics 'lt_timeout')",
        "  connection errors / resets ....... $(Get-MetricCount $metrics 'lt_conn_error')",
        "  401 after token refresh .......... $(Get-MetricCount $metrics 'lt_401_after_refresh')",
        'Rejections (validation / permission, NOT failures):',
        "  HTTP 4xx ......................... $(Get-MetricCount $metrics 'lt_rejected_4xx')",
        "  success=false in a 200 answer .... $(Get-MetricCount $metrics 'lt_rejected_logical')",
        'Test data:',
        "  leads created .................... $(Get-MetricCount $metrics 'lt_leads_created')"
    )
    $failLines | Set-Content -Path (Join-Path $reportDir 'failures.txt')
    Write-Host ''
    $failLines | ForEach-Object { Write-Host $_ }
}
catch {
    Write-Host "Could not build the CSV tables from summary.json: $($_.Exception.Message)"
}

Write-Host ''
Write-Host "Report folder: $reportDir" -ForegroundColor Green
Write-Host 'Give run-info.txt to the backend developer for the cleanup.' -ForegroundColor Green

if ($transcribing) {
    try { Stop-Transcript | Out-Null } catch { }
}
exit $code
