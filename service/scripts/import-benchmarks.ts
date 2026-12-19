/**
 * Imports State of Work benchmarks into the `benchmarks` table.
 *   npm run benchmarks:import                      # every research/out/state_of_work_*.json
 *   npm run benchmarks:import -- path/to/file.json # one file
 */
import "dotenv/config";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { createDb } from "../lib/db/client";
import { importStateOfWork } from "../lib/services/benchmarks";

const OUT = path.resolve(__dirname, "../../research/out");

function inputFiles(): string[] {
  const args = process.argv.slice(2);
  if (args.length) return args.map((a) => path.resolve(a));
  return readdirSync(OUT)
    .filter((f) => /^state_of_work_.*\.json$/.test(f))
    .map((f) => path.join(OUT, f));
}

async function main() {
  const files = inputFiles();
  if (!files.length) {
    console.error(`nenhum state_of_work_*.json em ${OUT} — rode 'uv run sow build' em research/`);
    process.exit(1);
  }
  const handle = await createDb(process.env.DATABASE_URL, { migrate: true });
  try {
    for (const file of files) {
      const n = await importStateOfWork(handle.db, JSON.parse(readFileSync(file, "utf8")));
      console.log(`${path.basename(file)}: ${n} benchmarks importados`);
    }
  } finally {
    await handle.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
