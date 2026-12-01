#!/usr/bin/env bash
# Coleta evidências reais das 5 camadas TCP/IP para o Relatório Técnico (Linux/macOS/WSL).
# Uso: bash docs/evidencias/coletar-evidencias.sh [URL_DO_APP]
# Saída: docs/evidencias/capturas/AAAA-MM-DD_HHMM/*.txt  (tire print destes arquivos/terminal)
set -u
URL="${1:-https://adote-viralata-mobile.convitesencanto30.chatgpt.site}"
HOST="$(printf '%s' "$URL" | sed -E 's#^[a-z]+://##; s#[/:].*$##')"
OUT="$(dirname "$0")/capturas/$(date +%Y-%m-%d_%H%M)"
mkdir -p "$OUT"
has() { command -v "$1" >/dev/null 2>&1; }
run() { local f="$OUT/$1"; shift; { echo "\$ $*"; echo; "$@" 2>&1; } | tee "$f"; echo; }

echo "== Alvo: $URL (host $HOST) | Saída: $OUT =="

echo "### CAMADA 7 - APLICAÇÃO (DNS + HTTP)"
if has dig; then
  run 01-dns-A.txt     dig +noall +answer +stats "$HOST" A
  run 02-dns-AAAA.txt  dig +noall +answer "$HOST" AAAA
  run 03-dns-NS.txt    dig +noall +answer "$HOST" NS
else run 01-dns.txt nslookup "$HOST"; fi
run 04-http2-cabecalhos.txt curl -sS -o /dev/null -D - --http2 "$URL/"
run 05-http11-cabecalhos.txt curl -sS -o /dev/null -D - --http1.1 "$URL/"
run 06-api-health.txt curl -sS -i --http2 "$URL/api/health"
run 07-api-sem-login-401.txt curl -sS -i "$URL/api/data"
run 08-http-porta-80.txt curl -sS -o /dev/null -D - --max-time 8 "http://$HOST/"

echo "### CAMADA 4 - TRANSPORTE (TCP / TLS / tempos)"
run 10-tempos-tcp-tls.txt curl -sS -o /dev/null --http2 "$URL/api/health" -w \
'IP remoto: %{remote_ip}\nPorta remota: %{remote_port}\nIP local: %{local_ip}\nPorta local (efêmera): %{local_port}\nVersão HTTP: %{http_version}\nDNS: %{time_namelookup}s\nTCP connect (3-way handshake): %{time_connect}s\nTLS handshake concluído: %{time_appconnect}s\nTTFB: %{time_starttransfer}s\nTotal: %{time_total}s\nTLS verify: %{ssl_verify_result}\n'
if has openssl; then
  { echo "\$ openssl s_client -connect $HOST:443 -servername $HOST -alpn h2"; echo
    echo | openssl s_client -connect "$HOST:443" -servername "$HOST" -alpn h2 2>/dev/null \
      | grep -E "^(New,|Protocol|Cipher|ALPN|Verification|Server certificate|subject=|issuer=| *[0-9] s:| *i:|Peer|Verify return)" ; } | tee "$OUT/11-tls-openssl.txt"; echo
fi
curl --version | grep -qi http3 && run 12-http3-quic.txt curl -sS -o /dev/null -D - --http3 "$URL/api/health" \
  || echo "(curl local sem HTTP/3 - normal; use o Wireshark com filtro 'quic' se quiser provar)" | tee "$OUT/12-http3-quic.txt"

echo "### CAMADA 3 - REDE (IP, ICMP, rota)"
run 20-ping.txt ping -c 4 "$HOST"
if has traceroute; then run 21-traceroute.txt traceroute -n -m 20 "$HOST"
elif has tracepath; then run 21-tracepath.txt tracepath -n "$HOST"; fi
if has ip; then run 22-ip-addr.txt ip -brief addr; run 23-ip-rota.txt ip route
else run 22-ifconfig.txt ifconfig; run 23-rota.txt netstat -rn; fi
# MTU: 1472 bytes de dados + 28 de cabeçalhos = 1500 (MTU Ethernet)
ping -c 2 -M do -s 1472 "$HOST" >"$OUT/24-mtu-1500.txt" 2>&1 || ping -c 2 -D -s 1472 "$HOST" >"$OUT/24-mtu-1500.txt" 2>&1
echo "(24-mtu-1500.txt salvo)"

echo "### CAMADA 2 - ENLACE (MAC, ARP/NDP, Wi-Fi)"
if has ip; then run 30-vizinhos-arp-ndp.txt ip neigh; run 31-interfaces-mac.txt ip -s link; else run 30-arp.txt arp -a; fi
has iw && run 32-wifi.txt iw dev
has iwconfig && run 33-iwconfig.txt iwconfig
has nmcli && run 34-nmcli.txt nmcli -f IN-USE,SSID,CHAN,FREQ,RATE,SIGNAL,SECURITY dev wifi

echo "### CAMADA 1 - FÍSICA (meio e velocidade do link)"
for i in $(ls /sys/class/net 2>/dev/null | grep -v '^lo$'); do
  has ethtool && run "40-ethtool-$i.txt" ethtool "$i" 2>/dev/null | head -25
done
echo "Anote no relatório: meio usado (Wi-Fi 2,4/5 GHz, cabo UTP Cat5e/6, fibra do ISP, 4G/5G) e velocidade negociada."
echo; echo "Concluído. Arquivos em: $OUT"
