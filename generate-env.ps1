$envFile = ".env"
$outFile = "env.js"

if (-not (Test-Path $envFile)) {
  Write-Error ".env file not found in project root."
  exit 1
}

$required = @(
  "FIREBASE_API_KEY",
  "FIREBASE_AUTH_DOMAIN",
  "FIREBASE_PROJECT_ID",
  "FIREBASE_STORAGE_BUCKET",
  "FIREBASE_MESSAGING_SENDER_ID",
  "FIREBASE_APP_ID"
)

$values = @{}
Get-Content $envFile | ForEach-Object {
  $line = $_.Trim()
  if ($line -eq "" -or $line.StartsWith("#")) { return }

  $parts = $line -split "=", 2
  if ($parts.Length -ne 2) { return }

  $key = $parts[0].Trim()
  $value = $parts[1].Trim().Trim('"')
  $values[$key] = $value
}

$missing = @()
foreach ($k in $required) {
  if (-not $values.ContainsKey($k) -or [string]::IsNullOrWhiteSpace($values[$k])) {
    $missing += $k
  }
}

if ($missing.Count -gt 0) {
  Write-Error ("Missing required keys in .env: " + ($missing -join ", "))
  exit 1
}

$content = @"
window.__ENV = {
  FIREBASE_API_KEY: "$($values['FIREBASE_API_KEY'])",
  FIREBASE_AUTH_DOMAIN: "$($values['FIREBASE_AUTH_DOMAIN'])",
  FIREBASE_PROJECT_ID: "$($values['FIREBASE_PROJECT_ID'])",
  FIREBASE_STORAGE_BUCKET: "$($values['FIREBASE_STORAGE_BUCKET'])",
  FIREBASE_MESSAGING_SENDER_ID: "$($values['FIREBASE_MESSAGING_SENDER_ID'])",
  FIREBASE_APP_ID: "$($values['FIREBASE_APP_ID'])"
};
"@

Set-Content -Path $outFile -Value $content -Encoding UTF8
Write-Host "Generated env.js from .env"
