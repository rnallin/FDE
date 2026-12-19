/**
 * Suppliers that receive our traffic, as last verified by a real TLS handshake.
 * `npm run crypto:check` repeats the test and fails when reality differs, so
 * the inventory does not age silently. Human version, with the decisions:
 * docs/security/crypto-inventory.md
 */
export interface Supplier {
  name: string;
  host: string;
  port: number;
  /** Postgres negotiates TLS inside its own protocol. */
  protocol: "https" | "postgres";
  data: string;
  /** Accepts the hybrid post-quantum key exchange (X25519MLKEM768). */
  hybrid: boolean;
}

export const CHECKED_AT = "2026-12-19";

export const SUPPLIERS: Supplier[] = [
  { name: "Vercel (aplicativo)", host: "vercel.com", port: 443, protocol: "https", data: "tráfego do aplicativo", hybrid: true },
  { name: "Vercel AI Gateway", host: "ai-gateway.vercel.sh", port: 443, protocol: "https", data: "textos com dados pessoais mascarados", hybrid: true },
  { name: "Anthropic", host: "api.anthropic.com", port: 443, protocol: "https", data: "textos com dados pessoais mascarados", hybrid: true },
  { name: "OpenAI", host: "api.openai.com", port: 443, protocol: "https", data: "textos com dados pessoais mascarados", hybrid: true },
  { name: "Slack", host: "hooks.slack.com", port: 443, protocol: "https", data: "texto do alerta", hybrid: true },
  { name: "Supabase (banco, via pooler)", host: "aws-0-sa-east-1.pooler.supabase.com", port: 6543, protocol: "postgres", data: "dados da empresa", hybrid: false },
  { name: "Inngest (API)", host: "api.inngest.com", port: 443, protocol: "https", data: "ids e contagens", hybrid: false },
  { name: "Inngest (eventos)", host: "inn.gs", port: 443, protocol: "https", data: "ids e contagens", hybrid: false },
];
