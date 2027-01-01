import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: [
      "src/**/*.test.ts",
      "apps/mobile/src/**/*.test.ts",
      "packages/tokens/src/**/*.test.ts",
      "packages/core/src/**/*.test.ts",
    ],
  },
});
