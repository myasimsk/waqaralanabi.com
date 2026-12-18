import {scanOperations} from "./routes/operations.js";
import { purgeCheckoutInterest } from "./routes/marketing.js";
import { buildApp } from "./app.js";
import { env } from "./config/env.js";
import { db } from "./db/pool.js";
import { initializePreviewAdmin, initializePreviewDatabase } from "./db/initialize-preview.js";
import { sweepReplacementExpiry } from "./routes/replacement-expiry.js";
import { purgeExpiredRefundBanks } from "./routes/refund-bank.js";
const app = await buildApp();
try {
  if (env.PREVIEW_CHECKOUT_ENABLED) {
    await initializePreviewDatabase();
    await initializePreviewAdmin();
  }
  await app.listen({ host: env.HOST, port: env.PORT });
  app.log.info({ host: env.HOST, port: env.PORT }, "WA backend listening");
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
let expiryRun: Promise<void> | undefined;
const reportExpiry = (error: unknown) => app.log.error({ err:error }, "Preview expiry sweep failed");
const runExpiry = () => {
  if (expiryRun) return;
  expiryRun = Promise.allSettled([sweepReplacementExpiry(reportExpiry), purgeExpiredRefundBanks(),purgeCheckoutInterest(),scanOperations()]).then(results => { for(const result of results)if(result.status==="rejected")reportExpiry(result.reason); }).finally(() => { expiryRun=undefined; });
};
const expiryTimer = env.PREVIEW_CHECKOUT_ENABLED ? setInterval(runExpiry,60_000) : undefined;
if (expiryTimer) { expiryTimer.unref(); runExpiry(); }
const shutdown = async (signal: string) => { app.log.info({ signal }, "Shutting down WA backend"); clearInterval(expiryTimer); await app.close(); await expiryRun; await db.end(); process.exit(0); };
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
