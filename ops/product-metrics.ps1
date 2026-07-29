[CmdletBinding()]
param(
    [switch]$Local
)

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$SqlPath = Join-Path $PSScriptRoot "product-metrics.sql"
$Wrangler = Join-Path $RepoRoot "node_modules\.bin\wrangler.cmd"
$Target = if ($Local) { "--local" } else { "--remote" }
$Sql = (Get-Content $SqlPath) -join " "

$Output = & $Wrangler d1 execute kasane-fuda $Target --json --command $Sql
if ($LASTEXITCODE -ne 0) {
    throw "D1 metrics query failed with exit code $LASTEXITCODE"
}

$Payload = ($Output -join [Environment]::NewLine) | ConvertFrom-Json
$Row = $Payload[0].results[0]
if (-not $Row) {
    throw "D1 metrics query returned no result"
}

function Get-Percent {
    param([int]$Numerator, [int]$Denominator)
    if ($Denominator -eq 0) { return $null }
    return [Math]::Round(($Numerator / $Denominator) * 100, 1)
}

$Users = [int]$Row.users
$Creators = [int]$Row.creators
$Viewers = [int]$Row.viewers
$Comparers = [int]$Row.comparers

[ordered]@{
    generated_at = (Get-Date).ToUniversalTime().ToString("o")
    service = "kasane-fuda"
    environment = if ($Local) { "local" } else { "production" }
    funnel = [ordered]@{
        users = $Users
        creators = $Creators
        cards_created = [int]$Row.cards_created
        active_cards = [int]$Row.active_cards
        viewers = $Viewers
        comparers = $Comparers
        matched_users = [int]$Row.matched_users
        proposal_users = [int]$Row.proposal_users
        sharing_users = [int]$Row.sharing_users
        returned_users = [int]$Row.returned_users
        users_7d = [int]$Row.users_7d
        creators_7d = [int]$Row.creators_7d
        comparers_7d = [int]$Row.comparers_7d
    }
    rates = [ordered]@{
        exposure_to_creator_percent = Get-Percent $Creators $Users
        viewer_to_compare_percent = Get-Percent $Comparers $Viewers
        compare_to_match_percent = Get-Percent ([int]$Row.matched_users) $Comparers
        match_to_proposal_percent = Get-Percent ([int]$Row.proposal_users) ([int]$Row.matched_users)
        return_percent = Get-Percent ([int]$Row.returned_users) $Users
    }
    safety = [ordered]@{
        reports = [int]$Row.reports
        hidden_cards = [int]$Row.hidden_cards
    }
} | ConvertTo-Json -Depth 4
