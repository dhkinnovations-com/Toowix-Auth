# Local only: switches on the one-time login step in the Keycloak on localhost:8080.
# Asks for the Keycloak admin user and password; the ticket secret is read from the Mail backend's .env.
$envFile = 'C:\Users\xeon5\Downloads\toowix-mail-platform\toowix-stalwart\backend\.env'
$line = Select-String -Path $envFile -Pattern '^KEYCLOAK_LOGIN_TICKET_SECRET=(.+)$' | Select-Object -First 1
if (-not $line) { Write-Host "KEYCLOAK_LOGIN_TICKET_SECRET is missing from $envFile"; exit 1 }
$env:KC_TICKET_SECRET = $line.Matches[0].Groups[1].Value.Trim()
try {
    python (Join-Path $PSScriptRoot 'setup.py') http://localhost:8080 toowix
} finally {
    Remove-Item Env:KC_TICKET_SECRET
}
