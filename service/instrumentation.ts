/** Runs once per server instance, before any request. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") await import("./lib/governance/tls");
}
