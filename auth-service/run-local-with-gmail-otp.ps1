$ErrorActionPreference = 'Stop'

$listener = Get-NetTCPConnection -LocalPort 8081 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($listener) {
    throw "Port 8081 is already in use by PID $($listener.OwningProcess). Stop the existing auth-service before starting the OTP-enabled version."
}

$gmailAddress = Read-Host 'Gmail address used for SMTP'
if ([string]::IsNullOrWhiteSpace($gmailAddress)) {
    throw 'A Gmail address is required.'
}

$secureAppPassword = Read-Host 'Google App Password (input is hidden)' -AsSecureString
$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureAppPassword)

try {
    $appPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer).Replace(' ', '')
    $env:MAIL_HOST = 'smtp.gmail.com'
    $env:MAIL_PORT = '587'
    $env:MAIL_USERNAME = $gmailAddress.Trim()
    $env:MAIL_PASSWORD = $appPassword
    $env:MAIL_FROM = $gmailAddress.Trim()
    $env:MAIL_SMTP_AUTH = 'true'
    $env:MAIL_SMTP_STARTTLS = 'true'

    Set-Location $PSScriptRoot
    & .\mvnw.cmd spring-boot:run
    if ($LASTEXITCODE -ne 0) {
        throw "Auth service exited with code $LASTEXITCODE."
    }
}
finally {
    $env:MAIL_HOST = $null
    $env:MAIL_PORT = $null
    $env:MAIL_USERNAME = $null
    $env:MAIL_PASSWORD = $null
    $env:MAIL_FROM = $null
    $env:MAIL_SMTP_AUTH = $null
    $env:MAIL_SMTP_STARTTLS = $null
    if ($passwordPointer -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
    }
    $appPassword = $null
    $secureAppPassword.Dispose()
}
