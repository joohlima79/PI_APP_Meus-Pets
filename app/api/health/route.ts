import { database, json, fail } from "@/lib/server";

// Endpoint público de diagnóstico para o Relatório TCP/IP (3º ciclo).
// O campo `camadas` resume, para cada camada, o que o SERVIDOR consegue observar nesta requisição.
// Não exige login e NÃO devolve dados pessoais: mostra apenas como a requisição
// chegou ao servidor (HTTP, TLS, borda Cloudflare) e se o banco D1 responde.
export const dynamic = "force-dynamic";

type EdgeInfo = {
  httpProtocol?: string;
  tlsVersion?: string;
  tlsCipher?: string;
  colo?: string;
  country?: string;
  asn?: number;
};

export async function GET(request: Request) {
  try {
    const started = Date.now();
    let dbOk = false;
    try {
      const row = await database().prepare("SELECT 1 AS ok").first<{ ok: number }>();
      dbOk = row?.ok === 1;
    } catch {
      dbOk = false;
    }
    const dbMs = Date.now() - started;
    // `request.cf` só existe no runtime da Cloudflare; localmente fica indefinido.
    const cf = ((request as unknown as { cf?: EdgeInfo }).cf ?? {}) as EdgeInfo;
    const url = new URL(request.url);
    const h = request.headers;
    const clientIp = h.get("cf-connecting-ip") ?? "";
    const ipVersao = clientIp.includes(":") ? "IPv6" : clientIp ? "IPv4" : "desconhecida";
    const quic = cf.httpProtocol?.startsWith("HTTP/3") ?? false;
    return json(
      {
        status: dbOk ? "ok" : "degraded",
        timestamp: new Date().toISOString(),
        aplicacao: {
          metodo: request.method,
          esquema: url.protocol.replace(":", ""),
          host: url.host,
          caminho: url.pathname,
          protocoloHttp: cf.httpProtocol ?? "indisponivel-localmente",
          formatoDados: "application/json",
        },
        transporte: {
          tlsVersao: cf.tlsVersion ?? "indisponivel-localmente",
          cifra: cf.tlsCipher ?? "indisponivel-localmente",
          protocolo: quic ? "QUIC/UDP" : "TCP",
          portaPadrao: url.port || (url.protocol === "https:" ? "443" : "80"),
        },
        rede: {
          // Cabeçalhos adicionados pela borda Cloudflare ao encaminhar o pacote.
          cfRay: h.get("cf-ray"),
          pontoDePresenca: cf.colo ?? null,
          pais: cf.country ?? null,
          asn: cf.asn ?? null,
          ipVersao,
          ipv6: ipVersao === "IPv6",
        },
        camadas: {
          aplicacao: `${cf.httpProtocol ?? "HTTP"} · REST/JSON · porta 443`,
          transporte: quic ? "QUIC sobre UDP/443" : `TCP/443 + ${cf.tlsVersion ?? "TLS"}`,
          rede: `${ipVersao} do cliente · borda ${cf.colo ?? "?"} (anycast)`,
          enlace: "não observável pelo servidor (MAC/Wi-Fi/Ethernet ficam no segmento local do cliente)",
          fisica: "não observável pelo servidor (rádio, UTP ou fibra do cliente e do provedor)",
        },
        banco: { d1: dbOk ? "respondendo" : "indisponivel", latenciaMs: dbMs },
      },
      dbOk ? 200 : 503,
    );
  } catch (e) {
    return fail(e);
  }
}

export function HEAD(request: Request) {
  return GET(request).then(r => new Response(null, { status: r.status, headers: r.headers }));
}
