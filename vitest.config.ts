import { defineConfig } from "vitest/config";

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify("0.1.0"),
    __APP_COMMIT__: JSON.stringify("abc1234"),
  },
  test: {
    environment: "node",
    include: ["{src,scripts,worker}/**/*.test.{ts,tsx}"],
    setupFiles: ["./src/test/setup.ts"],
  },
});
