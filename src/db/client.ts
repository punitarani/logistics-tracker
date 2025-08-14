import Database from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import * as schema from "@/db/schema";
import { DATABASE_URL } from "@/env";

const sqlite = new Database(DATABASE_URL);
export const db = drizzle(sqlite, { schema });

export type Db = typeof db;
