import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Integration tests share the personal local workspace user in PostgreSQL.
    fileParallelism: false
  }
});
