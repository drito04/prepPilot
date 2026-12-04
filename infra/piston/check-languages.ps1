$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot 'check-python.ps1')
$api = 'http://127.0.0.1:2000/api/v2'
$checks = @(
    @{ Language='java'; Packages=@('java','openjdk','jdk'); File='Main.java'; Source='public class Main { public static void main(String[] args) { System.out.println(5); } }' }
    @{ Language='c++'; Packages=@('gcc'); File='main.cpp'; Source="#include <iostream>`nint main() { std::cout << 5; }" }
)
foreach ($check in $checks) {
    $language = $check.Language
    $runtimes = Invoke-RestMethod "$api/runtimes"
    $available = $runtimes | Where-Object { $_.language -eq $language -or $language -in $_.aliases }
    if (!$available) {
        $catalog = Invoke-RestMethod "$api/packages"
        $package = $catalog | Where-Object { $_.language -in $check.Packages } |
            Sort-Object { [version]$_.language_version } -Descending | Select-Object -First 1
        if (!$package) { throw "No package found for $language." }
        $install = @{ language=$package.language; version=$package.language_version } | ConvertTo-Json
        Write-Host "Installing $language ($($package.language_version))..."
        Invoke-RestMethod "$api/packages" -Method Post -ContentType 'application/json' -Body $install -TimeoutSec 600 | Out-Null
    }
    $request = @{ language=$language; version='*'; files=@(@{name=$check.File; content=$check.Source});
        run_timeout=2000; run_memory_limit=268435456 } | ConvertTo-Json -Depth 4
    $result = Invoke-RestMethod "$api/execute" -Method Post -ContentType 'application/json' -Body $request -TimeoutSec 30
    if ($null -eq $result.run -or $result.run.code -ne 0 -or ([string]$result.run.stdout).Trim() -ne '5') {
        throw "$language smoke test failed: $($result | ConvertTo-Json -Depth 4)"
    }
    Write-Output "PASS: $language $($result.version) printed 5."
}
