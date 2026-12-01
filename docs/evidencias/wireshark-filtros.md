# Guia rápido — captura no Wireshark (evidência por camada)

1. Abra o Wireshark, escolha a interface ativa (Wi-Fi ou Ethernet) e clique em **Capturar**.
2. No navegador, abra o app e faça **login** (ou acesse `/api/health`).
3. Pare a captura e aplique os filtros abaixo, tirando um print de cada um.
   Troque `SEU-DOMINIO` pelo host do app (ex.: `adote-viralata-mobile.convitesencanto30.chatgpt.site`).

| Camada | Filtro de exibição | O que mostrar no print |
|---|---|---|
| Aplicação (DNS) | `dns.qry.name contains "chatgpt.site"` | Consulta (UDP 53) e resposta com os IPs (A/AAAA) |
| Transporte (TCP) | `tcp.flags.syn==1 && tcp.port==443` | SYN → SYN/ACK → ACK (3-way handshake) |
| Transporte (TLS) | `tls.handshake.type == 1` | Client Hello com SNI, versões e ALPN (`h2`) |
| Aplicação (HTTP/2) | `http2` | Só aparece com chaves TLS (veja abaixo) |
| Transporte (QUIC) | `quic` | Se o navegador usar HTTP/3 (UDP 443) |
| Rede (IP) | `ip.addr == IP_DO_SERVIDOR` ou `ipv6.addr == ...` | Cabeçalho IP: origem, destino, TTL |
| Rede (ICMP) | `icmp` | Rode `ping` e mostre Echo request/reply |
| Enlace | `arp` ou `eth.addr == MAC_DO_SEU_PC` | Endereços MAC e tipo do quadro |

## Ver HTTP/2 decifrado (opcional)
Defina a variável de ambiente `SSLKEYLOGFILE` (ex.: `C:\tls-keys.log`), reinicie o navegador e, no Wireshark,
vá em *Editar → Preferências → Protocols → TLS → (Pre)-Master-Secret log filename*. Use somente no seu próprio computador
e **apague o arquivo de chaves depois**, pois ele permite decifrar o tráfego capturado.

## Cuidados
- Antes de publicar prints, apague/oculte cookies, tokens, e-mails e senhas que apareçam.
- O IP público e os MACs da sua casa são dados pessoais: borre-os se o relatório for público.
