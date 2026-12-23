$ErrorActionPreference = 'Stop'
$compose = Join-Path $PSScriptRoot '..\..\docker-compose.yml'

docker compose -f $compose run --rm piston-setup
if ($LASTEXITCODE -ne 0) { throw 'Piston language setup or smoke test failed.' }
