import { defineConfig } from "drizzle-kit";
import { DATABASE_URL } from "./src/env";

export default defineConfig({
  out: "./migrations",
  schema: "./src/db/schema",
  dialect: "sqlite",
  dbCredentials: {
    url: DATABASE_URL,
  },
});
