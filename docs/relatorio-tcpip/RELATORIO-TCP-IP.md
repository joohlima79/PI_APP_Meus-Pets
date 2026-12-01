---
title: "Relatório Técnico — Arquitetura TCP/IP e Protocolos no Projeto Integrador"
subtitle: "Projeto: Meus Pets · Cuidados e adoção"
lang: pt-BR
---

# 1. Identificação do Projeto e da Equipe

| Campo | Informação |
|---|---|
| **Projeto (PI)** | Meus Pets · Cuidados e adoção (aplicativo web/PWA para celular) |
| **Instituição / Curso** | Faculdade Católica Imaculada Conceição do Recife — [PREENCHER: curso] |
| **Turma** | [PREENCHER: turma] |
| **Integrantes** | Joanderson Borges de Lima; [PREENCHER: demais integrantes] |
| **Repositório** | [PREENCHER: link do GitHub/GitLab] |
| **Aplicação publicada** | https://adote-viralata-mobile.convitesencanto30.chatgpt.site |
| **Diagramas e evidências** | `docs/relatorio-tcpip/diagramas/` e `docs/evidencias/` do repositório |
| **Data** | 30/11/2026 |

**Descrição do projeto.** O *Meus Pets* é um aplicativo web progressivo (PWA) em que o tutor cria uma conta com e-mail e senha, cadastra seus pets (com foto), acompanha peso, vacinas e lembretes de cuidado, e pode ativar uma ficha pública por tag/QR Code; um administrador gerencia a ONG parceira e a vitrine de animais para adoção. O navegador do usuário (cliente) comunica-se por **HTTPS** com uma API **REST/JSON** (`/api/*`) executada em um *Worker* (Next.js via Vinext) na borda da Cloudflare. O Worker lê e grava dados estruturados no banco **D1** (SQLite) e as fotos no armazenamento **R2**, e envia e-mails de recuperação de senha chamando, também por HTTPS, a API do **Resend**. Os dados circulam assim: o cliente resolve o nome do servidor por DNS, abre uma conexão TCP, negocia TLS, envia requisições HTTP (JSON ou *multipart* para fotos), o Worker consulta D1/R2 e devolve a resposta pelo mesmo caminho (Figura 1).

![Figura 1 — Caminho dos dados no PI](diagramas/arquitetura-rede.png)

# 2. Protocolo da Aplicação e Camada de Aplicação

## 2.1 Protocolos utilizados

O protocolo principal é o **HTTP sobre TLS (HTTPS)**, usado como transporte de uma API **REST com JSON**. Complementam-no o **DNS** (resolução do nome do servidor) e o **HTTPS de saída** do Worker para o serviço de e-mail (`POST https://api.resend.com/emails`).

**Protocolo utilizado e como opera.** O HTTP funciona em requisição/resposta: o cliente envia um método (`GET`, `POST`, `PATCH`, `DELETE`), um caminho, cabeçalhos e, quando necessário, um corpo; o servidor responde com um código de status, cabeçalhos e corpo. No projeto:

| Operação | Requisição | Resposta |
|---|---|---|
| Cadastro | `POST /api/auth/signup` (JSON) | `201` + cookie de sessão; `409` se o e-mail já existe |
| Login | `POST /api/auth/login` (JSON) | `200` + `Set-Cookie`; `401` credencial inválida; `429` excesso de tentativas |
| Carregar dados do tutor | `GET /api/data` | `200` JSON (pets, cuidados, ONG, vitrine); `401` sem sessão |
| Cadastrar pet com foto | `POST /api/pets` (*multipart/form-data*) | `201` + id do pet |
| Ativar ficha pública | `PATCH /api/pets/{id}/tag` | `200`; `404` se o pet é de outro tutor |
| Ficha pública (QR/NFC) | `GET /tag/{token}` (HTML) | página sem login, apenas campos autorizados |
| Diagnóstico de rede | `GET /api/health` | `200` JSON com HTTP/TLS/borda/D1 (ou `503` se o banco falhar) |

A sessão é mantida por cookie `__Host-pet_session` com atributos `Secure; HttpOnly; SameSite=Lax`, e toda escrita confere o cabeçalho `Origin` (proteção contra CSRF). As respostas privadas usam `Cache-Control: private, no-store`.

**Função da camada de aplicação.** No modelo TCP/IP, a camada de aplicação é a que oferece serviços diretamente ao software do usuário. Ela define o **formato e o significado das mensagens** trocadas entre cliente e servidor (métodos, cabeçalhos, códigos de status e a codificação dos dados em JSON ou HTML) e entrega essas mensagens à camada de transporte, sem se preocupar com rotas, quadros ou sinais.

**Motivo da escolha no PI.**

- É o padrão universal dos navegadores e dos PWAs: nenhum plugin ou porta especial é necessário.
- O estilo REST/JSON mapeia bem as entidades do app (pets, vacinas, lembretes, ONG) e é leve para redes móveis.
- O HTTPS entrega **confidencialidade e integridade** para senhas, cookies e dados de saúde dos pets, e autentica o servidor por certificado.
- O HTTP/2 (negociado por ALPN) multiplexa requisições na mesma conexão, reduzindo latência no celular; o HSTS (configurado em `next.config.ts`) obriga o uso de HTTPS nos acessos seguintes.
- Protocolos de monitoramento (SNMP) ou acesso remoto (SSH) não se aplicam: o app é um serviço web público, não um equipamento de rede.

# 3. Análise Completa por Camadas do Modelo TCP/IP

![Figura 2 — Encapsulamento de um login nas cinco camadas](diagramas/encapsulamento.png)

| Camada | PDU | Protocolos/tecnologias no PI | Porta/endereço |
|---|---|---|---|
| 5 · Aplicação | Mensagem | HTTP/2 (HTTP/1.1), REST/JSON, DNS | 443 (HTTPS), 53 (DNS) |
| 4 · Transporte | Segmento | TCP + TLS 1.3 (QUIC/UDP se HTTP/3) | porta de origem efêmera → 443 |
| 3 · Rede | Pacote | IPv4/IPv6, ICMP, NAT, roteamento BGP | IP privado (LAN) e IP público |
| 2 · Enlace | Quadro | Wi-Fi IEEE 802.11 / Ethernet IEEE 802.3, MAC, ARP/NDP | endereço MAC |
| 1 · Física | Bits | Rádio 2,4/5 GHz, UTP Cat5e/6, fibra óptica, 4G/5G | — |

## 3.1 Camada de Aplicação

**Protocolos e serviços.** HTTP/2 sobre TLS (porta **443**) entre navegador e Worker; **DNS** (porta 53, UDP/TCP) para converter o domínio do app em endereços IP; HTTPS de saída do Worker para `api.resend.com`. Em desenvolvimento, o servidor local usa a porta **5173** (`pnpm dev`); o acesso local por `wrangler dev` usa 127.0.0.1.

**Finalidade.** Trocar as informações do sistema: credenciais e sessão, cadastro de pets, histórico de peso e vacinas, lembretes, ficha pública e painel administrativo. O endpoint `/api/health` expõe, em JSON, o protocolo HTTP efetivamente negociado, a versão do TLS e o ponto de presença que atendeu, servindo como evidência viva desta camada.

## 3.2 Camada de Transporte

**Protocolo.** **TCP** (porta de destino 443) protegido por **TLS 1.3**. Se cliente e borda negociarem HTTP/3, o transporte passa a ser **QUIC sobre UDP/443**; o DNS tradicional usa **UDP/53**.

**Função.** Entregar dados **processo a processo**, usando portas: a porta de destino 443 identifica o serviço HTTPS e a porta de origem efêmera identifica a aba/conexão do cliente. O TCP estabelece a conexão (*three-way handshake*: SYN, SYN-ACK, ACK), numera os bytes, confirma o recebimento (ACK), retransmite o que se perde, ordena os segmentos e controla o fluxo e a congestão (janela deslizante). O TLS roda sobre o TCP e acrescenta cifragem e autenticação do servidor.

**Motivo da escolha.** O tráfego do PI é *transacional* e não tolera perdas: um `POST` de cadastro, login ou pesagem corrompido ou incompleto causaria dados inconsistentes, e uma foto precisa chegar inteira. A **confiabilidade** do TCP vale mais que a menor latência do UDP, que seria indicado para voz ou jogos. O UDP aparece apenas onde faz sentido: consultas DNS curtas e, opcionalmente, QUIC.

## 3.3 Camada de Rede

**Protocolo.** **IPv4 e IPv6** para endereçamento e encaminhamento; **ICMP** para diagnóstico (`ping`, `traceroute`).

**Como os pacotes encontram o destino.** O dispositivo do usuário recebe, por **DHCP**, um IP privado na rede local (por exemplo `192.168.x.x`) e usa o roteador como *gateway* padrão. O roteador faz **NAT**, trocando o IP privado pelo IP público fornecido pelo provedor. Daí em diante, cada roteador consulta sua **tabela de roteamento** e encaminha o pacote ao próximo salto, entre sistemas autônomos, via **BGP**, até a borda da Cloudflare. O destino é um endereço **anycast**: o mesmo IP é anunciado em vários pontos de presença e a rede entrega ao mais próximo. O campo **TTL** do cabeçalho impede laços infinitos. O Worker recebe o IP original do cliente no cabeçalho `CF-Connecting-IP`, que o app usa na **limitação de tentativas** de login e cadastro (os endereços não são gravados em texto: entram em um *hash* na chave do limite).

**Motivo do uso.** Sem IP não há comunicação entre redes distintas. O IPv6 permite acesso nativo em operadoras móveis, e o endereçamento anycast aproxima o servidor do usuário, reduzindo a latência.

## 3.4 Camada de Enlace

**Tecnologias.** No cliente, **Wi-Fi (IEEE 802.11)** quando o usuário está em casa ou na faculdade, ou a rede **móvel 4G/5G**; no roteador e em redes cabeadas, **Ethernet (IEEE 802.3)**. Identificação por **endereço MAC**; resolução IP→MAC por **ARP** (IPv4) ou **NDP** (IPv6); **switches** e **pontos de acesso** encaminham os quadros no segmento local.

**Comunicação no segmento local.** O pacote IP é encapsulado em um **quadro** com MAC de origem (placa do dispositivo) e MAC de destino (o roteador/AP, descoberto via ARP/NDP) e um **FCS** para detectar erros. O quadro só trafega no enlace local: o roteador o desencapsula, escolhe o próximo salto e cria um novo quadro para o enlace seguinte. No Wi-Fi, o acesso ao meio compartilhado usa CSMA/CA. A **MTU** típica de 1500 bytes limita o tamanho do pacote (o script de evidências testa isso com `ping` sem fragmentação).

## 3.5 Camada Física

**Meio e sinais.** Depende do trecho do caminho:

- **Ondas de rádio** (Wi-Fi em 2,4/5 GHz e 4G/5G) entre o celular e o AP/antena;
- **Cabo de par trançado UTP Cat5e/6 com conectores RJ-45**, em redes cabeadas locais;
- **Fibra óptica** (pulsos de luz) no acesso do provedor e nos *backbones* até o data center.

**Importância para o projeto.** É o que determina a conectividade real: largura de banda, latência, perdas e alcance. Um app web móvel convive com sinal variável; por isso o projeto tem um *service worker* (`public/sw.js`) que exibe uma tela offline genérica quando a camada física falha, sem guardar dados pessoais em cache.

# 4. Evidência Técnica e Justificativa Prática

## 4.1 Implementações feitas no projeto para demonstrar e reforçar a pilha

| Implementação | Arquivo | Camada | Efeito |
|---|---|---|---|
| Endpoint público de diagnóstico `GET/HEAD /api/health`, com resumo `camadas` (o que o servidor observa em cada camada) | `app/api/health/route.ts` | Aplicação, Transporte, Rede | Mostra esquema, HTTP negociado, versão TLS, TCP ou QUIC, IPv4/IPv6 do cliente, ponto de presença (`cf-ray`) e estado do D1, sem dados pessoais |
| Cabeçalhos de segurança (HSTS, `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`): fonte única para as respostas JSON e espelho para as páginas HTML | `lib/security-headers.ts`, `lib/http.ts`, `next.config.ts` | Aplicação / Transporte | Força HTTPS nos acessos seguintes e reduz a superfície de ataque no navegador |
| Comentários por camada nos pontos do código que usam cada protocolo (HTTP, cookie sobre TLS, IP do cliente, HTTPS de saída, bindings D1/R2, service worker) | `lib/http.ts`, `lib/auth.ts`, `lib/email.ts`, `lib/storage.ts`, `public/sw.js` | 1–5 | Liga cada trecho do código à camada TCP/IP correspondente |
| Teste automatizado do endpoint e dos cabeçalhos | `tests/network.integration.mjs` | — | Comprova o contrato do `/api/health` (200/503, HEAD, QUIC, IPv4/IPv6, sem dados sensíveis) e que `next.config.ts` e `security-headers.ts` não divergem |
| Scripts de coleta de evidências | `docs/evidencias/coletar-evidencias.ps1` e `.sh` | 1–5 | Geram DNS, handshake TCP/TLS, tempos, rota, MTU, ARP/MAC e Wi-Fi |
| Roteiro de captura de pacotes | `docs/evidencias/wireshark-filtros.md` | 1–5 | Filtros do Wireshark por camada |
| Scripts `typecheck`, `test`, `check` e tarefas do VS Code | `package.json`, `.vscode/` | — | Verificação reprodutível com um comando (`pnpm run check`) |

Trechos de configuração que evidenciam as escolhas por camada:

```ts
// next.config.ts — HSTS: o navegador passa a usar sempre HTTPS (porta 443)
{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }

// lib/auth.ts — cookie de sessão protegido (aplicação/transporte)
`__Host-pet_session=${raw}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=2592000`

// lib/http.ts — escrita só aceita a mesma origem (anti-CSRF); json() já inclui HSTS e demais cabeçalhos
if (request.headers.get("origin") !== new URL(request.url).origin) throw new ApiError(403, "...")
```

## 4.2 Testes executados

Verificações realizadas no código-fonte do projeto durante esta entrega (ambiente local, banco SQLite simulado):

| Verificação | Resultado |
|---|---|
| Checagem de tipos (`tsc --noEmit`) | Sem erros |
| `tests/auth.integration.mjs` (cadastro, login, cookies, CSRF, recuperação, limite de tentativas) | PASS |
| `tests/admin.integration.mjs` (permissões, ONG, vitrine, calendário) | PASS |
| `tests/network.integration.mjs` (`/api/health`, HTTP/2, TLS 1.3, TCP/QUIC, D1 ativo/inativo, HEAD, cabeçalhos) | PASS |

Esses testes comprovam a lógica do servidor; **não** substituem os prints de rede reais abaixo, que precisam ser coletados no computador do grupo.

## 4.3 Capturas de tela e evidências de rede

> **Como coletar:** execute `docs/evidencias/coletar-evidencias.ps1` (Windows) ou `.sh` (Linux/macOS), siga `docs/evidencias/wireshark-filtros.md` e insira os prints reais abaixo. Oculte cookies, e-mails e IPs pessoais antes de entregar.

| Figura | Conteúdo a inserir | Camada | Arquivo de origem |
|---|---|---|---|
| Figura 3 | **[INSERIR PRINT]** `curl -D -` com `HTTP/2 200`, `content-type: application/json` e `Cache-Control` | Aplicação | `04-http2-cabecalhos.txt` |
| Figura 4 | **[INSERIR PRINT]** Resposta de `https://SEU-APP/api/health` no navegador | Aplicação/Transporte/Rede | `06-api-health.txt` |
| Figura 5 | **[INSERIR PRINT]** Resolução DNS (A/AAAA) do domínio | Aplicação | `01-dns-A.txt` |
| Figura 6 | **[INSERIR PRINT]** Tempos DNS, TCP connect e TLS; `openssl` com TLSv1.3 e ALPN `h2` | Transporte | `10-*`, `11-*` |
| Figura 7 | **[INSERIR PRINT]** Wireshark: SYN, SYN-ACK, ACK e *Client Hello* | Transporte | filtro `tcp.flags.syn==1` |
| Figura 8 | **[INSERIR PRINT]** `ping`, `traceroute` e teste de MTU 1500 | Rede | `20-*` a `24-*` |
| Figura 9 | **[INSERIR PRINT]** ARP/NDP, MAC do adaptador e dados do Wi-Fi | Enlace | `30-*` a `34-*` |
| Figura 10 | **[INSERIR FOTO/PRINT]** Meio físico: roteador/AP, cabo ou velocidade do link (`LinkSpeed`) | Física | anotação do grupo |

## 4.4 Impacto das escolhas no desempenho, confiabilidade e funcionamento

- **Aplicação (HTTP/2 + JSON + REST):** a multiplexação e a compressão de cabeçalhos reduzem o tempo de carregamento do PWA no celular; respostas `no-store` evitam expor dados privados em caches intermediários.
- **Aplicação/Transporte (HTTPS, TLS 1.3, HSTS):** o TLS 1.3 conclui o handshake com menos idas e voltas que as versões anteriores, e o HSTS elimina a janela de acesso inseguro por HTTP. Em consequência, senhas e cookies não trafegam em texto claro.
- **Transporte (TCP):** retransmissão e controle de fluxo garantem que cadastros, pesagens e fotos cheguem íntegros mesmo em Wi-Fi instável, ao custo de pequena latência adicional.
- **Rede (IP, anycast, NAT):** o anycast aproxima o usuário do servidor; o NAT permite que muitos dispositivos domésticos compartilhem um IP público; o IP real do cliente (`CF-Connecting-IP`) alimenta o limite de tentativas de login, defendendo contra força bruta.
- **Enlace e Física:** a qualidade do Wi-Fi/4G define a experiência real. O *service worker* oferece resiliência offline limitada, mostrando uma tela genérica sem guardar dados pessoais.

## 4.5 Limitações e próximos passos

- O envio real de e-mail de recuperação de senha depende de domínio verificado, `EMAIL_FROM` e `RESEND_API_KEY` configurados no servidor; sem eles, o app informa indisponibilidade.
- As notificações com o app fechado ainda não estão ativas; o app usa som/vibração com o app aberto e exportação de calendário.
- O protocolo HTTP efetivamente negociado (HTTP/2 ou HTTP/3) e o ponto de presença variam conforme cliente, rede e momento. Registre no relatório o que **seus** prints mostrarem.

# Referências

- RFC 9110 (HTTP Semantics), RFC 9113 (HTTP/2), RFC 8446 (TLS 1.3), RFC 9293 (TCP), RFC 791 (IPv4), RFC 8200 (IPv6), RFC 1035 (DNS), RFC 9000 (QUIC), RFC 6797 (HSTS).
- IEEE 802.3 (Ethernet) e IEEE 802.11 (Wi-Fi).
- Documentação do projeto: `README.md`, `docs/mobile-app.md`.
