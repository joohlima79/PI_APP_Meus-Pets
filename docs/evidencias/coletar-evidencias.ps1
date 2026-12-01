<#
 Coleta evidências reais das 5 camadas TCP/IP para o Relatório Técnico (Windows / PowerShell).
 Uso:  powershell -ExecutionPolicy Bypass -File docs\evidencias\coletar-evidencias.ps1 [-Url https://seu-app]
 Saída: docs\evidencias\capturas\AAAA-MM-DD_HHMM\*.txt  (tire print dos arquivos/terminal)
#>
param([string]$Url = "https://adote-viralata-mobile.convitesencanto30.chatgpt.site")
$ErrorActionPreference = "Continue"
$HostName = ([uri]$Url).Host
$Out = Join-Path $PSScriptRoot ("capturas\" + (Get-Date -Format "yyyy-MM-dd_HHmm"))
New-Item -ItemType Directory -Force -Path $Out | Out-Null
function Run($file, [scriptblock]$cmd) {
  "`n> $cmd`n" | Tee-Object -FilePath "$Out\$file" | Write-Host
  & $cmd 2>&1 | Out-String | Tee-Object -FilePath "$Out\$file" -Append | Write-Host
}
Write-Host "== Alvo: $Url (host $HostName) | Saída: $Out =="

Write-Host "### CAMADA 7 - APLICAÇÃO (DNS + HTTP)"
Run "01-dns-A.txt"        { Resolve-DnsName $HostName -Type A }
Run "02-dns-AAAA.txt"     { Resolve-DnsName $HostName -Type AAAA }
Run "04-http2-cabecalhos.txt" { curl.exe -sS -o NUL -D - --http2 "$Url/" }
Run "06-api-health.txt"   { curl.exe -sS -i --http2 "$Url/api/health" }
Run "07-api-sem-login-401.txt" { curl.exe -sS -i "$Url/api/data" }
Run "08-http-porta-80.txt" { curl.exe -sS -o NUL -D - --max-time 8 "http://$HostName/" }

Write-Host "### CAMADA 4 - TRANSPORTE (TCP / TLS / tempos)"
Run "10-tempos-tcp-tls.txt" { curl.exe -sS -o NUL --http2 "$Url/api/health" -w "IP remoto: %{remote_ip}`nPorta remota: %{remote_port}`nIP local: %{local_ip}`nPorta local (efemera): %{local_port}`nVersao HTTP: %{http_version}`nDNS: %{time_namelookup}s`nTCP connect: %{time_connect}s`nTLS concluido: %{time_appconnect}s`nTTFB: %{time_starttransfer}s`nTotal: %{time_total}s`n" }
Run "11-porta-443.txt"    { Test-NetConnection $HostName -Port 443 }
Run "12-conexoes-tcp.txt" { Get-NetTCPConnection -State Established | Where-Object RemotePort -eq 443 | Select-Object -First 10 LocalAddress,LocalPort,RemoteAddress,RemotePort,State }

Write-Host "### CAMADA 3 - REDE (IP, ICMP, rota)"
Run "20-ping.txt"         { ping -n 4 $HostName }
Run "21-tracert.txt"      { tracert -d -h 20 $HostName }
Run "22-ipconfig.txt"     { ipconfig /all }
Run "23-rota.txt"         { route print }
Run "24-mtu-1500.txt"     { ping -f -l 1472 -n 2 $HostName }

Write-Host "### CAMADA 2 - ENLACE (MAC, ARP, Wi-Fi)"
Run "30-arp.txt"          { arp -a }
Run "31-adaptadores-mac.txt" { Get-NetAdapter | Format-Table Name,InterfaceDescription,Status,MacAddress,LinkSpeed -AutoSize }
Run "32-wifi.txt"         { netsh wlan show interfaces }

Write-Host "### CAMADA 1 - FÍSICA"
Write-Host "Anote: meio usado (Wi-Fi 2,4/5 GHz, UTP Cat5e/6, fibra do ISP, 4G/5G) e a velocidade do link (LinkSpeed / Taxa de recepção)."
Write-Host "`nConcluído. Arquivos em: $Out"
