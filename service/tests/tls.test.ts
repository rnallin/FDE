import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import https from "node:https";
import net, { type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import tls from "node:tls";
import postgres from "postgres";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createConnector as createConnectorService } from "@/lib/services/connectors";
import { createMcpConnector } from "@/lib/connectors/mcpClient";
import { createOpenApiConnector } from "@/lib/connectors/openapi";
import {
  appDatabaseTls,
  assertSecureUrl,
  endpointLabel,
  postgresTls,
  secureFetch,
  strictTls,
} from "@/lib/governance/tls";

let cert: string;
let key: string;
const closing: Array<() => void> = [];

beforeAll(() => {
  // a throwaway certificate per run: no private key is ever committed
  const dir = mkdtempSync(path.join(tmpdir(), "forward-tls-"));
  execFileSync(
    "openssl",
    ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-subj", "/CN=localhost",
      "-addext", "subjectAltName=DNS:localhost",
      "-keyout", `${dir}/k.pem`, "-out", `${dir}/c.pem`],
    { stdio: "ignore" },
  );
  key = readFileSync(`${dir}/k.pem`, "utf8");
  cert = readFileSync(`${dir}/c.pem`, "utf8");
  rmSync(dir, { recursive: true });
});
afterEach(() => vi.unstubAllEnvs());
afterAll(() => closing.forEach((close) => close()));

async function listen(server: net.Server): Promise<number> {
  await new Promise<void>((ok) => server.listen(0, "localhost", ok));
  closing.push(() => server.close());
  return (server.address() as AddressInfo).port;
}

function handshake(port: number, ca?: string): Promise<string> {
  return new Promise((resolve) => {
    const c = tls.connect({ host: "localhost", port, ...strictTls("localhost", ca) }, () => {
      resolve(`${c.getProtocol()}`);
      c.destroy();
    });
    c.once("error", (e: NodeJS.ErrnoException) => resolve(e.code ?? e.message));
  });
}

describe("TLS handshakes", () => {
  it("accepts TLS 1.3 with a trusted certificate and refuses TLS 1.2", async () => {
    const modern = await listen(tls.createServer({ key, cert }, (s) => s.end()));
    const legacy = await listen(
      tls.createServer({ key, cert, minVersion: "TLSv1.2", maxVersion: "TLSv1.2" }, (s) => s.end()),
    );
    expect(await handshake(modern, cert)).toBe("TLSv1.3");
    expect(await handshake(modern)).toMatch(/SELF_SIGNED/); // unknown CA
    expect(await handshake(legacy, cert)).toMatch(/PROTOCOL_VERSION/);
  });

  it("offers the hybrid post-quantum key exchange without any extra setting", async () => {
    const pq = await listen(
      tls.createServer({ key, cert, ecdhCurve: "X25519MLKEM768" }, (s) => s.end()),
    );
    expect(await handshake(pq, cert)).toBe("TLSv1.3");
  });

  it("the global fetch, used by the model SDKs, also refuses TLS 1.2", async () => {
    const port = await listen(
      https.createServer({ key, cert, minVersion: "TLSv1.2", maxVersion: "TLSv1.2" }, (_, r) => r.end()),
    );
    const error = await fetch(`https://localhost:${port}/`).catch((e) => e);
    expect(error.cause.code).toMatch(/PROTOCOL_VERSION/);
  });

  it("Postgres never falls back to plain text", async () => {
    let afterRefusal = "";
    const port = await listen(
      net.createServer((s) => {
        s.on("error", () => {});
        s.once("data", () => {
          s.write("N"); // "no TLS here"
          s.on("data", (b) => (afterRefusal += b.toString("latin1")));
        });
      }),
    );
    const sql = postgres({
      host: "localhost", port, user: "auditor", password: "hunter2-test", database: "erp",
      connect_timeout: 2, max: 1, ssl: strictTls("localhost", cert),
    });
    await expect(sql`select 1`).rejects.toThrow();
    await sql.end({ timeout: 0 });
    expect(afterRefusal).not.toContain("auditor");
    expect(afterRefusal).not.toContain("hunter2-test");
  });
});

describe("TLS configuration", () => {
  it("remote databases always get strict TLS, whatever the URL says", () => {
    const strict = { minVersion: "TLSv1.3", rejectUnauthorized: true };
    expect(postgresTls("postgres://u:p@db.cliente.com.br/erp?sslmode=disable")).toEqual(strict);
    expect(postgresTls("postgres://u:p@localhost.evil.com/erp")).toEqual(strict);
    expect(postgresTls("postgres://u:p@localhost:5432,evil.com:5432/erp")).toEqual(strict);
    expect(postgresTls("postgres://u:p@10.0.0.5/erp", "PEM")).toEqual({ ...strict, ca: "PEM", host: "10.0.0.5" });
    expect(postgresTls("postgres://u:p@127.0.0.1:5432/erp")).toBe(false);
    expect(postgresTls("postgres://u:p@[::1]:5432/erp")).toBe(false);
  });

  it("in production a customer connector cannot reach this server without TLS", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const admin = { id: "u", type: "user" as const, orgId: "o", role: "owner" as const };
    for (const host of ["localhost", "127.0.0.1", "[::1]"]) {
      const url = `postgres://u:p@${host}:5432/erp`;
      expect(postgresTls(url)).toMatchObject({ rejectUnauthorized: true });
      await expect(
        createConnectorService(admin, { type: "postgres", name: "x", config: { url } }),
      ).rejects.toThrow(/localhost/);
      expect(appDatabaseTls(url)).toBe(false); // Forward's own database may be a sidecar
    }
  });

  it("refuses to start when the environment turns certificate checks off", async () => {
    vi.stubEnv("NODE_TLS_REJECT_UNAUTHORIZED", "0");
    vi.resetModules();
    await expect(import("@/lib/governance/tls")).rejects.toThrow(/NODE_TLS_REJECT_UNAUTHORIZED/);
  });

  it("says what to do when the Supabase certificate is missing", () => {
    const url = "postgres://postgres.x:p@aws-0-sa-east-1.pooler.supabase.com:6543/postgres";
    vi.stubEnv("DATABASE_CA_CERT", "");
    expect(() => appDatabaseTls(url)).toThrow(/DATABASE_CA_CERT/);
    expect(() => appDatabaseTls("postgres://postgres:p@db.abc.supabase.co:5432/postgres")).toThrow(/DATABASE_CA_CERT/);
    vi.stubEnv("DATABASE_CA_CERT", "-----BEGIN\\nabc\\n-----END");
    expect(appDatabaseTls(url)).toMatchObject({ ca: "-----BEGIN\nabc\n-----END" });
  });

  it("customer endpoints must be https; http only for local tests", () => {
    expect(assertSecureUrl("https://api.cliente.com.br/v1").hostname).toBe("api.cliente.com.br");
    expect(() => assertSecureUrl("http://api.cliente.com.br")).toThrow(/https/);
    expect(() => assertSecureUrl("ftp://localhost/x")).toThrow(/https/);
    expect(() => assertSecureUrl("/api/v3")).toThrow(/inválida/);
    expect(assertSecureUrl("http://localhost:9000").port).toBe("9000");
    vi.stubEnv("NODE_ENV", "production");
    expect(() => assertSecureUrl("http://localhost:9000")).toThrow(/https/);
  });

  it("OpenAPI and MCP connectors refuse plain http before sending credentials", async () => {
    const spy = vi.spyOn(globalThis, "fetch");
    const headers = { Authorization: "Bearer x" };
    await expect(createMcpConnector("m", { url: "http://erp.com/mcp", headers })).rejects.toThrow(/https/);
    await expect(createOpenApiConnector("o", { specUrl: "http://erp.com/spec.json" })).rejects.toThrow(/https/);
    const api = await createOpenApiConnector("o", {
      spec: { paths: { "/items": { get: { operationId: "list" } } } },
      baseUrl: "http://erp.com",
      headers,
    });
    await expect(api.callTool("list", {})).rejects.toThrow(/https/);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();

    const owner = { id: "u", type: "user", orgId: "o", role: "owner" } as const;
    await expect(
      createConnectorService(owner, { type: "mcp", name: "x", config: { url: "http://erp.com/mcp" } }),
    ).rejects.toThrow(/https/);
  });

  it("does not follow redirects, which could carry the headers elsewhere", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}"));
    await secureFetch("https://api.cliente.com.br/x", { headers: { "X-Api-Key": "k" } });
    expect(spy.mock.calls[0][1]).toMatchObject({ redirect: "error" });
    spy.mockRestore();
  });
});

describe("endpoint labels", () => {
  it("never carry user, password, path token or query", () => {
    for (const url of [
      "postgres://auditor:S3nh4@db.cliente.com.br:5432/erp",
      "https://mcp.cliente.com.br/s/S3nh4/mcp?key=S3nh4",
    ]) {
      expect(endpointLabel(url, "x")).toMatch(/^(db|mcp)\.cliente\.com\.br$/);
    }
    expect(endpointLabel("S3nh4 not a url", "postgres")).toBe("postgres");
  });
});
