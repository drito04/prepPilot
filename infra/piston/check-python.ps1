$ErrorActionPreference = 'Stop'
$compose = Join-Path $PSScriptRoot 'compose.yaml'
$api = 'http://127.0.0.1:2000/api/v2'
$cgroup = docker info --format '{{.CgroupVersion}}'
if ($LASTEXITCODE -ne 0) { throw 'Start the Docker Desktop Linux engine and retry.' }
if ($cgroup -ne '2') { throw "Piston requires cgroup v2. Docker reports $cgroup." }

docker compose -f $compose up -d piston
if ($LASTEXITCODE -ne 0) { throw 'Docker could not start Piston.' }

for ($attempt = 1; $attempt -le 30; $attempt++) {
    try {
        $runtimes = Invoke-RestMethod "$api/runtimes" -TimeoutSec 3
        break
    } catch {
        if ($attempt -eq 30) { throw }
        Start-Sleep -Seconds 2
    }
}

function Select-PythonRuntime($entries) {
    $entries | Where-Object {
        ($_.language -eq 'python' -or 'python' -in $_.aliases) -and $_.version -like '3.*'
    } | Sort-Object { [version]$_.version } -Descending | Select-Object -First 1
}
$runtime = Select-PythonRuntime $runtimes
if (!$runtime) {
    $packages = Invoke-RestMethod "$api/packages" -TimeoutSec 30
    $package = $packages | Where-Object {
        $_.language -eq 'python' -and $_.language_version -like '3.*'
    } | Sort-Object { [version]$_.language_version } -Descending | Select-Object -First 1
    if (!$package) { throw 'The Piston package catalog lists no Python runtime.' }
    $body = @{ language = 'python'; version = $package.language_version } | ConvertTo-Json
    Write-Host "Installing Python $($package.language_version)..."
    $install = Invoke-RestMethod "$api/packages" -Method Post -ContentType 'application/json' -Body $body -TimeoutSec 600
    for ($attempt = 1; $attempt -le 10; $attempt++) {
        $runtimes = Invoke-RestMethod "$api/runtimes" -TimeoutSec 5
        $runtime = Select-PythonRuntime $runtimes
        if ($runtime) { break }
        if ($attempt -lt 10) { Start-Sleep -Seconds 2 }
    }
    if (!$runtime) {
        docker compose -f $compose logs --tail 30 piston
        throw "Python 3 is missing from /runtimes after install. Installer response: $($install | ConvertTo-Json -Depth 5 -Compress)"
    }
}

$program = @{
    language = $runtime.language
    version = $runtime.version
    files = @(@{ name = 'main.py'; content = 'print(sum(map(int, input().split())))' })
    stdin = "2 3`n"
    run_timeout = 2000
    run_memory_limit = 134217728
} | ConvertTo-Json -Depth 4
$result = Invoke-RestMethod "$api/execute" -Method Post -ContentType 'application/json' -Body $program -TimeoutSec 30
if ($result.run.code -ne 0 -or ([string]$result.run.stdout).Trim() -ne '5') {
    throw "Python smoke test failed: $($result | ConvertTo-Json -Depth 4 -Compress)"
}
Write-Output "PASS: Piston Python $($result.version) returned 5 for input '2 3'."
