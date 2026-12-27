[CmdletBinding()]
param(
    [switch]$Uninstall,
    [switch]$NoLaunch,
    [string]$DiscordRoot = (Join-Path $env:LOCALAPPDATA 'Discord')
)

$ErrorActionPreference = 'Stop'
$payload = Join-Path $PSScriptRoot 'loader'
$marker = '.rustcord-loader'
$versions = Get-ChildItem -LiteralPath $DiscordRoot -Directory | Where-Object {
    $_.Name -match '^app-\d+\.\d+\.\d+$' -and
    (Test-Path -LiteralPath (Join-Path $_.FullName 'Discord.exe')) -and
    (Test-Path -LiteralPath (Join-Path $_.FullName 'resources'))
} | Sort-Object { [version]($_.Name.Substring(4)) } -Descending
if (!$versions) { throw 'Classic Discord Stable was not found. Discord Phoenix cannot load this extension.' }

function Get-Resources($version) {
    $resources = Join-Path $version.FullName resources
    if ((Get-Item -LiteralPath $resources).Attributes -band [IO.FileAttributes]::ReparsePoint) {
        throw 'Discord resources is a filesystem link. Installation stopped.'
    }
    return $resources
}

function Assert-NotRunning($version) {
    $exe = Join-Path $version.FullName 'Discord.exe'
    $running = Get-Process -Name Discord -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe }
    if ($running) { throw 'Exit classic Discord from the Windows tray, then run this again.' }
}

function Assert-UnprotectedArchive($exe) {
    $needle = 'dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX'
    $stream = [IO.File]::OpenRead($exe)
    try {
        $buffer = New-Object byte[] 1048576
        $tail = ''
        while (($length = $stream.Read($buffer, 0, $buffer.Length)) -gt 0) {
            $chunk = $tail + [Text.Encoding]::ASCII.GetString($buffer, 0, $length)
            $position = $chunk.IndexOf($needle, [StringComparison]::Ordinal)
            if ($position -ge 0 -and $chunk.Length -ge $position + $needle.Length + 7) {
                $wire = $position + $needle.Length
                if ([int][char]$chunk[$wire] -ne 1 -or [int][char]$chunk[$wire + 1] -lt 5) { break }
                if ($chunk[$wire + 5] -eq '0' -and $chunk[$wire + 6] -eq '0') { return }
                throw 'This Discord build restricts app archive loading. Rustcord will not change this protection.'
            }
            $tail = $chunk.Substring([Math]::Max(0, $chunk.Length - 64))
        }
    } finally { $stream.Dispose() }
    throw 'Could not verify extension loading support for this Discord build.'
}

if ($Uninstall) {
    foreach ($version in $versions) {
        $resources = Get-Resources $version
        $app = Join-Path $resources 'app'
        $original = Join-Path $resources 'rustcord-original.asar'
        $archive = Join-Path $resources 'app.asar'
        if (!(Test-Path -LiteralPath (Join-Path $app $marker))) { continue }
        Assert-NotRunning $version
        if (!(Test-Path -LiteralPath $original) -or (Test-Path -LiteralPath $archive)) {
            throw 'Unexpected app archive layout. No files were moved.'
        }
        Move-Item -LiteralPath $original -Destination $archive
        try {
            Move-Item -LiteralPath $app -Destination (Join-Path $resources ("rustcord-disabled-" + [guid]::NewGuid()))
        } catch {
            Move-Item -LiteralPath $archive -Destination $original
            throw
        }
        Write-Host "Restored $($version.Name)."
    }
    exit 0
}

$version = @($versions)[0]
Assert-NotRunning $version
$exe = Join-Path $version.FullName 'Discord.exe'
Assert-UnprotectedArchive $exe
$resources = Get-Resources $version
$app = Join-Path $resources 'app'
$archive = Join-Path $resources 'app.asar'
$original = Join-Path $resources 'rustcord-original.asar'
if ((Test-Path -LiteralPath (Join-Path $app $marker)) -and
    (Test-Path -LiteralPath $original) -and !(Test-Path -LiteralPath $archive)) {
    $stage = Join-Path $resources ("rustcord-stage-" + [guid]::NewGuid())
    $backup = Join-Path $resources ("rustcord-disabled-" + [guid]::NewGuid())
    Copy-Item -LiteralPath $payload -Destination $stage -Recurse
    Set-Content -LiteralPath (Join-Path $stage $marker) -Value 'Rustcord Standalone 1.1.0' -Encoding ascii
    Move-Item -LiteralPath $app -Destination $backup
    try { Move-Item -LiteralPath $stage -Destination $app }
    catch {
        Move-Item -LiteralPath $backup -Destination $app
        throw
    }
    Write-Host "Rustcord updated in $($version.Name)."
} else {
    if ((Test-Path -LiteralPath $app) -or (Test-Path -LiteralPath $original)) {
        throw 'A custom Discord loader or an incomplete installation was found. No files were moved.'
    }
    if (!(Test-Path -LiteralPath $archive -PathType Leaf)) { throw 'Discord app.asar was not found.' }
    $stage = Join-Path $resources ("rustcord-stage-" + [guid]::NewGuid())
    Copy-Item -LiteralPath $payload -Destination $stage -Recurse
    Set-Content -LiteralPath (Join-Path $stage $marker) -Value 'Rustcord Standalone 1.1.0' -Encoding ascii
    Move-Item -LiteralPath $archive -Destination $original
    try { Move-Item -LiteralPath $stage -Destination $app }
    catch {
        Move-Item -LiteralPath $original -Destination $archive
        throw
    }
    Write-Host "Rustcord installed in $($version.Name)."
}
$addons = Join-Path $env:APPDATA 'Rustcord\addons'
New-Item -ItemType Directory -Force -Path $addons | Out-Null
if (!$NoLaunch) { Start-Process -FilePath $exe -WorkingDirectory $version.FullName }
