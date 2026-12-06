param(
    [Parameter(Mandatory = $true)][string]$RepositoryPath
)
$ErrorActionPreference = 'Stop'
$integrationRoot = Split-Path $PSScriptRoot -Parent
$expectedDevelop = '82a89f78f730194a31f302cca9191aed444a0234'
$expectedResume = 'c49d3c7ba0b3f75456317d4a82182850658ee0a9'
function Invoke-GitChecked {
    param([Parameter(Mandatory = $true)][string[]]$Arguments)
    $result = & git @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Git failed: $Arguments" }
    return $result
}
Push-Location $RepositoryPath
try {
    if (Invoke-GitChecked -Arguments @('status', '--porcelain')) { throw 'The destination checkout has uncommitted changes.' }
    if ((Invoke-GitChecked -Arguments @('remote', 'get-url', 'origin')) -ne 'https://github.com/drito04/prepPilot.git') {
        throw 'Unexpected origin; expected drito04/prepPilot.'
    }
    Invoke-GitChecked -Arguments @('fetch', 'origin')
    if ((Invoke-GitChecked -Arguments @('rev-parse', 'origin/develop')) -ne $expectedDevelop -or
        (Invoke-GitChecked -Arguments @('rev-parse', 'origin/integration/resume-develop')) -ne $expectedResume -or
        (Invoke-GitChecked -Arguments @('rev-parse', 'origin/feature/resume-analysis')) -ne '07d402bff65f41c09946ec90ee6e75d0b6aa8abe') {
        throw 'A source branch changed. Review and reintegrate those changes before merging.'
    }
    & git merge-base --is-ancestor develop origin/develop
    if ($LASTEXITCODE -ne 0) { throw 'Local develop contains additional work; review it first.' }
    if (Invoke-GitChecked -Arguments @('-C', $integrationRoot, 'status', '--porcelain')) {
        throw 'Commit the reviewed integration changes before running this script.'
    }
    Push-Location "$integrationRoot/frontend"
    try {
        & npm.cmd ci
        if ($LASTEXITCODE -ne 0) { throw 'Frontend dependency installation failed.' }
        foreach ($task in @('lint', 'test', 'build')) {
            & npm.cmd run $task
            if ($LASTEXITCODE -ne 0) { throw "Frontend $task failed." }
        }
    } finally { Pop-Location }
    Push-Location "$integrationRoot/core-service"
    try {
        & .\mvnw.cmd test
        if ($LASTEXITCODE -ne 0) { throw 'Backend tests failed. Configure the dedicated test database and retry.' }
    } finally { Pop-Location }
    # Both remote histories become parents of the reviewed, tested combined tree.
    # The resume feature branch is already an ancestor of integration/resume-develop.
    $tree = Invoke-GitChecked -Arguments @('-C', $integrationRoot, 'rev-parse', 'HEAD^{tree}')
    $merge = Invoke-GitChecked -Arguments @('commit-tree', $tree, '-p', $expectedDevelop, '-p', $expectedResume, '-m', 'Merge resume features and assessments into the unified dashboard')
    Invoke-GitChecked -Arguments @('switch', 'develop')
    Invoke-GitChecked -Arguments @('merge', '--ff-only', $merge)
    # A normal push rejects concurrent remote changes; never force-push develop.
    Invoke-GitChecked -Arguments @('push', 'origin', 'develop')
    Write-Host "Integrated and pushed develop at $merge"
} finally { Pop-Location }
