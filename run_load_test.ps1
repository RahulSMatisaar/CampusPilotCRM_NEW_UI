<#
.SYNOPSIS
  Runs the CRM mobile k6 test (crm_mobile_load_test.js) against STAGING.

.DESCRIPTION
  Safe by default: smoke mode, one user, one pass, read-only.
  Writes, heartbeat, sends and load mode are opt-in and ask for confirmation.

.EXAMPLE
  # 1) First run: smoke, read-only
  .\run_load_test.ps1 -AuthUrl http://HOST:9097 -LeadUrl http://HOST:9098

.EXAMPLE
  # 2) Load, read-only
  .\run_load_test.ps1 -AuthUrl http://HOST:9097 -LeadUrl http://HOST:9098 -Mode load -Vus 20

.EXAMPLE
  # 3) One real message of each kind, to your own number and email
  .\run_load_test.ps1 -AuthUrl http://HOST:9097 -LeadUrl http://HOST:9098 -EnableSends `
      -TestLeadId 123 -SendToMobile 98XXXXXXXX -SendToEmail you@example.com `
      -SmsTemplateId 7 -WaTemplateName my_template -SendCount 1
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$AuthUrl,

    [Parameter(Mandatory = $true)]
    [string]$LeadUrl,

    [ValidateSet('smoke', 'load')]
    [string]$Mode = 'smoke',

    [int]$Vus = 20,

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

    # Communication preview (sends nothing)
    [string]$PreviewTemplateId = '',

    # REAL WhatsApp / SMS / email. Use only your own number and email.
    [switch]$EnableSends,
    [string]$TestLeadId = '',
    [string]$SendToMobile = '',
    [string]$SendToEmail = '',
    [string]$SmsTemplateId = '',
    [string]$WaTemplateName = '',
    [int]$SendCount = 1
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

if ($EnableWrites -and ($StatusId -le 0 -or $SubStatusId -le 0)) {
    throw 'With -EnableWrites you must pass the real -StatusId and -SubStatusId from your CRM.'
}

if ($EnableSends -and -not $TestLeadId) {
    throw 'With -EnableSends you must pass -TestLeadId (a lead whose contact details are yours).'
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

if ($Mode -eq 'load') { Add-Env 'TARGET_VUS' "$Vus" }
if ($LeadIds)          { Add-Env 'LEAD_IDS' $LeadIds }
if ($DropdownKeys)     { Add-Env 'DROPDOWN_KEYS' $DropdownKeys }
if ($FollowupStatus)   { Add-Env 'FOLLOWUP_STATUS' $FollowupStatus }
if ($PreviewTemplateId) { Add-Env 'PREVIEW_TEMPLATE_ID' $PreviewTemplateId }

if ($EnableWrites) {
    Add-Env 'ENABLE_WRITES' 'true'
    Add-Env 'STATUS_ID' "$StatusId"
    Add-Env 'SUB_STATUS_ID' "$SubStatusId"
}

if ($EnableHeartbeat) { Add-Env 'ENABLE_HEARTBEAT' 'true' }

if ($EnableSends) {
    Add-Env 'ENABLE_SENDS' 'true'
    Add-Env 'TEST_LEAD_ID' $TestLeadId
    Add-Env 'SEND_COUNT' "$SendCount"
    if ($SendToMobile)   { Add-Env 'SEND_TO_MOBILE' $SendToMobile }
    if ($SendToEmail)    { Add-Env 'SEND_TO_EMAIL' $SendToEmail }
    if ($SmsTemplateId)  { Add-Env 'SMS_TEMPLATE_ID' $SmsTemplateId }
    if ($WaTemplateName) { Add-Env 'WA_TEMPLATE_NAME' $WaTemplateName }
}

# ---------- Confirmation for anything beyond a read-only smoke run ----------
$risky = @()
if ($Mode -eq 'load')   { $risky += "Load mode with up to $Vus virtual users" }
if ($EnableWrites)      { $risky += 'WRITES: status updates, notes, follow-ups and call records' }
if ($EnableHeartbeat)   { $risky += 'HEARTBEAT: registers fake devices under the test login' }
if ($EnableSends)       { $risky += "SENDS: $SendCount real WhatsApp/SMS/email message(s)" }
if ($LeadIds -and $EnableWrites) {
    $risky += "LEAD_IDS is set: writes may hit these leads if the list returns none ($LeadIds)"
}

if ($risky.Count -gt 0) {
    Write-Host ''
    Write-Host 'This run will do the following:' -ForegroundColor Yellow
    $risky | ForEach-Object { Write-Host "  - $_" -ForegroundColor Yellow }
    Write-Host "Auth: $AuthUrl"
    Write-Host "Lead: $LeadUrl"
    Write-Host ''
    $answer = Read-Host 'Type STAGING to confirm this is the staging server and the team has been told'
    if ($answer -ne 'STAGING') {
        Write-Host 'Cancelled.'
        exit 0
    }
}

# ---------- Run ----------
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$summaryFile = Join-Path -Path $PSScriptRoot -ChildPath "k6_summary_$stamp.json"

$runArgs = @('run') + $envArgs.ToArray() + @('--summary-export', $summaryFile, $k6Script)

Write-Host "Running: k6 $($runArgs -join ' ')"
& k6 @runArgs
$code = $LASTEXITCODE

Write-Host ''
Write-Host "Summary saved to: $summaryFile"
exit $code
