/**
 * Compares the crypto inventory with what each supplier accepts today.
 *   npm run crypto:check
 * Handshake only: no request, credential or customer data is sent.
 */
import net from "node:net";
import tls from "node:tls";
import { CHECKED_AT, SUPPLIERS, type Supplier } from "../lib/governance/crypto-inventory";

const HYBRID = "X25519MLKEM768";
const TIMEOUT_MS = 8000;

/** Postgres starts in plain text and switches after an SSLRequest. */
function postgresSocket({ host, port }: Supplier): Promise<net.Socket> {
  return new Promise((resolve, reject) => {
    const socket = net.connect(port, host, () =>
      socket.write(Buffer.from([0, 0, 0, 8, 4, 210, 22, 47])),
    );
    socket.setTimeout(TIMEOUT_MS, () => socket.destroy(new Error("timeout")));
    socket.once("error", reject);
    socket.once("data", (b) =>
      b.toString() === "S" ? resolve(socket) : reject(new Error("server refuses TLS")),
    );
  });
}

async function accepts(s: Supplier, ecdhCurve?: string): Promise<boolean> {
  try {
    const socket = s.protocol === "postgres" ? await postgresSocket(s) : undefined;
    return await new Promise((resolve) => {
      const conn = tls.connect(
        {
          ...(socket ? { socket } : { host: s.host, port: s.port }),
          servername: s.host,
          minVersion: "TLSv1.3",
          ...(ecdhCurve ? { ecdhCurve } : {}),
        },
        () => {
          resolve(true);
          conn.destroy();
        },
      );
      conn.setTimeout(TIMEOUT_MS, () => conn.destroy(new Error("timeout")));
      // A private CA is fine here: the version and key exchange were already
      // agreed, and no data goes through. The app itself checks the certificate.
      conn.once("error", (e: NodeJS.ErrnoException) =>
        resolve(e.code === "SELF_SIGNED_CERT_IN_CHAIN"),
      );
    });
  } catch {
    return false;
  }
}

async function main() {
  const rows = await Promise.all(
    SUPPLIERS.map(async (s) => {
      const [tls13, hybrid] = await Promise.all([accepts(s), accepts(s, HYBRID)]);
      const status = !tls13
        ? "FALHA: sem TLS 1.3"
        : hybrid === s.hybrid
          ? "ok"
          : hybrid
            ? "MUDOU: passou a aceitar a troca híbrida"
            : "FALHA: deixou de aceitar a troca híbrida";
      return { fornecedor: s.name, endereço: `${s.host}:${s.port}`, "TLS 1.3": tls13, híbrida: hybrid, status };
    }),
  );
  console.log(`Inventário verificado pela última vez em ${CHECKED_AT}.`);
  console.table(rows);
  if (rows.some((r) => r.status !== "ok")) {
    console.error("Atualize lib/governance/crypto-inventory.ts e docs/security/crypto-inventory.md.");
    process.exitCode = 1;
  }
}

void main();
