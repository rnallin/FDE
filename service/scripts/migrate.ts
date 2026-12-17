import "dotenv/config";
import { createDb } from "../lib/db/client";

createDb(process.env.DATABASE_URL, { migrate: true })
  .then(async (handle) => {
    console.log(`migrations applied (${handle.kind})`);
    await handle.close();
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
