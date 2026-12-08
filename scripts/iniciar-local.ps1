<#
.SYNOPSIS
  Levanta Ágora en local, sin Docker: los 3 microservicios con Maven y el frontend con ng serve.

.DESCRIPTION
  Lee DB_SERVICE, DB_USER y DB_PASSWORD desde el archivo .env de la raíz y usa el wallet
  de la carpeta .\wallet (ninguno de los dos se sube a Git). Abre una ventana de
  PowerShell por cada componente:
    ms-usuarios    http://localhost:8081
    ms-foro        http://localhost:8082
    ms-moderacion  http://localhost:8083
    frontend       http://localhost:4200

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\scripts\iniciar-local.ps1
  powershell -ExecutionPolicy Bypass -File .\scripts\iniciar-local.ps1 -SinFrontend
#>
param(
  [switch]$SinFrontend
)

$raiz = Split-Path -Parent $PSScriptRoot
$archivoEnv = Join-Path $raiz '.env'
$wallet = Join-Path $raiz 'wallet'

if (-not (Test-Path $archivoEnv)) { throw "Falta el archivo .env (copie .env.example y complete DB_PASSWORD)" }
if (-not (Test-Path (Join-Path $wallet 'tnsnames.ora'))) { throw "Falta el wallet de Oracle en $wallet" }

# Variables de la base de datos desde .env (solo las DB_*)
$variables = @{}
Get-Content $archivoEnv | Where-Object { $_ -match '^\s*(DB_[A-Z_]+)\s*=\s*(.*)\s*$' } | ForEach-Object {
  $variables[$Matches[1]] = $Matches[2].Trim()
}
foreach ($v in 'DB_SERVICE', 'DB_USER', 'DB_PASSWORD') {
  if (-not $variables[$v]) { throw "Falta $v en .env" }
}

function Iniciar-Componente([string]$titulo, [string]$carpeta, [string]$comando) {
  $asignaciones = ($variables.GetEnumerator() | ForEach-Object { "`$env:$($_.Key)='$($_.Value)'" }) -join '; '
  $script = "`$Host.UI.RawUI.WindowTitle='$titulo'; $asignaciones; `$env:TNS_ADMIN='$wallet'; Set-Location '$carpeta'; $comando"
  Start-Process powershell -ArgumentList '-NoExit', '-Command', $script | Out-Null
  Write-Host "Iniciando $titulo"
}

# ms-usuarios primero: ms-foro y ms-moderacion lo consultan
Iniciar-Componente 'ms-usuarios :8081' (Join-Path $raiz 'ms-usuarios') '.\mvnw.cmd spring-boot:run'
Start-Sleep -Seconds 20
Iniciar-Componente 'ms-foro :8082' (Join-Path $raiz 'ms-foro') '.\mvnw.cmd spring-boot:run'
Iniciar-Componente 'ms-moderacion :8083' (Join-Path $raiz 'ms-moderacion') '.\mvnw.cmd spring-boot:run'

if (-not $SinFrontend) {
  Iniciar-Componente 'frontend :4200' (Join-Path $raiz 'frontend') 'npm start'
}

Write-Host ''
Write-Host 'Cuando terminen de arrancar (unos 40 segundos):'
Write-Host '  Frontend       http://localhost:4200'
Write-Host '  ms-usuarios    http://localhost:8081/actuator/health'
Write-Host '  ms-foro        http://localhost:8082/actuator/health'
Write-Host '  ms-moderacion  http://localhost:8083/actuator/health'
