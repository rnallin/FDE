/**
 * Transport rules for every connection Forward opens: TLS 1.3 or nothing, with
 * the certificate always verified. Importing this module raises the minimum for
 * the whole process, which covers the global `fetch` used by the model SDKs.
 *
 * The hybrid post-quantum key exchange (X25519MLKEM768) needs no code: Node 26
 * offers it by default, and the server accepts it or not. `npm run crypto:check`
 * tells which suppliers do.
 */
import net from "node:net";
import tls from "node:tls";

export const MIN_TLS = "TLSv1.3";
tls.DEFAULT_MIN_VERSION = MIN_TLS;

// This variable would silently accept any certificate in every connection.
if (process.env["NODE_TLS_REJECT_UNAUTHORIZED"] === "0") {
  throw new Error("Remove NODE_TLS_REJECT_UNAUTHORIZED=0: Forward always verifies certificates.");
}

/** Traffic that never leaves the machine may go without TLS. */
function isLoopback(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  return (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host === "::1" ||
    (net.isIPv4(host) && host.startsWith("127."))
  );
}

/** A customer connector only reaches this machine in local tests. */
const isLocalTest = (hostname: string) =>
  process.env.NODE_ENV !== "production" && isLoopback(hostname);

function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return ""; // e.g. several hosts in one Postgres URL: treated as remote
  }
}

export interface PostgresTls {
  minVersion: typeof MIN_TLS;
  rejectUnauthorized: true;
  ca?: string;
  host?: string;
}

export function strictTls(hostname: string, ca?: string): PostgresTls {
  return {
    minVersion: MIN_TLS,
    rejectUnauthorized: true,
    ...(ca ? { ca } : {}),
    // without SNI (IP address) Node would compare the certificate to "localhost"
    ...(net.isIP(hostname) ? { host: hostname } : {}),
  };
}

/**
 * `ssl` option of postgres.js for customer databases. It overrides any `sslmode`
 * in the URL, so a connection string cannot turn the protection off.
 */
export function postgresTls(url: string, ca?: string): PostgresTls | false {
  const host = hostOf(url);
  return isLocalTest(host) ? false : strictTls(host, ca);
}

/** TLS for Forward's own database. Supabase signs with a CA of its own. */
export function appDatabaseTls(url: string): PostgresTls | false {
  const host = hostOf(url);
  if (isLoopback(host)) return false;
  // hosting panels often store a multi-line PEM with literal "\n"
  const ca = process.env.DATABASE_CA_CERT?.replace(/\\n/g, "\n");
  if (!ca && /\.supabase\.(com|co)$/.test(host)) {
    throw new Error(
      "DATABASE_CA_CERT is missing. Download the certificate in Supabase → Database Settings → SSL Configuration.",
    );
  }
  return strictTls(host, ca);
}

/** In production, "localhost" would be our own server, not the customer's. */
export function assertCustomerDatabaseUrl(raw: string): void {
  const host = hostOf(raw);
  if (isLoopback(host) && !isLocalTest(host)) {
    throw new Error("Informe o endereço do banco da empresa. localhost não é aceito.");
  }
}

/** Customer systems: https only. Plain http just for local tests. */
export function assertSecureUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("URL inválida. Informe o endereço completo, com https://.");
  }
  if (url.protocol !== "https:" && !(url.protocol === "http:" && isLocalTest(url.hostname))) {
    throw new Error("Use um endereço https://. Conexão sem criptografia não é aceita.");
  }
  return url;
}

/** A redirect could leave https or carry credentials to another host. */
export async function secureFetch(raw: string, init: RequestInit = {}): Promise<Response> {
  return fetch(assertSecureUrl(raw), { ...init, redirect: "error" });
}

/**
 * Name of an endpoint for graphs, prompts and reports. Only the host: users,
 * passwords, paths and queries can carry secrets.
 */
export function endpointLabel(raw: string, fallback: string): string {
  return hostOf(raw) || fallback;
}
