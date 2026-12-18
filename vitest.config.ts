import { defineConfig } from "vitest/config";

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify("0.1.0"),
    __APP_COMMIT__: JSON.stringify("abc1234"),
  },
  test: {
    projects: [
      {
        test: {
          name: "unit",
          environment: "node",
          include: ["{src,scripts,worker}/**/*.test.ts"],
          setupFiles: ["./src/test/setup.ts"],
        },
      },
      {
        test: {
          name: "dom",
          environment: "jsdom",
          include: ["src/**/*.test.tsx"],
          setupFiles: ["./src/test/setup.ts"],
        },
      },
    ],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}", "worker/**/*.ts", "scripts/**/*.ts"],
      exclude: [
        "**/*.test.{ts,tsx}",
        "src/data/types.ts",
        "src/vite-env.d.ts",
        "src/main.tsx",
        "src/test/**",
        "scripts/spec/**",
      ],
      reportsDirectory: "coverage",
      reporter: ["text-summary", "json-summary", "html"],
      thresholds: { statements: 69, branches: 66, functions: 64, lines: 71 },
    },
  },
});
