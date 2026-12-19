/**
 * Copies the public part of each State of Work report into the site.
 *   npm run research:sync
 * Run it after `uv run sow build …` in research/.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { toPublicReport } from "../lib/content/research";

const OUT = path.resolve(__dirname, "../../research/out");
const DEST = path.resolve(__dirname, "../content/research");

mkdirSync(DEST, { recursive: true });
for (const file of readdirSync(OUT).filter((f) => /^state_of_work_.*\.json$/.test(f))) {
  const report = toPublicReport(JSON.parse(readFileSync(path.join(OUT, file), "utf8")));
  writeFileSync(path.join(DEST, file), `${JSON.stringify(report, null, 2)}\n`);
  console.log(`${file}: ${report.problems.length} problemas, ${report.sectors.length} linhas por setor`);
}
