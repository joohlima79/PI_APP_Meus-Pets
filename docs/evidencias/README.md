# Evidências técnicas (pasta `docs/evidencias`)

Esta pasta guarda as provas **reais** de que a aplicação opera sobre o modelo TCP/IP.

## Passo a passo
1. **Windows (PowerShell):** `powershell -ExecutionPolicy Bypass -File docs\evidencias\coletar-evidencias.ps1`
   **Linux/macOS/WSL:** `bash docs/evidencias/coletar-evidencias.sh`
   (opcional: passe a URL do app como argumento).
2. Os resultados ficam em `capturas/AAAA-MM-DD_HHMM/`. Tire prints do terminal ou dos arquivos `.txt` e salve em `capturas/` (`.png`).
3. Siga `wireshark-filtros.md` para a captura de pacotes.
4. Abra `https://SEU-APP/api/health` no navegador e tire um print do JSON.
5. Insira os prints nos locais marcados `[INSERIR PRINT]` do relatório em `docs/relatorio-tcpip/`.

## Mapa arquivo → camada
| Arquivos | Camada |
|---|---|
| `01`–`08` (DNS, cabeçalhos HTTP, `/api/health`, 401, porta 80) | Aplicação |
| `10`–`12` (tempos TCP/TLS, openssl, QUIC) | Transporte |
| `20`–`24` (ping, traceroute, IP, rota, MTU) | Rede |
| `30`–`34` (ARP/NDP, MACs, Wi-Fi) | Enlace |
| `40-*` / anotação do meio | Física |
