#Requires -Version 7.0
# QReady · Johan Caripson · Apache-2.0
[CmdletBinding()]
param(
    [ValidateSet('Help', 'Doctor', 'Serve', 'Demo', 'Preview', 'Inventory', 'Tls', 'Report')]
    [string]$Mode = 'Help',
    [ValidateSet('sv', 'en')]
    [string]$Language = 'en',
    [string]$OutputDirectory,
    [string]$InputFile,
    [string]$Domain,
    [switch]$Authorized,
    [switch]$ConfirmScope,
    [switch]$Cbom,
    [ValidateRange(1024, 65535)]
    [int]$Port = 4173
)
$ErrorActionPreference = 'Stop'
$executable = Join-Path -Path $PSScriptRoot -ChildPath 'qready.exe'
if (-not (Test-Path -LiteralPath $executable -PathType Leaf)) {
    Write-Error 'Klienten saknas. / Client missing.'
    exit 3
}
$arguments = @($Mode.ToLowerInvariant(), '--lang', $Language)
if ($OutputDirectory) { $arguments += "--out=$OutputDirectory" }
if ($InputFile) { $arguments += "--file=$InputFile" }
if ($Domain) { $arguments += "--host=$Domain" }
if ($Authorized) { $arguments += '--authorized' }
if ($ConfirmScope) { $arguments += '--confirm' }
if ($Cbom) { $arguments += '--cbom' }
if ($Mode -eq 'Serve') { $arguments += "--port=$Port" }
& $executable @arguments
exit $LASTEXITCODE
