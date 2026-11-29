$ErrorActionPreference = 'Stop'

$listener = Get-NetTCPConnection -LocalPort 8081 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($listener) {
    throw "Port 8081 is already in use by PID $($listener.OwningProcess). Stop the existing auth-service before starting local test OTP mode."
}

$env:SPRING_PROFILES_ACTIVE = 'local'
try {
    Set-Location $PSScriptRoot
    & .\mvnw.cmd spring-boot:run
    if ($LASTEXITCODE -ne 0) {
        throw "Auth service exited with code $LASTEXITCODE."
    }
}
finally {
    $env:SPRING_PROFILES_ACTIVE = $null
}
