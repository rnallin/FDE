/**
 * The only module that picks cryptographic algorithms. Keys and algorithm come
 * from configuration, so both can change without touching the callers.
 * Inventory: docs/security/crypto-inventory.md
 *
 * Payload: `v2:<algorithm>:<key id>:<iv>:<tag>:<ciphertext>`. The header is
 * authenticated. `v1` (AES-256-GCM, no key id) stays readable.
 *
 * Keys:
 *   ENCRYPTION_KEY=<base64>                 key id 1
 *   ENCRYPTION_KEYS=3:<base64>,2:<base64>   the first one encrypts, all decrypt
 * ENCRYPTION_KEY stays valid for reading while ENCRYPTION_KEYS is set, so a
 * rotation is: add the new key, run `npm run crypto:rotate`, drop the old one.
 */
import crypto, { type CipherGCMTypes } from "node:crypto";

/** 256-bit keys only: Grover's algorithm halves the strength of symmetric keys. */
export const ALGORITHMS = ["aes-256-gcm", "chacha20-poly1305"] as const;
export type Algorithm = (typeof ALGORITHMS)[number];

const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG = { authTagLength: 16 };
const DEV_KEY = Buffer.alloc(KEY_BYTES, 0x0f);
let warned = false;

function parseKey(raw: string, name: string): Buffer {
  const buf = Buffer.from(raw.trim(), "base64");
  if (buf.length !== KEY_BYTES) {
    throw new Error(`${name} must be a base64-encoded 32-byte key`);
  }
  return buf;
}

/** Key id → key. The first entry is the active one. */
function keyring(): Map<string, Buffer> {
  const ring = new Map<string, Buffer>();
  for (const entry of (process.env.ENCRYPTION_KEYS ?? "").split(",").filter((e) => e.trim())) {
    const [id, ...rest] = entry.trim().split(":");
    if (!/^\d{1,6}$/.test(id) || rest.length !== 1) {
      throw new Error("ENCRYPTION_KEYS must look like 2:<base64>,1:<base64>");
    }
    if (ring.has(id)) throw new Error(`ENCRYPTION_KEYS repeats key id ${id}`);
    ring.set(id, parseKey(rest[0], `ENCRYPTION_KEYS (id ${id})`));
  }
  if (process.env.ENCRYPTION_KEY) {
    const single = parseKey(process.env.ENCRYPTION_KEY, "ENCRYPTION_KEY");
    const listed = ring.get("1");
    if (listed && !listed.equals(single)) {
      throw new Error("ENCRYPTION_KEY is key id 1, but ENCRYPTION_KEYS has another key with id 1");
    }
    ring.set("1", single);
  }
  if (ring.size > 0) return ring;

  if (process.env.NODE_ENV === "production") {
    throw new Error("ENCRYPTION_KEY is required in production");
  }
  if (!warned) {
    warned = true;
    console.warn("ENCRYPTION_KEY not set; using fixed dev key");
  }
  return ring.set("1", DEV_KEY);
}

function active(): { algorithm: Algorithm; keyId: string; key: Buffer } {
  const algorithm = (process.env.ENCRYPTION_ALGORITHM || "aes-256-gcm") as Algorithm;
  if (!ALGORITHMS.includes(algorithm)) {
    throw new Error(`ENCRYPTION_ALGORITHM must be one of: ${ALGORITHMS.join(", ")}`);
  }
  const [[keyId, key]] = keyring();
  return { algorithm, keyId, key };
}

export function encrypt(plaintext: string): string {
  const { algorithm, keyId, key } = active();
  const header = `v2:${algorithm}:${keyId}`;
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(algorithm as CipherGCMTypes, key, iv, TAG);
  cipher.setAAD(Buffer.from(header));
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return [header, ...[iv, cipher.getAuthTag(), ct].map((b) => b.toString("base64"))].join(":");
}

function open(algorithm: Algorithm, key: Buffer, parts: string[], aad?: string): string {
  const [iv, tag, ct] = parts.map((p) => Buffer.from(p, "base64"));
  const decipher = crypto.createDecipheriv(algorithm as CipherGCMTypes, key, iv, TAG);
  if (aad) decipher.setAAD(Buffer.from(aad));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
}

export function decrypt(payload: string): string {
  const fields = payload.split(":");
  if (fields[0] === "v2" && fields.length === 6) {
    const [version, algorithm, keyId, ...parts] = fields;
    if (!ALGORITHMS.includes(algorithm as Algorithm)) throw new Error("invalid encrypted payload");
    const key = keyring().get(keyId);
    if (!key) throw new Error(`no encryption key with id ${keyId}`);
    return open(algorithm as Algorithm, key, parts, `${version}:${algorithm}:${keyId}`);
  }
  if (fields[0] === "v1" && fields.length === 4) {
    // v1 does not say which key it used; the tag tells the right one apart
    for (const key of keyring().values()) {
      try {
        return open("aes-256-gcm", key, fields.slice(1));
      } catch {
        // wrong key or tampered payload: try the next key
      }
    }
    throw new Error("cannot decrypt: no known key matches this payload");
  }
  throw new Error("invalid encrypted payload");
}

/** True when a payload is not written with the active algorithm and key. */
export function isOutdated(payload: string): boolean {
  const { algorithm, keyId } = active();
  return !payload.startsWith(`v2:${algorithm}:${keyId}:`);
}

/** For high-entropy secrets only (API tokens). Anything guessable needs keyedHash. */
export function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

/**
 * HMAC under a key derived per purpose. Use it for guessable values such as IP
 * addresses: a plain hash of those can be reversed by trying them all.
 */
export function keyedHash(purpose: string, value: string): string {
  const key = crypto.hkdfSync("sha256", active().key, "", `forward/${purpose}`, KEY_BYTES);
  return crypto.createHmac("sha256", Buffer.from(key)).update(value).digest("hex");
}

/** Constant-time comparison that does not reveal the length either. */
export function safeEqual(a: string, b: string): boolean {
  const digest = (v: string) => crypto.createHash("sha256").update(v).digest();
  return crypto.timingSafeEqual(digest(a), digest(b));
}
