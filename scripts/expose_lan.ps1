# ==============================================================================
# Expose the WSL2 Furniture Store server (port 8080) to Android & LAN devices
# Binds portproxy ONLY to your Windows Wi-Fi/LAN IP(s) (NOT 0.0.0.0) so it
# never collides with WSL2's built-in localhost:8080 forwarding!
#
# Run in Windows PowerShell as Administrator:
#   powershell -ExecutionPolicy Bypass -File \\wsl$\kali-linux\home\kali\web_final_project\scripts\expose_lan.ps1
# ==============================================================================

param(
    [int]$Port = 8080
)

$ErrorActionPreference = "Stop"

# 1. Detect current WSL2 Kali IPv4 address
$wslIps = (wsl -d kali-linux -- hostname -I 2>$null)
if (-not $wslIps) {
    $wslIps = (wsl -- hostname -I 2>$null)
}
$wslIp = ($wslIps -split "\s+" | Where-Object { $_ -match "^(172\.|192\.|10\.)" } | Select-Object -First 1)

if (-not $wslIp) {
    Write-Error "Could not detect WSL2 IP address. Make sure WSL is running."
    exit 1
}

Write-Host "Detected WSL2 IP: $wslIp" -ForegroundColor Cyan

# 2. Remove any old 0.0.0.0 rule that could conflict with WSL2 localhost forwarding
netsh interface portproxy delete v4tov4 listenport=$Port listenaddress=0.0.0.0 2>$null | Out-Null

# 3. Detect Windows Wi-Fi / Ethernet LAN IPv4 addresses
$lanIps = Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object {
        $_.IPAddress -notlike "127.*" -and
        $_.IPAddress -notlike "169.254.*" -and
        $_.InterfaceAlias -notlike "*WSL*" -and
        $_.InterfaceAlias -notlike "*vEthernet*" -and
        $_.InterfaceAlias -notlike "*Loopback*"
    } |
    Select-Object -ExpandProperty IPAddress -Unique

if (-not $lanIps) {
    Write-Error "No Windows Wi-Fi or Ethernet LAN IPv4 address found."
    exit 1
}

# 4. Bind portproxy ONLY to each Windows LAN IP -> WSL2 IP
foreach ($ip in $lanIps) {
    netsh interface portproxy delete v4tov4 listenport=$Port listenaddress=$ip 2>$null | Out-Null
    netsh interface portproxy add v4tov4 listenport=$Port listenaddress=$ip connectport=$Port connectaddress=$wslIp | Out-Null
}

# 5. Allow inbound TCP traffic on BOTH Private and Public Wi-Fi profiles
$ruleName = "Furniture Store LAN $Port"
Remove-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue
New-NetFirewallRule `
    -DisplayName $ruleName `
    -Direction Inbound `
    -LocalPort $Port `
    -Protocol TCP `
    -Profile Any `
    -Action Allow | Out-Null

Write-Host ""
Write-Host "LAN forwarding is active! Open this URL on your Android device (same Wi-Fi):" -ForegroundColor Green
foreach ($ip in $lanIps) {
    Write-Host "  Store: http://${ip}:${Port}/" -ForegroundColor Yellow
    Write-Host "  Admin: http://${ip}:${Port}/admin.html" -ForegroundColor Gray
}
Write-Host ""
