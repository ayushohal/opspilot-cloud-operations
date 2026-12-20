# Put the OpsPilot toolchain first on PATH for this shell and its child processes.
$opsPilotNodeDirectory = Join-Path $env:APPDATA 'fnm\node-versions\v22.24.0\installation'

foreach ($opsPilotExecutable in 'node.exe', 'npm.cmd') {
    if (-not (Test-Path -LiteralPath (Join-Path $opsPilotNodeDirectory $opsPilotExecutable) -PathType Leaf)) {
        throw "OpsPilot requires Node.js v22.24.0 and npm 10.9.9. Missing $opsPilotExecutable in $opsPilotNodeDirectory."
    }
}

$opsPilotOtherPathEntries = $env:Path -split ';' | Where-Object { $_ -and $_ -ne $opsPilotNodeDirectory }
$env:Path = (@($opsPilotNodeDirectory) + @($opsPilotOtherPathEntries)) -join ';'
