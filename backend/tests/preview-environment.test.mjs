import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

test("preview storefront rejects live commerce at startup with either checkout setting", () => {
  for (const preview of ["true", "false"]) {
    const result = spawnSync(process.execPath, ["--import","tsx","--input-type=module","-e","await import('./src/config/env.ts')"], {
      encoding:"utf8",
      env:{...process.env,DATABASE_URL:"postgresql://localhost/unused",PREVIEW_CHECKOUT_ENABLED:preview,
        STOREFRONT_ORIGIN:"https://waqar-al-anabi-preview.pages.dev",COMMERCE_LAUNCH_READY:"true"},
    });
    assert.equal(result.status,1);
    assert.match(result.stderr,/Live commerce is unavailable on the preview storefront/);
  }
});
