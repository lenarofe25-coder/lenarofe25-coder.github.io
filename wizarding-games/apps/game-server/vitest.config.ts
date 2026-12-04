import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // Les tests d'intégration démarrent chacun un vrai serveur : on les exécute l'un après l'autre.
    fileParallelism: false,
  },
});
