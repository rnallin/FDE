/**
 * Rewrites stored credentials with the active encryption key and algorithm.
 *   npm run crypto:rotate              # only reports
 *   npm run crypto:rotate -- --apply   # writes
 */
import "dotenv/config";
import { createDb } from "../lib/db/client";
import { reencryptAll } from "../lib/governance/rotation";

async function main() {
  const apply = process.argv.includes("--apply");
  const { db, close } = await createDb();
  try {
    const r = await reencryptAll(db, { apply });
    console.log(
      `${r.checked} credenciais, ${r.outdated} com chave ou algoritmo antigo, ${r.updated} regravadas.`,
    );
    if (r.unreadable.length > 0) {
      console.error(`Sem chave para ler (mantenha a chave antiga): ${r.unreadable.join(", ")}`);
      process.exitCode = 1;
    } else if (!apply && r.outdated > 0) {
      console.log("Nada foi alterado. Rode de novo com -- --apply para regravar.");
    } else if (r.outdated > 0) {
      // something may have been written with the old key while this ran
      console.log("Rode de novo. A chave antiga só pode sair quando nenhuma credencial usar ela.");
    } else {
      console.log("Todas as credenciais usam a chave ativa. A chave antiga já pode sair.");
    }
  } finally {
    await close();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : "falha na rotação");
  process.exit(1);
});
