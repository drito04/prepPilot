$ErrorActionPreference = 'Stop'
$compose = Join-Path $PSScriptRoot 'compose.yaml'
& (Join-Path $PSScriptRoot 'check-python.ps1')
$api = 'http://127.0.0.1:2000/api/v2'

function Wait-PistonReady {
    for ($attempt = 1; $attempt -le 30; $attempt++) {
        try {
            return Invoke-RestMethod "$api/runtimes" -TimeoutSec 3
        } catch {
            if ($attempt -eq 30) { throw }
            Start-Sleep -Seconds 2
        }
    }
}

function Ensure-PackageScript($pkgGlob, $fileName, $content) {
    $lf = $content.Replace("`r`n", "`n")
    $b64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($lf))
    $script = @"
set -e
for dir in $pkgGlob; do
    [ -d "`$dir" ] || continue
    target="`$dir/$fileName"
    printf '%s' '$b64' | base64 -d > "`$target.tmp"
    if [ ! -f "`$target" ] || ! cmp -s "`$target.tmp" "`$target"; then
        mv "`$target.tmp" "`$target"
        chmod +x "`$target"
        chown piston:piston "`$target"
        echo "CHANGED"
    else
        rm -f "`$target.tmp"
    fi
done
"@.Replace("`r`n", "`n")
    $scriptB64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($script))
    $output = docker compose -f $compose exec -T piston sh -c "echo $scriptB64 | base64 -d | sh"
    if ($LASTEXITCODE -ne 0) { throw "Failed to update $fileName for $pkgGlob." }
    return (($output | Out-String) -match 'CHANGED')
}

$checks = @(
    @{ Language='java'; Packages=@('java','openjdk','jdk'); File='Main.java'; Source='public class Main { public static void main(String[] args) { System.out.println(5); } }'; BrokenSource='public class Main { broken }' }
    @{ Language='c++'; Packages=@('gcc'); File='main.cpp'; Source="#include <iostream>`nint main() { std::cout << 5; }"; BrokenSource='int main() { broken }' }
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
}

$javaCompile = @'
#!/usr/bin/env bash
for f in "$@"; do
    case "$f" in
        *.java) ;;
        *) mv "$f" "${f}.java" ;;
    esac
done
javac -J-XX:ActiveProcessorCount=2 -J-XX:+TieredCompilation -J-XX:TieredStopAtLevel=1 -encoding UTF-8 *.java
'@ + "`n"

$javaRun = @'
#!/usr/bin/env bash
main="${1%.java}"
shift
exec java -XX:ActiveProcessorCount=2 "$main" "$@"
'@ + "`n"

$gccCompile = @'
#!/usr/bin/env bash
set -e
case "${PISTON_LANGUAGE}" in
    c)
        for f in "$@"; do
            case "$f" in
                *.c) ;;
                *) mv "$f" "${f}.c" ;;
            esac
        done
        gcc -std=c11 *.c -lm
        ;;
    c++)
        for f in "$@"; do
            case "$f" in
                *.cpp) ;;
                *) mv "$f" "${f}.cpp" ;;
            esac
        done
        g++ -std=c++17 *.cpp
        ;;
    d)
        rename 's/.code$/\.d/' "$@"
        gdc *.d
        ;;
    fortran)
        rename 's/.code$/\.f90/' "$@"
        gfortran *.f90
        ;;
    *)
        echo "How did you get here? (${PISTON_LANGUAGE})"
        exit 1
        ;;
esac
chmod +x a.out
'@ + "`n"

$reloaded = $false
if (Ensure-PackageScript '/piston/packages/java/*' 'compile' $javaCompile) { $reloaded = $true }
if (Ensure-PackageScript '/piston/packages/java/*' 'run' $javaRun) { $reloaded = $true }
if (Ensure-PackageScript '/piston/packages/gcc/*' 'compile' $gccCompile) { $reloaded = $true }
if ($reloaded) {
    Write-Host 'Restarting Piston to reload updated compiler scripts...'
    docker compose -f $compose restart piston | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Could not restart Piston after updating compiler scripts.' }
    Wait-PistonReady | Out-Null
}

foreach ($check in $checks) {
    $language = $check.Language
    $request = @{ language=$language; version='*'; files=@(@{name=$check.File; content=$check.Source});
        run_timeout=2000; run_memory_limit=268435456 } | ConvertTo-Json -Depth 4
    $result = Invoke-RestMethod "$api/execute" -Method Post -ContentType 'application/json' -Body $request -TimeoutSec 30
    if ($null -eq $result.compile -or $result.compile.code -ne 0 -or $null -eq $result.run -or $result.run.code -ne 0 -or ([string]$result.run.stdout).Trim() -ne '5') {
        throw "$language smoke test failed: $($result | ConvertTo-Json -Depth 4)"
    }
    $brokenRequest = @{ language=$language; version='*'; files=@(@{name=$check.File; content=$check.BrokenSource});
        run_timeout=2000; run_memory_limit=268435456 } | ConvertTo-Json -Depth 4
    $brokenResult = Invoke-RestMethod "$api/execute" -Method Post -ContentType 'application/json' -Body $brokenRequest -TimeoutSec 30
    if ($null -eq $brokenResult.compile -or $brokenResult.compile.code -eq 0 -or [string]::IsNullOrWhiteSpace($brokenResult.compile.stderr)) {
        throw "$language compile-error smoke test failed: $($brokenResult | ConvertTo-Json -Depth 4)"
    }
    Write-Output "PASS: $language $($result.version) printed 5 and reported compile errors."
}
